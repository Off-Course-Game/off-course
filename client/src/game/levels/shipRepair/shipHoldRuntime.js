/**
 * Ready to Sail — hold phase, ported from the approved v8 prototype.
 * The original logical viewport, terrain, collision geometry, pivots and draw
 * order are retained. Phaser lifecycle, input and HUD ownership live in the Scene.
 */
export const HOLD_WIDTH = 1080;
export const HOLD_HEIGHT = 630;
export function createShipHoldRuntime({
    context, images, atlas, input, onFaultResolved, onPlankPlaced,
    onFlooded, onDeckReached, getEffectVolume, sharedAudioContext, getView
}) {
const SW=HOLD_WIDTH, SH=HOLD_HEIGHT, LENGTH=3520, SLOPE=-.105, BASE=580-LENGTH*SLOPE;
const LEAK_COUNT=6, NAIL_COUNT=LEAK_COUNT*3, WALL_HEIGHT=415, WORLD_H=1900, TERRAIN_Y=320;
const SHELVES=[445,1300,2110,3025], WOOD_STACKS=[845,1725,2400,2720];
const EXIT_U=207, NEAR_INSET=155, LADDER_RISE=532, CLIMB_MS=2800, LADDER_SHIFT=42;
const WALL_GEAR=[{u:690,kind:"net"},{u:1120,kind:"rope"},{u:1550,kind:"anchor"},{u:1900,kind:"pulley"},{u:2530,kind:"net"},{u:2870,kind:"anchor"}];
const center=u=>BASE+u*SLOPE;
const width=u=>{if(u<0||u>LENGTH)return 0;return 400+32*Math.sin(Math.PI*u/LENGTH);};
const far=u=>center(u)-width(u), fore=u=>center(u)+width(u);
const READY='ready',RUN='running',CLIMB='climbing',WIN='hold-finished',FAIL='failed';
const exitPoint=()=>({x:EXIT_U+10,y:far(EXIT_U)+66});
const exitReady=()=>countSealed()===LEAK_COUNT;
const nearExit=()=>Math.hypot(game.x-exitPoint().x,game.y-exitPoint().y)<87;
// Six untouched holes flood in ~39 seconds (70% of the v8 time). Each nail reduces inflow.
const FLOOD_MS_PER_LEAK_PERCENT=2310;
// With every leak sealed the bilge scuppers empty the hold (about 45% in two seconds).
const DRAIN_PERCENT_PER_MS=.022;
const BARRELS=[[0,0,18,92],[58,12,26,52],[-52,14,0,42]], CRATES=[[0,0,36,88],[66,8,40,52],[-50,16,1,40]], SACKS=[[0,0,0,46],[42,8,2,40],[-48,0,27,50]];
const EXTRA_CARGO=[[470,222,SACKS],[1085,226,BARRELS],[1590,222,CRATES],[2075,226,SACKS],[2900,222,BARRELS],[3215,215,CRATES],
  [640,-318,CRATES],[975,-322,SACKS],[1540,-318,BARRELS],[2610,-320,CRATES],[3190,-318,SACKS]];
const SCUPPERS=[[1180,'back'],[2900,'back'],[720,'front'],[2450,'front'],[96,'stern'],[LENGTH-84,'bow']];
const scupperY=([u,side])=>side==='back'?far(u)+34:side==='front'?fore(u)-NEAR_INSET-24:center(u)+70;
// Mid-screen, so entering from the quay's doorway reads as one continuous walk.
const PLAYER_START={x:600,y:center(600)-120};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
function seeded(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const imgs=images;let floorTex=[],wallTex=[],shadowImage,board,hammerCanvas,terrain,propsAtlas=[],ctx=context,lamps=[],ribs=[],pillars=[],items=[];
let game, camera={x:0,y:0}, playerAnim='idle', paused=false,destroyed=false,suppressMovement=false;
let holeCandidates=[],previousLayout='';
function holeAt(u,side,id=0){
 return {id,u,side,footX:u,footY:side==='back'?far(u)+56:fore(u)-NEAR_INSET-52,
  visualX:u+(side==='back'?18:0),visualY:side==='back'?far(u)-53:fore(u)-NEAR_INSET+5,
  count:0,nails:[],plankPlaced:false,bent:false,burst:false,phaseStart:0,
  nextAt:rnd(140,3200),cycleMs:0,strikeStart:-Infinity,flashUntil:0};
}
// Pre-compute viable repair locations only after laying out the static ship.
// Candidate approach lanes are free and connected to the start; nothing spawns in cargo or on structural beams.
function calculateHoleCandidates(){
 const cell=12, x0=PLAYER_START.x,y0=PLAYER_START.y,queue=[[0,0]],seen=new Set(['0,0']);
 for(let i=0;i<queue.length;i++){
   let [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     let nx=x+dx,ny=y+dy,k=nx+','+ny;
     if(!seen.has(k)&&valid(x0+nx*cell,y0+ny*cell)){seen.add(k);queue.push([nx,ny])}
   }
 }
 function accessible(h){
   const sign=h.side==='back'?1:-1;
   for(let n=0;n<=60;n+=12)if(!valid(h.footX,h.footY+sign*n))return false;
   const ix=Math.round((h.footX-x0)/cell),iy=Math.round((h.footY+sign*36-y0)/cell);
   // The connection to the global reachable area must be nearby as well as collision-free.
   return [-1,0,1].some(dx=>[-1,0,1].some(dy=>seen.has((ix+dx)+','+(iy+dy))));
 }
 const candidates=[];
 for(let u=166;u<=LENGTH-150;u+=13){
   if(width(u)<150)continue;
   for(const side of ['back','front']){
     if(side==='back'){
       if([EXIT_U,...SHELVES,...WALL_GEAR.map(g=>g.u)].some(x=>Math.abs(u-x)<98))continue;
       if(WOOD_STACKS.some(x=>Math.abs(u-x)<78))continue;
       if(ribs.some(x=>Math.abs(u-x)<38))continue;
       if(pillars.some(p=>Math.abs(u-p.x)<78))continue;
     }
     const h=holeAt(u,side);
     // Reserve a clear patch and approach; don't use spots hidden behind nearby bulky cargo.
     if(items.some(o=>Math.hypot((h.footX-o.x)*1.0,h.footY-o.y)<Math.max(60,o.rx+30)))continue;
     if(accessible(h))candidates.push({u,side});
   }
 }
 if(candidates.length<24)throw new Error('Not enough accessible repair positions');
 return candidates;
}
function newHoles(){
 // Choose all six positions afresh, without fixed sectors or a side pattern.
 // Keep only fairness constraints: separated leaks, both sides represented,
 // and a reasonable spread along the length of the hold.
 for(let attempt=0;attempt<400;attempt++){
   let pool=holeCandidates.slice(),chosen=[];
   while(pool.length&&chosen.length<LEAK_COUNT){
     const sides=[...new Set(pool.map(p=>p.side))];
     const side=sides[Math.floor(Math.random()*sides.length)], options=pool.filter(p=>p.side===side);
     const next=options[Math.floor(Math.random()*options.length)];pool.splice(pool.indexOf(next),1);
     chosen.push(next);
     pool=pool.filter(p=>p.side!==next.side||Math.abs(p.u-next.u)>=168);
   }
   if(chosen.length!==LEAK_COUNT||new Set(chosen.map(h=>h.side)).size!==2)continue;
   if(Math.min(...chosen.map(h=>h.u))>LENGTH*.31||Math.max(...chosen.map(h=>h.u))<LENGTH*.70)continue;
   const signature=chosen.map(h=>h.side+':'+h.u).sort().join('|');
   if(signature===previousLayout)continue;
   previousLayout=signature;
   // IDs follow the draw, not a recognizable sequence of locations.
   return chosen.map((h,i)=>holeAt(h.u,h.side,i+1));
 }
 throw new Error('Could not choose six safe repair locations');
}
function newState(holes=newHoles()){
  return {mode:READY,t:0,water:0,quality:0,x:PLAYER_START.x,y:PLAYER_START.y,dir:'E',holes,active:null,hammer:null,last:null,lastMessage:null,animClock:0,climbT:0,reachedDeck:false,guideId:null};
}
function countSealed(){return game.holes.filter(h=>h.count>=3).length}
function remaining(){return game.holes.reduce((n,h)=>n+(3-h.count)/3,0)}
function pressure(h){return h.burst&&h.count<3}
// Independently sample each interval. Short double bursts, ordinary pauses and rare long lulls.
function nextBurstDuration(){const r=Math.random();return r<.22?rnd(190,430):r<.79?rnd(420,950):rnd(920,1450)}
function nextCalmDuration(){const r=Math.random(),k=1-.15*countSealed()/(LEAK_COUNT-1);return k*(r<.29?rnd(140,430):r<.83?rnd(500,1740):rnd(1800,3300))}
function boardMotion(h){
 if(!pressure(h)||!h.plankPlaced||h.count>=3)return {dx:0,dy:0,angle:0};
 const p=(3-h.count)/3, e=game.t-h.phaseStart;
 const attack=Math.min(1,e/52), decay=1-Math.max(0,1-(h.nextAt-game.t)/90)*.44;
 const kick=attack*decay*p; const wiggle=Math.sin(e*.034)*.5+Math.cos(e*.071)*.5;
 return {dx:(h.side==='back'?9:-8)*kick,dy:(h.side==='back'?1:-1)*(9+wiggle*3)*kick,angle:(.10+.087*wiggle)*kick*(h.side==='back'?1:-1)};
}
function enterRepair(h){
 if(!h||h.count>=3)return;
 game.active=h;game.guideId=h.id;const first=!h.plankPlaced;h.plankPlaced=true;game.x=h.footX;game.y=h.footY;game.dir=h.side==='back'?'N':'S';playerAnim='idle';suppressMovement=true;if(first)onPlankPlaced?.(h.id);
}
function closestHole(range=76){
 let chosen=null,best=range;
 for(const h of game.holes){
   if(h.count>=3)continue;const d=Math.hypot(game.x-h.footX,(game.y-h.footY)*1.15);
   if(d<best){chosen=h;best=d}
 }
 return chosen
}
function doStrike(){
 if(game.mode!==RUN||!game.active||game.hammer||game.t<game.active.strikeStart+320)return;
 const h=game.active;h.strikeStart=game.t;
 game.hammer={h,start:game.t,impact:game.t+106,end:game.t+295,hit:false,slot:h.count,ok:null};
}
function impact(ham){
 const h=ham.h;if(ham.hit||h.count>=3||game.active!==h)return;ham.hit=true;
 const ok=!pressure(h);ham.ok=ok;h.nails.push(ok);h.count++;game.quality+=Number(ok);game.last=h;game.lastMessage=ok?'Straight nail':'Bent nail';h.flashUntil=game.t+950;
 soundHammer(ok);
 if(h.count===3){h.burst=false;game.active=null;game.guideId=null;onFaultResolved?.(h.id);if(exitReady()){game.lastMessage='All leaks sealed!';soundUnlock()}}
}
function start(){
 if(destroyed||game.mode!==READY)return false;
 game.mode=RUN;paused=false;initAudio();return true;
}
function pause(){paused=true;updateAudio()}
function resume(){if(destroyed)return;paused=false;if(game.mode===RUN||game.mode===CLIMB)initAudio();updateAudio()}
function startClimb(){
 if(game.mode!==RUN||!exitReady()||!nearExit()||game.active||game.hammer)return false;
 game.mode=CLIMB;game.climbT=0;game.x=exitPoint().x;game.y=exitPoint().y;
 game.dir='N';playerAnim='walk';suppressMovement=true;return true;
}
function valid(u,v){
 if(u<88||u>LENGTH-100||v<far(u)+20||v>fore(u)-NEAR_INSET-26)return false;
 for(const q of items){
   if(q.block===false)continue;
   let dx=(u-q.x)/(q.rx+9),dy=(v-q.y)/(q.ry+7);
   if(dx*dx+dy*dy<1)return false;
 }
 return true
}
// Shortest route round the cargo, on a coarse grid, then straightened.
function findRoute(from,to){
 const STEP=20, key=(i,j)=>i+','+j, cell=p=>[Math.round(p.x/STEP),Math.round(p.y/STEP)];
 const [si,sj]=cell(from), queue=[[si,sj]], parent=new Map([[key(si,sj),null]]);
 for(let q=0;q<queue.length&&queue.length<40000;q++){
   const [i,j]=queue[q];
   if(Math.hypot(i*STEP-to.x,j*STEP-to.y)<STEP*1.5){
     const route=[{x:to.x,y:to.y}];
     for(let p=[i,j];p;p=parent.get(key(...p)))route.unshift({x:p[0]*STEP,y:p[1]*STEP});
     const clear=(a,b)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/6);for(let k=1;k<n;k++)if(!valid(a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n))return false;return true};
     const short=[];let at=from,k=0;
     while(k<route.length){let far_=route.length-1;while(far_>k&&!clear(at,route[far_]))far_--;at=route[far_];short.push(at);k=far_+1}
     return short;
   }
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
     const a=i+di,b=j+dj,id=key(a,b);
     if(parent.has(id)||!valid(a*STEP,b*STEP))continue;
     parent.set(id,[i,j]);queue.push([a,b]);
   }
 }
 return null;
}
// Returns false when there is no route, so the player keeps control.
function autoWalk(dt){
 if(game.route===undefined){game.route=findRoute(game,exitPoint());game.routeWait=450}
 if(!game.route)return false;
 game.active=null;playerAnim='idle';
 if((game.routeWait-=dt)>0)return true;
 let step=.36*dt;
 while(step>0&&game.route.length){
   const p=game.route[0],dx=p.x-game.x,dy=p.y-game.y,d=Math.hypot(dx,dy);
   if(d>1){
     const nx=dx/d,ny=dy/d;
     game.dir=(ny<-.38?'N':ny>.38?'S':'')+(nx<-.38?'W':nx>.38?'E':'');playerAnim='run';
   }
   if(d<=step){game.x=p.x;game.y=p.y;step-=d;game.route.shift()}
   else{game.x+=dx/d*step;game.y+=dy/d*step;step=0}
 }
 if(!game.route.length)startClimb();
 return true;
}
function advance(dt){
 if(destroyed||paused)return;
 if(game.mode===CLIMB){
   drain(dt);
   game.climbT+=dt;game.t+=dt;game.animClock+=dt;playerAnim='walk';
   const f=clamp(game.climbT/CLIMB_MS,0,1);game.x=exitPoint().x+f*LADDER_SHIFT;game.y=exitPoint().y-f*LADDER_RISE;
   if(f>=1){game.reachedDeck=true;game.mode=WIN;playerAnim='idle';onDeckReached?.(snapshot())}return;
 }
 if(game.mode!==RUN)return;
 dt=clamp(dt,0,50);game.t+=dt;game.animClock+=dt;
 for(const h of game.holes)if(h.count<3&&game.t>=h.nextAt){
   h.burst=!h.burst;h.phaseStart=game.t;
   h.cycleMs=h.burst?nextBurstDuration():nextCalmDuration();
   h.nextAt=game.t+h.cycleMs;
   if(h.burst)soundSplash(h);
 }
 game.water=clamp(game.water+dt/FLOOD_MS_PER_LEAK_PERCENT*remaining(),0,100);
 if(exitReady())drain(dt);
 if(game.water>=100){game.mode=FAIL;game.hammer=null;onFlooded?.();return}
 const hm=game.hammer;
 if(hm&&!hm.hit&&game.t>=hm.impact)impact(hm);
 if(hm&&game.t>=hm.end)game.hammer=null;
 if(game.mode!==RUN)return;
 if(exitReady()&&!game.hammer&&autoWalk(dt))return;
 let {x:dx,y:dy}=input.getMovementInput();
 if(suppressMovement){if(!dx&&!dy)suppressMovement=false;else {dx=0;dy=0}}

 if(dy<0 && startClimb()) return;

 const running=input.isRunPressed();
 playerAnim='idle';
 // Arrow movement leaves repair mode without losing an attached plank or completed nails.
 if(game.active&&!game.hammer&&(dx||dy))game.active=null;
 if(!game.active&&!game.hammer&&(dx||dy)){
   let d=Math.hypot(dx,dy),speed=(running?.30:.195)*dt/d;
   game.dir=(dy<0?'N':dy>0?'S':'')+(dx<0?'W':dx>0?'E':'');
   let startX=game.x,startY=game.y,steps=Math.max(1,Math.ceil(speed/4));
   for(let i=0;i<steps;i++){
     if(valid(game.x+dx*speed/steps,game.y))game.x+=dx*speed/steps;
     if(valid(game.x,game.y+dy*speed/steps))game.y+=dy*speed/steps;
   }
   if(Math.hypot(game.x-startX,game.y-startY)>.01)playerAnim=running?'run':'walk';
 }
}
function drain(dt){game.water=clamp(game.water-dt*DRAIN_PERCENT_PER_MS,0,100)}
const draining=()=>exitReady()&&game.water>.5;
function performAction(){
 if(destroyed||paused||game.mode!==RUN||game.hammer)return false;
 initAudio();
 if(game.active){doStrike();return true}
 const h=closestHole();
 if(h){enterRepair(h);return true}
 return false
}
// Original procedural sound design. No downloaded audio files or external runtime requests.
const audio={ctx:null,master:null,waterGain:null,pan:null,owned:false,source:null,nodes:new Set(),nextCreak:0,lastSplash:-1};
function effectVolume(){return clamp(getEffectVolume?.()??1,0,1)}
function initAudio(){
 if(destroyed||effectVolume()===0)return;
 if(!audio.ctx){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{
   const ac=audio.ctx=sharedAudioContext??new AC(),master=audio.master=ac.createGain();audio.owned=!sharedAudioContext;master.gain.value=.62*effectVolume();master.connect(ac.destination);
   let buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),data=buf.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   audio.noise=buf;
   let src=audio.source=ac.createBufferSource();src.buffer=buf;src.loop=true;
   const filter=ac.createBiquadFilter();filter.type='bandpass';filter.frequency.value=1150;filter.Q.value=.52;
   const g=audio.waterGain=ac.createGain();g.gain.value=0;
   src.connect(filter).connect(g);
   if(ac.createStereoPanner){audio.pan=ac.createStereoPanner();g.connect(audio.pan).connect(master)}else g.connect(master);
   src.start();
  }catch(e){console.warn('Audio unavailable',e);return}
 }
 if(audio.ctx.state==='suspended')audio.ctx.resume().catch(()=>{});
}
function audible(){return !destroyed&&!paused&&effectVolume()>0&&audio.ctx?.state==='running'&&(game.mode===RUN||game.mode===CLIMB)}
function trackAudio(node){audio.nodes.add(node);node.onended=()=>{audio.nodes.delete(node);node.disconnect()}}
function noiseSound(duration,gain,frequency,type='bandpass',pan=0){
 if(!audible())return;
 const ac=audio.ctx,t=ac.currentTime,src=ac.createBufferSource();src.buffer=audio.noise;
 const f=ac.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.Q.value=.9;
 const g=ac.createGain();g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 src.connect(f).connect(g);
 if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p).connect(audio.master)}else g.connect(audio.master);
 trackAudio(src);src.start(t,Math.random()*.75);src.stop(t+duration);
}
function toneSound(f1,f2,duration,gain,type='sine'){
 if(!audible())return;const ac=audio.ctx,t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+duration);
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(gain,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g).connect(audio.master);trackAudio(o);o.start(t);o.stop(t+duration);
}
function soundHammer(ok){
 if(!audible())return;
 noiseSound(.12,.32,520,'lowpass');toneSound(ok?960:660,ok?510:260,.17,.06,'triangle');
 if(!ok)noiseSound(.16,.12,2300);
}
function soundSplash(h){
 if(!audible())return;
 let d=Math.hypot(game.x-h.visualX,game.y-h.visualY),gain=.16*Math.max(0,1-d/520)*(1-h.count*.23);
 if(gain<.009||audio.ctx.currentTime-audio.lastSplash<.055)return;audio.lastSplash=audio.ctx.currentTime;
 noiseSound(.25,gain,1900,'bandpass',(h.visualX-game.x)/500);
}
function soundUnlock(){if(audible()){toneSound(440,660,.32,.07,'triangle')}}
function updateAudio(){
 if(!audio.ctx||!audio.waterGain)return;
 let ac=audio.ctx,t=ac.currentTime,run=audible(),gain=0,weighted=0;
 if(run&&game.mode===RUN){
   for(const h of game.holes)if(pressure(h)){
     const d=Math.hypot(game.x-h.visualX,game.y-h.visualY),w=(1-h.count*.27)*Math.pow(Math.max(0,1-d/650),2);
     gain+=w;weighted+=w*clamp((h.visualX-game.x)/420,-1,1);
   }
   if(t>=audio.nextCreak){audio.nextCreak=t+rnd(3.8,8.2);toneSound(rnd(105,175),rnd(55,95),rnd(.55,1.1),.055,'triangle');noiseSound(.58,.09,310,'bandpass')}
 }
 audio.master.gain.setTargetAtTime(run?.62*effectVolume():0,t,.035);
 audio.waterGain.gain.setTargetAtTime(run?Math.min(.28,gain*.24):0,t,.035);
 audio.pan?.pan.setTargetAtTime(gain?weighted/gain:0,t,.05);
}
function destroyAudio(){
 for(const node of audio.nodes){try{node.stop()}catch{/* already ended */}node.disconnect()}
 audio.nodes.clear();
 if(audio.source){try{audio.source.stop()}catch{/* already stopped */}audio.source.disconnect()}
 audio.master?.disconnect();
 if(audio.owned&&audio.ctx&&audio.ctx.state!=='closed')audio.ctx.close().catch(()=>{});
 audio.ctx=null;audio.master=null;audio.noise=null;audio.waterGain=null;audio.pan=null;audio.source=null;
}
function canvas(w,h){let z=document.createElement('canvas');z.width=w;z.height=h;return z}
function path(c,points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function dot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
function shadow(c,x,y,rx,ry,alpha=.45){
 c.save();c.globalAlpha=alpha;c.drawImage(shadowImage,x-rx,y-ry,rx*2,ry*2);c.restore()
}
function polygonHull(c,offset=0,frontInset=0){
 const pts=[];for(let u=0;u<LENGTH;u+=16)pts.push([u,far(u)-offset]);pts.push([LENGTH,far(LENGTH)-offset],[LENGTH,fore(LENGTH)+offset-frontInset]);
 for(let u=LENGTH-8;u>=0;u-=16)pts.push([u,fore(u)+offset-frontInset]);pts.push([0,fore(0)+offset-frontInset]);path(c,pts)
}
function textures(){
  // Grain runs along the plank; a fixed seed keeps every visit identical.
  function mahogany(base,seed){
    const out=canvas(116,116),g=out.getContext('2d'),r=seeded(seed*7919);
    g.fillStyle=base;g.fillRect(0,0,116,116);
    for(let i=0;i<55;i++){
      const y=r()*116,x=r()*116-30,len=24+r()*92,bend=(r()-.5)*5;
      g.strokeStyle=r()<.62?`rgba(38,14,6,${.08+r()*.2})`:`rgba(226,146,82,${.06+r()*.14})`;
      g.lineWidth=1.6+r()*3.6;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+len/2,y+bend,x+len,y);g.stroke();
    }
    return out;
  }
  floorTex=['#7b4526','#86502c','#6f3d22','#804a2a'].map((col,i)=>mahogany(col,i+1));
  wallTex=['#6b3720','#8d4f29','#955830','#5f311d'].map((col,i)=>mahogany(col,i+11));
  shadowImage=canvas(64,64);let sc=shadowImage.getContext('2d'),sg=sc.createRadialGradient(32,32,0,32,32,32);sg.addColorStop(0,'#120b06');sg.addColorStop(1,'#120b0600');dot(sc,32,32,32,sg);
  board=canvas(126,36);const b=board.getContext('2d');
  b.drawImage(floorTex[0],0,0,116,116,2,2,122,32);
  b.fillStyle='#4b2b18';b.fillRect(0,31,126,5);b.fillRect(0,0,2,34);b.fillStyle='#b88a56';b.fillRect(2,1,122,2);
  for(let k=0;k<4;k++){b.strokeStyle='rgba(50,21,10,.32)';b.beginPath();b.moveTo(4,6+k*7);b.bezierCurveTo(36,4+k*7,78,10+k*7,121,6+k*7);b.stroke()}
  if(imgs["repair-plank"]){
    // Keep both bevelled ends and the 126x36 repair hit area.
    const p=imgs["repair-plank"];
    b.clearRect(0,0,126,36);
    b.drawImage(p,0,0,44,p.height,0,0,10,36);
    b.drawImage(p,44,0,p.width-88,p.height,10,0,106,36);
    b.drawImage(p,p.width-44,0,44,p.height,116,0,10,36);
  }
  const temp=canvas(256,256),hc=temp.getContext('2d');hc.drawImage(imgs.hammer,0,0,256,256);
  const a=hc.getImageData(0,0,256,256).data;let l=256,r=0,u=256,d=0;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(a[(y*256+x)*4+3]>20){l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);d=Math.max(d,y)}
  hammerCanvas=canvas(r-l+1,d-u+1);hammerCanvas.getContext('2d').drawImage(temp,l,u,r-l+1,d-u+1,0,0,r-l+1,d-u+1);
  // Crop transparent margins of exact 128x128 prop-sheet cells; keep bottom anchor.
  function cell(img,x,y,w,h){
    let cc=canvas(w,h),ct=cc.getContext('2d');ct.drawImage(img,x,y,w,h,0,0,w,h);
    const a=ct.getImageData(0,0,w,h).data;let l=w,r=0,t=h,b=0;
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(a[(yy*w+xx)*4+3]>12){l=Math.min(l,xx);r=Math.max(r,xx);t=Math.min(t,yy);b=Math.max(b,yy)}
    if(l>r)return null;let out=canvas(r-l+1,b-t+1);let g=out.getContext('2d');g.filter='brightness(1.27) sepia(.27) saturate(1.04)';g.drawImage(cc,l,t,out.width,out.height,0,0,out.width,out.height);return out
  }
  for(let ro=0;ro<6;ro++)for(let co=0;co<8;co++)propsAtlas[ro*8+co]=cell(imgs.props,co*128,ro*128,128,128)
  // Barrels, buckets and baskets get the reddish oak of the barrels on the quay.
  for(const id of [16,17,18,19,20,21,26,27,28,29,30,31,32,33,34,35]){
    const im=propsAtlas[id];if(!im)continue;
    const out=canvas(im.width,im.height),g=out.getContext('2d');
    g.filter='brightness(1.5) sepia(.85) saturate(1.9) hue-rotate(-14deg)';g.drawImage(im,0,0);
    propsAtlas[id]=out;
  }
}
function tilePlank(c,x,y,w,h,tex,shade=0){
 c.drawImage(tex,0,0,tex.width,tex.height,x,y,w,h);
 if(shade){c.fillStyle=shade;c.fillRect(x,y,w,h)}
 c.fillStyle='#21130d8a';c.fillRect(x,y+h-1,w,1);c.fillRect(x+w-1,y,1,h);
 c.fillStyle='#e8a96c26';c.fillRect(x,y,w,1)
}
function timber(c,x,y,w,h,variant=0){
 c.drawImage(wallTex[variant%wallTex.length],0,0,116,116,x,y,w,h);
 c.fillStyle='#1f110b65';c.fillRect(x+w*.73,y,w*.27,h);
 c.fillStyle='#d59a5360';c.fillRect(x,y,2,h);
 c.strokeStyle='#26150e';c.lineWidth=1.6;c.strokeRect(x,y,w,h)
}
function railPoint(u,z){return [u+z*45,far(u)-z*WALL_HEIGHT-18*Math.sin(z*Math.PI)]}
function railSection(c,u0,u1,z0,z1,tex,shade){
 const a=railPoint(u0,z0),b=railPoint(u1,z0),d=railPoint(u0,z1),e=railPoint(u1,z1);
 path(c,[a,b,e,d]);c.save();c.clip();
 c.transform((b[0]-a[0])/(u1-u0),(b[1]-a[1])/(u1-u0),(d[0]-a[0])/42,(d[1]-a[1])/42,a[0],a[1]);tilePlank(c,0,0,u1-u0,42,tex,shade);c.restore();
 c.strokeStyle='#21130e99';c.lineWidth=1.5;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
}
function beamStroke(c,points,width,shade){
 c.save();c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(...points[0]);c.bezierCurveTo(...points[1],...points[2],...points[3]);c.strokeStyle='#180f09';c.lineWidth=width+3;c.stroke();
 c.strokeStyle=c.createPattern(wallTex[3],'repeat');c.lineWidth=width;c.stroke();
 c.strokeStyle=shade||'#81502c55';c.lineWidth=width;c.stroke();c.strokeStyle='#d8a46a24';c.lineWidth=width*.38;c.stroke();c.restore();
}
function drawRib(c,u,small=false){
 if(imgs["hull-rib"]){
   const bottom=railPoint(u,0), top=railPoint(u,1);
   const straight=Math.round((u-70)/221)%4===2;
   const image=imgs[straight?"wall-beam":"hull-rib"];
   const height=bottom[1]-top[1]+16, w=height*image.width/image.height;
   c.save();
   c.translate(bottom[0],bottom[1]+6);
   c.transform(1,0,straight?-45/height:-26/height,1,0,0);
   c.drawImage(image,-w*(straight ? .5 : .58),-height,w,height);
   c.restore();
   return;
 }
 const a=railPoint(u,0),b=railPoint(u,.34),d=railPoint(u,.72),e=railPoint(u,1);
 beamStroke(c,[[a[0]+10,a[1]+10],[b[0]-18,b[1]],[d[0]+7,d[1]-5],[e[0]+25,e[1]-11]],small?18:27,'#a36c3350')
 c.save();c.translate(a[0]+6,a[1]-10);c.rotate(.18);c.fillStyle='#3f3931';c.fillRect(-12,-15,26,10);dot(c,-6,-10,2,'#aaa18b');dot(c,8,-10,2,'#aaa18b');c.restore()
}
function drawLamp(c,x,y,size=1,chain=26){
 c.save();c.translate(x,y);c.scale(size,size);
 c.strokeStyle='#382a1c';c.lineWidth=2.5;for(let i=0;i<chain/5;i++){c.beginPath();c.ellipse(0,-i*5-13,2,3,0,0,7);c.stroke()}
 if(imgs["lantern-brass"]){c.restore();return;}
 if(imgs.lantern){
   c.drawImage(imgs.lantern,-14,-29,28,58);
   c.restore();return;
 }
 c.fillStyle='#271f1a';c.beginPath();c.moveTo(-14,-12);c.lineTo(0,-18);c.lineTo(14,-12);c.lineTo(12,-8);c.lineTo(-12,-8);c.closePath();c.fill();
 let g=c.createLinearGradient(-11,0,10,0);g.addColorStop(0,'#694323');g.addColorStop(.3,'#f7bd52');g.addColorStop(.5,'#fff4c0');g.addColorStop(.7,'#ffce59');g.addColorStop(1,'#725029');c.fillStyle=g;c.fillRect(-10,-7,20,26);
 c.fillStyle='#3a2b20';c.fillRect(-14,19,28,5);c.fillRect(-11,-9,3,28);c.fillRect(8,-9,3,28);c.fillRect(-1,-9,2,28);c.fillRect(-11,4,22,2);c.fillStyle='#fff6d1';c.fillRect(-2,8,4,8);c.restore()
}
function coil(c,x,y,s=1){
 if(imgs["rope-coil"]){
   shadow(c,x,y,37*s,19*s,.48);
   c.drawImage(imgs["rope-coil"],x-36*s,y-19*s,72*s,45*s);return;
 }
 c.save();c.translate(x,y);c.scale(s,s*.54);shadow(c,0,0,35,33,.45);
 for(let i=0;i<340;i++){let a=i*.16,r=33-i*.076,xx=Math.cos(a)*r,yy=Math.sin(a)*r;c.lineCap='round';c.strokeStyle='#33200f';c.lineWidth=5;c.beginPath();c.moveTo(xx,yy);c.lineTo(Math.cos(a+.16)*(r-.076),Math.sin(a+.16)*(r-.076));c.stroke();c.strokeStyle=i%4===0?'#c5a16c':'#a47e4c';c.lineWidth=3.4;c.stroke()}
 c.strokeStyle='#997346';c.lineWidth=4;c.beginPath();c.moveTo(5,2);c.bezierCurveTo(20,8,18,-27,50,-10);c.stroke();c.restore()
}
// Stands a rendered prop on the boards; its left front corner is its lowest point.
function stand(c,name,u,w){
 const im=imgs["art-"+name],h=w*im.height/im.width,y=far(u-w/2)+30;
 shadow(c,u+4,far(u)+22,w*.66,w*.17,.6);c.drawImage(im,u-w/2,y-h,w,h);
}
function drawShelf(c,u){
 if(imgs["art-shelf"]){stand(c,'shelf',u,116);return;}
 let bx=u,by=far(u)-6;c.save();c.translate(bx,by);c.transform(1,SLOPE,0,1,0,0)
 timber(c,-65,-154,130,152,1);timber(c,-70,-155,9,164,0);timber(c,62,-155,10,164,0);
 for(let row=0;row<3;row++){
   let yy=-113+row*49;
   for(let i=0;i<3;i++){let im=propsAtlas[(row===0?[8,10,13]:row===1?[0,6,2]:[24,25,40])[i]];if(im){let ww=29+((row+i)%2)*5,hh=ww*im.height/im.width;c.drawImage(im,-51+i*40,yy-hh,ww,hh)}}
   timber(c,-65,yy,132,8,row)
 }
 c.restore()
}
function ropeLine(c,points,w=4){
 c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#342314';c.lineWidth=w+2;c.stroke();
 c.strokeStyle='#b48d56';c.lineWidth=w;c.stroke();c.strokeStyle='#dbc18a70';c.lineWidth=w*.33;c.stroke();
}
function drawNet(c,x,y){
 if(imgs["net"]){c.drawImage(imgs["net"],x-59,y-15,118,135);return;}
 c.save();c.translate(x,y);const W=112,H=99;
 ropeLine(c,[[-W/2,-14],[-W*.23,-7],[W*.23,-7],[W/2,-14]],6);
 let pt=(i,j)=>[-W/2+i*W/8+Math.sin(j*.43)*7, j*H/7+Math.sin(i*Math.PI/8)*18];
 for(let j=0;j<7;j++)for(let i=0;i<=8;i++){
  if(i<8)ropeLine(c,[pt(i,j),pt(i+1,j+1)],2);
  if(i>0)ropeLine(c,[pt(i,j),pt(i-1,j+1)],2);
 }
 for(let i=0;i<9;i++)dot(c,...pt(i,7),2.4,'#af8a53');
 c.restore();
}
function drawHangingRope(c,x,y){
 if(imgs["rope-hanging"]){c.drawImage(imgs["rope-hanging"],x-28,y-17,56,126);return;}
 c.save();c.translate(x,y);
 for(let i=0;i<8;i++){
  c.beginPath();c.ellipse((i-3.5)*2,34+i*.6,18+i*1.4,45-i*.7,.10,0,Math.PI*2);c.strokeStyle='#392719';c.lineWidth=5;c.stroke();c.strokeStyle='#b18a55';c.lineWidth=3.2;c.stroke();
 }
 ropeLine(c,[[0,-17],[0,-2],[-21,15],[-27,49],[-22,82],[-35,98]],5);c.restore()
}
function ironPath(c,points,w){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#211c19';c.lineWidth=w+3;c.lineCap='round';c.lineJoin='round';c.stroke();
 c.strokeStyle='#5f645f';c.lineWidth=w;c.stroke();c.strokeStyle='#a49f86';c.lineWidth=w*.25;c.stroke();
}
function drawAnchor(c,x,y,sz=1){
 c.save();c.translate(x,y);c.rotate(-.18);c.scale(sz,sz);
 shadow(c,0,0,56,14,.5);
 if(imgs.anchor){c.drawImage(imgs.anchor,-55,-139,110,142);c.restore();return;}
 c.strokeStyle='#211c19';c.lineWidth=11;c.beginPath();c.arc(0,-117,10,0,7);c.stroke();c.strokeStyle='#777d72';c.lineWidth=6;c.stroke();
 ironPath(c,[[0,-104],[0,-9]],12);ironPath(c,[[-31,-86],[31,-86]],10);
 c.beginPath();c.moveTo(-48,-43);c.quadraticCurveTo(-43,-4,0,-7);c.quadraticCurveTo(43,-4,48,-43);c.strokeStyle='#24201d';c.lineWidth=12;c.stroke();c.strokeStyle='#656b61';c.lineWidth=8;c.stroke();
 for(let k of [-1,1]){path(c,[[k*48,-56],[k*62,-27],[k*33,-33]]);c.fillStyle='#77776a';c.fill();c.strokeStyle='#25221d';c.lineWidth=2;c.stroke()}
 c.restore();
}
function drawPulley(c,x,y){
 if(imgs["pulley"]){c.drawImage(imgs["pulley"],x-24,y-54,48,131);return;}
 c.save();c.translate(x,y);ropeLine(c,[[-20,-50],[-20,26],[-16,43],[0,48],[15,42],[19,25],[19,-54]],4);
 ellipse(c,0,0,24,34,'#2b2015');ellipse(c,0,0,20,30,'#946535');ellipse(c,0,0,13,21,'#55412a');ellipse(c,0,0,8,15,'#bd9a62');dot(c,0,0,5,'#38352d');
 timber(c,-24,-7,48,13,0);dot(c,0,0,4,'#b6ab91');ropeLine(c,[[15,43],[19,70],[14,92]],3);c.restore()
}
function drawWallGear(c){
 for(const g of WALL_GEAR){
   let x=g.u,y=far(x);
   if(g.kind==='net')drawNet(c,x,y-205);
   if(g.kind==='rope')drawHangingRope(c,x,y-150);
   if(g.kind==='anchor'){drawAnchor(c,x+12,y+7,.87);coil(c,x+53,y+3,.50)}
   if(g.kind==='pulley'){drawPulley(c,x,y-161);drawHangingRope(c,x+57,y-146)}
 }
}
function drawExitLadder(c){
 const {x,y}=exitPoint(),open=exitReady(),rise=LADDER_RISE;
 c.save();c.translate(x,y);
 const top=-rise,tx=LADDER_SHIFT,base=-10;
 shadow(c,0,2,48,13,.42);
 // Ladder continues above the visible hold.
 c.save();c.globalAlpha=open?1:.64;
 if(imgs["rope-ladder"]){
   const height=base-top-8;
   const w=height*imgs["rope-ladder"].width/imgs["rope-ladder"].height;
   c.transform(1,0,-tx/height,1,tx,top+12);
   c.drawImage(imgs["rope-ladder"],-w/2,0,w,height);
 }else{
 for(let k of [-1,1]){
  const pts=[];
  for(let i=0;i<=4;i++){const f=i/4;pts.push([tx*(1-f)+k*(29-f),top+12+(base-top-12)*f])}
  ropeLine(c,pts,5);
 }
 const n=Math.ceil((rise-26)/16);
 for(let i=0;i<n;i++){
  let f=i/(n-1),xx=tx*(1-f),yy=top+16+(base-top-16)*f;
  timber(c,xx-30,yy,60,8,i%3);
  dot(c,xx-26,yy+4,4,'#9f7b48');dot(c,xx+26,yy+4,4,'#9f7b48');
 }
 }
 c.restore();
 if(!open&&imgs["ladder-lock"]){
   const hang=-115, lean=LADDER_SHIFT*(1-(hang-(top+12))/(base-top-8));
   c.save();c.translate(lean,hang);
   const glow=c.createRadialGradient(0,0,4,0,0,40);glow.addColorStop(0,'rgba(255,208,120,.55)');glow.addColorStop(1,'rgba(255,190,90,0)');dot(c,0,0,40,glow);
   c.shadowColor='rgba(8,5,3,.75)';c.shadowBlur=9;c.shadowOffsetY=4;
   c.drawImage(imgs["ladder-lock"],-21,-24,42,48);
   c.restore();
 }else if(!open){
   c.save();c.translate(16,-115);c.fillStyle='#201b15dd';c.beginPath();c.roundRect(-17,-14,34,34,4);c.fill();
   c.strokeStyle='#b6aa89';c.lineWidth=4;c.beginPath();c.arc(0,-5,7,Math.PI,0);c.stroke();c.fillStyle='#8a806c';c.fillRect(-10,-5,20,17);dot(c,0,1,2.2,'#332c23');c.restore();
 }else if(game.mode===RUN){
   c.strokeStyle='#e8c37f';c.lineWidth=2;c.beginPath();c.ellipse(0,0,42,12,0,0,Math.PI*2);c.stroke();
 }
 c.restore();
}
function pallet(c,u,v,w,h){
 const y=center(u)+v;c.save();c.translate(u,y);c.transform(1,SLOPE,.18,1,0,0);
 shadow(c,5,7,w*.57,h*.62,.4);
 for(let xx=-w/2;xx<w/2;xx+=19)timber(c,xx,-h/2,17,h,Math.floor(xx/19+100)%4);
 c.restore()
}
function setupWorld(){
 textures();const rng=seeded(964287);
 terrain=canvas(LENGTH+240,WORLD_H+TERRAIN_Y+100);let c=terrain.getContext('2d');
 c.translate(85,TERRAIN_Y); // accommodate stern and tall frames safely in offscreen cache
 // Solid interior hull underpainting seals sub-pixel seams between strakes.
 // The outline is never visible because the camera is constrained inside it.
 const backing=[];for(let u=0;u<=LENGTH;u+=10)backing.push(railPoint(u,1));
 for(let u=LENGTH;u>=0;u-=10)backing.push([u,fore(u)+138]);
 path(c,backing);c.fillStyle='#583c28';c.fill();
 // projection-aware deck surface.
 c.save();polygonHull(c);c.clip();
 c.fillStyle='#50321d';c.fillRect(0,0,LENGTH,WORLD_H);
 c.transform(1,SLOPE,0,1,0,BASE);
 {
   const boards=[2,7,15,16].map(id=>{
     const tile=canvas(128,128),q=tile.getContext('2d');
     q.setTransform(1,-1,2,2,-64,64);q.drawImage(imgs.floor,id%3*128,Math.floor(id/3)*64,128,64,0,0,128,64);
     return tile;
   });
   c.fillStyle='#b17a42';c.fillRect(0,-520,LENGTH,1040);
   for(let j=0;j<52;j++)for(let i=-1;i<Math.ceil(LENGTH/215)+1;i++){
     const x=i*215+(j*73)%215,y=j*20-520;
     c.save();path(c,[[x,y],[x+215,y],[x+221,y+20],[x+6,y+20]]);c.clip();
     c.drawImage(boards[(i+5*j+5)%4],5,5,118,118,x,y,222,20);c.restore();
     c.fillStyle='#2d130c99';c.fillRect(x,y,215,1);
     c.strokeStyle='#2a1208cc';c.lineWidth=1.8;c.beginPath();c.moveTo(x,y);c.lineTo(x+6,y+20);c.stroke();
     c.strokeStyle='#f2c48a55';c.lineWidth=1;c.beginPath();c.moveTo(x+1.6,y);c.lineTo(x+7.6,y+20);c.stroke();
     ellipse(c,x+7,y+5,1.5,1,'#4e3223');ellipse(c,x+10,y+14,1.5,1,'#4e3223');
   }
   c.fillStyle='#ffac502c';c.fillRect(0,-520,LENGTH,1040);
 }
 c.restore();
 // hull rim, projecting fore and aft limits from deck plan.
 c.save();polygonHull(c,1);c.strokeStyle='#1a110d';c.lineWidth=21;c.stroke();c.strokeStyle='#8b552e';c.lineWidth=13;c.stroke();c.strokeStyle='#c28b53';c.lineWidth=2.4;c.stroke();c.restore();
 // Follow the curved hull with thin slices, alternating the two wood panels.
 if(imgs["hull-wall-01"]){
   for(let row=0;row<2;row++){
     const span=884;
     for(let u=0;u<LENGTH;u+=8){
       const du=Math.min(8,LENGTH-u), offset=u+span-70;
       const tex=imgs[(Math.floor(offset/span)+row)%2?"hull-wall-02":"hull-wall-01"];
       const a=railPoint(u,1-row*.5), b=railPoint(u+du,1-row*.5), d=railPoint(u,.5-row*.5);
       const sourceX=10+(offset%span)/span*(tex.width-20);
       c.save();
       c.transform(1,(b[1]-a[1])/du,(d[0]-a[0])/(d[1]-a[1]),1,a[0],a[1]);
       c.drawImage(tex,sourceX,9,(du+1)/span*(tex.width-20),tex.height-18,0,0,du+1,d[1]-a[1]+1);
       c.restore();
     }
   }
 }else
 // Dark continuous wooden hull, laid in longitudinal strakes.
 for(let row=0;row<11;row++){
   let z0=row/11,z1=(row+1)/11,x=0;
   while(x<LENGTH){let w=Math.min(168+((Math.floor(x/87)+row*5)%5)*21,LENGTH-x);
     railSection(c,x,x+w,z0,z1,wallTex[(row+Math.floor(x/160))%wallTex.length],row>4?'#100c093e':'#21130b1f');x+=w}
 }
 // Continuous top edge, lintels, curved ribs, and end bulkhead.
 c.beginPath();for(let u=0;u<=LENGTH;u+=8){let p=railPoint(u,1);u?c.lineTo(...p):c.moveTo(...p)}c.strokeStyle='#1c120b';c.lineWidth=27;c.stroke();c.strokeStyle=c.createPattern(wallTex[0],'repeat');c.lineWidth=19;c.stroke();c.strokeStyle='#b67f4850';c.lineWidth=4;c.stroke();
 for(let u=70;u<LENGTH-30;u+=221){
   drawRib(c,u);ribs.push(u);
   let a=railPoint(u,1);beamStroke(c,[[a[0],a[1]],[a[0]+30,a[1]+9],[a[0]+60,a[1]+27],[a[0]+74,a[1]+36]],20,'#4b321e66')
 }
 // Gilded mouldings: one along the foot of the wall, one above the repair area.
 for(const [z,w] of [[.02,7],[.43,9]]){
   const line=(dy,col,size)=>{c.beginPath();for(let u=0;u<=LENGTH;u+=8){const p=railPoint(u,z);u?c.lineTo(p[0],p[1]+dy):c.moveTo(p[0],p[1]+dy)}c.strokeStyle=col;c.lineWidth=size;c.stroke()};
   line(w*.8,'#0a050355',w+3);line(1,'#2a1606',w+2);line(0,'#7d4f14',w);line(-w*.1,'#b98428',w*.7);line(-w*.2,'#e9b44c',w*.4);line(-w*.27,'#fff0b8',w*.14);
 }
 for(const u of ribs)for(const z of [.045,.43]){
   const [x,y]=railPoint(u,z);
   ellipse(c,x+2,y+7,18,5,'#0b060388');c.drawImage(imgs["brass-plate"],x-18,y-8,36,16);
 }
 // Iron scuppers along the foot of the wall, where the water leaves once the hull is tight.
 for(const drain of SCUPPERS){
   const u=drain[0],y=scupperY(drain);ellipse(c,u+2,y+4,23,11,'#0b060399');c.drawImage(imgs.scupper,u-22,y-16,44,31);
 }
 // Stern bulkhead.
 let b=railPoint(0,1);
 path(c,[[0,fore(0)],[0,far(0)],[b[0],b[1]],[-25,fore(0)-115]]);c.save();c.clip();c.fillStyle=c.createPattern(wallTex[1],'repeat');c.fillRect(-30,-100,90,800);c.fillStyle='#1d100c55';c.fillRect(-30,-100,90,800);c.restore()
 for(let n=0;n<7;n++){let y=far(0)+n*(2*width(0)/7);c.strokeStyle='#160e09aa';c.lineWidth=2;c.beginPath();c.moveTo(0,y);c.lineTo(-19,y-115);c.stroke()}
 // Rear wall furniture; the near face is a low cutaway, viewed exclusively from inside.
 for(let u of SHELVES)drawShelf(c,u);
 drawWallGear(c);
 for(let u=0;u<LENGTH;u+=110){
   const end=Math.min(LENGTH,u+110),y=fore(u)-NEAR_INSET,ey=fore(end)-NEAR_INSET;
   c.save();c.translate(u,y);c.transform(1,(ey-y)/(end-u),0,1,0,0);
   // Interior sill on deck: no vertical outside-facing hull panels.
   timber(c,0,-3,end-u,18,2);timber(c,0,15,end-u,30,1);
   c.fillStyle='#25181050';c.fillRect(0,15,end-u,30);
   timber(c,0,43,end-u,9,3);
   c.restore();
 }
 drawOutboard(c);
 // Minor stored wood planks and rope coils as textured geometry.
 for(let u of WOOD_STACKS){
   if(imgs["art-planks"]){stand(c,'planks',u,112);continue;}
   let yy=far(u)+8;c.save();c.translate(u,yy);
   for(let i=0;i<3;i++){c.save();c.translate(-26+i*16,0);c.rotate(-.18-i*.05);timber(c,0,-86-i*8,13,86+i*8,i);c.restore()}
   c.restore()
 }
 for(let u of [275,920,1470,2015,2450,2940,3380]){coil(c,u,center(u)+128,.62+rng()*.18)}
 // Flush cargo hatches and drainage grates, built from existing timber texture.
 for(const [u,v,w,h] of [[745,18,98,62],[1915,50,116,76],[2760,-35,96,60]]){
   const y=center(u)+v;c.save();c.translate(u,y);c.transform(1,SLOPE,.23,1,0,0);
   shadow(c,0,3,w*.65,h*.69,.32);timber(c,-w/2,-h/2,w,h,3);c.fillStyle='#23180e';c.fillRect(-w/2+8,-h/2+8,w-16,h-16);
   for(let x=-w/2+12;x<w/2-8;x+=12)timber(c,x,-h/2+8,4,h-16,1);
   for(let y=-h/2+14;y<h/2-8;y+=12)timber(c,-w/2+8,y,w-16,3,1);
   for(let x of [-w/2+5,w/2-5])for(let y of [-h/2+5,h/2-5])dot(c,x,y,2.4,'#bfaa83');c.restore()
 }
 // Warm local illumination around mounted lanterns.
 lamps=[95,520,880,1250,1650,2010,2355,2700,3100,3400].map((u,i)=>({x:u+40,y:far(u)-110,groundY:far(u)+90,size:.82+rng()*.18,seed:i}))
 for(let l of lamps)drawLamp(c,l.x,l.y,l.size,28);
 c.save();c.globalCompositeOperation='source-atop';
 let g=c.createLinearGradient(0,0,0,1600);g.addColorStop(0,'#0b10157d');g.addColorStop(.5,'#170e0b25');g.addColorStop(1,'#0d101447');c.fillStyle=g;c.fillRect(-85,-TERRAIN_Y,LENGTH+240,WORLD_H+TERRAIN_Y);c.restore();
 for(const l of lamps){
   c.save();c.globalCompositeOperation='source-atop';
   let g=c.createRadialGradient(l.x,l.y,5,l.x,l.y,166);g.addColorStop(0,'#ffd08178');g.addColorStop(.32,'#e8a54b43');g.addColorStop(1,'#cd742100');dot(c,l.x,l.y,166,g);
   let f=c.createRadialGradient(l.x,l.groundY,4,l.x,l.groundY,158);f.addColorStop(0,'#ffcc7956');f.addColorStop(.48,'#f6b04b20');f.addColorStop(1,'#ffb95c00');dot(c,l.x,l.groundY,158,f);c.restore();
 }
 // Purposeful clusters leaving a wide, continuous central walkway and the ladder clear.
 pillars=[];
 function add(u,v,id,desiredWidth,block=true){
  const im=propsAtlas[id];if(!im)return;let y=center(u)+v,h=desiredWidth*im.height/im.width;
  if(u<90||u>LENGTH-90||y<far(u)+26||y>fore(u)-NEAR_INSET-22)return;
  if(Math.hypot(u-exitPoint().x,y-exitPoint().y)<140)return;
  items.push({x:u,y,id,w:desiredWidth,h,rx:Math.min(45,desiredWidth*.39),ry:Math.min(23,desiredWidth*.23),block});
 }
 // Every group has a specific arrangement: stored barrels, crates, small gear and sacks.
 const groups=[
  [205,142,[[0,0,18,100],[59,-11,27,54],[-55,23,2,45],[22,50,24,58]]],
  [340,-248,[[0,0,36,90],[75,15,26,53],[-56,12,0,45]]],
  [620,145,[[0,-13,37,97],[66,2,24,57],[-60,31,3,46],[35,43,16,36]]],
  [790,-260,[[0,0,19,97],[65,10,27,49],[-43,39,12,37]]],
  [980,150,[[0,0,25,74],[55,-6,36,79],[-56,18,2,37]]],
  [1180,-242,[[0,0,40,76],[62,4,26,49],[-51,32,17,36]]],
  [1430,130,[[0,0,20,97],[56,-10,26,49],[-62,33,0,44],[46,38,2,40]]],
  [1680,-255,[[0,0,36,92],[69,10,25,60],[-60,28,1,47]]],
  [1840,150,[[0,0,38,95],[-67,19,27,50],[68,18,24,54]]],
  [2230,142,[[0,-4,23,70],[-60,12,36,81],[63,18,35,45],[16,42,0,41]]],
  [2320,-252,[[0,0,18,100],[69,15,26,51],[-59,32,13,35]]],
  [2620,151,[[0,0,19,98],[61,-4,27,53],[-48,34,2,42]]],
  [2750,-246,[[0,0,37,90],[70,15,24,58],[-62,27,3,42]]],
  [3030,138,[[0,0,40,74],[-59,0,25,66],[66,21,27,51],[10,45,1,41]]],
  [3390,132,[[0,0,22,67],[-57,24,26,49],[48,27,0,40]]]
 ];
 for(const [u,v,g] of groups){
  if([620,980,1680,2230,2750,3030].includes(u))pallet(c,u,v+14,174,75);
  for(const [dx,dy,id,w] of g)add(u+dx,v+dy,id,w);
 }
 // Stores stacked close to the two long walls.
 for(const [u,v,g] of EXTRA_CARGO)for(const [dx,dy,id,w] of g)add(u+dx,v+dy,id,w);
 // Keep isolated pieces few; their occupied footprint matches the visible bases.
 for(const [u,v,id,w] of [[1110,14,17,35],[2070,-72,0,43],[2810,27,26,44]])add(u,v,id,w);
}
// Newer barrel and crate pictures; the footprint of every item is unchanged.
const CARGO_ART=id=>id<=3?'sacks':id>=18&&id<=21?'barrels':id===26||id===27?'barrel':id>=36&&id<=39?'crates':id>=40||id>=22&&id<=25?'crate':null;
const CARGO_HEIGHT={sacks:55,barrels:96,barrel:77,crates:108,crate:67};
function drawCargo(c,o){
 let im=propsAtlas[o.id];if(!im)return;shadow(c,o.x,o.y,o.w*.57,o.w*.26,.55);
 const kind=CARGO_ART(o.id),art=imgs["art-"+kind];
 if(art){const h=CARGO_HEIGHT[kind],w=h*art.width/art.height;c.drawImage(art,o.x-w/2,o.y-h+3,w,h)}
 else c.drawImage(im,o.x-o.w/2,o.y-o.h,o.w,o.h)
 if(game.water>9){
  const wet=width(o.x)*Math.min(1,game.water/100*1.085);
  if(o.y<far(o.x)+wet||o.y>fore(o.x)-NEAR_INSET-wet)ellipse(c,o.x,o.y+1,o.w*.40,4,'#87bdc82b')
 }
}
// Past the low front wall there is no more floor: the cutaway falls into the ship's own shadow.
function drawOutboard(c){
 const foot=u=>fore(Math.max(0,Math.min(LENGTH,u)))-NEAR_INSET+50;
 const along=dy=>{const pts=[];for(let u=-90;u<LENGTH+160;u+=20)pts.push([u,foot(u)+dy]);pts.push([LENGTH+160,foot(LENGTH+160)+dy]);return pts};
 const stroke=(dy,color,size)=>{c.beginPath();along(dy).forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle=color;c.lineWidth=size;c.stroke()};
 path(c,[...along(0),...along(520).reverse()]);c.fillStyle='#120b08';c.fill();
 // the heads of the frames under the wall, barely catching the lantern light
 for(let u=70;u<LENGTH;u+=221){
   const y=foot(u)+8,fade=c.createLinearGradient(0,y,0,y+92);
   fade.addColorStop(0,'#3d2415');fade.addColorStop(1,'#120b0800');
   path(c,[[u,y],[u+30,y-3],[u+36,y+92],[u+6,y+95]]);c.fillStyle=fade;c.fill();
   c.beginPath();c.moveTo(u,y);c.lineTo(u+6,y+74);c.strokeStyle='#6b432633';c.lineWidth=2;c.stroke();
 }
 stroke(18,'#00000066',24);
 stroke(7,'#1b0f0a',16);stroke(12,'#3a2114',4);stroke(-1,'#241208',9);stroke(-2,'#8a6423',4);
}
function drawWater(c){
 const f=game.water/100;if(f<=.013)return;
 c.save();polygonHull(c,0,NEAR_INSET);c.clip();
 // The two tides are one shape: where they meet they share an edge, never overlap.
 const back=[],front=[];
 for(let u=0;u<=LENGTH;u+=11){
   const top=far(u), bottom=fore(u)-NEAR_INSET;
   const reach=side=>Math.max(0,width(u)*Math.min(1,f*1.085)+(Math.sin(u*.039+game.t*.004+side)*4+Math.sin(u*.017-game.t*.002+side*2)*3)*Math.min(1,f*6));
   let a=top+reach(-1), b=bottom-reach(1); const gap=b-a;
   if(gap<0)a=b=Math.max(top,Math.min(bottom,(a+b)/2));
   back.push({u,edge:top,line:a,gap});front.push({u,edge:bottom,line:b,gap});
 }
 c.beginPath();
 for(const [upper,lower] of [[back.map(p=>[p.u,p.edge]),back.map(p=>[p.u,p.line])],[front.map(p=>[p.u,p.line]),front.map(p=>[p.u,p.edge])]]){
   upper.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
   for(let i=lower.length-1;i>=0;i--)c.lineTo(...lower[i]);
   c.closePath();
 }
   c.save();c.clip();
   let g=c.createLinearGradient(0,200,500,1250);g.addColorStop(0,'rgba(17,76,91,.65)');g.addColorStop(.5,'rgba(21,116,137,.51)');g.addColorStop(1,'rgba(9,61,83,.70)');
   c.fillStyle=g;c.fillRect(0,0,LENGTH,WORLD_H);
   for(let l of lamps){
     let x=l.x, y0=l.groundY-65;
     c.save();c.translate(x,y0);c.scale(.53,1.35);
     let gr=c.createRadialGradient(0,45,0,0,45,100);gr.addColorStop(0,'#ffdc8b79');gr.addColorStop(.38,'#f7b05e42');gr.addColorStop(1,'#dda14500');dot(c,0,45,100,gr);
     c.restore();
     for(let j=0;j<23;j++){let y=y0+j*6+(game.t*.014)%6, fade=1-j/25, w=(12+31*fade)*( .45+.55*Math.abs(Math.sin(j*2.7+game.t*.003)));let xx=x+Math.sin(j*2.13+game.t*.0025)*12;
      c.fillStyle='rgba(255,206,126,'+(.07+.30*fade)+')';c.fillRect(xx-w/2,y,w,1.5);
      if(j%3===0){c.fillStyle='rgba(255,237,178,'+(.18*fade)+')';c.fillRect(xx-5,y,10,1.5)}
     }
   }
   for(const side of [-1,1])for(let u=30;u<LENGTH;u+=43){
     const v=center(u)+side*width(u)*(1-Math.min(f,.9)*.5)-(side===1?NEAR_INSET:0)+Math.sin(u*.05+game.t*.001)*18;
     c.strokeStyle='#b6e5e52b';c.lineWidth=.8;c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+12,v-3,u+25,v+1);c.stroke();
   }
   c.restore();
 // Foam only along open water edges; it fades away as the two sides close in.
 for(const line of [back,front])for(let i=1;i<line.length;i++){
   const p=line[i-1],q=line[i],alpha=Math.min(1,f*8)*Math.max(0,Math.min(1,q.gap/60));
   if(alpha<=0)continue;
   c.globalAlpha=alpha;c.beginPath();c.moveTo(p.u,p.line);c.lineTo(q.u,q.line);
   c.strokeStyle='#b9e6db50';c.lineWidth=1.6;c.stroke();c.strokeStyle='#4eacbe40';c.lineWidth=3;c.stroke();
 }
 c.globalAlpha=1;
 if(draining())drawWhirlpools(c,f);
 c.restore()
}
// Spinning vortex over each scupper, with foam being pulled into it.
function drawWhirlpools(c,f){
 const alpha=Math.min(1,f*9);c.save();c.lineCap='round';
 for(const drain of SCUPPERS){
   const u=drain[0],away=drain[1]==='front'?-1:1;
   if(u<camera.x-140||u>camera.x+SW+140)continue;
   const y=scupperY(drain), sheet=imgs.whirlpool, w=sheet.width/8, h=sheet.height;
   const frame=Math.floor(game.t/65+u)%8;
   c.globalAlpha=alpha;c.drawImage(sheet,frame*w,0,w,h,u-w*.45,y-h*.45,w*.9,h*.9);c.globalAlpha=1;
   for(let i=0;i<12;i++){
     const k=(game.t*.0011+i/12)%1,a=i*2.4+k*3.2,r=(1-k)*125;
     ellipse(c,u+Math.cos(a)*r,y+away*Math.abs(Math.sin(a))*r*.45,4*(1-k)+1,1.8*(1-k)+.5,`rgba(231,255,250,${k*alpha})`);
   }
 }
 c.restore();
}
// Forged iron nails: driven flush, folded over, or standing under the hammer.
function nail(c,x,y,ok,waiting=false){
 c.save();c.translate(x,y);
 if(ok===true&&imgs["nail-straight"])c.drawImage(imgs["nail-straight"],-8,-7.5,16,16);
 else if(ok===false&&imgs["nail-bent"])c.drawImage(imgs["nail-bent"],-5.9,-13.5,27,18);
 else if(waiting&&imgs["nail-standing"])c.drawImage(imgs["nail-standing"],-6,-20,12,24);
 else{dot(c,0,0,3.3,'#2b2018');dot(c,0,0,1.6,'#c8a87b')}
 c.restore();
}
function angleFor(h){let f=h.side==='back'?far:fore;return Math.atan2(f(h.u+3)-f(h.u-3),6)}
function drawCrack(c,h){
 if(imgs["breach-01"]){
   if(h.count>=3)return;
   const decal=imgs["breach-0"+(1+(h.id-1)%3)];
   c.save();c.translate(h.visualX,h.visualY);c.rotate(angleFor(h));
   c.drawImage(decal,-60,-14,120,28);c.restore();return;
 }
 c.save();c.translate(h.visualX,h.visualY);c.rotate(angleFor(h));
 if(h.count<3){
   c.fillStyle='#140e0b';c.beginPath();
   for(let i=0;i<14;i++){let a=i/14*Math.PI*2,r=1+Math.sin(i*6.1+h.id)*.22,x=Math.cos(a)*32*r,y=Math.sin(a)*16*r;i?c.lineTo(x,y):c.moveTo(x,y)}
   c.closePath();c.fill();c.strokeStyle='#56351d';c.lineWidth=3;c.stroke();
   c.strokeStyle='#20150f';c.lineWidth=2;c.beginPath();c.moveTo(-27,6);c.lineTo(-49,13);c.lineTo(-60,12);c.moveTo(23,-4);c.lineTo(40,-10);c.lineTo(49,-18);c.stroke();
   c.strokeStyle='#ae7740';c.lineWidth=1.3;c.beginPath();c.moveTo(-33,-3);c.lineTo(-23,-13);c.lineTo(-14,-12);c.moveTo(29,3);c.lineTo(22,13);c.stroke();
 }
 c.restore();
}
// Procedural pressurized water: translucent fluid ribbons, travelling droplets,
// a ballistic arc and moving impact splashes. No external effect sprite.
function fract(x){return x-Math.floor(x)}
function hash(n){return fract(Math.sin(n*127.1+311.7)*43758.5453123)}
function jetGeometry(h){
 const e=Math.max(0,game.t-h.phaseStart),d=Math.max(0,h.nextAt-game.t);
 const power=(1-h.count*.20)*(.91+.09*Math.sin(e*.024+h.id));
 const envelope=clamp(e/80,.22,1)*clamp(d/110,.22,1);
 const a=angleFor(h),side=h.side==='back'?1:-1;
 return {e,d,power,envelope,tx:Math.cos(a),ty:Math.sin(a),nx:-Math.sin(a)*side,ny:Math.cos(a)*side,
   length:(side===1?152:99)*power*(.48+.52*envelope),lift:(side===1?17:9)*power};
}
function jetPoint(g,t,offset=0,raise=0){
 return [g.nx*g.length*t+g.tx*offset,g.ny*g.length*t+g.ty*offset-g.lift*Math.sin(Math.PI*t)-raise];
}
function drawJet(c,h){
 if(!pressure(h))return;
 const g=jetGeometry(h),{e,power,envelope}=g;
 c.save();c.translate(h.visualX,h.visualY);c.lineCap='round';c.lineJoin='round';
 // Wet deck impact: softly blended pool and short concentric ripples.
 const [ex,ey]=jetPoint(g,1);
 c.save();c.translate(ex,ey);let r=19*power;
 let wet=c.createRadialGradient(0,0,2,0,0,r*1.7);wet.addColorStop(0,'#83b5be60');wet.addColorStop(.5,'#47768038');wet.addColorStop(1,'#40727a00');ellipse(c,0,0,r*1.7,r*.80,wet);
 for(let j=0;j<3;j++){const f=fract(e/350+j/3);c.strokeStyle=`rgba(192,228,225,${(.48*(1-f)*envelope).toFixed(3)})`;c.lineWidth=1.25;c.beginPath();c.ellipse(0,0,4+f*r*1.2,2+f*r*.48,0,0,Math.PI*2);c.stroke()}
 c.restore();
 // One broad turbulent stream, tapering into spray rather than a solid blue cone.
 const pts=[];for(let i=0;i<=16;i++){
   let t=i/16,w=(4.5+4.1*Math.sin(Math.PI*t)+5*t)*power*envelope;
   let wobble=Math.sin(t*20-e*.03)*1.9*t;
   pts.push([jetPoint(g,t,w+wobble),jetPoint(g,t,-w+wobble)])
 }
 let ribbon=c.createLinearGradient(0,0,ex,ey);
 ribbon.addColorStop(0,'rgba(186,225,228,.82)');ribbon.addColorStop(.22,'rgba(84,159,176,.75)');ribbon.addColorStop(.7,'rgba(111,189,204,.59)');ribbon.addColorStop(1,'rgba(202,231,230,.19)');
 path(c,pts.map(p=>p[0]).concat(pts.map(p=>p[1]).reverse()));c.fillStyle=ribbon;c.fill();
 // Fast, irregular filaments moving down the pressure jet.
 for(let j=0;j<5;j++){
   let phase=(j*1.4+e*.023),off=(j-2)*2.5*power;
   const start=fract(j*.27+e/145)*.22, end=Math.min(1,start+.48+hash(j+4)*.47);
   c.beginPath();for(let i=0;i<=13;i++){
    let t=start+(end-start)*i/13, p=jetPoint(g,t,off+Math.sin(t*25-phase)*2.7*(.25+t)*power);
    i?c.lineTo(...p):c.moveTo(...p);
   }
   c.lineWidth=(j===2?2.4:1.15)*power;c.strokeStyle=j===2?'#e4f4edb9':'#c8e4e374';c.stroke()
 }
 // Transparent droplets shoot through the stream and fan away before landing.
 for(let j=0;j<30;j++){
   const t=fract(e/(230+hash(j+17)*175)+hash(j+70)),off=(hash(j+32)-.5)*33*t*t*power;
   const p=jetPoint(g,t,off,hash(j+102)*9*Math.sin(Math.PI*t));
   const prev=jetPoint(g,Math.max(0,t-.035),off*.88,hash(j+102)*9*Math.sin(Math.PI*t));
   c.strokeStyle=`rgba(200,237,237,${(.24+hash(j+120)*.51).toFixed(3)})`;c.lineWidth=.7+hash(j+12)*1.5;
   c.beginPath();c.moveTo(...prev);c.lineTo(...p);c.stroke();
 }
 // Tiny drops bounce away from where the jet hits the deck.
 if(e>70)for(let j=0;j<19;j++){
   const f=fract(e/(250+hash(j+90)*170)+hash(j+1)),ang=hash(j+44)*Math.PI*2;
   let x=ex+Math.cos(ang)*f*28*power,y=ey+Math.sin(ang)*f*11*power-14*Math.sin(Math.PI*f)*power;
   let alpha=(1-f)*.76*envelope;
   ellipse(c,x,y,1.1+hash(j+71)*1.2,1.1+hash(j+99)*1.5,`rgba(218,239,233,${alpha.toFixed(3)})`)
 }
 c.restore();
}
function boardTransform(c,h){const a=angleFor(h),motion=boardMotion(h);
 c.translate(h.visualX+motion.dx,h.visualY+motion.dy);c.rotate(a);let pivot=h.count>0?-41:0;c.translate(pivot,0);c.rotate(motion.angle);c.translate(-pivot,0);
}
function drawPatch(c,h){
 if(!h.plankPlaced)return;
 c.save();boardTransform(c,h);c.shadowColor='#150d08a8';c.shadowBlur=4;c.shadowOffsetY=4;c.drawImage(board,-63,-18);c.shadowBlur=0;c.shadowOffsetY=0;
 for(let i=0;i<3;i++)nail(c,-42+i*42,-1,i<h.nails.length?h.nails[i]:null,game.active===h&&i===h.nails.length)
 c.restore()
}
function drawHammer(c,h){
 const m=game.hammer;
 if(game.active!==h&&m?.h!==h)return;
 let slot=m&&m.h===h?m.slot:h.count;
 if(slot>=3)return;
 c.save();boardTransform(c,h);let hh=m&&m.h===h?m:null;
 let lift=32,rot=-.62;
 if(hh){let p=clamp((game.t-hh.start)/(hh.impact-hh.start),0,1);
   if(hh.hit){let a=clamp((game.t-hh.impact)/(hh.end-hh.impact),0,1);lift=16*a;rot=-.25*a;}
   else{lift=32*(1-p);rot=-.62*(1-p)}
 }
 c.translate(-42+slot*42,-1-lift);c.rotate(rot);c.drawImage(hammerCanvas,-52,-12,71,71);c.restore()
}
function characterFrame(){
 let a=atlas[playerAnim],clip=a.meta.grab3d.clips[0],i=Math.floor(game.animClock*clip.fps/1000)%16;
 let f=a.frames[playerAnim+'_'+game.dir+'_'+String(i).padStart(2,'0')];
 return f||Object.values(a.frames)[0];
}
function drawCharacter(c){
 if(game.mode===WIN)return;
 const f=characterFrame(),s=151,fr=f.frame;
 if(game.mode!==CLIMB)shadow(c,game.x,game.y-1,25,10,.52);
 c.drawImage(imgs[playerAnim],fr.x,fr.y,fr.w,fr.h,game.x-s*f.pivot.x,game.y-s*f.pivot.y,s,s)
 // Ripples around the feet when standing in flooded sections.
 const wet=width(game.x)*Math.min(1,game.water/100*1.085);const submerged=game.y<far(game.x)+wet||game.y>fore(game.x)-NEAR_INSET-wet;
 if(game.mode!==CLIMB&&submerged&&game.water>7){
   c.strokeStyle='#b1e7e45d';c.lineWidth=1.6;c.beginPath();c.ellipse(game.x,game.y,14+(game.t%600)/80,5,0,0,Math.PI*2);c.stroke()
 }
}
// A single stable target at a time. The target updates after sealing, not after every movement.
function guideTarget(){
 if(game.mode===CLIMB||game.mode===WIN)return null;
 if(!game||!game.holes.length||game.mode!==RUN||game.active||game.hammer||game.route)return null;
 if(exitReady()){const e=exitPoint();return {kind:'exit',id:null,x:e.x,y:e.y-92,footX:e.x,footY:e.y}}
 let h=game.holes.find(h=>h.id===game.guideId&&h.count<3);
 if(!h){
   h=game.holes.filter(h=>h.count<3).reduce((best,q)=>{
     const d=q=>Math.hypot(game.x-q.footX,game.y-q.footY);
     return !best||d(q)<d(best)?q:best
   },null);
   if(!h)return null;
   game.guideId=h.id;
 }
 return {kind:'leak',id:h.id,x:h.visualX,y:h.visualY-9,footX:h.footX,footY:h.footY};
}
function guideGeometry(){
 const target=guideTarget();if(!target)return null;
 const px=target.x-Math.round(camera.x),py=target.y-Math.round(camera.y);
 const view=getView?.(),side=view?.side??0;
 const minX=55+side,maxX=SW-55-side,minY=103,maxY=SH-77-(view?.bottom??0);
 // A bouncing downward marker above a visible objective; otherwise a directional arrow on the safe viewport edge.
 const visible=px>=minX&&px<=maxX&&py>=minY+22&&py<=maxY+25;
 if(visible)return {...target,visible:true,sx:px,sy:py-30,angle:Math.PI/2};
 const cx=SW/2,cy=(minY+maxY)/2,dx=px-cx,dy=py-cy;
 const scale=Math.min(dx?((dx>0?maxX-cx:cx-minX)/Math.abs(dx)):Infinity,dy?((dy>0?maxY-cy:cy-minY)/Math.abs(dy)):Infinity,1);
 return {...target,visible:false,sx:clamp(cx+dx*scale,minX,maxX),sy:clamp(cy+dy*scale,minY,maxY),angle:Math.atan2(dy,dx)}
}
function drawGuide(c){
 const q=guideGeometry();if(!q)return;
 const pulse=.5+.5*Math.sin(game.t*.005);
 c.save();c.translate(q.sx,q.sy+(q.visible?4*Math.sin(game.t*.005):0));
 if(!q.visible){
  dot(c,0,0,24,'#1a1714e8');c.strokeStyle='#e1b76b';c.lineWidth=1.5;c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.stroke();
 }
 c.save();c.rotate(q.angle);
 c.shadowColor='#ffd17a';c.shadowBlur=7+pulse*6;
 path(c,[[14,0],[-7,-12],[-4,-3],[-12,-3],[-12,3],[-4,3],[-7,12]]);
 c.fillStyle='#ffe0a0';c.fill();c.shadowBlur=0;c.strokeStyle='#553b1d';c.lineWidth=1.6;c.stroke();c.restore();
 if(!q.visible){
  const label=q.kind==='exit'?'DECK':'NEXT LEAK',yy=q.sy>SH-110-(getView?.().bottom??0)?-36:37;
  box(c,-47,yy-10,94,20,'#171613e8','#86663e');text(c,label,0,yy,11,'#ffe2ab','center','bold');
 }
 c.restore();
}
function render(){
 if(!ctx||!game||!terrain)return;const c=ctx;
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,SW,SH);
 let bg=c.createLinearGradient(0,0,0,SH);bg.addColorStop(0,'#101618');bg.addColorStop(1,'#151310');c.fillStyle=bg;c.fillRect(0,0,SW,SH);
 c.save();c.translate(-Math.round(camera.x),-Math.round(camera.y));
 c.drawImage(terrain,-85,-TERRAIN_Y);
 // The flood is rendered in world coordinates; water level drives the surface geometry.
 drawWater(c);
 // The fixed interior panelling is already in the terrain; no exterior hull outline is drawn.
 // Roof timbers are part of the visual cutaway and don't obscure repair controls.
 drawExitLadder(c);
 for(let h of game.holes){if(h.visualX<camera.x-165||h.visualX>camera.x+SW+165)continue;drawCrack(c,h);drawJet(c,h);drawPatch(c,h)}
 const ordered=[];
 for(let o of items){if(o.x<camera.x-100||o.x>camera.x+SW+100)continue;ordered.push([o.y,()=>drawCargo(c,o)])}
 ordered.push([game.y,()=>drawCharacter(c),'player']);
 for(let h of game.holes){if(game.active===h||game.hammer?.h===h)ordered.push([Math.max(game.y+1,h.footY),()=>drawHammer(c,h)])}
 ordered.sort((a,b)=>a[0]-b[0]);ordered.forEach(x=>x[1]());

 drawLampLight(c);
 c.restore();
 // Vignette, no artificial timing meter.
 let v=c.createRadialGradient(SW*.51,SH*.47,SH*.26,SW*.51,SH*.47,SW*.69);v.addColorStop(0,'#100b0700');v.addColorStop(.75,'#100b071c');v.addColorStop(1,'#080a0bb5');c.fillStyle=v;c.fillRect(0,0,SW,SH);
 if(game.t<450){c.fillStyle=`rgba(12,8,5,${1-game.t/450})`;c.fillRect(0,0,SW,SH)}
 drawGuide(c);
 hud(c);
}
let lightBeam=null;
// A feathered cone of light, blurred once so it has no hard edges.
function makeLightBeam(length){
 const out=canvas(300,Math.ceil(length)+40),g=out.getContext('2d');g.filter='blur(9px)';
 for(const [spread,a] of [[112,.09],[74,.1],[40,.12]]){
   const cone=g.createLinearGradient(0,20,0,20+length);
   cone.addColorStop(0,`rgba(255,196,104,${a*2})`);cone.addColorStop(.6,`rgba(255,180,90,${a})`);cone.addColorStop(1,'rgba(255,170,80,0)');
   path(g,[[137,20],[163,20],[150+spread,20+length],[150-spread,20+length]]);g.fillStyle=cone;g.fill();
 }
 return out;
}
// Each lantern throws its own warm, gently flickering light down to the boards.
function drawLampLight(c){
 c.save();c.globalCompositeOperation='screen';
 for(const l of lamps){
   if(l.x<camera.x-170||l.x>camera.x+SW+170)continue;
   const flicker=.9+.07*Math.sin(game.t*.011+l.seed*9)+.04*Math.sin(game.t*.027+l.seed*4);
   const top=l.y+18, floor=l.groundY+55;
   lightBeam??=makeLightBeam(floor-top);
   c.globalAlpha=flicker;c.drawImage(lightBeam,l.x-150,top-20);c.globalAlpha=1;
   const halo=c.createRadialGradient(l.x,l.y,6,l.x,l.y,78*flicker);
   halo.addColorStop(0,'rgba(255,220,140,.62)');halo.addColorStop(.35,'rgba(255,170,70,.22)');halo.addColorStop(1,'rgba(255,150,50,0)');
   dot(c,l.x,l.y,78*flicker,halo);
   c.save();c.translate(l.x,floor-24);c.scale(1,.36);
   const pool=c.createRadialGradient(0,0,6,0,0,135);
   pool.addColorStop(0,`rgba(255,196,110,${.26*flicker})`);pool.addColorStop(1,'rgba(255,180,90,0)');dot(c,0,0,135,pool);c.restore();
   // the lantern stays crisp in front of its glow; its flame breathes
   c.globalCompositeOperation='source-over';
   c.drawImage(imgs["art-lantern3d"],l.x-56,l.y+3-84,112,168);
   c.globalCompositeOperation='screen';
   const fire=c.createRadialGradient(l.x,l.y+3,1,l.x,l.y+3,17*flicker);
   fire.addColorStop(0,`rgba(255,226,150,${.26*flicker})`);fire.addColorStop(1,'rgba(255,170,60,0)');dot(c,l.x,l.y+3,17*flicker,fire);
 }
 c.restore();
}
function text(c,s,x,y,size=17,color='#efdab5',align='left',weight='normal'){
 c.font=weight+' '+size+'px Georgia';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y)
}
function box(c,x,y,w,h,fill='#151411dc',border='#806038'){
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,5);c.fill();if(border){c.strokeStyle=border;c.lineWidth=1;c.stroke()}
}
function hud(c){
 // Stage-local action feedback only; shared React HUD owns all metrics.
 if(game.mode===READY||game.mode===FAIL)return;
 if(game.mode===WIN){
   const msg='Hull repaired · '+Math.round(game.quality/NAIL_COUNT*100)+'% quality';
   box(c,SW/2-240,SH-50-(getView?.().bottom??0),480,35,'#171713ee','#7e633c');text(c,msg,SW/2,SH-32-(getView?.().bottom??0),15,'#edd8b6','center','bold');return
 }
 let h=game.active||game.last, msg='';
 if(draining())msg='All leaks sealed · Draining the hold…';
 else if(game.mode===CLIMB)msg='Climbing to the deck…';
 else if(h&&game.t<h.flashUntil&&game.lastMessage)msg=game.lastMessage;
 else if(game.active)msg='Space · Strike when the spray stops     ('+game.active.count+'/3)';
 else if(exitReady()&&game.route)msg='All leaks sealed · Heading to the deck';
 else if(closestHole())msg=closestHole().plankPlaced?'Space · Resume repair':'Space · Attach repair plank';
 else if(nearExit())msg=exitReady()?'↑ · Climb to deck':'Deck ladder locked · '+(LEAK_COUNT-countSealed())+' leaks remaining';
 else if(game.mode===RUN)msg=exitReady()?'All leaks sealed · Follow the arrow to the ladder':'Follow the golden arrow to the next leak';
 if(msg){const len=msg.length*7.6+38;box(c,(SW-len)/2,SH-50-(getView?.().bottom??0),len,35,'#171713ee','#7e633c');text(c,msg,SW/2,SH-32-(getView?.().bottom??0),15,msg==='Bent nail'?'#f2a78a':msg==='Straight nail'?'#ace4b8':'#edd8b6','center','bold')}
}
function interiorBounds(x){
 // At every camera X, constrain the full viewport to the rear wall/inner front wall.
 let top=-Infinity,bottom=Infinity;
 for(let u=x;u<=x+SW;u+=20){top=Math.max(top,far(Math.max(0,u-45))-WALL_HEIGHT+11);bottom=Math.min(bottom,fore(u)+0)}
 top=Math.max(top,far(x+SW-45)-WALL_HEIGHT+11);bottom=Math.min(bottom,fore(x+SW)+0);
 return {minY:Math.ceil(top),maxY:Math.floor(bottom-SH)};
}
function cameraTarget(){
 const x=clamp(game.x-SW*.44,60,LENGTH-SW-35),b=interiorBounds(x);
 // In a repair, keep the work area farther from the HUD as the camera follows the feet.
 const focus=game.mode===CLIMB ? .42 : game.active ? .55 : .66;
 const e=exitPoint(),ladderView=game.mode===CLIMB||game.mode===WIN||(!game.active&&Math.abs(game.x-e.x)<225&&Math.abs(game.y-e.y)<110);
 // The HUD covers the bottom of the screen: frame the work in what is left.
 const lift=getView?.().bottom??0,seen=SH-lift*.7;
 const targetY=ladderView?e.y-seen*.72:game.y-seen*focus;
 return {x,y:clamp(targetY,b.minY,b.maxY+lift)};
}
function constrainCamera(){
 camera.x=clamp(camera.x,60,LENGTH-SW-35);const b=interiorBounds(camera.x);camera.y=clamp(camera.y,b.minY,b.maxY+(getView?.().bottom??0));
}
function snapshot(){
 return Object.freeze({
   phase:game.mode, gameTimeMs:game.t, waterLevel:game.water,
   sealed:countSealed(), totalLeaks:LEAK_COUNT, straightNails:game.quality,
   totalNails:NAIL_COUNT, planks:game.holes.filter(h=>!h.plankPlaced).length,
   hullQuality:game.quality/NAIL_COUNT*100,
   reachedDeck:game.reachedDeck
 });
}
function update(dt){
 if(destroyed||paused)return;
 let left=clamp(Number.isFinite(dt)?dt:0,0,250);
 while(left>0){let step=Math.min(left,50);advance(step);left-=step}
 if(game.mode===RUN||game.mode===CLIMB){
   const target=cameraTarget(),k=1-Math.pow(.006,Math.min(dt,50)/1000);
   camera.x+=(target.x-camera.x)*k;camera.y+=(target.y-camera.y)*k;constrainCamera()
 }
 updateAudio();render()
}
function destroy(){
 if(destroyed)return;
 destroyed=true;paused=true;destroyAudio();
 // Release the large cached canvas and all references owned by this attempt.
 if(terrain){terrain.width=0;terrain.height=0;terrain=null}
 floorTex=[];wallTex=[];propsAtlas=[];board=null;hammerCanvas=null;shadowImage=null;
 ctx=null;game=null;
}
game=newState([]);camera=cameraTarget();setupWorld();holeCandidates=calculateHoleCandidates();game.holes=newHoles();
render();
return {start,pause,resume,update,performAction,snapshot,destroy,updateAudio,
    faultIds:()=>game.holes.map(h=>h.id)};
}
