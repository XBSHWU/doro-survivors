// Fake DOM good enough for main.js; audio off, rendering stubbed
export function setup(){
  const wl={};class CL{constructor(){this.s=new Set()}add(...c){c.forEach(x=>this.s.add(x))}remove(...c){c.forEach(x=>this.s.delete(x))}contains(c){return this.s.has(c)}toggle(c,f){f??=!this.s.has(c);f?this.s.add(c):this.s.delete(c);return f}}
  const nop=()=>{};const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:()=>({addColorStop:nop,width:1}),set:(t,k,v)=>(t[k]=v,true)});
  const el=()=>{const l={};return{classList:new CL(),style:{},dataset:{},children:[],disabled:false,set className(v){this.classList.s=new Set(v.split(/\s+/))},set innerHTML(v){this.children=[]},contains(n){return !!n&&this.children.includes(n)},appendChild(c){this.children.push(c)},querySelector(){return this._q??=el()},addEventListener(t,f){(l[t]??=[]).push(f)},click(){if(!this.disabled)(l.click||[]).forEach(f=>f({}))},focus(){document.activeElement=this},attrs:{},setAttribute(k,v){this.attrs[k]=v},querySelectorAll:()=>[],getContext:()=>ctx,width:128,height:128,clientWidth:400,clientHeight:200}};
  const els={};const store={};
  globalThis.window={matchMedia:()=>({matches:false,addEventListener(){}}),innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(t,f)=>(wl[t]??=[]).push(f)};
  globalThis.document={getElementById:i=>{if(!els[i]){els[i]=el();if(/Modal$/.test(i)||i==='hud')els[i].classList.add('hidden')}return els[i]},querySelectorAll:()=>[],createElement:el,documentElement:{},hidden:false,addEventListener:(t,f)=>(wl['d:'+t]??=[]).push(f)};
  globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=nop;globalThis.setTimeout=()=>0;globalThis.clearTimeout=nop;
  return{$:document.getElementById,key:(k,o={})=>wl.keydown.forEach(f=>f({key:k,preventDefault:nop,...o})),wl,store,saved:()=>JSON.parse(store.doro_survivors_save_v2)};
}
export async function boot(dir){
  const D=setup();const {DoroGame}=await import(dir+'/js/game.js');const {sound}=await import(dir+'/js/audio.js');sound.muted=true;
  let g;const o=DoroGame.prototype.startRun;DoroGame.prototype.startRun=function(...a){g=this;return o.apply(this,a)};
  await import(dir+'/js/main.js');D.$('btnStart').click();
  return{...D,DoroGame,get g(){return g},open:()=>['levelUpModal','chestModal','summaryModal','pauseModal'].filter(i=>!D.$(i).classList.contains('hidden')),calm(){g.enemies.length=0;g.player.weapons={};g.spawnTimer=1e9;g.gems=[];g.pickups=[]}};
}
