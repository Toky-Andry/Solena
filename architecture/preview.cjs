// Serve only the self-contained portfolio. Also exercise hosting under a
// repository path as on GitHub Pages (including relative GLB and cover URLs).
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve('dist-portfolio');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.bin':'application/octet-stream'};
if(!fs.existsSync(path.join(root,'index.html')))throw Error('Run npm run portfolio first.');
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const name=url.pathname.replace(/^\/(?:Solena\/)?/,'')||'index.html';
  const type=types[path.extname(name)];
  if(!type || !/^(assets\/(mobile\/)?)?[\w.-]+$/.test(name)){
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(root,name),(err,content)=>{
    if(err)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type,'Content-Length':content.length}).end(content);
  });
});
const port=Number(process.env.PORT||3015);
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
