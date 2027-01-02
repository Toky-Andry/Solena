const fs = require('node:fs');
const esbuild = require('esbuild');
const read = path => fs.readFileSync(path,'utf8');
const portfolio=process.argv.includes('--portfolio');
const unused=new Set(['marina.webp','grassnormal.webp','grassrough.webp']);
const files=fs.readdirSync('assets')
  .filter(name=>!unused.has(name) && /^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(name))
  .map(name=>'assets/'+name);
const script = esbuild.buildSync({
  stdin:{contents:"import {mountVisit} from './app.js';mountVisit(document.querySelector('main'));",resolveDir:process.cwd()},format:'esm',bundle:true,minify:true,write:false
}).outputFiles[0].text;
// Render the same React controls for both static targets, without shipping Next.
const ui = esbuild.buildSync({
  stdin:{contents:`
    import {renderToStaticMarkup} from 'react-dom/server';
    import Visit from './app/Visit';
    module.exports = renderToStaticMarkup(<Visit/>);
  `,loader:'tsx',resolveDir:process.cwd()},
  platform:'node',jsx:'automatic',packages:'external',external:['../app.js'],bundle:true,write:false
}).outputFiles[0].text;
const markup={};
new Function('require','module',ui)(require,markup);
const template=read('offline-template.html')
  .replace('</head>',()=>'<link rel="icon" href="data:image/svg+xml;base64,'+fs.readFileSync('app/icon.svg','base64')+'"></head>');
if(portfolio){
  buildPortfolio().catch(error=>{console.error(error);process.exitCode=1});
  return;
}
async function buildPortfolio(){
  const mobile=require('./architecture/mobile-assets.cjs');
  const dir='dist-portfolio';
  const html=template.replace('<html lang="fr">','<html lang="fr" data-portfolio="true">')
    .replace('</head>','<meta name="description" content="Visite 3D de ClickHouse Résidences, des jardins au penthouse.">'+
      '<link rel="preload" as="image" href="assets/arrival.jpg" fetchpriority="high">'+
      '<script>('+selectAssets.toString()+')(__PHONE_FILES__)</script></head>')
    .replace('<!--visit-->',()=>markup.exports.replaceAll('/assets/arrival.jpg','assets/arrival.jpg'));
  const entries=new Map([['index.html',html],['style.css',read('style.css')],['app.js',script]]);
  // Only request one variant of each asset. A landscape phone gets the
  // same selection as a portrait phone, including after a rotation.
  function selectAssets(phone){
    if('DecompressionStream' in window && (navigator.connection?.saveData ||
        matchMedia('(max-width: 600px), (pointer: coarse) and (max-height: 600px)').matches))
      window.phoneFiles=phone;
    for(const name of ['olea','orchard','joinery','architecture','canopy']){
      const path='assets/'+name+'.glb';
      const link=document.createElement('link');
      link.rel='preload'; link.as='fetch'; link.crossOrigin='anonymous';
      link.href=window.phoneFiles?.[path]||path;
      document.head.appendChild(link);
    }
  }
  const variants=files.map(mobile.phonePath);
  entries.set('_headers','/assets/mobile/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  const expected=new Set([...files,...variants,'assets/arrival.jpg',...entries.keys()]);
  // Only the public site belongs here. Refuse stale files and symlinks.
  fs.mkdirSync(dir,{recursive:true});
  function checkFolder(sub=''){
    for(const item of fs.readdirSync(dir+'/'+sub,{withFileTypes:true})){
      const path=sub+item.name;
      if((path==='assets'||path==='assets/mobile')&&item.isDirectory())checkFolder(path+'/');
      else if(!item.isFile()||!expected.has(path))throw Error('Unexpected output: '+path);
    }
  }
  checkFolder();
  fs.mkdirSync(dir+'/assets/mobile',{recursive:true});
  const manifest=await mobile.build(dir,files);
  entries.set('index.html',html.replace('__PHONE_FILES__',()=>JSON.stringify(manifest)));
  files.push('assets/arrival.jpg');
  for(const [path,data] of entries)fs.writeFileSync(dir+'/'+path,data);
  for(const path of files)fs.copyFileSync(path,dir+'/'+path);
  const sizes=[...expected].map(path=>fs.statSync(dir+'/'+path).size);
  const largest=Math.max(...sizes),mib=1024*1024;
  if(expected.size>1000 || largest>25*mib)throw Error('Cloudflare Pages direct upload limits exceeded');
  console.log(dir,expected.size,'files,',(sizes.reduce((a,b)=>a+b)/mib).toFixed(2),'MiB, largest:',
    [...expected][sizes.indexOf(largest)],(largest/mib).toFixed(2),'MiB');
  return;
}
const images={};
for(const path of files){
  images[path]='data:'+(path.endsWith('.glb')?'model/gltf-binary':'image/webp')+';base64,'+fs.readFileSync(path,'base64');
}
const page=template
  .replace('<!--visit-->',()=>markup.exports.replaceAll('/assets/arrival.jpg',()=>
    'data:image/jpeg;base64,'+fs.readFileSync('assets/arrival.jpg','base64')))
  .replace('<link rel="stylesheet" href="style.css">', '<style>'+read('style.css')+'</style>')

  .replace('<script type="module" src="app.js"></script>', () =>
    '<script>window.embedded='+JSON.stringify(images)+';</script><script type=module>'+script.replaceAll('</script','<\\/script')+'</script>');
fs.writeFileSync('ClickHouse.html',page);
