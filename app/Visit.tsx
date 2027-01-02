'use client';

import {useEffect, useRef} from 'react';

const icons = {
  calendar:'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10h18M7 3v4M17 3v4M8 15l3 3 5-5',
  day:'M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0',
  sunset:'M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v5m-3-3 3 3 3-3M2 10l2 2m18-2-2 2',
  night:'M21.5 14.2A9.7 9.7 0 0 1 9.8 2.5a9.8 9.8 0 1 0 11.7 11.7ZM17 3v6m-3-3h6',
  leaf:'M4 20 17 7M5 17C-1 4 14 5 21 2c0 13-5 20-16 15Z',
  bed: 'M2 19V5m20 14v-8a3 3 0 0 0-3-3h-8v6M2 14h20M9 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  area: 'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6M8 16l8-8M8 12v4h4m0-8h4v4',
  full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};

function Icon({name}: {name: keyof typeof icons}) {
  return <i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg></i>;
}

function Seal(){
  return (<svg className="seal" viewBox="0 0 56 56" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M6 36V25a22 22 0 0 1 44 0v11M11 33v-8a17 17 0 0 1 34 0v8"/>
          <circle cx="28" cy="23" r="7" fill="currentColor" stroke="none"/>
          <path d="M3 34q12-6 25 0t25 0M3 39q12-6 25 0t25 0M8 44q9-4 20 0t20 0M16 48q5-1 12 1.5t11 1"/>
        </svg>);
}

export default function Visit() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import('../app.js').then(({mountVisit}) => {
      if (!cancelled) dispose = mountVisit(element);
    }).catch(error => {
      if (cancelled) return;
      console.error(error);
      const status = element.querySelector('#status');
      if (status && !status.textContent?.includes('WebGL')) {
        status.textContent = 'Impossible de charger la visite. Rechargez cette page pour réessayer.';
      }
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);

  return (
    <main ref={root} aria-busy="true">
    <div id="arrival" style={{backgroundImage:"url('/assets/arrival.jpg')"}}>
      <div className="arrivalTitle"><Seal /><strong>ClickHouse</strong><span>Domaine des Collines</span>
        <div className="arrivalProgress">
          <div className="loadRow"><span id="loadPhase">Préparation de la visite</span><b id="loadPercent">0 %</b></div>
          <div id="loadMeter" role="progressbar" aria-label="Chargement de la visite" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}><i /></div>
        </div>
      </div>
    </div>
    <div id="tour" aria-label="Résidence en 3D"></div>
    <div id="levels"></div>
    <button id="marker" aria-label="Visiter cet étage"></button>
    <div className="shade"></div>
    <header>
      <button id="home" aria-label="Vue extérieure">
        <Seal />
        <span>ClickHouse<small>Résidences</small></span>
      </button>
      <div className="place"><Icon name="pin" /> Domaine des Collines</div>
      <div className="period" role="group" aria-label="Éclairage">
        <button id="day" aria-label="Jour" aria-pressed="true"><Icon name="day" /><span>Jour</span></button>
        <button id="sunset" aria-label="Coucher de soleil" title="Coucher de soleil" aria-pressed="false"><Icon name="sunset" /><span>Crépuscule</span></button>
        <button id="night" aria-label="Nuit" aria-pressed="false"><Icon name="night" /><span>Nuit</span></button>
      </div>
      <button className="glass" id="info" aria-label="La résidence" aria-haspopup="dialog"><Icon name="info" /><span>La résidence</span></button>
      <button id="reserve" aria-haspopup="dialog"><Icon name="calendar" /> Réserver</button>
      <button className="glass circle" id="full" aria-label="Plein écran"><Icon name="full" /></button>
    </header>
    <div id="orbit" role="group" aria-label="Tourner autour de la résidence">
      <button id="leftView" aria-label="Tourner à gauche">‹</button>
      <button id="spin" aria-pressed="false" aria-label="Rotation automatique" title="Rotation automatique">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M9 17C-2 16 0 7 12 7S26 16 15 17m2-4-3 4 4 3"/>
        </svg><span>Vue 360°</span>
      </button>
      <button id="rightView" aria-label="Tourner à droite">›</button>
    </div>
    <section id="panel">
      <div className="floorChoice">
        <svg id="elevation" viewBox="0 0 70 94" aria-hidden="true" fill="none">
          <path stroke="currentColor" strokeWidth=".8" d="M4 90h62M13 90V12h44v78M20 12V6h30v6M24 12v77m22-77v77"/>
          {Array.from({length:14},(_,i)=><rect key={i} x={8+Math.round(Math.sin(i)*2)} y={82-i*5.36} width="54" height="3.45" rx="1.45"/>)}
        </svg>
        <div>
          <h1>Choisir un étage</h1>
          <div className="picker">
            <button id="down" className="circle" aria-label="Étage inférieur"><Icon name="minus" /></button>
            <output id="floor" aria-label="Étage sélectionné"></output>
            <button id="up" className="circle" aria-label="Étage supérieur"><Icon name="plus" /></button>
          </div>
        </div>
      </div>
      <div className="ambience" aria-live="polite"><span id="kind" /><strong id="ambience" /></div>
      <div className="details"><span><Icon name="bed" /><span id="beds" /></span><span><Icon name="area" /><span id="area" /></span></div>
      <div id="rear" aria-label="Accès directs côté jardin" hidden>
        <button data-room="5">Chambre</button>
        <button data-room="3">Salle de bain</button>
        <button data-room="4">Suite</button>
      </div>
      <button id="stayRate" aria-haspopup="dialog"><span><strong id="rate" /> / nuit</span> <span>Réserver <Icon name="arrow" /></span></button>
      <button id="enter">Visiter l’appartement <Icon name="arrow" /></button>
      <button id="garden"><Icon name="leaf" /> Explorer les jardins</button>
    </section>
    <section id="inside">
      <button className="glass" id="back">← &nbsp; Retour à la tour</button>
      <div className="caption"><span id="number"></span><h2 id="room"></h2></div>
      <div id="zoom"><button className="glass circle" id="near" aria-label="Zoom avant"><Icon name="plus" /></button><button className="glass circle" id="far" aria-label="Zoom arrière"><Icon name="minus" /></button></div>
      <button className="glass" id="stairs" hidden />
      <div id="points"></div>
      <button id="walk" className="glass circle" aria-label="Maintenir pour avancer ou glisser pour se déplacer"><span>↑</span></button>
      <div id="hint">Glissez pour regarder · Cliquez au sol pour avancer</div>
    </section>
    <nav aria-label="Points de visite"></nav>
    <div id="status" role="status"></div>
    <dialog id="booking" aria-labelledby="stayTitle">
      <div className="stayLayout">
        <aside id="stayCover">
          <div className="stayBrand"><Seal /> ClickHouse</div>
          <div className="stayLegend"><span id="stayFloor" /><strong id="stayType" /><span id="stayCapacity" /></div>
        </aside>
        <div className="stayBody">
          <button id="closeBooking" className="circle" aria-label="Fermer la réservation">×</button>
          <h2 id="stayTitle" tabIndex={-1}>Votre séjour</h2>
          <form id="stayForm">
            <label>Logement<select id="stayUnit" required /></label>
            <div className="stayDates">
              <label>Arrivée<input id="arrivalDate" type="date" required /></label>
              <label>Départ<input id="departureDate" type="date" required /></label>
            </div>
            <div className="guestRow">
              <span>Voyageurs</span>
              <button id="lessGuests" type="button" className="circle" aria-label="Retirer un voyageur"><Icon name="minus" /></button>
              <span id="guestCount" aria-live="polite" />
              <button id="moreGuests" type="button" className="circle" aria-label="Ajouter un voyageur"><Icon name="plus" /></button>
            </div>
            <div className="stayBill"><span id="subtotal" /><strong id="stayTotal" /></div>
            <div id="availability" role="status" />
            <button id="nextDates" type="button" hidden />
            <button className="stayPrimary" id="confirmStay" type="submit">Confirmer la réservation <Icon name="arrow" /></button>
          </form>
          <section id="stayReceipt" hidden>
            <p id="stayMessage" role="status" />
            <div id="stayItems" />
          </section>
          <p id="stayNote" />
          <button id="manageStays" type="button">Mes réservations</button>
        </div>
      </div>
    </dialog>
    <dialog id="liftDialog" aria-labelledby="liftTitle">
      <button id="closeLift" className="circle" aria-label="Fermer les ascenseurs">×</button>
      <div className="liftBrand">ClickHouse <span>Résidences</span></div>
      <h2 id="liftTitle">Ascenseurs</h2>
      <div className="liftPair">
        <button data-car="0" aria-pressed="true"><span aria-hidden="true">↕</span> Cabine A</button>
        <button data-car="1" aria-pressed="false"><span aria-hidden="true">↕</span> Cabine B</button>
      </div>
      <p>Choisissez votre destination</p>
      <div id="stops">
        {Array.from({length:14},(_,i)=><button key={i} data-stop={i+1} aria-label={'Étage '+(i+1)}>{String(i+1).padStart(2,'0')}</button>)}
        <button data-stop="0">Hall · Jardins</button>
      </div>
    </dialog>
    <dialog id="about" aria-labelledby="about-title">
      <button id="close" className="circle" aria-label="Fermer">×</button>
      <h2 id="about-title">ClickHouse Résidences</h2>
      <p className="address"><Icon name="pin" /> Domaine des Collines</p>
      <dl>
        <div><dt>01 – 03</dt><dd>Studios avec coin nuit ouvert</dd></div>
        <div><dt>04 – 09</dt><dd>Appartements familiaux</dd></div>
        <div><dt>10 – 13</dt><dd>Deux duplex avec escalier intérieur</dd></div>
        <div><dt>14</dt><dd>Penthouse avec salle de réception</dd></div>
      </dl>
      <p>Cliquez sur la partie de la façade que vous voulez visiter ou sélectionnez-le avec les flèches ↑ et ↓. Dans les duplex, suivez l’escalier pour changer de niveau.</p>
      <p>Depuis les jardins, rejoignez le hall puis choisissez une cabine et votre étage. Depuis un logement, le bouton Palier donne accès aux ascenseurs.</p>
      <p>Glissez pour regarder autour de vous. Pour avancer, cliquez au sol, utilisez les flèches ou faites glisser la commande ↑ sur mobile.</p>
      <small>Projet fictif · Surfaces approximatives</small>
    </dialog>
    </main>
  );
}
