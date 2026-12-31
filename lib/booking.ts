import {availability as checkCalendar,conflict,countNights,dateAfter,quote,residence,stayError,today,units,validId,
  type RequestBody,type ResponseBody,type Reservation,type Stay} from './stay';

const portfolio=document.documentElement.dataset.portfolio==='true';
const offline=portfolio || location.protocol==='file:';
const localKey='clickhouse.demo.v1'+(portfolio?'.portfolio.'+new URL('.',location.href).pathname:'');
const ownKey=localKey+(offline?'.file':'.web');
const money=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const day=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const formatDay=(date:string)=>day.format(new Date(date));
const dateLabel=(n:number)=>n+' nuit'+(n>1?'s':'');
const ids=():string[]=>JSON.parse(localStorage.getItem(ownKey)||'[]').filter(validId);
function remember(list:string[]){
  localStorage.setItem(ownKey,JSON.stringify(list));
}
function fileCalendar(body:RequestBody):ResponseBody{
  const data:Reservation[]=JSON.parse(localStorage.getItem(localKey)||'[]');
  if(body.action==='list')return {items:data.filter(b=>body.ids.includes(b.id)).reverse()};
  if(body.action==='cancel'){
    localStorage.setItem(localKey,JSON.stringify(data.filter(b=>b.id!==body.id)));
    return {};
  }
  const stay=body.stay;
  const error=stayError(stay);
  if(error)return {error};
  const periods=data.filter(b=>residence(b.floor).unit===residence(stay.floor).unit)
    .sort((a,b)=>a.arrival.localeCompare(b.arrival));
  const dates=checkCalendar(stay,periods);
  if(body.action==='check')return dates;
  const prior=data.find(b=>b.id===body.id);
  if(prior)return {booking:prior};
  if(!dates.available || !body.id)return {error:conflict};
  const booking=quote(stay,body.id);
  localStorage.setItem(localKey,JSON.stringify([...data,booking]));
  return {booking};
}
async function request(body:RequestBody):Promise<ResponseBody>{
  try{
    if(offline)return navigator.locks?await navigator.locks.request(localKey,()=>fileCalendar(body)):fileCalendar(body);
    const result=await fetch('/api/reservations',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
    return await result.json();
  }catch{
    return {error:offline?'Autorisez le stockage local pour réserver.':'Calendrier indisponible. Réessayez dans un instant.'};
  }
}

export function mountBooking(main:HTMLElement,selected:()=>number,signal:AbortSignal){
  const byId=<T extends HTMLElement=HTMLElement>(id:string)=>main.querySelector<T>('#'+id)!;
  const dialog=byId<HTMLDialogElement>('booking'),form=byId<HTMLFormElement>('stayForm');
  const arrival=byId<HTMLInputElement>('arrivalDate'),departure=byId<HTMLInputElement>('departureDate');
  const lodging=byId<HTMLSelectElement>('stayUnit');
  const confirm=byId<HTMLButtonElement>('confirmStay'),close=byId<HTMLButtonElement>('closeBooking');
  const manage=byId<HTMLButtonElement>('manageStays'),receipt=byId('stayReceipt');
  const title=byId('stayTitle'),items=byId('stayItems'),message=byId('stayMessage');
  const availability=byId('availability'),suggestion=byId<HTMLButtonElement>('nextDates');
  const plus=byId<HTMLButtonElement>('moreGuests'),minus=byId<HTMLButtonElement>('lessGuests');
  let guests=2,revision=0,saving=false;
  const fields=()=>({floor:+lodging.value,arrival:arrival.value,departure:departure.value,guests});
  const busy=(active:boolean)=>{
    saving=active;
    close.disabled=manage.disabled=active;
    for(const field of [arrival,departure,lodging])field.disabled=active;
    minus.disabled=active || guests<=1;
    plus.disabled=active || guests>=residence(+lodging.value).capacity;
    confirm.disabled=active;
  };
  const status=(text:string,ok=false)=>{
    availability.textContent=text;
    availability.dataset.ok=String(ok);
    confirm.disabled=!ok;
  };
  function cover(floor:number){
    const room=residence(floor);
    const path='assets/stay'+room.cover+'.webp';
    const url=(window as Window & {embedded?:Record<string,string>}).embedded?.[path] || path;
    byId('stayCover').style.backgroundImage=`url("${url}")`;
    byId('stayType').textContent=room.title;
    byId('stayFloor').textContent=room.level;
    byId('stayCapacity').textContent=`Jusqu’à ${room.capacity} personnes`;
  }
  async function update(){
    const key=++revision,room=residence(+lodging.value);
    suggestion.hidden=true;
    cover(room.unit);
    guests=Math.max(1,Math.min(room.capacity,guests));
    byId('guestCount').textContent=String(guests);
    busy(false);
    departure.min=dateAfter(arrival.value||today(),1);
    const stay=fields(),error=stayError(stay);
    const nights=error?0:countNights(stay);
    byId('subtotal').textContent=nights?money.format(room.rate)+' × '+dateLabel(nights):'Total du séjour';
    byId('stayTotal').textContent=nights?money.format(room.rate*nights):'—';
    if(error)return status(error);
    status('Vérification des dates…');
    const result=await request({action:'check',stay});
    if(revision!==key || signal.aborted)return;
    if(result.available)status('Disponible pour ces dates',true);
    else {
      status(result.error||conflict);
      const next=result.nextArrival;
      if(!next)return;
      const end=dateAfter(next,nights);
      suggestion.textContent='Choisir le '+formatDay(next)+' → '+formatDay(end);
      suggestion.hidden=false;
      suggestion.onclick=()=>{
        arrival.value=next;
        departure.value=end;
        arrival.focus();
        void update();
      };
    }
  }
  for(const floor of units){
    const {title,level}=residence(floor);
    lodging.add(new Option(title+' · '+level,String(floor)));
  }
  const showForm=()=>{
    title.textContent='Votre séjour';
    form.hidden=false;receipt.hidden=true;
    manage.textContent='Mes réservations';
    arrival.min=today();
    if(!arrival.value || arrival.value<arrival.min){
      arrival.value=dateAfter(today(),1);
      departure.value=dateAfter(arrival.value,2);
    }
    void update();
  };
  function showItems(list:Reservation[],confirmed=false){
    revision++;
    form.hidden=true;receipt.hidden=false;
    title.textContent=confirmed?'Séjour enregistré':'Mes réservations';
    manage.textContent='Nouvelle réservation';
    message.textContent=confirmed?'Retrouvez cette réservation sur ce navigateur.':
      list.length?'Séjours enregistrés sur ce navigateur.':'Aucun séjour enregistré sur ce navigateur.';
    if(list.length)cover(list[0].floor);
    items.replaceChildren();
    for(const b of list){
      const room=residence(b.floor);
      const row=document.createElement('article');
      const add=(tag:string,label:string)=>{
        const item=document.createElement(tag);
        item.textContent=label;row.append(item);
      };
      add('strong',room.title+' · '+room.level);
      add('span',formatDay(b.arrival)+' – '+formatDay(b.departure));
      add('span',dateLabel(b.nights)+' · '+b.guests+' voyageur'+(b.guests>1?'s':'')+' · '+money.format(b.total));
      add('small','Réf. CH–'+b.id.slice(0,8).toUpperCase());
      const cancel=document.createElement('button');
      cancel.textContent='Annuler le séjour';
      const keep=document.createElement('button');
      keep.textContent='Conserver';keep.hidden=true;
      keep.onclick=()=>{keep.hidden=true;cancel.textContent='Annuler le séjour'};
      cancel.onclick=async()=>{
        if(saving)return;
        if(keep.hidden){
          keep.hidden=false;cancel.textContent='Confirmer l’annulation';return;
        }
        busy(true);
        const result=await request({action:'cancel',id:b.id});
        busy(false);
        if(result.error){message.textContent=result.error;return}
        try{remember(ids().filter(id=>id!==b.id))}catch{/* Already cancelled on the server. */}
        await listStays('Réservation annulée.');
      };
      row.append(cancel,keep);items.append(row);
    }
    dialog.scrollTop=0;title.focus();
  }
  async function listStays(note=''){
    const key=++revision;
    let own:string[];
    try{own=ids()}catch{showItems([]);message.textContent='Le stockage du navigateur est désactivé.';return}
    busy(true);
    const result=own.length?await request({action:'list',ids:own}):{items:[]};
    busy(false);
    if(revision!==key || signal.aborted)return;
    showItems(result.items||[]);
    if(result.error || note)message.textContent=result.error||note;
  }
  function open(){
    if(main.classList.contains('moving') || dialog.open)return;
    lodging.value=String(residence(selected()).unit);
    byId('stayNote').textContent=portfolio?'Démo portfolio · Réservation simulée dans ce navigateur, sans paiement.':
      offline?'Démo hors ligne · Enregistrement sur cet appareil, sans paiement.':
      'Résidence fictive · Tarifs de démonstration, sans paiement.';
    showForm();
    dialog.showModal();dialog.scrollTop=0;title.focus();
  }
  byId('reserve').onclick=byId('stayRate').onclick=open;
  close.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(saving)event.preventDefault()};
  dialog.onclose=()=>{revision++};
  manage.onclick=()=>{if(form.hidden){showForm();title.focus()}else void listStays()};
  arrival.onchange=()=>{
    if(arrival.value && departure.value<=arrival.value)departure.value=dateAfter(arrival.value,1);
    void update();
  };
  departure.onchange=lodging.onchange=()=>void update();
  plus.onclick=()=>{guests++;void update()};
  minus.onclick=()=>{guests--;void update()};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(saving || confirm.disabled)return;
    const stay:Stay=fields(),error=stayError(stay);
    if(error)return status(error);
    revision++;
    // randomUUID is unavailable on some local network previews over HTTP.
    const id=crypto.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
      const n=crypto.getRandomValues(new Uint8Array(1))[0];
      return (c==='x'?n&15:8|(n&3)).toString(16);
    });
    // Save the capability first. A response lost in transit can still be
    // recovered from the list, without exposing a guest directory.
    try{
      const own=ids();
      if(own.length>=100)return status('Consultez vos réservations avant de continuer.');
      remember([id,...own]);
    }catch{return status('Autorisez le stockage local pour retrouver votre séjour.')}
    busy(true);
    status('Enregistrement du séjour…');
    const result=await request({action:'reserve',stay,id});
    busy(false);
    if(result.booking)showItems([result.booking],true);
    else {
      if(result.error===conflict)try{remember(ids().filter(v=>v!==id))}catch{}
      status(result.error||'Vérifiez vos réservations avant de réessayer.');
    }
  };
  signal.addEventListener('abort',()=>{lodging.replaceChildren();if(dialog.open)dialog.close()},{once:true});
  return {dialog,rate:(n:number)=>{byId('rate').textContent=money.format(residence(n).rate)}};
}
