// frame cost by part, heavy endless-like fight. args: root map
const L=require('./lib.js');(async()=>{const b=await L.launch();const root=process.argv[2],map=process.argv[3]||'eden';const phone=process.argv[4];
const p=await L.open(b,phone?{...L.devices['iPhone 13']}:{viewport:{width:1920,height:1080}},root);
await p.click(`.map-card:nth-child(${{eden:1,ark:2,snow:3}[map]})`);await p.click('#btnStart');await p.waitForTimeout(300);
const r=await p.evaluate(async()=>{const g=__game;cancelAnimationFrame(g.rafId);g.state='playing';g.time=270;g.eventsTriggered=new Set(['thief1','boss1','fever1','boss_train','swarm1','boss2','fever2','thief2']);g.player.maxHp=g.player.hp=1e9;g.cb={};g._gainXp=()=>{};
 for(const w of['orange','orbit','nova','beam','katana','turret','juice','meteor'])if(g.player.weapons[w]===undefined)g.player.weapons[w]={level:6,evolved:false,cd:.1};
 const f=[...Object.keys(g.cast.types||{}).filter(t=>!g.cast.types[t].isBoss&&t!=='pod')];const all=['drone','spider','shield','charger','artillery',...f];
 g._spawnEnemyAt(g.cast.boss,300,0);const fill=()=>{while(g.enemies.length<200){const a=Math.random()*6.28,d=120+Math.random()*650;g._spawnEnemyAt(all[Math.floor(Math.random()*all.length)],g.player.x+Math.cos(a)*d,g.player.y+Math.sin(a)*d)}for(const e of g.enemies)e.hp=e.maxHp=e.isBoss?1e9:400};
 const wrap={};const w=(o,n,k)=>{const f=o[n];if(!f)return;wrap[k]=0;o[n]=function(...a){const t=performance.now();const r=f.apply(this,a);wrap[k]+=performance.now()-t;return r}};
 for(const n of['_updateWeapons','_updateProjectiles','_updateEnemies','_updateNovas','_updatePools','_updateGems','_updateParticles','_updateTurrets','_updateMeteors','_emitHud','_updateDamageNums'])w(g,n,n);
 const cast=g.cast,saved={...cast};for(const n of['update','drawFloor','drawOver'])w(cast,n,'cast.'+n);w(g.effects,'drawFx','drawFx');w(g.effects,'drawCorpses','corpses');
 let up=0,re=0;const N=420;fill();for(let i=0;i<N+60;i++){if(i===60){up=re=0;for(const k in wrap)wrap[k]=0}if(i%10===0)fill();let t=performance.now();g._advance(1/60);up+=performance.now()-t;if(g.state!=='playing')g.state='playing';t=performance.now();g._render();g.ctx.getImageData(0,0,1,1);re+=performance.now()-t}
 Object.assign(cast,saved);const o={gameSeconds:g.time-270,kills:g.kills,alive:g.enemies.length,update:up/N,render:re/N};for(const k in wrap)o[k]=wrap[k]/N;return o});
console.log(map,phone?'phone':'1080p',Object.entries(r).filter(([k,v])=>v>.03).map(([k,v])=>k+' '+v.toFixed(2)).join('  '),p.errs.join());await b.close()})();
