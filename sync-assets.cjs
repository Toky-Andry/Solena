const fs = require('node:fs');
fs.mkdirSync('public/assets', {recursive:true});
for (const name of fs.readdirSync('assets')) {
  if (/\.(webp|glb|jpg)$/.test(name)) fs.copyFileSync('assets/'+name,'public/assets/'+name);
}
