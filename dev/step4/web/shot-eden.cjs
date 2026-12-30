const L=require('./lib.cjs');const out=__dirname+'/shots/';(async()=>{const b=await L.launch();
const go=async(n,o)=>{const p=await L.open(b,o);await p.click('#btnStart');await p.waitForTimeout(150);
 await p.evaluate(()=>{const g=__game;cancelAnimationFrame(g.rafId);g._loop=()=>{};g._gainXp=()=>{};g._openChest=()=>{};g.player.weapons={};g.time=200;g.eventsTriggered=new Set(['thief1','boss1','fever1','boss_train','swarm1','boss2','fever2','thief2','boss3','tipBud','tipPollinator']);g.player.maxHp=g.player.hp=9999;
  window.crowd=(m)=>{g.enemies=[];g.enemyBullets=[];g.castState.seeds=[];g.floorBusyUntil=0;for(let i=0;i<m;i++){const a=i*2.4;g._spawnEnemyAt(['drone','spider','shield','bud','artillery'][i%5],Math.cos(a)*(90+i*7)*Math.min(1,innerWidth/700),Math.sin(a)*(90+i*6))}};
  window.boss=(next,x,y)=>{g._spawnEnemyAt('blossom',x,y);const e=g.enemies.at(-1);e.own.next=next;e.own.timer=0;window.q=e};
  window.adv=(s,still=true)=>{for(let i=0;i<Math.round(s*60);i++){g.spawnTimer=9e9;g.mapProps=[];g.gems=[];if(still){g.player.x=g.player.y=0}g.player.invuln=9;for(const e of g.enemies)if(!e.isBoss&&e.type!=='pod'&&e.type!=='pollinator')e.speed=6;g._update(1/60)}g._emitHud();g._render()}});
 const s=async k=>{await p.waitForTimeout(150);await p.screenshot({path:out+n+'-'+k+'.png'})};const ev=(f,a)=>p.evaluate(f,a);
 const X=Math.min(250,o.viewport.width*.24),Y=-150;
 await ev(()=>{crowd(60);const g=__game;const k=Math.min(1,innerWidth/800);for(const[x,y]of[[150,60],[-190,-40],[60,190],[-60,-150]]){g._spawnEnemyAt('bud',x*k,y);const e=g.enemies.at(-1);adv(.18);g._damageEnemy(e,1e9,'orange',0,0)}
  g._spawnEnemyAt('pollinator',170*k,-60);g._spawnEnemyAt('pollinator',-150*k,110);for(const e of g.enemies)if(e.type==='pollinator')e.own.charge=.97;else if(e.hp>5)e.hp*=.5;adv(.28)});await s('crowd');
 await ev(([X,Y])=>{crowd(60);boss('fan',X,Y);adv(.6)},[X,Y]);await s('fanwarn');await ev(()=>adv(1.7));await s('fan');
 await ev(([X,Y])=>{crowd(60);boss('roots',X,Y);adv(.7)},[X,Y]);await s('rootwarn');await ev(()=>adv(.55));await s('roots');
 await ev(([X,Y])=>{crowd(40);boss('fan',X,Y);q.own.timer=9;q.hp=q.maxHp*.4;adv(3)},[X,Y]);await s('pods');
 await ev(()=>{__game._damageEnemy(q,1e9,'orange',0,0);adv(.4)});await s('dying');await ev(()=>adv(1.15));await s('dead');console.log(n,p.errs)};
await Promise.all([go('d',{viewport:{width:1280,height:720}}),go('m',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true})]);
await b.close()})();
