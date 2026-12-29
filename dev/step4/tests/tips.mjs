const {WEAPONS}=await import('./new/js/config.js');
const D={orange:[16,6.5],orbit:[13,5.2],beam:[28,12],nova:[18,7.5],minidoro:[20,7],juice:[9,4],katana:[24,10],meteor:[38,15],turret:[12,4.5]};
const R={nova:[125,18],katana:[85,12],meteor:[64,7]};
const f=Math.floor,N={orange:l=>1+f(l/2)+(l>=8?2:0),orbit:l=>2+f(l*.75),beam:l=>1+f(l/2)+(l>=8?1:0),minidoro:l=>2+f(l*.85),juice:l=>1+f(l/2),meteor:l=>1+(l>=3)+(l>=6)+(l>=8),turret:l=>1+(l>=3)+(l>=6)};
let bad=0;for(const id in D)for(const lg of['zh','en'])WEAPONS[id].levelTips[lg].forEach((s,i)=>{const L=i+1;if(L<2)return;const inc=(a)=>Math.round((a[1]/(a[0]+a[1]*(L-1)))*100);
 const p=[...s.matchAll(/(\d+)%/g)].map(m=>+m[1]);const ok=[inc(D[id]),R[id]&&inc(R[id])];for(const x of p)if(!ok.includes(x)){bad++;console.log('PCT',id,L,lg,s,ok)}
 if(N[id]){const d=N[id](L)-N[id](L-1);const re=lg==='zh'?/(?:數量|瓶數|光柱|上限) \+(\d)/:/\+(\d) (?:Mandarin|Orb|Beam|Mini|Flask|Meteor|Max)/;const m=s.match(re);const got=m?+m[1]:0;if(got!==d){bad++;console.log('CNT',id,L,lg,s,'real',d)}}});
console.log('tip mismatches',bad);
