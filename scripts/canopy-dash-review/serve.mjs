import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { openReviewStore } from './store.mjs';

const assets = new URL('../../dapp/canopy-dash/',import.meta.url);
const types={html:'text/html',css:'text/css',mjs:'text/javascript',webp:'image/webp',png:'image/png',svg:'image/svg+xml'};
const files=new Set(['index.html','game.mjs','badges.mjs','badges.css','rules.mjs','game.css','hero.webp','forest.webp','shield.webp','wordmark.webp','crest.webp','portrait.webp','dash-sprinter.webp','dash-starter.webp','dash-sprinter-medal.webp','dash-finisher.webp',
  ...['sui.svg','usdc.png','wbtc.png','victory.png','suitrump.png','xaum.png'].map(file=>'tokens/'+file)]);
export function reviewServer(store) {
  return http.createServer(async(req,res)=>{
    const origin='http://127.0.0.1:'+req.socket.localPort;
    res.setHeader('Cache-Control','no-store');
    if (req.headers.host!==new URL(origin).host) {res.writeHead(403).end();return;}
    const path=new URL(req.url,origin).pathname;
    if (path.startsWith('/api/')) {
      res.setHeader('Content-Type','application/json');
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){res.writeHead(403).end('{}');return;}
      let wallet=req.headers.cookie?.match(/(?:^|; )canopy_review=([a-f0-9-]{36})(?:;|$)/)?.[1];
      if(!wallet){wallet=randomUUID();res.setHeader('Set-Cookie','canopy_review='+wallet+'; HttpOnly; SameSite=Strict; Path=/');}
      try{
        let text='';for await(const part of req){text+=part;if(text.length>1024)throw Error('Request too large.');}
        const input=JSON.parse(text);
        let result;
        switch(path){
          case '/api/status':result=store.status(wallet);break;
          case '/api/buy':store.buy(wallet,input.cents);result=store.status(wallet);break;
          case '/api/start':result=store.start(wallet);break;
          case '/api/move':result=store.move(wallet,input.day,input.seq,input.direction);break;
          default:res.writeHead(404).end('{}');return;
        }
        res.end(JSON.stringify({...result,wallet}));
      }catch(e){res.writeHead(409).end(JSON.stringify({error:e.message}));}
      return;
    }
    if(req.method!=='GET'){res.writeHead(405).end();return;}
    if(path==='/'){res.writeHead(302,{Location:'/dapp/canopy-dash/'}).end();return;}
    if(!path.startsWith('/dapp/canopy-dash/')){res.writeHead(404).end();return;}
    const file=path.slice('/dapp/canopy-dash/'.length)||'index.html';
    if(!files.has(file)){res.writeHead(404).end();return;}
    try{
      let bytes=await readFile(new URL(file,assets));
      if(file==='index.html')bytes=bytes.toString().replace('<html lang="en">','<html lang="en" data-local-review>');
      res.setHeader('Content-Type',types[file.split('.').pop()]);res.end(bytes);
    }catch{res.writeHead(404).end();}
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||4173);
  const db=openReviewStore(process.env.CANOPY_REVIEW_DB||'canopy-review.sqlite');
  reviewServer(db).listen(port,'127.0.0.1',()=>console.log('Canopy Dash review: http://127.0.0.1:'+port));
}
