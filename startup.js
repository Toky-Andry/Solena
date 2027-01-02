// Assets used by the opening scene, in first-use order.
export const textures=[
  "indirect",
  "suitesday",
  "moonlight",
  "suitesnight",
  "grove",
  "woodland",
  "taiga",
  "needles",
  "walnut",
  "walnutnormal",
  "pavers",
  "walnutrough",
  "deck",
  "flax",
  "bark",
  "leaf",
  "alps",
  "wood",
  "stone",
  "marble",
  "wool",
  "onyx",
  "elm",
  "denim",
  "painting",
  "rug",
  "olive",
  "oliverough",
  "olivenormal",
  "paversrough",
  "paversnormal",
  "groundshade",
  "bermuda",
  "grass",
  "crown",
  "calacatta",
  "calacattanormal",
  "calacattarough",
  "flaxnormal",
  "flaxrough",
  "probes",
  "nocturne",
  "twig",
  "barknormal",
  "twignormal",
  "leafnormal",
  "leafarm",
  "barkarm",
  "twigarm",
  "sward",
  "swardnormal",
  "swardrough",
  "decknormal",
  "deckrough",
  "lounge",
  "sunset",
  "night",
  "dining",
  "liftbounce"
];
export const models=[
  "olea",
  "orchard",
  "joinery",
  "mid_century_lounge_chair",
  "side_table_01",
  "modern_ceiling_lamp_01",
  "potted_plant_02",
  "modern_coffee_table_02",
  "sofa_02",
  "potted_plant_04",
  "tulips",
  "architecture",
  "upholstery",
  "canopy",
  "fern_02",
  "shrub_03",
  "anthurium_botany_01",
  "outdoor_table_chair_set_01",
  "sofa_03",
  "flower_empodium",
  "shrub_02",
  "balcony",
  "facade",
  "portico",
  "dining_chair_02",
  "gallinera_chair"
];
const total=textures.length+models.length;
let completed=0;
export function loaded(){
  progress(Math.min(84, Math.ceil(84*++completed/total)), 'Chargement de la résidence');
}
export function progress(value,label){
  if(typeof document==='undefined')return;
  const meter=document.getElementById('loadMeter');
  if(!meter || Number(meter.getAttribute('aria-valuenow'))>=value)return;
  meter.setAttribute('aria-valuenow',String(value));
  meter.style.setProperty('--fill',String(value/100));
  document.getElementById('loadPercent').textContent=value+' %';
  const phase=document.getElementById('loadPhase');
  if(phase.textContent!==label)phase.textContent=label;
}
