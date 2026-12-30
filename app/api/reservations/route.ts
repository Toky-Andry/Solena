import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {availability,conflict,quote,residence,stayError,validId,type RequestBody,type ResponseBody,type Reservation} from '../../../lib/stay';

export const runtime='nodejs';
let connection:DatabaseSync | undefined;
function database(){
  if(connection)return connection;
  const dir=path.join(process.cwd(),'.data');
  mkdirSync(dir,{recursive:true});
  const db=new DatabaseSync(path.join(dir,'reservations.sqlite'));
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS stays(
      id TEXT PRIMARY KEY,unit INTEGER NOT NULL,floor INTEGER NOT NULL,
      arrival TEXT NOT NULL,departure TEXT NOT NULL,guests INTEGER NOT NULL,
      nights INTEGER NOT NULL,total INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS period ON stays(unit,arrival,departure);`);
  connection=db;
  return db;
}
const reply=(data:ResponseBody,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const invalid=()=>reply({error:'Demande de réservation invalide.'},400);
const columns='id,floor,arrival,departure,guests,nights,total';

export async function POST(req:Request){
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json' ||
     req.headers.get('sec-fetch-site')==='cross-site')return invalid();
  let body:RequestBody;
  try{body=await req.json()}catch{return invalid()}
  if(!body || typeof body!=='object')return invalid();
  try{
    const db=database();
    if(body.action==='list'){
      // The random reference is a capability. Never list other visitors' stays.
      if(!Array.isArray(body.ids) || body.ids.length>100 || !body.ids.every(validId))return invalid();
      const read=db.prepare('SELECT '+columns+' FROM stays WHERE id=?');
      const items=body.ids.map(id=>read.get(id)).filter(Boolean) as unknown as Reservation[];
      return reply({items});
    }
    if(body.action==='cancel'){
      if(!validId(body.id))return invalid();
      db.prepare('DELETE FROM stays WHERE id=?').run(body.id);
      return reply({});
    }
    if(body.action!=='reserve' && body.action!=='check')return invalid();
    const error=stayError(body.stay);
    if(error)return reply({error},400);
    const {floor,arrival,departure}=body.stay;
    const {unit}=residence(floor);
    const busy=db.prepare('SELECT 1 FROM stays WHERE unit=? AND arrival<? AND departure>? LIMIT 1');
    if(body.action==='check'){
      const periods=db.prepare('SELECT arrival,departure FROM stays WHERE unit=? AND departure>? ORDER BY arrival')
        .iterate(unit,arrival) as Iterable<{arrival:string;departure:string}>;
      return reply(availability(body.stay,periods));
    }
    if(!validId(body.id))return invalid();
    const booking=quote(body.stay,body.id);
    // Serialize the final check and insert even across separate Next.js workers.
    db.exec('BEGIN IMMEDIATE');
    try{
      const prior=db.prepare('SELECT '+columns+' FROM stays WHERE id=?').get(booking.id);
      if(prior){
        db.exec('ROLLBACK');
        if(prior.floor===floor && prior.arrival===arrival && prior.departure===departure && prior.guests===booking.guests)
          return reply({booking});
        return invalid();
      }
      if(busy.get(unit,departure,arrival)){
        db.exec('ROLLBACK');
        return reply({error:conflict},409);
      }
      db.prepare('INSERT INTO stays(id,unit,floor,arrival,departure,guests,nights,total) VALUES (?,?,?,?,?,?,?,?)')
        .run(booking.id,unit,floor,arrival,departure,booking.guests,booking.nights,booking.total);
      db.exec('COMMIT');
      return reply({booking},201);
    }catch(error){db.exec('ROLLBACK');throw error}
  }catch{
    return reply({error:'Le calendrier est indisponible. Réessayez dans un instant.'},503);
  }
}
