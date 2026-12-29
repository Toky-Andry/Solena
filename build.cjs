const fs = require('node:fs');
const esbuild = require('esbuild');
const read = path => fs.readFileSync(path,'utf8');
const images = {};
for (const file of fs.readdirSync('assets').filter(name=>name!=='marina.webp' && /^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(name))) {
  images['assets/'+file] = 'data:image/webp;base64,'+fs.readFileSync('assets/'+file,'base64');
}
const script = esbuild.buildSync({
  stdin:{contents:"import {mountVisit} from './app.js';mountVisit(document.querySelector('main'));",resolveDir:process.cwd()},format:'esm',bundle:true,minify:true,write:false
}).outputFiles[0].text;
// Render exactly the same React controls for the offline file, without shipping Next.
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
const page = read('offline-template.html')
  .replace('</head>',()=>'<link rel="icon" href="data:image/svg+xml;base64,'+fs.readFileSync('app/icon.svg','base64')+'"></head>')
  .replace('<!--visit-->',()=>markup.exports.replace('/assets/arrival.jpg',()=>
    'data:image/jpeg;base64,'+fs.readFileSync('assets/arrival.jpg','base64')))
  .replace('<link rel="stylesheet" href="style.css">', '<style>'+read('style.css')+'</style>')

  .replace('<script type="module" src="app.js"></script>', () =>
    '<script>window.embedded='+JSON.stringify(images)+';</script><script type=module>'+script.replaceAll('</script','<\\/script')+'</script>');
fs.writeFileSync('ClickHouse.html',page);
