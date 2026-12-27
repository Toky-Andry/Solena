'use client';

import {useEffect, useRef} from 'react';

const icons = {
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
    <div id="tour" aria-label="Résidence en 3D"></div>
    <div id="levels"></div>
    <button id="marker" aria-label="Visiter cet étage"></button>
    <div className="shade"></div>
    <header>
      <button id="home" aria-label="Vue extérieure">
        <svg viewBox="0 0 44 48" width="44" height="48" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 44V18L22 4l20 14v26M8 44V21l14-10 14 10v23M14 44V24l8-6 8 6v20M20 44V27l2-2 2 2v17"/></svg>
        <span>SOLÉNA<small>RÉSIDENCES</small></span>
      </button>
      <div className="place"><Icon name="pin" /> Domaine des Collines</div>
      <button className="glass" id="info"><Icon name="info" /> La résidence</button>
      <button className="glass circle" id="full" aria-label="Plein écran"><Icon name="full" /></button>
    </header>
    <section id="panel">
      <h1>Choisissez votre étage</h1>
      <div className="picker">
        <button id="down" className="circle" aria-label="Étage inférieur"><Icon name="minus" /></button>
        <output id="floor"></output>
        <button id="up" className="circle" aria-label="Étage supérieur"><Icon name="plus" /></button>
      </div>
      <div className="ambience"><span id="kind" /> · <strong id="ambience" /></div>
      <div className="details"><span><Icon name="bed" /><span id="beds" /></span><span><Icon name="area" /><span id="area" /></span></div>
      <button id="enter">Visiter l’appartement <Icon name="arrow" /></button>
      <button id="garden"><Icon name="leaf" /> Explorer les jardins</button>
    </section>
    <section id="inside">
      <button className="glass" id="back">← &nbsp; Retour à la tour</button>
      <div className="caption"><span id="number"></span><h2 id="room"></h2></div>
      <div id="zoom"><button className="glass circle" id="near" aria-label="Zoom avant"><Icon name="plus" /></button><button className="glass circle" id="far" aria-label="Zoom arrière"><Icon name="minus" /></button></div>
      <button className="glass" id="stairs" hidden />
      <div id="points"></div>
      <button id="walk" className="glass circle" aria-label="Maintenir pour avancer">↑</button>
      <div id="hint">Glissez pour regarder · Cliquez au sol pour avancer</div>
    </section>
    <nav aria-label="Points de visite"></nav>
    <div id="status" role="status">Préparation de la visite 3D…</div>
    <dialog>
    <button id="close" className="circle" aria-label="Fermer">×</button>
    <h2>Soléna Résidences</h2>
    <p>Domaine des Collines</p>
    <p>Du 1er au 3e étage, visitez les studios avec coin nuit ouvert. Du 4e au 9e, découvrez les appartements familiaux. Les duplex occupent les étages 10 et 11 puis 12 et 13. Le penthouse du 14e possède une salle de réception.</p>
    <p>Sélectionnez un niveau sur la façade ou avec ↑ et ↓. Dans un duplex, rejoignez l’escalier puis utilisez le bouton pour changer de niveau. Les surfaces indiquées sont approximatives.</p>
    <p>Sur la terrasse, cliquez sur Salon pour entrer. Choisissez ensuite une pièce ou cliquez au sol pour avancer. Glissez pour regarder autour de vous. Pour marcher, utilisez les flèches, ZQSD ou WASD. Sur mobile, maintenez la flèche à l’écran.</p>
    <small>Projet fictif · Maquette 3D interactive</small>
    </dialog>
    </main>
  );
}
