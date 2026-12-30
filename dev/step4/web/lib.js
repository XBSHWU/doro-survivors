const { chromium, devices } = require('playwright'); const fs=require('fs'),path=require('path');
const ROOT='/home/user/doro-survivors',T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
// Serve the project through request interception; expose the game object for tests only
exports.open=async(b,opts={},root=ROOT)=>{const c=await b.newContext(opts);const p=await c.newPage();p.errs=[];
 p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/ERR_FAILED/.test(m.text())&&p.errs.push(m.text()));
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='game.test')return r.abort();const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!fs.existsSync(f))return r.fulfill({status:404,body:''});let body=fs.readFileSync(f);if(f.endsWith('main.js'))body+='\n;window.__game=game;window.__save=save;';r.fulfill({body,contentType:T[path.extname(f)]||'application/octet-stream'})});
 await p.goto('http://game.test/');await p.waitForTimeout(400);return p;};
exports.launch=()=>chromium.launch();exports.devices=devices;
