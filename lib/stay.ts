// The two floors of a duplex share one inventory item and one nightly rate.
export const units=[1,2,3,4,5,6,7,8,9,10,12,14];
export function residence(floor:number){
  const unit=floor===11 || floor===13?floor-1:floor;
  const index=unit<=3?0:unit<=9?1:unit<14?2:3;
  const title=['Studio','Familial','Duplex','Penthouse'][index];
  const level=index===2?`Étages ${unit} et ${unit+1}`:unit===1?'1er étage':`${unit}e étage`;
  return {unit,title,level,capacity:[2,4,4,2][index],rate:[145,235,365,520][index],
    cover:['studio','family','duplex','penthouse'][index]};
}

export interface Stay {floor:number;arrival:string;departure:string;guests:number}
export interface Reservation extends Stay {id:string;nights:number;total:number}
export type RequestBody={action:'check'|'reserve';stay:Stay;id?:string} |
  {action:'cancel';id:string} | {action:'list';ids:string[]};
export type ResponseBody={available?:boolean;nextArrival?:string;booking?:Reservation;items?:Reservation[];error?:string};

export function today(){
  const d=new Date();
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
export const dateAfter=(date:string,days:number)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
export const countNights=(s:Stay)=>(Date.parse(s.departure)-Date.parse(s.arrival))/86400000;
function isDate(value:unknown):value is string{
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0,10)===value;
}
export function stayError(stay:Stay){
  if(!stay || !Number.isInteger(stay.floor) || stay.floor<1 || stay.floor>14)return 'Sélectionnez un logement.';
  if(!isDate(stay.arrival) || !isDate(stay.departure))return 'Choisissez les dates de votre séjour.';
  if(stay.arrival<today())return 'Choisissez une arrivée à partir d’aujourd’hui.';
  if(stay.departure<=stay.arrival)return 'Le départ doit être après l’arrivée.';
  if(!Number.isInteger(stay.guests) || stay.guests<1 || stay.guests>residence(stay.floor).capacity)
    return 'Vérifiez le nombre de voyageurs pour ce logement.';
  return '';
}
export const validId=(id:unknown):id is string=>typeof id==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
// Periods arrive in check-in order. A departure frees that night immediately.
export function availability(stay:Stay,periods:Iterable<Pick<Stay,'arrival'|'departure'>>):ResponseBody{
  const nights=countNights(stay);
  let {arrival,departure}=stay;
  for(const period of periods){
    if(period.arrival>=departure)break;
    if(period.departure<=arrival)continue;
    arrival=period.departure;
    departure=dateAfter(arrival,nights);
    if(departure.length!==10)return {available:false};
  }
  return arrival===stay.arrival?{available:true}:{available:false,nextArrival:arrival};
}
export function quote(stay:Stay,id:string):Reservation{
  const {arrival,departure,guests,floor}=stay;
  const nights=countNights(stay);
  return {arrival,departure,guests,floor,id,nights,total:residence(floor).rate*nights};
}
export const conflict='Ce logement est déjà réservé à ces dates. Changez de dates ou de logement.';
