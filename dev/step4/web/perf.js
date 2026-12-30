const L=require('./lib.js');(async()=>{const b=await L.launch();
for(const [n,root] of [['before',__dirname+'/../base'],['after','/home/user/doro-survivors'],['before',__dirname+'/../base'],['after','/home/user/doro-survivors']]){const p=await L.open(b,{viewport:{width:1920,height:1080}},root);await p.click('#btnStart');await p.waitForTimeout(200);
 const r=await p.evaluate(()=>new Promise(res=>{const g=__game;g.eventsTriggered=new Set(['thief1','boss1','fever1','boss_train','swarm1','boss2']);g.time=200;g.player.maxHp=g.player.hp=1e9;g._gainXp=()=>{};g._openChest=()=>{};
  for(const w of['orange','orbit','juice','minidoro','turret','meteor'])g.player.weapons[w]={level:8,evolved:true,cd:0};
  const top=()=>{while(g.enemies.length<200)g._spawnEnemy(['drone','spider','shield','charger','artillery'][g.enemies.length%5],150+Math.random()*700)};top();const iv=setInterval(top,100);
  setTimeout(()=>{let n=0;const t0=performance.now();const f=t=>{n++;t-t0<6000?requestAnimationFrame(f):(clearInterval(iv),res(+(n/((t-t0)/1000)).toFixed(1)))};requestAnimationFrame(f)},2500)}));console.log(n,'fps',r,p.errs);await p.close()}
await b.close()})();
