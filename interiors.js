import './apartment.js';
import * as T from 'three';
import {flat,canvasMap,box,brass,batch,tube,oval,light,black} from './model.js';

// Name, upholstery, bed linen, throw, timber tint, contrasting cushion.
const schemes=[
  ['Lin naturel',0xddcbb2,0xfffaf0,0x9c775f,0xffedd3,0x6b574e],
  ['Sauge',0x7c9781,0xf2ede0,0x436557,0xded8b9,0xc19963],
  ['Bleu de minuit',0x28425e,0xc5d6dd,0x233851,0xb8a297,0xdea850],
  ['Argile',0xbe694d,0xffecd4,0xa04c39,0xffd2a4,0x673e38],
  ['Brume',0xa9bbc1,0xf1f6f8,0x577180,0xb6bbc1,0x405561],
  ['Safran',0xd9a450,0xffffed,0x704939,0xf7d3a1,0xb2632c],
  ['Forêt',0x285344,0xdde2cf,0x52795b,0x978677,0xdcaa67],
  ['Pivoine',0xc08c91,0xf9ede4,0x8e4b59,0xe6c2ba,0x563746],
  ['Graphite',0x434144,0xe7e2db,0x38383c,0x97989b,0xb49771],
  ['Terre de Sienne',0xeacfb1,0xfff4df,0xc16841,0xfff3dd,0x344954],
  ['Émeraude',0x346760,0xe9efde,0x163b38,0xc4a57c,0xbf965a],
  ['Aubergine',0x663852,0xf6e1d5,0x45253e,0x9e7a77,0xda9676],
  ['Glacier',0x567ba0,0xe7f3fa,0x2c4b6b,0xc4bcaf,0x8ca7bf],
  ['Champagne',0xe2bb80,0xfff6e3,0x9e7245,0x947869,0x463634]
];
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function landscape(index){
  const [,panel,,runner,,accent]=schemes[index];
  return canvasMap(768,(ctx,n)=>{
    ctx.fillStyle='#f5e9d5';
    ctx.fillRect(0,0,n,n);
    if(index%3===1){
      for(let j=0;j<9;j++){
        ctx.strokeStyle=hex([accent,runner,panel][j%3]);
        ctx.lineWidth=n*.018;
        ctx.beginPath();
        ctx.ellipse(.5*n,.68*n,(.43-.04*j)*n,(.56-.045*j)*n,0,Math.PI,2*Math.PI);
        ctx.stroke();
      }
      ctx.fillStyle=hex(runner);
      ctx.fillRect(n*.06,n*.73,n*.88,n*.11);
      return;
    }
    if(index%3===2){
      for(let j=0;j<17;j++){
        ctx.fillStyle=hex([accent,panel,runner,0x212023][j%4]);
        ctx.globalAlpha=.68;
        ctx.beginPath();
        ctx.ellipse(n*(.2+.6*Math.sin(j*1.7+index)**2),n*(.28+.46*Math.cos(j*2)**2),
          n*.067,n*.218,j*2.4+index,0,Math.PI*2);
        ctx.fill();
      }
      return;
    }
    ctx.fillStyle=hex(accent);
    ctx.beginPath();
    ctx.ellipse(n*(.26+.04*index),n*.29,n*.074,n*.133,0,0,Math.PI*2);
    ctx.fill();
    for(let row=0;row<4;row++){
      ctx.fillStyle=hex([panel,runner,accent,0x292e30][row]);
      ctx.globalAlpha=.63+row*.09;
      ctx.beginPath();
      ctx.moveTo(0,n);
      for(let x=0;x<=n;x+=2){
        const a=index+row*4+x*.008;
        ctx.lineTo(x,n*(.46+.132*row+.106*Math.sin(a)+.024*Math.sin(3*a)+.005*Math.sin(a*42)));
      }
      ctx.lineTo(n,n);
      ctx.fill();
    }
  });
}
const art=new Map();
const items=flat.children.filter(m=>m.material?.name.startsWith('bed/'));
const originals=new Map();
for(const m of items) if(m.material.name.endsWith('/panel'))
  originals.set(m,m.geometry.attributes.position.array.slice());
const lamps=flat.children.filter(m=>m.material?.name==='bedside lamp');
const opaline=light.clone();
opaline.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 facing;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nfacing=normalMatrix*normal;');
  shader.fragmentShader='varying vec3 facing;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
    vec3 n=normalize(facing);
    outgoingLight*=.38+.64*abs(n.z)-.22*n.y;
    #include <opaque_fragment>`);
};
const pendants=new T.Group();
for(const x of [-6.61,6.61]) for(const z of [-4.23,-1.09]){
  tube(pendants,black,x,2.948,z,.08,.058);
  tube(pendants,black,x,2.137,z,.006,1.58);
  tube(pendants,brass,x,1.352,z,.047,.155);
  oval(pendants,opaline,x,1.122,z,.129,.174,.129);
  tube(pendants,brass,x,.948,z,.035,.024);
}
splitEast(pendants);
flat.add(pendants);
const trims=new T.Group();
for(const side of [-1,1]){
  for(const edge of [-1,1]){
    for(let j=0;j<4;j++)
      box(trims,brass,side*7.126,2.36,-2.66+edge*(1.05+.083*j),.022,1.21,.018);
  }
}
splitEast(trims);
flat.add(trims);
// Keep bedside accessories independent when the east bedroom becomes a stairwell.
function splitEast(group){
  const east=new T.Group();
  east.userData.zone='eastBed';
  for(const piece of [...group.children]) if(piece.position.x>0) east.add(piece);
  batch(group);batch(east);
  group.add(east);
}

export function selectInterior(level){
  trims.visible=level%2===0;
  pendants.visible=level%4===2 || level%4===3;
  for(const lamp of lamps) lamp.visible=!pendants.visible;
  for(const mesh of items){
    const [,side,role]=mesh.material.name.split('/');
    const index=(level-1+(side==='1'?5:0))%schemes.length;
    const [,panel,duvet,throwColor,wall,accent]=schemes[index];
    if(role==='art'){
      if(!art.has(index)) art.set(index,landscape(index));
      mesh.material.map=art.get(index);
      continue;
    }
    mesh.material.color.setHex({panel,duvet,throw:throwColor,wall,accent}[role]);
    if(role!=='panel') continue;
    const p=mesh.geometry.attributes.position,original=originals.get(mesh);
    for(let i=0;i<p.count;i++){
      const z=Math.abs(original[i*3+2]+2.66);
      const step=Math.round(z/.33);
      const drop=[0,.245*z*z,.145*(step%2),.24*(1.-z/1.5),.31*z][index%5];
      const y=original[i*3+1];
      p.setY(i,y-drop*Math.max(0,(y-.285)/1.29));
    }
    p.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  }
  return schemes[level-1][0];
}
