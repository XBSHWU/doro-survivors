const L=require('./lib.js');(async()=>{const b=await L.launch();
const run=async(n,o,map,ch)=>{const p=await L.open(b,o);await p.click('.char-card:nth-child('+ch+')');await p.click(`.map-card:nth-child(${map})`);await p.click('#btnStart');
 // Bot: real UI, game sped up by extra steps, picks cards and claims chests through the buttons
 const r=await p.evaluate(()=>new Promise(res=>{const g=__game;g.player.maxHp=g.player.hp=9000;g.meta.might=5;const vis=i=>!document.getElementById(i).classList.contains('hidden');const seen=new Set();let bosses=0,wins=0,a=0;const t0=performance.now();
  const o=g.cb.onBossIntro;g.cb.onBossIntro=x=>{if(x)bosses++;o(x)};
  const f=()=>{if(performance.now()-t0>32000||(vis('summaryModal')&&g.state==='gameover'))return res({burst:g.burst&&g.burst.id,quality:g.quality,time:Math.round(g.time),kills:g.kills,bosses,wins,seen:[...seen],state:g.state});
   a+=.02;g.pointer.active=true;g.pointer.dx=Math.cos(a);g.pointer.dy=Math.sin(a);for(let i=0;i<14&&g.state==='playing';i++)g._advance(1/60);
   for(const m of['levelUpModal','chestModal','summaryModal'])if(vis(m)){seen.add(m);if(m==='levelUpModal')document.querySelector('.upgrade-card').click();else if(m==='chestModal')document.getElementById('btnChestClaim').click();else if(g.state==='victory'){wins++;document.getElementById('btnEndless').click()}break}
   g.tryTriggerFullBurst();requestAnimationFrame(f)};f()}));
 console.log(n,JSON.stringify(r),'errs',p.errs)};
await Promise.all([run('desk',{viewport:{width:1280,height:720}},2,4),run('phone',{...L.devices['iPhone 13']},3,3)]);
const p=await L.open(b,{...L.devices['iPhone 13']});await p.screenshot({path:__dirname+'/title-m.png',clip:{x:0,y:0,width:390,height:300}});await b.close()})();
