import * as T from 'three';
import {unwrap,lightApartment} from './lighting.js';
import {curtain,cushion,bedspread} from './textiles.js';
import {onyx,elm,denim,painting,carpet,surface,flat,box,oval,tube,part,rod,mat,plain,wood,oak,stone,marble,brass,black,linen,light,glass,fabric,plant,tile,batch,illuminate,canvasMap} from './model.js';

import {model,finish,furnish} from './library.js';

const [armchair,coffeeTable,terraceSofa,houseplant,flax,islandStone]=await Promise.all([
  model('modern_arm_chair_01'),model('modern_coffee_table_02'),
  model('sofa_02'),model('potted_plant_04'),
  finish('flax',0xfff8ed,2,2),finish('calacatta',0xfff9f1,1,1,.65)
]);

const b = (...args)=>box(flat,...args);
const ball = (...args)=>oval(flat,...args);
const drum = (...args)=>tube(flat,...args);
const line = (...args)=>rod(flat,...args);

const ivory = mat(0xf6e9d8);
const slate = mat(0xc6ddff,tile(denim,2,2));
const rust = mat(0xc16c3d,fabric);
const velvet = mat(0xffffff,tile(denim,2,2));
const oakWall = mat(0xf7dfca,tile(elm,2,1));
const grout = mat(0xa39687);
const porcelain = mat(0xfffafa,null,.18);
const mirror = mat(0x93abba,null,.08,.25);
const white = plain(0xfff8e0);
const floor = mat(0xfff8ed,onyx,.18);
const rug = mat(0xfff9f2,carpet,.95);
const bathStone = mat(0xfff8f3,tile(onyx,1.5,1),.24);

export const obstacles = [];
function solid(x,z,w,d) {
  obstacles.push([x-w/2,x+w/2,z-d/2,z+d/2]);
}
function wall(m,x,z,w,d) {
  b(m,x,1.5,z,w,3,d);
  solid(x,z,w,d);
}
function doorway(x) {
  for(const side of [-1,1]) b(wood,x+side*.72,1.26,-.27,.065,2.52,.23);
  b(wood,x,2.52,-.27,1.51,.075,.23);
  b(ivory,x,2.775,-.27,1.5,.45,.18);
}
function windowFrame(x,z,w,side=false) {
  const count = Math.ceil(w/1.7);
  for(let i=0;i<=count;i++) {
    const v = w*(i/count-.5);
    b(black,x+(side?0:v),1.48,z+(side?v:0),.055,2.96,.055);
  }
  for(const y of [.055,2.92]) b(black,x,y,z,side?.08:w,.09,side?w:.08);
}
function cove(x,z,w,d) {
  b(ivory,x,2.965,z,w,.06,d);
  for (const side of [-1,1]) {
    b(light,x,2.935,z+side*d/2,w,.025,.042);
    b(light,x+side*w/2,2.935,z,.042,.025,d);
    for(let i=-1;i<=1;i++) {
      const px=x+w*i*.34, pz=z+side*d*.4;
      drum(black,px,2.922,pz,.06,.028);
      drum(white,px,2.905,pz,.047,.009);
    }
  }
}
b(grout,0,.003,0,14.8,.006,10);
for(let i=0;i<10;i++) for(let j=0;j<7;j++) {
  const piece = b(floor,-6.66+i*1.48,.008,-5+(j+.5)*10/7,1.477,.009,10/7-.003);
  if((i+j)%2) piece.rotation.y = Math.PI;
}
b(ivory,0,2.99,0,15,.04,10);
b(mat(0xe5c9ac,tile(oak,8,1)),0,2.96,6.25,15,.065,2.5);
for(let j=0;j<8;j++) b(black,0,2.92,5.05+j*.33,15,.015,.015);
for(let j=-6;j<=6;j+=2) drum(light,j,2.91,6.2,.063,.024);
cove(-2.94,2.35,7.9,4.5);
cove(4.54,2.35,5,4.5);
cove(-4.65,-2.6,4.9,4);
cove(0,-2.6,3.4,4);
cove(4.7,-2.6,4.85,4);
for(const [x,z] of [[-2.95,2.18],[4.7,2.45],[0,-2.7],[-4.55,-2.6],[4.65,-2.7]]) illuminate(x,2.15,z,1.25);
wall(stone,-7.41,0,.16,10);
wall(stone,7.41,0,.16,10);
wall(oakWall,-1.93,-2.66,.16,4.75);
wall(oakWall,2,-2.66,.16,4.75);
for(const [left,right] of [[-7.4,-6.55],[-5.05,-.75],[.75,2.5],[4,7.4]]) {
  wall(left===-5.05?oakWall:stone,(left+right)/2,-.27,right-left,.18);
}
for(const x of [-5.8,0,3.25]) doorway(x);
for(const [x,w] of [[-6.8,1.2],[6.7,1.4]]) {
  wall(wood,x,5,w,.13);
}
windowFrame(-4.09,-5,3.1);
windowFrame(0,-5,2.52);
windowFrame(4.35,-5,3.1);
for(const [x,w] of [[-6.52,1.77],[-2.24,.61],[-1.58,.65],[1.73,.94],[2.5,.6],[6.65,1.5]]) {
  wall(bathStone,x,-5,w,.16);
}
for(const x of [-7.1,-2.65,2.25,5.34]) curtain(x,-4.78);
for(const x of [-7.22,-6.7,6.23,6.77]) curtain(x,4.85);
for(const x of [-6.4,1.52,6.22]) {
  b(black,x,1.5,5,.09,3,.18);
  solid(x,5,.09,.18);
}
for (const x of [-6.86,6.86]) {
  b(glass,x,1.45,5,.86,2.9,.025);
  solid(x,5,.86,.025);
}
b(black,0,2.8,5,14.8,.15,.22);
b(wood,0,2.91,5.06,14.8,.11,.26);
for(const x of [-5.78,.93]) {
  b(glass,x,1.38,5,1.16,2.75,.01);
  solid(x,5,1.16,.04);
  for(const side of [-1,1]) b(black,x+side*.58,1.38,5,.064,2.75,.087);
}
for(let i=0;i<3;i++) b(black,0,.023,4.93+.072*i,14.8,.018,.024);
b(wood,0,2.85,5.43,14.8,.15,.75);
b(light,0,2.768,5.7,14.7,.01,.026);
b(brass,0,.016,5,14.8,.012,.14);
function vase(x,y,z,s,m=stone) {
  ball(m,x,y+.155*s,z,.135*s,.16*s,.135*s);
  drum(m,x,y+.3*s,z,.082*s,.12*s,.07*s);
  drum(black,x,y+.362*s,z,.058*s,.006);
}
function art(x,y,z,w,h,angle=0) {
  const image=angle<0?carpet:painting;
  b(brass,x,y,z,w,.01+h,.047).rotation.y=angle;
  b(mat(0xffffff,image),x+.03*Math.sin(angle),y,z+.03*Math.cos(angle),w-.055,h-.055,.018).rotation.y=angle;
}
function lamp(x,y,z) {
  drum(brass,x,y+.018,z,.14,.036);
  drum(brass,x,y+.24,z,.014,.48);
  drum(light,x,y+.475,z,.19,.25,.14);
  drum(brass,x,y+.605,z,.146,.012);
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

vase(-1.34,.63,.07,1.28,black);
vase(-1.67,.63,.06,.72);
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
b(wood,-2.9,.48,.293,3.84,.215,.038,.014);
for(let j=0;j<3;j++) b(black,-3.84+j*.96,.48,.316,.009,.202,.008);
for(let i=0;i<3;i++) b(i===1?brass:linen,-4.27,.65+i*.045,.025,.43,.04,.22).rotation.y=.1*i;
drum(black,-6.51,.046,1.08,.235,.074);
drum(brass,-6.51,.84,1.08,.022,1.62);
line(brass,[-6.51,1.64,1.08],[-6.08,1.74,1.08],.015);
drum(brass,-6.08,1.64,1.08,.249,.235,.094);
drum(white,-6.08,1.52,1.08,.24,.013);
solid(-6.51,1.08,.46,.46);
art(-7.27,1.56,2.18,1.65,1.96,Math.PI/2);
plant(flat,-6.86,0,3.99,1.34);
solid(-6.86,3.99,.48,.48);


furnish(flat,coffeeTable,-2.86,.044,2.4,0,[1.16,1.2,1.16]);
solid(-2.86,2.4,1.41,1.41);
vase(-2.66,.49,2.48,.96,0x7e472b);
b(black,-3.11,.52,2.22,.4,.06,.27).rotation.y=.26;
b(linen,-3.11,.563,2.22,.37,.04,.28).rotation.y=.12;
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
for(const z of [1.58,3.18]) {
  furnish(flat,armchair,-1.28,.044,z,-Math.PI/2+(z<2?.12:-.12),[1,.95,.94]);
  solid(-1.22,z,1.02,.93);
}
line(brass,[-2.88,2.94,2.42],[-2.88,2.31,2.42],.018);
for(let j=0;j<13;j++) {
  const a = j*2.4, reach=.46+.34*Math.sin(j*13);
  const end = [-2.88+reach*Math.cos(a),2.33+.21*Math.sin(j*5),2.42+reach*Math.sin(a)];
  line(brass,[-2.88,2.31,2.42],end,.017);
  ball(white,...end,.071);
  ball(brass,end[0],end[1]+.068,end[2],.033,.02,.033);
  if(j%2===0) {
    const tip=[end[0]+.17*Math.sin(a),end[1]-.18,end[2]+.14*Math.cos(a)];
    line(brass,end,tip,.009);
    ball(white,...tip,.056);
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
for(const z of [1.61,2.51,3.41]) {
  part(flat,new T.TorusGeometry(.169,.014,8,28),brass,3.27,.291,z).rotation.x=Math.PI/2;
  line(brass,[3.27,.291,z],[3.1,.291,z],.012);
  b(wood,3.03,.87,z,.068,.275,.425,.031).rotation.z=.12;
}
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
  drum(brass,3.27,.39,z,.047,.69);

  drum(black,3.27,.055,z,.26,.04);
  drum(linen,3.27,.755,z,.26,.11);
  solid(3.27,z,.5,.5);
  drum(black,4.27,2.64,z,.012,.59);
  drum(brass,4.27,2.24,z,.24,.26,.06);
  drum(light,4.27,2.105,z,.22,.012);
}
furnish(flat,houseplant,6.38,.99,3.66,0,[1.37,1.37,1.37]);
furnish(flat,houseplant,4.26,1.03,1.37,1.8,[1.48,1.48,1.48]);


// Both bedrooms have their own entrance and a clear aisle at the foot of the bed.
function bedroom(side) {
  const head=side*7.23;
  const center=side*6.03;
  const duvet=side===1 ? slate : flax;
  // A pair of different bedside arrangements.
  for(let i=0;i<2;i++) {
    const x=side*6.43,z=-1.22+.02*i,y=.637+i*.039;
    for(const dy of [0,.034]) b(i?enamel:rust,x,y+dy,z,.24,.005,.174).rotation.y=.16*i;
    b(ivory,x,y+.017,z,.236,.03,.17).rotation.y=.16*i;
  }
  candle(side*6.43,.714,-1.21);
  furnish(flat,houseplant,side*6.46,.636,-4.405,side,[.89,.89,.89]);
  for(const z of [-4.23,-1.09]) {
    b(black,side*6.296,.407,z,.006,.009,.57);
    b(brass,side*6.286,.26,z,.022,.016,.245);
  }
  b(rug,side*5.71,.03,-2.66,3.14,.03,3.73);

  b(wood,head,.85,-2.66,.17,1.7,4.25);
  for(let i=0;i<9;i++) b(side===1?velvet:linen,head-side*.12,.93,-3.98+i*.33,.16,1.29,.322,.07);
  b(light,head-side*.09,1.71,-2.66,.035,.024,4.23);
  b(wood,center,.24,-2.66,2.27,.36,2.19,.08);
  b(porcelain,center,.49,-2.66,2.22,.29,2.12,.11);
  b(duvet,center-side*.25,.62,-2.66,1.72,.19,2.18,.094);
  bedspread(duvet,center-side*.27,-2.66,1.8,2.72,.754,.41,side);
  bedspread(side===1?flax:rust,center-side*.75,-2.66,.59,2.78,.817,.47,side);
  for(let i=0;i<16;i++) b(wood,head-side*.05,2.36,-4.58+i*.255,.09,1.27,.246);
  for(const offset of [-1,1]) {
    const pz=-2.66+offset*1.57;
    b(black,center+side*.58,.36,pz,.63,.014,.61);
    b(brass,center+side*.26,.45,pz,.032,.026,.27);
    b(marble,center+side*.58,.615,pz,.65,.04,.685,.018);
    cushion(flax,center+side*.86,1.01,-2.66+offset*.521,-side*1.57,.993,.68,.025*offset);
  }
  for(const offset of [-1,1]) {
    b(linen,center+side*.77,.79,-2.66+offset*.5,.5,.29,.93,.138).rotation.z=.23*side;
    b(wood,center+side*.58,.32,-2.66+offset*1.57,.62,.57,.66,.045);
    lamp(center+side*.58,.607,-2.66+offset*1.57);
    solid(center+side*.58,-2.66+offset*1.57,.62,.66);
  }
  solid(center,-2.66,2.3,2.25);
  for(const offset of [-1,1]) {
    cushion(side===1?rust:velvet,center+side*.417,.951,-2.66+offset*.405,-side*1.57,.72,.478,.04*offset);
  }
  art(head-side*.115,2.22,-2.66,1.56,.89,-side*Math.PI/2);
  b(oakWall,side*2.33,1.5,-2.75,.55,2.98,3.77);
  for(let j=0;j<6;j++) {
    b(wood,side*2.62,1.5,-4.32+j*.629,.06,2.95,.62);
    b(brass,side*2.66,1.39,-4.32+j*.629,.03,1.34,.016);
  }
  solid(side*2.33,-2.75,.58,3.77);
}
bedroom(-1);
bedroom(1);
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
// Balcony
for (const x of [-5.65,4.75]) {
  furnish(flat,terraceSofa,x,.016,6.2,0,[1.12,1.1,1.06]);
  solid(x,6.13,2.08,.93);
}
for (const x of [-7.06,6.83]) {
  plant(flat,x,0,6.31,1.32);
  solid(x,6.31,.65,.65);
}
for(const x of [-6.6,6.6]) {
  b(wood,x,1.5,5.19,1.52,3,.22);
  for(let i=-7;i<=7;i++) b(wood,x+i*.096,1.5,5.32,.048,3,.1);
}
for(const x of [-1.86,1.86]) b(light,x,2.76,-2.63,.019,.019,4.41);
unwrap(flat);
batch(flat,true);
await lightApartment(flat,surface);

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
  flat.add(sprite);
}
for(let j=0;j<13;j++) {
  const a=j*2.4, reach=.46+.34*Math.sin(j*13);
  glow(-2.88+reach*Math.cos(a),2.33+.21*Math.sin(j*5),2.42+reach*Math.sin(a),.67,.67,.39);
}
for(const side of [-1,1]) {
  for(const z of [-4.23,-1.09]) glow(6.61*side,1.11,z,1.56,1.38,.61);
}
for(const z of [1.61,2.51,3.41]) glow(4.27,2.083,z,.96,.48,.85);
glow(-.4,.788,-3.79,.24,.33,.66);
glow(-.46,.788,-3.94,.23,.31,.63);
glow(-6.08,1.45,1.08,1.52,1.1,.65);
glow(-2.9,.28,.26,3.87,.27,.4);
