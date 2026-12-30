// Clumsy bot (0.5 s reaction, 35% random), all characters and maps. args: jsdir secs meta out [endless]
import {appendFileSync} from 'fs';
globalThis.V=JSON.parse(process.env.V||'{"from":9,"a":0,"q":0,"b":0}');const PACE={};const [,,dir,secs,meta,out,endless]=process.argv;
const noc=()=>new Proxy({},{get:()=>()=>({addColorStop(){}})});
globalThis.window={innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener(){}};globalThis.document={addEventListener(){},createElement:()=>({getContext:noc})};globalThis.requestAnimationFrame=()=>1;
const {DoroGame}=await import(dir+'/game.js');const cfg=await import(dir+'/config.js');const {sound}=await import(dir+'/audio.js');sound.muted=true;
const META={none:{},half:{might:2,maxHp:2,speed:2,xpGain:2,rerolls:1},max:{might:5,maxHp:5,speed:5,xpGain:5,rerolls:3,revive:1},full:{might:5,maxHp:5,speed:5,xpGain:5,rerolls:3,revive:1,bans:3,preheat:3,bossHunter:5,sweetTooth:5,fourth:1}};
const D=[[0,0]];for(let i=0;i<12;i++)D.push([Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
function steer(g){const p=g.player,sp=g.getStats().speed,T=.4;let best=-1e9,bd=D[0];
 const E=g.enemies.filter(e=>Math.abs(e.x-p.x)<260&&Math.abs(e.y-p.y)<260&&e.freezeTimer<=0),B=g.enemyBullets.filter(b=>Math.abs(b.x-p.x)<240&&Math.abs(b.y-p.y)<240);
 const cs=g.castState||{},LN=cs.lane,W=(cs.pairs||[]).filter(w=>w.b&&w.warm>.2&&w.a.freezeTimer<=0&&w.b.freezeTimer<=0),C=g.enemies.filter(e=>e.type==='chatterbox');
 const seg=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,k=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-ax-dx*k,y-ay-dy*k)};
 const danger=(X,Y,t)=>{let s=0;
  if(LN){const c=Math.cos(LN.angle),z=Math.sin(LN.angle),v=Math.abs((Y-LN.y)*c-(X-LN.x)*z);if(v<40)s-=45+(40-v)*.5}
  for(const w of W){const q=seg(X,Y,w.a.x+w.a.vx*t,w.a.y+w.a.vy*t,w.b.x+w.b.vx*t,w.b.y+w.b.vy*t);if(q<20)s-=50;else if(q<60)s-=(60-q)*.4}
  for(const e of C){const o=e.own;for(const l of o.lanes){const v=Math.abs((Y-l.y)*l.c-(X-l.x)*l.s),u=Math.abs((X-l.x)*l.c+(Y-l.y)*l.s);if(v<32&&u<350)s-=45+(32-v)*.5}
   let R=null;for(const r of o.rings){const q=Math.hypot(p.x-r.x,p.y-r.y);if(r.r<q+15&&q<520&&(!R||r.r>R.r))R=r}
   if(!R&&o.doors.length&&Math.hypot(p.x-e.x,p.y-e.y)<520)R={x:e.x,y:e.y,r:64,angle:o.doors[0]};
   if(R){const c=Math.cos(R.angle),z=Math.sin(R.angle),v=Math.abs((Y-R.y)*c-(X-R.x)*z),u=(X-R.x)*c+(Y-R.y)*z;const off=u>0?Math.max(0,v-45):v+80;if(off>0)s-=25+Math.min(40,off*.4)}}
  return s};
 let tgt=null,ts=0;for(const k of g.pickups){const d=Math.hypot(k.x-p.x,k.y-p.y);const v=(k.kind==='chest'?900:k.kind==='heal'?(p.hp<p.maxHp*.6?1200:100):500)/(d+80);if(v>ts){ts=v;tgt=k}}
 for(const k of g.gems){const d=Math.hypot(k.x-p.x,k.y-p.y);if(d>450)continue;const v=(60+k.value*4)/(d+60);if(v>ts){ts=v;tgt=k}}
 for(const d of D){let s=0;const nx=p.x+d[0]*sp*T,ny=p.y+d[1]*sp*T,mx=p.x+d[0]*sp*T/2,my=p.y+d[1]*sp*T/2;
  for(const e of E){const r=e.radius+17;for(const[X,Y,t]of[[mx,my,T/2],[nx,ny,T]]){const q=Math.hypot(e.x+e.vx*t-X,e.y+e.vy*t-Y)-r;if(q<4)s-=60*(e.isBoss?2:1);else if(q<70)s-=(70-q)*.25*(e.isBoss?2:1);else if(q<150)s-=(150-q)*.02}}
  for(const b of B)for(const[X,Y,t]of[[mx,my,T/2],[nx,ny,T]]){const q=Math.hypot(b.x+b.vx*t-X,b.y+b.vy*t-Y);if(q<30)s-=50;else if(q<50)s-=10}
  for(const[X,Y,t]of[[mx,my,T/2],[nx,ny,T]])s+=danger(X,Y,t);
  for(const e of g.enemies)if(e.elite?.lane){const l=e.elite.lane;for(const[X,Y]of[[mx,my],[nx,ny]]){const u=(X-l.x)*l.c+(Y-l.y)*l.s,v=Math.abs((Y-l.y)*l.c-(X-l.x)*l.s);if(u>-40&&u<l.length+40&&v<l.half+20)s-=45+(l.half+20-v)*.5}}
  if(tgt){const l=Math.hypot(tgt.x-p.x,tgt.y-p.y)||1;s+=22*(d[0]*(tgt.x-p.x)+d[1]*(tgt.y-p.y))/l}
  if(s>best){best=s;bd=d}}g.pointer.active=true;g.pointer.dx=bd[0];g.pointer.dy=bd[1]}
function choose(g,cs){const o=Object.keys(g.player.weapons);const w=c=>c.kind==='evolve'?1e6:c.kind==='weapon'?(c.isNew?(o.length<4?2:.5):4):(o.some(x=>cfg.WEAPONS[x].synergyPassive===c.id)&&c.isNew?5:c.id==='magnet'?1:2);const ws=cs.map(w);let r=Math.random()*ws.reduce((a,b)=>a+b,0);for(let i=0;i<cs.length;i++)if((r-=ws[i])<=0)return cs[i];return cs[0]}
const t0=Date.now(),dt=1/30;let n=Math.floor(Math.random()*18);
while(Date.now()-t0<secs*1000){const char=process.env.CH||cfg.CHARACTERS[n%6].id,map=process.env.MP||cfg.MAPS[Math.floor(n/6)%3].id;n++;let pend=null,ev=null,phases=[];const queens=[];
 const g=new DoroGame({getContext:noc,addEventListener(){}},{onLevelUp:c=>pend=c,onVictory:()=>ev='won',onGameOver:()=>ev='died',onBanner:k=>{if(/queenPhase/.test(k)){const q=queens.findLast(q=>!q.end);q&&q.ph.push(+(g.time-q.t).toFixed(1))}},onRunEvent:(t,x)=>{if(t==='bossKilled'&&x==='queen'){const q=queens.find(q=>!q.end&&!g.enemies.includes(q.e));if(q)q.end=g.time}}});
 const sp=g._spawnEnemyAt.bind(g);g._spawnEnemyAt=(ty,...a)=>{sp(ty,...a);if(ty==='queen'){const e=g.enemies.at(-1);queens.push({e,t:g.time,ph:[],hp:e.maxHp,endless:g.endless})}};
 let hurt=0;const by={};const dp=g._damagePlayer.bind(g);g._damagePlayer=(a,...r)=>{const h=g.player.hp;dp(a,...r);if(queens.some(q=>!q.end)&&g.player.hp<h)hurt+=h-g.player.hp};
 g.startRun(char,map,META[meta],process.env.R?JSON.parse(process.env.R):{});if(+process.env.SL)g.player.weapons.orbit.level=+process.env.SL;let end='timeout';const W={chests:0,lv:[],boss:0,fr:0,el:[]};{const oc=g._openChest.bind(g);g._openChest=()=>{W.chests++;oc()}}const seen=new Map();let touched=0;{const dp=g._damagePlayer.bind(g);g._damagePlayer=(a,...r)=>{const h=g.player.hp;dp(a,...r);if(g.player.hp<h)W.hits=(W.hits||0)+1}}
 const watch=()=>{W.fr++;if(g.enemies.some(e=>e.isBoss))W.boss++;if(g.time>=60*(W.lv.length+1))W.lv.push(g.player.level);for(const e of g.enemies)if(e.elite&&!seen.has(e))seen.set(e,{k:e.elite.trait,at:Math.round(g.time),first:null});for(const[e,r]of seen){if(r.done)continue;if(r.first===null&&e.hp<e.maxHp)r.first=g.time;if(!g.enemies.includes(e)){r.done=1;r.ttk=r.first===null?0:+(g.time-r.first).toFixed(1);W.el.push(r)}}};
 for(let f=0;g.time<(+process.env.TM||(endless?900:500))&&f<4e4;f++){if(f%15===0){if(Math.random()<.35){const a=Math.random()*6.283;g.pointer.active=true;g.pointer.dx=Math.cos(a);g.pointer.dy=Math.sin(a)}else steer(g)}
  if(g.player.burstCharge>=100)g.tryTriggerFullBurst();g._update(dt);watch();{const b=Math.floor(g.time/15);const k=PACE[b]??={n:0,on:0,near:0,kills:0,lv:0,hp:0,quiet:0};k.n++;let on=0,near=0;for(const e of g.enemies){const x=Math.abs(e.x-g.player.x),y=Math.abs(e.y-g.player.y);if(x<640&&y<360)on++;if(Math.hypot(x,y)<200)near++}k.on+=on;k.near+=near;if(on<4)k.quiet++;k.kills+=g.kills-(g._k||0);g._k=g.kills;k.lv+=g.player.level;k.hp+=g.player.hp/g.player.maxHp}
  if(pend&&g.state==='modal'){const c=choose(g,pend);pend=null;g.applyChoice(c)}else if(g.state==='modal')g.resume();
  if(ev==='won'){if(!endless){end='won';break}ev=null;g.enterEndlessMode()}if(ev==='died'){end='died';break}}
 appendFileSync(out,JSON.stringify({dbw:g.damageByWeapon,wl:Object.fromEntries(Object.entries(g.player.weapons).map(([k,w])=>[k,w.evolved?9:w.level])),pas:g.player.passives,at:Math.round(g.time),meta,char,end,t:Math.round(g.time),lvl:g.player.level,map,coins:Math.round(g.coinsEarned),kills:g.kills,...W,hurt:Math.round(hurt),maxHp:g.player.maxHp,q:queens.map(q=>({t:Math.round(q.t),hp:q.hp,len:q.end?+(q.end-q.t).toFixed(1):null,ph:q.ph,endless:q.endless}))})+'\n')}

for(const[b,k]of Object.entries(PACE))if(b%2===0&&b<=22)console.log(String(b*15).padStart(4)+'s','on screen',(k.on/k.n).toFixed(0).padStart(3),'near',(k.near/k.n).toFixed(1).padStart(5),'kills/s',(k.kills/k.n*30).toFixed(1).padStart(5),'level',(k.lv/k.n).toFixed(1).padStart(5),'hp',(k.hp/k.n*100).toFixed(0)+'%','almost empty',(k.quiet/k.n*100).toFixed(0)+'%')