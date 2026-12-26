const fs = require('node:fs');
const esbuild = require('esbuild');
const read = path => fs.readFileSync(path,'utf8');
const images = {};
for (const file of fs.readdirSync('assets').filter(name=>/^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(name))) {
  images['assets/'+file] = 'data:image/webp;base64,'+fs.readFileSync('assets/'+file,'base64');
}
const script = esbuild.buildSync({
  entryPoints:['app.js'],format:'esm',bundle:true,minify:true,write:false
}).outputFiles[0].text;
const page = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', '<style>'+read('style.css')+'</style>')

  .replace('<script type="module" src="app.js"></script>', () =>
    '<script>window.embedded='+JSON.stringify(images)+';</script><script type=module>'+script.replaceAll('</script','<\\/script')+'</script>');
fs.writeFileSync('Solena.html',page);
