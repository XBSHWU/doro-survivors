import {boot} from './env.mjs';
const [,,dir,secs]=process.argv;const T=await boot(dir);const {$}=T;$('mapGrid').children[1].click();const R=Math.random;const c={runs:0,froze:0,wins:0,deaths:0,restarts:0,quits:0,pauses:0,levels:0,dialogs:0,lost:0,twoOpen:0,bankWrong:0,timeUp:0};
let empt=0;const gen=T.DoroGame.prototype._generateUpgradeChoices;T.DoroGame.prototype._generateUpgradeChoices=function(n){const x=gen.call(this,n);if(!x.length)empt++;return x};c.maxedLevels=0;c.endlessDeaths=0;
const stop=performance.now()+secs*1000;let maxT=0;
const {CHARACTERS:CH}=await import(dir+'/js/config.js');let c0=0;
while(performance.now()<stop){c.runs++;let s0=0;{const K='doro_survivors_save_v2';if(T.store[K]){const v=T.saved();for(const k of['might','maxHp','speed','xpGain'])v.upgrades[k]=Math.floor(R()*6);v.upgrades.revive=1;T.store[K]=JSON.stringify(v)}}
 $('btnRestartPause').click();s0=T.saved().coins;const g=T.g;c.withUpgrades=(c.withUpgrades||0)+(T.g.meta.revive===1?1:0);{const c=CH[c0++%6];g.char=c;g.player.weapons={[c.startWeapon]:{level:1,evolved:false,cd:.1}};g.damageByWeapon={[c.startWeapon]:0,burst:0}}empt=0;let picks=0,banked=0,run=true;const boost=R()<.4;if(boost)g.player.maxHp=g.player.hp=6000;
 try{for(let f=0;run;f++){if(g.time>540){c.timeUp++;break}
  if(f%40===0){const a=R()*6.28;g.pointer.active=true;g.pointer.dx=Math.cos(a);g.pointer.dy=Math.sin(a)}
  if(R()<.0002){for(let i=0;i<4;i++)g.gems.push({x:g.player.x,y:g.player.y,value:g.player.xpToNext});if(R()<.5)g.pickups.push({kind:'chest',x:g.player.x,y:g.player.y,bob:0})}
  if(g.endless&&R()<.0006){g.player.revivesLeft=0;g.player.invuln=0;(g.player.hp=1,g._damagePlayer(1e9))}
  g.tryTriggerFullBurst();if(g.state==='playing')g._advance(1/60);let o;
  while((o=T.open()).length){if(o.length>1){c.twoOpen++;for(const i of o.slice(1))$(i).classList.add('hidden')}
   if(o[0]==='levelUpModal'){if(R()<.1&&!$('btnReroll').disabled&&g.player.rerollsLeft>0){$('btnReroll').click();continue}picks++;if(R()<.1)$('btnSkipHeal').click();else{const k=$('upgradeGrid').children;k[Math.floor(R()*k.length)].click()}}
   else if(o[0]==='chestModal')$('btnChestClaim').click();
   else if(o[0]==='summaryModal'){banked=g.coinsEarned;if(g.state==='victory'){c.wins++;$('btnEndless').click()}else{c.deaths++;if(g.endless)c.endlessDeaths++;run=false;break}}
   else break}
  if(run&&R()<.0003&&g.state==='playing'){T.key('p');c.pauses++;const r=R();if(r<.9)T.key('p');else if(r<.95){c.restarts++;run=false}else{banked=g.coinsEarned;$('btnQuitTitle').click();$('btnStart').click();c.quits++;run=false}}}
 }catch(e){c.froze++;run=null}
 maxT=Math.max(maxT,g.time);
 if(run!==null&&T.g===g&&g.time>1){const lv=g.player.level-1;c.maxedLevels+=empt;c.levels+=lv;c.dialogs+=picks;const pend=g.pendingLevelUps||0;c.lost+=lv-picks-pend-empt}
 if(T.saved().coins-s0!==banked&&run!==null)c.bankWrong++;
 for(const i of['levelUpModal','chestModal','summaryModal','pauseModal'])$(i).classList.add('hidden')}
console.log(dir,JSON.stringify({...c,maxRunSeconds:Math.round(maxT)}));
