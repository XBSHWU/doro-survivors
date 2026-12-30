// evolutions after n picks with the bot's taste, no fighting. args: folders
const noc=()=>new Proxy({},{get:()=>()=>({addColorStop(){}})});
globalThis.window={innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener(){}};globalThis.document={addEventListener(){},createElement:()=>({getContext:noc})};globalThis.requestAnimationFrame=()=>1;
for(const dir of process.argv.slice(2)){const {DoroGame}=await import(dir+'/js/game.js');const cfg=await import(dir+'/js/config.js');
const w1=(c,o)=>c.kind==='evolve'?1e6:c.kind==='weapon'?(c.isNew?(o.length<4?2:.5):4):(o.some(x=>cfg.WEAPONS[x].synergyPassive===c.id)&&c.isNew?5:c.id==='magnet'?1:2);
const smart=(c,o,p)=>c.kind==='evolve'?1e6:c.kind==='weapon'?(c.isNew?(o.length<3?20:1):(p.weapons[c.id].level>=5?200:100)):(o.some(x=>cfg.WEAPONS[x].synergyPassive===c.id)&&c.isNew?150:5);
for(const [nm,W] of [['bot',w1],['focused',smart]]){const marks=[10,15,20,25,30,35,40];const sum=marks.map(()=>0),none=marks.map(()=>0);let first=0;const N=3000;
for(let r=0;r<N;r++){const g=Object.create(DoroGame.prototype);const st=cfg.CHARACTERS[r%6];g.player={weapons:{[st.startWeapon]:{level:st.startLevel||1,evolved:false}},passives:{}};const p=g.player;let f=0;for(let i=1;i<=40;i++){const cs=g._generateUpgradeChoices(3);if(!cs.length)break;const o=Object.keys(p.weapons);const ws=cs.map(c=>W(c,o,p));let x=Math.random()*ws.reduce((a,b)=>a+b,0),c=cs[0];for(let k=0;k<cs.length;k++)if((x-=ws[k])<=0){c=cs[k];break}
 if(c.kind==='evolve')p.weapons[c.id].evolved=true;else if(c.kind==='weapon')p.weapons[c.id]?p.weapons[c.id].level++:p.weapons[c.id]={level:1,evolved:false};else p.passives[c.id]=(p.passives[c.id]||0)+1;
 const ev=Object.values(p.weapons).filter(v=>v.evolved).length;if(ev&&!f)f=i;const m=marks.indexOf(i);if(m>=0){sum[m]+=ev;none[m]+=!ev}}first+=f||41}
console.log(dir.padEnd(8),nm.padEnd(8),'first',(first/N).toFixed(1),'| evolved after',marks.map((m,i)=>m+': '+(sum[i]/N).toFixed(2)).join('  '),'| none',none.map(x=>(x/N*100).toFixed(0)+'%').join(' '))}}
