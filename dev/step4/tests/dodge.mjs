import {boot} from './env.mjs';
const T=await boot(process.argv[2]);const {$}=T;let bad=0;const F=1/60;
const cfg=await import(process.argv[2]+'/js/config.js');
const t=(n,f)=>{$('btnRestartPause').click();T.calm();let r;try{r=f(T.g)}catch(e){r='THREW '+e.stack.slice(0,300)}const ok=r===true;if(!ok)bad++;console.log(ok?'PASS':'FAIL',n,ok?'':'-> '+r)};
const eq=(a,b,m='')=>JSON.stringify(a)===JSON.stringify(b)||`${m} got ${JSON.stringify(a)} want ${JSON.stringify(b)}`;
const all=(...c)=>c.find(x=>x!==true)??true;const upd=(g,s)=>{for(let i=0;i<Math.round(s*60)&&g.state==='playing';i++)g._update(F)};
const Q=(g,x=400,y=0)=>{g._spawnEnemyAt('queen',x,y);g.player.invuln=1e9;return g.enemies.at(-1)};
const hit=(g,e,d=1e12)=>g._damageEnemy(e,d,'orange',10,0);const pct=e=>+(e.hp/e.maxHp).toFixed(3);
t('a careful player at the slowest base speed avoids nearly everything',g=>{const D=[[0,0]];for(let i=0;i<16;i++)D.push([Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);const res=[];
 for(let ph=+process.argv[3];ph;ph=0){let hits=0;for(let run=0;run<2;run++){$('btnRestartPause').click();T.calm();const g=T.g;const e=Q(g,300,0);g.char={...g.char,stats:{...g.char.stats,speed:Math.min(...cfg.CHARACTERS.map(c=>c.stats.speed)),}};g.meta={};for(let i=1;i<ph;i++){hit(g,e);upd(g,1.3)}
  g._damagePlayer=()=>{if(g.time>(g._no||0)){hits++;g._no=g.time+.68}};const sp=g.getStats().speed,p=g.player;g.pointer.active=true;
  for(let f=0;f<60*25;f++){g.spawnTimer=1e9;g.mapProps=[];g.gems=[];g.pickups=[];g.enemies=g.enemies.filter(o=>!o.summoned);if(f%6===0){const S=.12,N=7;let L=[{x:p.x,y:p.y,c:0,d:null}];const O=[];
   for(let n=1;n<=N;n++){const m=new Map();const tm=n*S;const B=g.enemyBullets.filter(b=>Math.hypot(b.x+b.vx*tm-p.x,b.y+b.vy*tm-p.y)<sp*tm+40);const q=e.queen;let ex=e.x,ey=e.y;if(q.mode==='dash'){const k=Math.min(tm,q.timer);ex+=e.vx*k;ey+=e.vy*k}else if(q.mode==='aim'){const k=Math.max(0,tm-q.timer);ex+=q.dirX*420*k;ey+=q.dirY*420*k}else{ex+=e.vx*tm;ey+=e.vy*tm}
    for(const s of L)for(const v of D){const x=s.x+v[0]*sp*S,y=s.y+v[1]*sp*S;const key=Math.round(x/9)+','+Math.round(y/9);let c=s.c;for(const b of B){const tt=tm-S/2;if(Math.hypot(b.x+b.vx*tm-x,b.y+b.vy*tm-y)<25||Math.hypot(b.x+b.vx*tt-(x+s.x)/2,b.y+b.vy*tt-(y+s.y)/2)<25)c+=100}const de=Math.hypot(ex-x,ey-y);if(de<85)c+=150;c+=Math.abs(de-280)*.004;const o=m.get(key);if(!o||o.c>c)m.set(key,{x,y,c,d:s.d||v})}L=[...m.values()].sort((a,b)=>a.c-b.c).slice(0,36)}
   const d=L[0].d;g.pointer.dx=process.argv[4]?0:d[0];g.pointer.dy=process.argv[4]?0:d[1]}g._update(F)}}res.push(hits)}console.log('  phase',process.argv[3],'hits in 50 s:',res.join(', '),'(speed',Math.min(...cfg.CHARACTERS.map(c=>c.stats.speed))+')');return res.every(h=>h<=4)});
