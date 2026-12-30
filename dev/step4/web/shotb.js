const L=require('./lib.js');const R='/home/user/doro-survivors';const out=__dirname+'/';
const T={classic:2,eden:2.6,gremlin:1.3,scarlet:.62,snowwhite:1.45,modernia:2};const ids=Object.keys(T);
(async()=>{const b=await L.launch();
const one=async(id,n,o,t)=>{const p=await L.open(b,o,R);await p.click(`.char-card:nth-child(${ids.indexOf(id)+1})`);await p.click('#btnStart');await p.waitForTimeout(150);
 await p.evaluate(([t])=>{const g=__game;cancelAnimationFrame(g.rafId);g._loop=()=>{};g._gainXp=()=>{};g.player.weapons={};g.player.maxHp=g.player.hp=9999;g.time=120;g.spawnTimer=1e9;g.eventsTriggered=new Set(['thief1','boss1','fever1','boss_train','swarm1','boss2']);g.enemies=[];for(let i=0;i<46;i++){const a=i*2.4;g._spawnEnemyAt(['drone','spider','shield','charger','artillery'][i%5],Math.cos(a)*(110+i*9),Math.sin(a)*(90+i*6))}
  g._spawnEnemyAt('gravedigger',230,-90);g.player.burstCharge=100;g.tryTriggerFullBurst();g._render()},[t]);await p.waitForTimeout(450);if(n[0]==='c')await p.screenshot({path:out+n+'-cutin.png'});await p.waitForTimeout(1100);
 await p.evaluate(([t,id])=>{const g=__game;for(let i=0;g.burst&&g.burst.t<t;i++){g.pointer.active=true;g.pointer.dx=id==='gremlin'?Math.cos(i/14):.3;g.pointer.dy=id==='gremlin'?Math.sin(i/14):0;g._advance(1/60)}g._render()},[t,id]);await p.waitForTimeout(100);await p.screenshot({path:out+n+'.png'});console.log(n,JSON.stringify(p.errs));await p.close()};
const D={viewport:{width:1280,height:720}};
await Promise.all(ids.slice(0,3).map(i=>one(i,'c'+i,D,T[i])));await Promise.all(ids.slice(3).map(i=>one(i,'c'+i,D,T[i])));
await one('snowwhite','snow-impact',D,1.82);await one('classic','phone',{...L.devices['iPhone 13']},2);
await one('classic','cphone',{...L.devices['iPhone 13']},2);
const p=await L.open(b,D,R);await p.screenshot({path:out+'title.png'});const q=await L.open(b,{...L.devices['iPhone 13']},R);await q.evaluate(()=>document.getElementById('charGrid').scrollIntoView());await q.screenshot({path:out+'title-phone.png'});
await b.close()})();
