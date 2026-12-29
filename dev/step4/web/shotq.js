const L=require('./lib.js');const out=__dirname+'/';(async()=>{const b=await L.launch();
const go=async(n,o)=>{const p=await L.open(b,o,'/home/user/doro-survivors');await p.click('#btnStart');await p.waitForTimeout(150);
 await p.evaluate(()=>{const g=__game;g._loop=()=>{};g._gainXp=()=>{};g._openChest=()=>{};g.player.weapons={};g.enemies=[];g.time=301;g.eventsTriggered=new Set(['thief1','boss1','fever1','boss_train','swarm1','boss2','fever2','thief2','boss3']);g.player.maxHp=g.player.hp=9999;g._spawnBoss('queen');window.q=g.enemies.at(-1);g.bossIntro=null;g.cb.onBossIntro(false);q.x=Math.min(300,innerWidth*.28);q.y=-130;
  window.adv=s=>{for(let i=0;i<Math.round(s*60);i++){g.spawnTimer=9e9;g.player.x=g.player.y=0;g.player.invuln=9;g._update(1/60)}g._emitHud();g._render()};window.hit=()=>g._damageEnemy(q,1e12,'orange',0,0)});
 const s=async k=>{await p.waitForTimeout(320);await p.screenshot({path:out+n+k+'.png'})};const ev=f=>p.evaluate(f);
 await ev(()=>adv(2));await s(1);await ev(()=>{hit();adv(.35)});await s(2);await ev(()=>adv(3));await s(3);await ev(()=>{hit();adv(1.6)});await s(4);await ev(()=>{while(q.queen.mode!=='waves')__game._update(1/60);adv(1.9)});await s(5);console.log(n,p.errs)};
await Promise.all([go('qd',{viewport:{width:1280,height:720}}),go('qm',{...L.devices['iPhone 13']})]);await b.close()})();
