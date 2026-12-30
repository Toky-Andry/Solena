import {fitJoinery} from './architecture/joinery.js';
import {architecture} from './architecture/materials.js';
import colliders from './architecture/colliders.json';
import {counterChair,nightstand,tableLamp as lamp} from './furniture';
import * as T from 'three';
import {unwrap,lightApartment} from './lighting.js';
import {curtain,cushion,bedspread} from './textiles.js';
import {onyx,elm,denim,painting,carpet,surface,flat,box,oval,tube,part,rod,mat,plain,wood,oak,stone,marble,brass,black,linen,light,glass,fabric,tile,batch,shadow,canvasMap} from './model.js';

import {model,finish,furnish} from './library.js';

const [armchair,sideTable,pendant,alocasia,coffeeTable,terraceSofa,houseplant,flax,islandStone,tulips]=await Promise.all([
  model('mid_century_lounge_chair'),model('side_table_01'),
  model('modern_ceiling_lamp_01'),model('potted_plant_02'),
  model('modern_coffee_table_02'),
  model('sofa_02'),model('potted_plant_04'),
  finish('flax',0xfff8ed,2,2),finish('calacatta',0xfff9f1,1,1,.65),model('tulips')
]);

pendant.traverse(piece=>{
  if(piece.isMesh && piece.material.name.endsWith('_glass')) {
    piece.material.emissive.setRGB(.58,.38,.2);
  }
});
// The optimized GLB omits the gravel mesh. Use a recessed soil disc.
function planter(x,z,scale,angle) {
  furnish(flat,alocasia,x,.017,z,angle,[scale,scale,scale]);
  drum(0x31241a,x,.017+.307*scale,z,.188*scale,.008);
}

const b = (...args)=>box(flat,...args);
const ball = (...args)=>oval(flat,...args);
const drum = (...args)=>tube(flat,...args);
const line = (...args)=>rod(flat,...args);

const ivory = mat(0xf6e9d8);
const slate = mat(0xc6ddff,tile(denim,2,2));
const rust = mat(0xc16c3d,fabric);
const velvet = mat(0xffffff,tile(denim,2,2));
const oakWall = mat(0xf7dfca,tile(elm,2,1));

const porcelain = mat(0xfffafa,null,.18);
const mirror = mat(0x93abba,null,.08,.25);
const white = plain(0xfff8e0);
// Frosted globes lose brightness at the silhouette. Keep this independent
// of the diffuse atlas: these are sources, not shaded surfaces.
const opal=plain(0xfff6e9);
opal.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 globeNormal;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nglobeNormal=normalMatrix*normal;'
  );
  shader.fragmentShader='varying vec3 globeNormal;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
      vec3 n=normalize(globeNormal);
      outgoingLight*=.39+.45*abs(n.z)-.14*n.y;
      #include <opaque_fragment>`
  );
};

const rug = mat(0xfff9f2,carpet,.95);
const bathStone = mat(0xfff8f3,tile(onyx,1.5,1),.24);

export const obstacles = [];
const zones=new Map();
let zoneStart=0;
function markZone(name){
  for(const m of flat.children.slice(zoneStart)) zones.set(m,name);
  zoneStart=flat.children.length;
}
function solid(x,z,w,d) {
  obstacles.push([x-w/2,x+w/2,z-d/2,z+d/2]);
}
await architecture(flat,'architecture');
for(const bounds of colliders) solid(...bounds);
function cove(x,z,w,d) {
  for (const side of [-1,1]) {
    for(let i=-1;i<=1;i++) {
      const px=x+w*i*.34, pz=z+side*d*.4;
      drum(black,px,2.922,pz,.06,.028);
      drum(white,px,2.905,pz,.047,.009);
    }
  }
}
for(let j=-6;j<=6;j+=2) drum(light,j,2.91,6.2,.063,.024);
cove(-2.94,2.35,7.9,4.5);
cove(4.54,2.35,5,4.5);
cove(-4.65,-2.6,4.9,4);
cove(0,-2.6,3.4,4);
cove(4.7,-2.6,4.85,4);

for(const x of [-7.1,-2.65,2.25,5.34]) curtain(x,-4.78);
for(const x of [-7.22,-6.7,6.23,6.77]) curtain(x,4.85);
function vase(x,y,z,s,m=stone) {
  return [
    ball(m,x,y+.155*s,z,.135*s,.16*s,.135*s),
    drum(m,x,y+.3*s,z,.082*s,.12*s,.07*s),
    drum(black,x,y+.362*s,z,.058*s,.006)
  ];
}
function art(x,y,z,w,h,angle=0) {
  const image=angle<0?carpet:painting;
  b(brass,x,y,z,w,.01+h,.047).rotation.y=angle;
  b(mat(0xffffff,image),x+.03*Math.sin(angle),y,z+.03*Math.cos(angle),w-.055,h-.055,.018).rotation.y=angle;
}


// Living room, with a clear route down both sides of the seating.
for(let j=0;j<13;j++) b(wood,-4.98+j*.061,1.49,-.145,.034,2.98,.075);
for(const x of [-4.14,-1.03]) b(brass,x,1.49,-.166,.018,2.96,.03);
b(black,-2.87,1.52,-.12,2.12,1.21,.088,.033);
for(const x of [-4.03,-1.77]) {
  drum(brass,x,.178,.05,.052,.31);

}
const screen=plain(0x161f29);
screen.name='display';
b(screen,-2.87,1.52,-.071,2.066,1.156,.012);
b(marble,-2.9,.48,.062,3.94,.29,.47,.035);
b(light,-2.9,.326,.12,3.79,.016,.26);
solid(-2.9,.07,3.95,.48);

const ink=vase(-1.34,.63,.07,1.28,black);
const sand=vase(-1.67,.63,.06,.72);
b(rug,-2.97,.028,2.38,4.65,.028,3.19,.013);
const upholstery=await model('upholstery');
const seatFabric=velvet.clone(), armFabric=slate.clone();
for(const fabric of [seatFabric,armFabric]) {
  fabric.name='woven';
  fabric.bumpMap=null;
}
upholstery.traverse(piece=>{
  if(piece.isMesh) piece.material=piece.name.startsWith('Arm')?armFabric:seatFabric;
});
furnish(flat,upholstery,-4.46,0,2.45,0,[1,1,1]);
b(wood,-4.48,.16,2.45,1.02,.2,2.9,.07);
b(slate,-4.89,.59,2.45,.27,.8,2.94,.12);
solid(-4.46,2.45,1.14,3.16);
cushion(linen,-4.41,.75,1.46,1.22);
cushion(rust,-4.39,.77,3.35,1.86);
cushion(slate,-4.26,.72,2.94,1.64,.57,.37,-.14);
cushion(velvet,-4.29,.72,1.82,1.3,.42,.4,-.15);
for(const x of [-4.81,-4.08]) for(const z of [1.2,3.64]) drum(brass,x,.077,z,.032,.127);
for(let i=0;i<37;i++) b(wood,-5.07+i*.12,2.874,2.4,.082,.092,4.8);
for(const x of [-5.16,-.63]) b(black,x,2.876,2.4,.045,.097,4.8);
for(const z of [1.28,3.72]) {
  drum(black,-5.16,2.758,z,.066,.157).rotation.z=-.45;
  drum(white,-5.195,2.683,z,.053,.012).rotation.z=-.45;
}
for(let j=0;j<10;j++) b(wood,-1.36+j*.061,1.49,-.145,.034,2.98,.075);
b(light,-2.9,.66,-.08,3.32,.015,.026);
const mediaFront=b(wood,-2.9,.48,.293,3.84,.215,.038,.014);
for(let j=0;j<3;j++) b(black,-3.84+j*.96,.48,.316,.009,.202,.008);
for(let i=0;i<3;i++) b(i===1?brass:linen,-4.27,.65+i*.045,.025,.43,.04,.22).rotation.y=.1*i;
drum(black,-6.51,.046,1.08,.235,.074);
drum(brass,-6.51,.84,1.08,.022,1.62);
line(brass,[-6.51,1.64,1.08],[-6.08,1.74,1.08],.015);
drum(brass,-6.08,1.64,1.08,.249,.235,.094);
drum(white,-6.08,1.52,1.08,.24,.013);
solid(-6.51,1.08,.46,.46);
// Preserve the two baked chart slots. Replace the old picture after UV assignment.
const oldFrame=flat.children.length;
art(-7.27,1.56,2.18,1.65,1.96,Math.PI/2);
const replaced=flat.children.slice(oldFrame);
planter(-6.86,3.99,1.64,1.12);
solid(-6.86,3.99,.48,.48);


furnish(flat,coffeeTable,-2.86,.044,2.4,0,[1.16,1.2,1.16]);
// Close the 2.5 cm navigation gap between the armchair and coffee table.
solid(-2.86,2.4,1.49,1.41);
const clay=vase(-2.66,.49,2.48,.96,0x7e472b);
b(black,-3.11,.52,2.22,.4,.06,.27).rotation.y=.26;
b(linen,-3.11,.563,2.22,.37,.04,.28).rotation.y=.12;
// Keep the original proxies for lightmap chart packing only.
const books=flat.children.slice(-2);
const bouquetStart=flat.children.length;
for(let i=0;i<9;i++) {
  const x=-2.66+Math.cos(i*2.4)*.14;
  const y=1.05+Math.sin(i*3.6)*.06;
  const z=2.48+Math.sin(i*2.4)*.13;
  line(0x65622b,[-2.66,.73,2.48],[x,y,z],.005);
  ball(0x854321,x,y,z,.035,.04,.035);
  for(let j=0;j<8;j++) {
    const a=j*Math.PI/4;
    const petal=ball(i%2?0xc75b28:0xeaa556,x+.038*Math.sin(a),y+.014,z+.038*Math.cos(a),.028,.04,.018);
    petal.rotation.set(.52,a,0,'YXZ');
  }
  const leaf=ball(0x455733,x,.9,z,.027,.095,.009);
  leaf.rotation.z=Math.cos(i)*1.05;
}
replaced.push(...flat.children.slice(bouquetStart));
furnish(flat,sideTable,-1.17,.044,2.38,-Math.PI/2,[.87,.91,.87]);
solid(-1.17,2.38,.40,.49);
furnish(flat,houseplant,-1.17,.544,2.38,.46,[.72,.72,.72]);
for(const z of [1.58,3.18]) {
  furnish(flat,armchair,-1.28,.044,z,-Math.PI/2+(z<2?.12:-.12),[.86,.86,.86]);
  solid(-1.22,z,1.02,.93);
}
line(brass,[-2.88,2.94,2.42],[-2.88,2.31,2.42],.018);
for(let j=0;j<13;j++) {
  const a = j*2.4, reach=.46+.34*Math.sin(j*13);
  const end = [-2.88+reach*Math.cos(a),2.33+.21*Math.sin(j*5),2.42+reach*Math.sin(a)];
  line(brass,[-2.88,2.31,2.42],end,.017);
  ball(opal,...end,.071);
  ball(brass,end[0],end[1]+.068,end[2],.033,.02,.033);
  if(j%2===0) {
    const tip=[end[0]+.17*Math.sin(a),end[1]-.18,end[2]+.14*Math.cos(a)];
    line(brass,end,tip,.009);
    ball(opal,...tip,.056);
  }
}
function turned(material,x,y,z,profile) {
  const points=profile.map(([r,h])=>new T.Vector2(r,h));
  return part(flat,new T.LatheGeometry(points,48),material,x,y,z);
}
const enamel=mat(0x234841,null,.23);
const steel=mat(0xdad6c9,null,.28,.72);
function candle(x,y,z) {
  drum(enamel,x,y+.049,z,.051,.098);
  drum(ivory,x,y+.098,z,.046,.004);
  ball(light,x,y+.12,z,.009,.022,.009);
}
// Kitchen
zoneStart=flat.children.length;
for(let i=0;i<24;i++) b(wood,3.775,.49,1.19+i*.115,.058,.88,.082,.013);
for(const z of [2.28,2.77]) {
  part(flat,new T.TorusGeometry(.196,.004,6,36),0x888888,4.48,1.044,z).rotation.x=Math.PI/2;
}
for(let i=0;i<3;i++) {
  const jarZ=1.17+i*.224;
  drum(stone,6.35,1.115,jarZ,.082,.265);
  drum(wood,6.35,1.26,jarZ,.084,.025);
}
b(black,6.435,.998,2.7,.45,.025,.74,.01);
drum(brass,6.59,1.21,2.42,.021,.45);
line(brass,[6.59,1.425,2.42],[6.32,1.425,2.42],.02);
drum(brass,6.32,1.39,2.42,.023,.085);

b(wood,7,1.5,2.3,.6,3,4.72);
b(marble,6.68,1.35,2.51,.05,1.02,2.96);
b(light,6.43,1.797,2.51,.045,.024,2.96);
for(let j=0;j<7;j++) {
  const z=.31+j*.66;
  b(wood,6.57,2.39,z,.37,1.17,.65);
  b(wood,6.57,.48,z,.56,.9,.65);
  b(brass,6.28,.83,z,.02,.028,.35);
}
b(islandStone,6.47,.955,2.29,.71,.06,4.75);
b(black,6.34,1.46,.41,.19,1.02,.95,.016);
b(steel,6.235,1.872,.41,.022,.154,.933);
for(const z of [.09,.73]) drum(black,6.202,1.869,z,.049,.058).rotation.z=Math.PI/2;
b(black,6.219,1.87,.41,.018,.092,.27);
for(let i=0;i<4;i++) b(light,6.208,1.87,.362+i*.032,.006,.025,.012);
b(mat(0x131a20,null,.09,.18),6.239,1.38,.41,.02,.54,.78,.009);
for(const y of [1.17,1.31,1.45]) b(steel,6.227,y,.41,.006,.004,.68);
b(steel,6.235,1,.41,.017,.05,.92);
for(let i=0;i<2;i++) {
  const z=1.91+i*.28;
  b(wood,6.56-i*.06,1.211,z,.04,.45,.315,.019).rotation.z=-.14;
  b(wood,6.52-i*.06,1.47,z,.039,.134,.072,.017);
}
for(const z of [3.05,3.21]) {
  turned(enamel,6.37,.985,z,[[0,0],[.058,0],[.061,.2],[.028,.23],[.02,.31],[0,.31]]);
  drum(brass,6.37,1.298,z,.022,.052);
  drum(ivory,6.37,1.103,z,.062,.09);
}
// A footed ceramic bowl and individual lemons on the island.
turned(enamel,4.21,1.029,3.51,[[0,0],[.09,0],[.09,.026],[.19,.068],[.236,.146],[.224,.15],[.18,.081],[.07,.043],[0,.043]]);
for(let i=0;i<7;i++) {
  const a=i*Math.PI/3,r=i===6?0:.118;
  const x=4.21+r*Math.cos(a),z=3.51+r*Math.sin(a),y=i===6?1.236:1.162+.012*Math.sin(i);
  ball(i%3?0xefaf24:0xffcd38,x,y,z,.058,.057,.078).rotation.y=-a;
  ball(0x47522a,x+.029,y+.054,z,.052,.006,.019).rotation.z=.36;
}
for(let i=0;i<2;i++) {
  const x=3.96+i*.23,z=1.89-i*.19;
  drum(porcelain,x,1.038,z,.093,.014);
  turned(porcelain,x,1.044,z,[[0,0],[.033,0],[.052,.076],[.048,.076],[.043,.064],[0,.064]]);
  drum(0x452411,x,1.111,z,.045,.004);
  part(flat,new T.TorusGeometry(.023,.006,8,22),porcelain,x-.05,1.088,z);
}
b(brass,6.23,1.79,.41,.04,.042,.79);
solid(6.84,2.3,1.43,4.86);
b(wood,4.33,.5,2.51,1.09,.92,2.78);
for(const z of [1.12,3.9]) b(islandStone,4.26,.5,z,1.36,.97,.09);
b(islandStone,4.26,.982,2.51,1.36,.091,2.88,.024);
b(black,4.49,1.033,2.51,.65,.012,1.06);
solid(4.26,2.51,1.36,2.88);
for(const z of [1.61,2.51,3.41]) {
  counterChair(3.27,z);
  solid(3.27,z,.64,.62);
  furnish(flat,pendant,4.27,1.875,z,0,[.93,.91,.93]);
}
furnish(flat,houseplant,6.38,.99,3.66,0,[1.37,1.37,1.37]);
furnish(flat,houseplant,4.26,1.03,1.37,1.8,[1.48,1.48,1.48]);


// Both bedrooms have their own entrance and a clear aisle at the foot of the bed.
markZone('kitchen');
const lampFinishes=new Map();
function bedroom(side) {
  // Preserve the light atlas layout by assigning finishes before batching
  // without changing the underlying number or ordering of surfaces.
  const finish=(source,role)=>{
    const material=source.clone();
    material.name='bed/'+side+'/'+role;
    return material;
  };
  const wall=finish(wood,'wall');
  const panel=finish(flax,'panel');
  const throwCloth=finish(flax,'throw');
  const accent=finish(flax,'accent');
  const head=side*7.23;
  const center=side*6.03;
  const duvet=finish(flax,'duvet');
  // A pair of different bedside arrangements.
  for(let i=0;i<2;i++) {
    const x=side*6.43,z=-1.22+.02*i,y=.637+i*.039;
    for(const dy of [0,.034]) b(i?enamel:rust,x,y+dy,z,.24,.005,.174).rotation.y=.16*i;
    b(ivory,x,y+.017,z,.236,.03,.17).rotation.y=.16*i;
  }
  candle(side*6.43,.714,-1.21);
  furnish(flat,houseplant,side*6.46,.636,-4.405,side,[.89,.89,.89]);

  b(rug,side*5.71,.03,-2.66,3.14,.03,3.73);

  b(wall,head,.85,-2.66,.17,1.7,4.25);
  for(let i=0;i<9;i++) b(panel,head-side*.12,.93,-3.98+i*.33,.16,1.29,.322,.07);
  b(light,head-side*.09,1.71,-2.66,.035,.024,4.23);
  b(wood,center,.24,-2.66,2.27,.36,2.19,.08);
  b(porcelain,center,.49,-2.66,2.22,.29,2.12,.11);
  b(duvet,center-side*.25,.62,-2.66,1.72,.19,2.18,.094);
  bedspread(duvet,center-side*.27,-2.66,1.8,2.72,.754,.41,side);
  bedspread(throwCloth,center-side*.75,-2.66,.59,2.78,.817,.47,side);
  for(let i=0;i<16;i++) b(wall,head-side*.05,2.36,-4.58+i*.255,.09,1.27,.246);
  for(const offset of [-1,1]) {
    const pz=-2.66+offset*1.57;
    nightstand(side,pz);
    cushion(flax,center+side*.86,1.01,-2.66+offset*.521,-side*1.57,.993,.68,.025*offset);
  }
  for(const offset of [-1,1]) {
    b(linen,center+side*.77,.79,-2.66+offset*.5,.5,.29,.93,.138).rotation.z=.23*side;
    const first=flat.children.length;
    lamp(center+side*.58,.636,-2.66+offset*1.57);
    for(const piece of flat.children.slice(first)){
      if(!lampFinishes.has(piece.material)){
        const clone=piece.material.clone();
        clone.name='bedside lamp';
        lampFinishes.set(piece.material,clone);
      }
      piece.material=lampFinishes.get(piece.material);
    }
    solid(center+side*.58,-2.66+offset*1.57,.62,.66);
  }
  solid(center,-2.66,2.3,2.25);
  for(const offset of [-1,1]) {
    cushion(accent,center+side*.417,.951,-2.66+offset*.405,-side*1.57,.72,.478,.04*offset);
  }
  art(head-side*.115,2.22,-2.66,1.56,.89,-side*Math.PI/2);
  flat.children.at(-1).material.name=`bed/${side}/art`;
  b(oakWall,side*2.33,1.5,-2.75,.55,2.98,3.77);
  for(let j=0;j<6;j++) {
    b(wood,side*2.62,1.5,-4.32+j*.629,.06,2.95,.62);
    b(brass,side*2.66,1.39,-4.32+j*.629,.03,1.34,.016);
  }
  solid(side*2.33,-2.75,.58,3.77);
}
zoneStart=flat.children.length;
bedroom(-1);
markZone('westBed');
bedroom(1);
markZone('eastBed');
// Bath with an open curved porcelain shell and a separate shower.
b(bathStone,-1.8,1.49,-2.68,.12,2.96,4.55);
b(bathStone,1.86,1.49,-2.68,.12,2.96,4.55);
b(wood,-1.4,.53,-2.09,.72,.59,2.34);
b(marble,-1.39,.852,-2.09,.79,.096,2.4,.026);
solid(-1.4,-2.09,.79,2.4);
for(const z of [-1.52,-2.66]) {
  const sinkProfile=[[0,0],[.21,0],[.23,.13],[.21,.13],[.18,.034],[0,.034]];
  const sink=part(flat,new T.LatheGeometry(sinkProfile.map(p=>new T.Vector2(...p)),42),porcelain,-1.33,.9,z);
  sink.scale.z=1.56;
  drum(brass,-1.64,1.06,z,.02,.35);
  line(brass,[-1.64,1.23,z],[-1.42,1.23,z],.02);
  ball(light,-1.71,1.81,z,.049,.63,.5);
  ball(mirror,-1.684,1.81,z,.052,.593,.469);
}
const profile = [[0,0],[.38,0],[.43,.07],[.52,.58],[.51,.61],[.46,.61],[.37,.18],[.33,.14],[0,.14]];
const tub = part(flat,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),porcelain,0,.03,-4.04);
tub.scale.x=2.02;

solid(0,-4.04,2.12,1.04);
drum(brass,1.09,.49,-4,.03,.94);
line(brass,[1.09,.96,-4],[.83,.96,-4],.03);
b(glass,.95,1.29,-2.71,.02,2.56,1.56);
b(brass,.95,1.29,-1.93,.03,2.56,.03);
solid(.95,-2.71,.03,1.56);
drum(brass,1.43,2.67,-2.43,.018,.56);
drum(brass,1.43,2.38,-2.43,.215,.035);
furnish(flat,houseplant,-1.42,.014,-4.08,1.4,[3.5,4.3,3.5]);
const water=mat(0x77bfba,null,.08,.14);
drum(water,0,.499,-4.04,.44,.009).scale.x=2.02;
for(let i=0;i<7;i++) b(wood,-.51+i*.042,.656,-4.04,.037,.023,1.066,.006);
for(const z of [-4.47,-3.61]) b(wood,-.384,.641,z,.296,.016,.048);
candle(-.4,.668,-3.79);
candle(-.46,.668,-3.94);
for(let i=0;i<3;i++) {
  const x=-.39+(i===2?0:i?.062:-.062),y=i===2?.823:.727;
  drum(flax,x,y,-4.251,.059,.264).rotation.x=Math.PI/2;
  for(const r of [.022,.042]) part(flat,new T.TorusGeometry(r,.0024,6,24),linen,x,y,-4.118);
}
drum(brass,1.09,.039,-4,.099,.049);
drum(brass,.839,.917,-4,.031,.085);
line(brass,[1.09,.81,-4],[1.09,.81,-3.89],.031);
drum(brass,1.09,.858,-3.89,.012,.12);
b(marble,1.635,1.012,-2.95,.311,.05,.744,.018);
for(let i=0;i<3;i++) {
  const z=-3.14+i*.191;
  drum(i===1?ivory:enamel,1.606,1.15,z,.062,.226);
  drum(brass,1.606,1.287,z,.027,.048);
  b(brass,1.577,1.313,z,.088,.013,.018);
}
b(steel,1.492,.016,-2.46,.082,.005,.89);
for(let i=0;i<16;i++) b(black,1.492,.02,-2.84+i*.05,.054,.005,.007);
for(let j=0;j<3;j++) {
  drum(j===0?black:stone,-1.32,1.002+j*.015,-2.21+j*.119,.045,.196+.03*j);
  drum(brass,-1.32,1.115+j*.03,-2.21+j*.119,.031,.04);
}
for(let j=0;j<3;j++) {
  const z=-3.06+j*.15;
  b(wood,1.765,1.34,z,.08,.47,.13,.017);
  drum(brass,1.696,1.35,z,.04,.089).rotation.z=Math.PI/2;
}
line(brass,[1.71,1.42,-1.05],[1.71,1.42,-1.79],.019);
b(linen,1.68,1.05,-1.43,.066,.79,.5,.031);
for(const y of [.726,.765]) b(wood,1.643,y,-1.43,.008,.013,.49);
drum(brass,0,.17,-4.04,.052,.009);
b(light,-1.41,.244,-2.08,.44,.025,2.2);
markZone('bath');
// Balcony
for (const x of [-5.65,4.75]) {
  furnish(flat,terraceSofa,x,.016,6.2,0,[1.12,1.1,1.06]);
  solid(x,6.13,2.08,.93);
}
for (const x of [-7.06,6.83]) {
  planter(x,6.31,1.63,x);
  solid(x,6.31,.65,.65);
}
for(const x of [-6.6,6.6]) {
  b(wood,x,1.5,5.19,1.52,3,.22);
  for(let i=-7;i<=7;i++) b(wood,x+i*.096,1.5,5.32,.048,3,.1);
}
markZone('balcony');
for(const x of [-1.86,1.86]) b(light,x,2.76,-2.63,.019,.019,4.41);
unwrap(flat);
flat.remove(...replaced);
fitJoinery(flat,mediaFront,{Clay:clay,Ink:ink,Sand:sand},books);
// Split only after the lightmap UVs have been assigned.
const parts=new Map();
for(const m of [...flat.children]){
  let zone=zones.get(m);
  if(m.name && m.geometry?.boundingBox){
    const bounds=m.geometry.boundingBox;
    if(/Distribution|^Linteau(?!_terrasse)|Huisserie|Chambranle|Filet_|Traverse|Sous-face|^Seuil(?!_terrasse)/.test(m.name)){
      if(bounds.max.x < -5) zone='westDoor';
      if(bounds.min.x > 2.25) zone='eastDoor';
    }
    if(m.name==='Chape'||m.name==='Plafond'||m.name.includes('plafond_Chambre')||
      (m.name.includes('parquet') && bounds.max.x>2)) zone='slab';
  }
  if(!zone) continue;
  if(!parts.has(zone)) parts.set(zone,new T.Group());
  parts.get(zone).add(m);
}
batch(flat,true);
for(const [zone,group] of parts){
  batch(group,true);
  for(const m of [...group.children]){
    m.userData.zone=zone;
    flat.add(m);
  }
}
await lightApartment(flat,surface);
// Upholstery accents are attached after unwrapping so they cannot move the
// Cycles charts. A folded flax throw follows the armrest and drops past it.
const accents=new T.Group();
// One double-sided mesh for the entire bouquet, with gradients baked into
// the blades and petals. The pendant contributes a soft amber fill.
const petals=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.68});
petals.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    'outgoingLight+=diffuseColor.rgb*vec3(.34,.25,.17);\n#include <opaque_fragment>');
};
const flowers=new T.Mesh(tulips.getObjectByName('Tulips').geometry,petals);
flowers.position.set(-2.66,.824,2.48);
flowers.castShadow=flowers.receiveShadow=true;
flat.add(flowers);
// The landing supplies the animated leaf while the shared doorway is open.
export const closedDoor=new T.Group();
const entranceOak=await finish('walnut',0xd7ab82,1,1,.63);
box(closedDoor,entranceOak,-7.301,1.249,2.55,.078,2.476,1.297);
for(const s of [-1,1]){
  box(closedDoor,brass,-7.257,1.25,2.55+s*.512,.012,2.47,.016);
  box(accents,wood,-7.29,1.264,2.55+s*.694,.132,2.528,.084);
}
box(accents,wood,-7.29,2.52,2.55,.132,.084,1.472);
box(closedDoor,brass,-7.232,1.08,3.055,.063,.19,.081);
box(closedDoor,brass,-7.164,1.08,2.964,.051,.042,.236,.012);
box(closedDoor,black,-7.255,1.58,2.55,.016,.056,.056);
batch(closedDoor,true);
flat.add(closedDoor);
const knit=await finish('flax',0xd9b088,1.4,3.4,.92);
knit.side=T.DoubleSide;
knit.vertexColors=true;
const fold=new T.PlaneGeometry(1,1,42,58);
const throwProfile=new T.CatmullRomCurve3([
  [3.37,.502],[3.66,.51],[3.76,.558],[3.8,.761],[3.85,.8],
  [3.99,.798],[4.04,.737],[4.064,.48],[4.09,.244]
].map(([z,y])=>new T.Vector3(0,y,z)));
const tint=[];
for(let i=0;i<fold.attributes.position.count;i++){
  const u=fold.attributes.uv.getX(i),v=1-fold.attributes.uv.getY(i);
  const p=throwProfile.getPointAt(v);
  const wave=Math.sin(24*u+2*v)+.38*Math.sin(53*u-v*3);
  const hanging=T.MathUtils.smoothstep(v,.52,.76);
  p.y+=.011+.013*wave*(1-hanging)+.022*Math.sin(u*9)*v*v*v;
  p.z+=(.023+.018*wave)*hanging;
  fold.attributes.position.setXYZ(i,-4.69+.58*u+.028*Math.sin(v*5),p.y,p.z);
  const stripe=(v>.825 && v<.875)||(v>.9 && v<.924);
  const k=(stripe?.27:.94)+wave*.05;
  tint.push(k,k,k);
}
fold.setAttribute('color',new T.Float32BufferAttribute(tint,3));
fold.computeVertexNormals();
accents.add(new T.Mesh(fold,knit));
const seam=mat(0x4c637e,null,.92);
for(const z of [1.54,2.45,3.36]){
  const arc=[];
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24;
    const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.32);
    arc.push(new T.Vector3(-4.4+.503*rounded(Math.cos(t)),.387,z+.457*rounded(Math.sin(t))));
  }
  accents.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arc,true),64,.006,5,true),seam));
}
batch(accents,true);
flat.add(accents);
// Soft grounding beneath the movable pieces on top of the rug and stone.
const contacts=new T.Group();
// The table surface is at .044 + 1.2 * .36743 m. Keep the shadows
// just above the top, inside the same transparent batch as the rug.
shadow(contacts,-2.66,2.48,.377,.36,.486);
shadow(contacts,-3.11,2.22,.64,.47,.486,.26);
shadow(contacts,-1.34,.07,.37,.346,.627);
shadow(contacts,-1.67,.06,.234,.224,.627);
shadow(contacts,0,-4.04,2.72,1.49,.016);
shadow(contacts,-2.86,2.4,2.29,2.08,.047);
shadow(contacts,-4.46,2.45,1.88,4.22,.047);
for(const z of [1.58,3.18]) shadow(contacts,-1.28,z,1.42,1.36,.047);
const kitchenContacts=new T.Group();
kitchenContacts.userData.zone='kitchen';
flat.add(kitchenContacts);
for(const z of [1.61,2.51,3.41]) {
  shadow(kitchenContacts,3.27,z,1.18,1.15,.016);
  for(const x of [-.21,.21]) for(const dz of [-.205,.205])
    shadow(kitchenContacts,3.27+x,z+dz,.19,.17,.017);
}
for(const side of [-1,1]) {
  const target=side<0?contacts:new T.Group();
  if(side>0){ target.userData.zone='eastBed';flat.add(target); }
  // Keep the woven border and valance in the same visibility zone as the bed.
  for(const edge of [-1,1]){
    for(const inset of [.065,.09]){
      box(target,linen,side*5.71,.046,-2.66+edge*(1.865-inset),3.14-2*inset,.002,.009);
      box(target,linen,side*(5.71+edge*(1.57-inset)),.046,-2.66,.009,.002,3.73-2*inset);
    }
    box(target,brass,side*6.03,.166,-2.66+edge*1.096,2.23,.014,.009);
  }
  box(target,brass,side*4.893,.166,-2.66,.008,.014,2.19);
  if(side>0)batch(target);
  shadow(target,side*6.03,-2.66,3.57,3.89,.047);
  for(const z of [-4.23,-1.09]) shadow(target,side*6.61,z,1.16,1.06,.047);
}
batch(contacts);
contacts.children[0].material=contacts.children[0].material.clone();
contacts.children[0].material.opacity=.68;
flat.add(contacts);

const halo=canvasMap(128,(ctx,s)=>{
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'#ffedb7ea');
  gradient.addColorStop(.12,'#ffc86584');
  gradient.addColorStop(.35,'#ff942831');
  gradient.addColorStop(1,'#ff8a1200');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,s,s);
});
function glow(x,y,z,width,height,intensity) {
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map:halo,blending:T.AdditiveBlending,depthWrite:false,opacity:intensity
  }));
  sprite.position.set(x,y,z);
  sprite.scale.set(width,height,1);
  if(x>6) sprite.userData.zone='eastBed';
  if(x===4.27) sprite.userData.zone='kitchen';
  flat.add(sprite);
}
for(let j=0;j<13;j++) {
  const a=j*2.4, reach=.46+.34*Math.sin(j*13);
  glow(-2.88+reach*Math.cos(a),2.33+.21*Math.sin(j*5),2.42+reach*Math.sin(a),.62,.62,.19);
}
for(const side of [-1,1]) {
  for(const z of [-4.23,-1.09]) glow(6.61*side,1.11,z,1.56,1.38,.36);
}
for(const z of [1.61,2.51,3.41]) glow(4.27,2.205,z,1.04,.86,.23);
glow(-.4,.788,-3.79,.24,.33,.66);
glow(-.46,.788,-3.94,.23,.31,.63);
glow(-6.08,1.45,1.08,1.52,1.1,.65);
glow(-2.9,.28,.26,3.87,.27,.4);
