const L=require('./lib.js');const KEY='doro_survivors_save_v2';let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'PASS':'FAIL',n,c?'':JSON.stringify(x))};
(async()=>{const b=await L.launch();const root=process.argv[2]||undefined;
const open=async(save,opts={viewport:{width:1280,height:720}})=>{const p=await L.open(b,opts,root);if(save!==undefined){p.setDefaultTimeout(4000);await p.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify(save)]);await p.reload();await p.waitForTimeout(400)}return p};
const st=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);const txt=(p,s)=>p.$eval(s,e=>e.textContent.trim());
const cards=p=>p.$$eval('.difficulty-card',a=>a.map(c=>[c.getAttribute('aria-disabled')==='true',c.getAttribute('aria-checked')]));
const win=p=>p.evaluate(()=>{__game.time=310;__game.kills=500;__game._spawnEnemyAt('queen',200,0);__game.state='playing';__game.bossIntro=null;__game._killEnemy(__game.enemies.at(-1));for(let i=0;i<400&&__game.state==='playing';i++)__game._advance(1/60)});
let p=await open();ok('fresh: only normal open',JSON.stringify(await cards(p))==='[[false,"true"],[true,"false"],[true,"false"]]',await cards(p));
await p.click('.difficulty-card:nth-child(2)',{force:true});ok('locked cannot be picked',(await cards(p))[1][1]==='false');
await p.screenshot({path:'md1.png'});ok('no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.click('#btnStart');ok('normal rules all 1',await p.evaluate(()=>Object.values(__game.rules).every(v=>v===1)));await win(p);await p.waitForTimeout(500);
ok('win opens hard, said once',/困難/.test(await txt(p,'#summaryMode')),await txt(p,'#summaryMode'));ok('saved win',(await st(p)).difficultiesWon.join()==='normal');await p.screenshot({path:'md2.png'});
await p.click('#btnSummaryTitle');await p.waitForTimeout(400);ok('hard open now',!(await cards(p))[1][0]);
await p.focus('.difficulty-card[aria-checked="true"]');await p.keyboard.press('ArrowLeft');ok('arrow skips locked',(await cards(p))[1][1]==='true',await cards(p));
await p.click('#btnStart');ok('hard rules',await p.evaluate(async()=>{const r=(await import('/js/modes.js')).DIFFICULTIES[1].rules;return Object.keys(r).length>3&&Object.entries(r).every(([k,v])=>__game.rules[k]===v)}));
ok('hard enemy stats',await p.evaluate(()=>{__game._spawnEnemyAt('drone',99,0);const e=__game.enemies.at(-1);return e.hp>=24&&Number.isInteger(e.hp)&&Number.isInteger(e.damage)}));await win(p);await p.waitForTimeout(500);
const s2=await st(p);ok('nightmare opened',/惡夢/.test(await txt(p,'#summaryMode'))&&s2.difficultiesWon.length===2,s2.difficultiesWon);ok('coins whole',Number.isInteger(s2.coins),s2.coins);ok('no errors',!p.errs.length,p.errs);await p.context().close();
// old saves
const old={coins:7,bestTime:301,bestKills:9,lang:'zh',upgrades:{might:5,maxHp:5,revive:1},stats:{totalKills:5,bossesDefeated:['queen'],mapsPlayed:['eden']}};
p=await open(old);ok('old save with a win: hard open, nightmare not',(await cards(p)).map(c=>c[0]).join()==='false,false,true',await cards(p));
await p.click('#btnOpenDaily');await p.waitForTimeout(450);await p.screenshot({path:'md3.png'});const note=await txt(p,'#dailyBest');ok('daily none yet',/還沒/.test(note),note);
await p.click('#btnDailyStart');await p.waitForTimeout(200);
ok('daily: no upgrades, own char and map',await p.evaluate(async()=>{const {dailyChallenge}=await import('/js/modes.js');const d=dailyChallenge();return __game.char.id===d.char.id&&__game.mapId===d.map.id&&!__game.player.revivesLeft&&Object.entries(d.rules).every(([k,v])=>__game.rules[k]===v)}));
await p.evaluate(()=>{__game.time=80;__game.kills=40;__game.player.revivesLeft=0;__game.player.invuln=0;(__game.player.hp=1,__game._damagePlayer(1e9));for(let i=0;i<400&&__game.state!=='gameover';i++)__game._advance(1/60)});await p.waitForTimeout(400);
let s=await st(p);ok('loss kept as best, no pay',s.daily&&!s.daily.won&&s.daily.kills===40&&!s.daily.paid,s.daily);const c0=s.coins;
await p.click('#btnPlayAgain');await p.waitForTimeout(200);await win(p);await p.waitForTimeout(500);s=await st(p);ok('win pays 150 once',s.daily.won&&s.daily.paid&&/150/.test(await txt(p,'#summaryMode')),[s.daily,await txt(p,'#summaryMode')]);
const runCoins=+(await txt(p,'#sumCoins')).slice(1);ok('coins = run + 150',s.coins===c0+runCoins+150,[c0,runCoins,s.coins]);ok('daily win opens no level',s.difficultiesWon.length===0);
await p.click('#btnPlayAgain');await p.waitForTimeout(200);await win(p);await p.waitForTimeout(500);const s3=await st(p);const r2=+(await txt(p,'#sumCoins')).slice(1);ok('second win pays no bonus',s3.coins===s.coins+r2,[s.coins,r2,s3.coins]);
await p.click('#btnSummaryTitle');await p.waitForTimeout(400);await p.click('#btnOpenDaily');await p.waitForTimeout(400);ok('best shown',/通關/.test(await txt(p,'#dailyBest')));
await p.evaluate(()=>document.getElementById('btnDailyClose').click());await p.click('#btnLang');await p.waitForTimeout(100);ok('english',/Normal/.test(await txt(p,'#difficultyGrid')));ok('no errors 2',!p.errs.length,p.errs);await p.context().close();
// damaged save parts
p=await open({...old,difficultiesWon:'x',daily:5});ok('damaged fields survive',(await cards(p)).length===3&&!p.errs.length,p.errs);await p.context().close();
// days
p=await open();const d=await p.evaluate(async()=>{const m=await import('/js/modes.js');const c={},h={},t={};for(let i=0;i<360;i++){const x=m.dailyChallenge('2027-'+i);c[x.char.id]=(c[x.char.id]||0)+1;h[x.map.id]=(h[x.map.id]||0)+1;for(const w of x.twists)t[w.name.en]=(t[w.name.en]||0)+1}return{c,h,t,same:JSON.stringify(m.dailyChallenge('2027-01-05'))===JSON.stringify(m.dailyChallenge('2027-01-05'))}});ok('days vary, same day same',d.same&&Math.min(...Object.values(d.c))>30&&Math.min(...Object.values(d.h))>80,d);console.log(JSON.stringify(d));
p=await open(old,{...L.devices['iPhone 13']});await p.evaluate(()=>document.querySelector('.difficulty-row').scrollIntoView({block:'center'}));await p.screenshot({path:'md4.png'});ok('phone no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.title-card').scrollWidth<=document.querySelector('.title-card').clientWidth+1));
await p.evaluate(()=>{document.getElementById('btnOpenCodex').click();document.getElementById('tabBtnEnemies').click()});await p.waitForTimeout(300);console.log('codex errors (needs other maps):',p.errs.join());
console.log('fails',bad);await b.close()})();
