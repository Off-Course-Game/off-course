// Deck coordinates are measured on the planks. Only projection changes screen Y.
const base = x => 480 - .105*x;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const mix = (a,b,f) => a+(b-a)*f;
const height = i => 160*(i+1);
const width = x => 184 + 28*Math.sin(x/2900*Math.PI) - Math.max(0,x-2550)*.37;
const root = "/assets/sprites/props/ship-repair/deck/";
const files = {sea:"water_v01", helm:"helm-v2", gun:"cannon-v2",
  "bow-cannon":"bow-cannon", "mast-pole":"mast-pole", "mast-band":"mast-band", "mast-wrap":"mast-wrap",
  "mast-foot":"mast-foot", "crows-nest":"crows-nest", "capstan":"capstan", "capstan-cap":"capstan-cap",
  "capstan-bar":"capstan-bar", "sail-knot":"sail-knot", "sail-grip":"sail-grip", "storm-cloud":"storm-cloud",
  "sail-furled":"sail-furled", "sail-frames":"sail-frames", "ladder-tile":"ladder-tile",
  "mast-flag":"mast-flag", "mast-finial":"mast-finial", "zip-rope":"zip-rope",
  "zip-pulley":"zip-pulley", "zip-handle":"zip-handle", "zip-post":"zip-post"};
export function loadDeck(scene){
    for(const [key,file] of Object.entries(files)){
        if(!scene.textures.exists("deck-"+key)) scene.load.image("deck-"+key,root+file+".png");
    }
}
export function createDeck(scene,assets,hull){
 const c=scene.holdTexture.getContext(), input=scene.holdInput;
 const {images:im,atlas}=assets;
 const [sea,helm,gun]=Object.keys(files).map(k=>scene.textures.get("deck-"+k).getSourceImage());
 const masts=[580,1390,2130].map((x,i)=>({x,n:[2,4,3][i],scores:[],delay:[4,2.4,3.1][i]}));
 let mode="emerge",time=0,elapsed=0,x=230,y=0,z=0,face="S",anim="idle",index=0,
     hearts=6,tier=-1,wind=null,until=0,unbound=false,pull=null,message="",expires=0,
     anchor=false,from=[],camX=-85,camY=base(x)-305,finished=false;
 let closeUp=0,targetTime=1.5, gustNumber=0;
 const tie=i=>112-9*i;
 const atTie=m=>Math.abs(x-m.x-tie(tier)-24)<=32;
 let opened=0,flash=0;
 const landing=m=>{const next=masts[masts.indexOf(m)+1];return next?next.x-65:2410};
 const safePull=.88, maxPull=1.12;
 const count=()=>masts.reduce((n,m)=>n+m.scores.length,0);
 const integrity=()=>Math.round((hull.hullQuality+masts.reduce((n,m)=>n+m.scores.reduce((a,b)=>a+b,0),0)/9)/2);
 const say=s=>{message=s;expires=time+1.1};
 const change=s=>{elapsed=0;mode=s};
 const near=(a,b,r=83)=>Math.hypot(x-a,y-b)<r;
 const stair=(a,b)=>clamp((a-2460)/132,0,1)*82*(b<28?1:0);
 const cargo=[[103,-90,36],[151,-116,27],[436,-117,18],[943,-119,36],[997,-124,0],[1570,-102,18],[1935,-130,27],[2340,-115,36],[760,132,0],[808,143,27],[1780,129,36],[110,120,18]];
 const cargoImages={};
 for(const [,,id] of cargo){
   if(cargoImages[id])continue;
   const tile=document.createElement("canvas");tile.width=tile.height=128;
   const q=tile.getContext("2d");q.drawImage(im.props,id%8*128,Math.floor(id/8)*128,128,128,0,0,128,128);
   const pixels=q.getImageData(0,0,128,128).data;
   let l=127,t=127,r=0,b=0;
   for(let i=0;i<16384;i++)if(pixels[4*i+3]>15){
      const u=i%128,v=Math.floor(i/128);
      l=Math.min(l,u);t=Math.min(t,v);r=Math.max(r,u);b=Math.max(b,v);
   }
   const cut=document.createElement("canvas");cut.width=Math.max(1,r-l+1);cut.height=Math.max(1,b-t+1);
   const ctx=cut.getContext("2d");ctx.filter="brightness(1.55) sepia(.3)";
   ctx.drawImage(tile,-l,-t);cargoImages[id]=cut;
 }
 const guns=[710,1150,1720,2250];
 const free=(a,b)=>{
   if(a<74||a>2780||Math.abs(b)>width(a)-27)return false;
   if(a>2460&&b<28&&((b< -94&&a<2592)||b>10))return false;
   if(a>2460&&b>=28&&b<48)return false;
   if(a>2740&&b<28)return false;
   // Keep both feet off the coaming, including its projected corners.
   if(Math.abs(a-230)<84&&Math.abs(b)<54)return false;
   if(index<3&&a>masts[index].x+32)return false;
   if(masts.some(m=>Math.abs(a-(m.x-54))<38&&Math.abs(b)<20))return false;
   if(masts.some(m=>Math.hypot(a-m.x,b+26)<36))return false;
   if(guns.some(u=>Math.abs(a-u)<49&&b< -83))return false;
   return ![...cargo,[2500,107],[2700,-60]].some(([u,v])=>Math.hypot(a-u,(b-v)*1.45)<38);
 };
 const task=()=>index<3?'Unfurl the sails · Mast '+(index+1)+' of 3':anchor?'Setting sail':'Raising anchor';
 function publish(){
   scene.holdMetrics.setObjective(task()+' · '+count()+'/9 sails · '+hearts+' lives');
   scene.holdMetrics.setMetric('shipIntegrity',integrity());
 }
 function action(){
   if(finished)return;
   const m=masts[index];
   if(mode!=="beam"||tier!==m.scores.length||pull!==null)return;
   if(!atTie(m))return;

   if(!unbound){
     unbound=true;targetTime=1.45+Math.random()*.62-.09*tier-(index===1?.1:0);
     opened=time;expires=0;return;
   }
   pull=0;
 }
 function release(){
   if(pull===null||mode!=="beam")return;
   const m=masts[index];
   const score=pull<safePull?Math.round(60+35*pull/safePull):pull<=maxPull?100:55;
   if(score===55)(m.tornAt??=[])[m.scores.length]=time;
   m.scores.push(score);
   say((score===100?"Smooth":pull>maxPull?"Torn":"Wrinkled")+" · "+score+"%");
   pull=null;unbound=false;publish();
   if(m.scores.length===m.n){wind=null;from=[x,y,z];change("slide")}
 }
 function step(dt){
   const m=masts[index],v=input.getMovementInput();
   time+=dt;elapsed+=dt;anim="idle";
   if(mode==="emerge"){
     const f=clamp((elapsed-.85)/.55,0,1);y=70*f;anim="walk";
     if(elapsed>=1.4)change("walk");
   }else if(mode==="walk"){
     if(m&&v.y<0&&Math.abs(x-m.x+54)<46&&y>=18&&y<76){
       from=[x,y,0];change("up");return;
     }
     if(v.x||v.y){
       const run=input.isRunPressed(),d=dt*(run?332:213)/Math.hypot(v.x,v.y);
       anim=run?"run":"walk";face=(v.y<0?"N":v.y?"S":"")+(v.x<0?"W":v.x?"E":"");
       if(free(x+d*v.x,y))x+=d*v.x;
       else if(m&&v.x>0&&x>m.x+23&&!near(m.x-54,0,115))say("Finish this mast to continue");
       if(free(x,y+d*v.y))y+=d*v.y;
       z=stair(x,y);
     }
   }else if(mode==="up"||mode==="fall"){
     const rising=mode==="up",f=Math.min(1,elapsed/(rising?1.05:.57));
     x=mix(from[0],m.x-54,Math.min(1,f*3));
     y=mix(from[1],!rising&&tier===0?39:0,Math.min(1,f*3));
     z=mix(from[2],height(tier+(rising?1:-1)),rising?f:f*f);
     face=rising?"N":"S";anim="walk";
     if(f===1){tier+=rising?1:-1;change(tier<0?"walk":"beam");until=time+.35+Math.random()*.35}
   }else if(mode==="beam"){
     x=clamp(x+v.x*154*dt,m.x-153,m.x+tie(tier)+8);
     if(pull!==null&&!atTie(m)){pull=null;say("Return to the rope to retry")}
     if(v.x){face=v.x<0?"W":"E";anim="walk"}
     if(tier<m.scores.length&&v.y<0&&Math.abs(x-m.x+54)<50){
       wind=null;from=[x,y,z];change("up");return;
     }
     if(!wind&&time>=until){
       // A warning fixes the destination. The spiral never follows a dodge.
       const ropeThreat=tier===m.scores.length && gustNumber++>0 && Math.random()<.55;
       wind={x:ropeThreat?m.x+tie(tier):x,start:time,
         duration:2.95-.16*tier-(index===1?.25:0),radius:28+3*tier};
     }
     if(wind&&time-wind.start>=wind.duration){
       const hit=Math.abs(x-wind.x)<wind.radius;
       wind=null;until=time+1.05+Math.random()*.6-.14*tier;
       if(hit){
         pull=null;hearts--;publish();flash=time+.85;if(!hearts)change("lost");say("Gust · "+hearts+" lives left");return;
       }
     }
     if(pull!==null){pull+=dt/targetTime;if(pull>maxPull)release()}
   }else if(mode==="slide"){
     const f=clamp((elapsed-.52)/2,0,1);
     x=mix(mix(from[0],m.x+12,Math.min(1,elapsed/.52)),landing(m),f);
     y=43*f;z=from[2]*(1-f);face="E";
     if(f===1){tier=-1;index++;change(index===3?"raise":"walk");publish()}
   }else if(mode==="raise"&&elapsed>=1.2){
     anchor=true;scene.holdMetrics.setMetric("shipReady",true);change("helm");publish();
   }else if(mode==="helm"){
     if(elapsed<.7){y=mix(43,-42,elapsed/.7);face="N"}
     else{x=mix(2410,2656,clamp((elapsed-.7)/1.8,0,1));face="E";z=stair(x,y)}
     anim="walk";
     if(elapsed>=2.5)change("depart");
   }
 }
 function update(delta){
   if(finished)return;
   let remaining=Math.min(.25,delta/1000);
   while(remaining>0){const dt=Math.min(.016,remaining);step(dt);remaining-=dt}
   const k=1-Math.exp(-delta*.006);
   camX=mix(camX,clamp(x-445,-85,1970),k);
   camY=mix(camY,base(x)+(mode==="walk"?y*.42:0)-z-339,k);
   closeUp=mix(closeUp,["up","beam","fall","lost"].includes(mode)?1:0,k);
   draw();
   if(mode==="lost"||mode==="depart"&&elapsed>=4.8){
     finished=true;
     const shipIntegrity=integrity();
     if(mode==="lost")scene.emitGameEvent("LEVEL_FAILED",{reason:"SHIP_CRITICAL_DAMAGE"});
     else scene.emitGameEvent("LEVEL_COMPLETED",{result:{metrics:{shipIntegrity,waterLevel:hull.waterLevel,shipReady:true},shipState:{shipIntegrity}}});
   }
 }
 // Cached wood and water use the original isometric tiles, rectified to the deck plane.
 function rectified(source,w,h,u,v,size){
   const tile=document.createElement("canvas");tile.width=tile.height=size;
   const q=tile.getContext("2d");
   q.setTransform(size/w,-size/w,size/h,size/h,-size/2,size/2);
   q.drawImage(source,u,v,w,h,0,0,w,h);return tile;
 }
 const ocean=c.createPattern(rectified(sea,768,384,0,0,480),"repeat");
 const wood=[2,7,15,16].map(id=>rectified(im.floor,128,64,id%3*128,Math.floor(id/3)*64,128));
 const ink="#321d15",gold="#efbd68";
 function line(a,b,d,e,color,w=2){
   c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.strokeStyle=color;c.lineWidth=w;c.stroke();
 }
 function ellipse(a,b,w,h,color){
   c.fillStyle=color;c.beginPath();c.ellipse(a,b,w,h,0,0,Math.PI*2);c.fill();
 }
 function beam(a,b,w,h){
   const g=c.createLinearGradient(a,b,a+w,b);
   [ink,"#96512a","#dc9552","#83421f",ink].forEach((col,i)=>g.addColorStop(i/4,col));
   c.fillStyle=g;c.fillRect(a,b,w,h);
 }
 function yard(a,b,w,h){
   c.fillStyle=ink;c.fillRect(a-1,b-1,w+2,h+2);
   c.drawImage(wood[1],5,5,118,118,a,b,w,h);line(a,b,a+w,b,"#e5ad66",2);
 }
 function outline(){
   c.beginPath();c.moveTo(15,-100);c.quadraticCurveTo(15,-183,145,-width(145));
   for(let a=145;a<2840;a+=10)c.lineTo(a,-width(a));
   c.quadraticCurveTo(2910,-64,2980,0);c.quadraticCurveTo(2910,64,2840,width(2840));
   for(let a=2840;a>=145;a-=10)c.lineTo(a,width(a));
   c.quadraticCurveTo(15,183,15,100);c.closePath();
 }
 function rail(sign){
   const points=[];
   for(let a=60;a<2840;a+=54)points.push([a,sign*width(a)]);
   for(let j=0;j<=5;j++){
     const f=j/5;
     points.push([2840+140*f,sign*((1-f)**2*width(2840)+128*f*(1-f))]);
   }
   for(const [i,[a,b]] of points.entries()){
     const heavy=i%4===0||a===2980;
     const w=heavy?14:9;
     beam(a-w/2,b-39,w,41);
     line(a-w/2,b-4,a+w/2,b-4,ink,5);
     if(i){
       const [u,v]=points[i-1];
       for(const [dy,col,size] of [[0,ink,7],[-2,"#ae6735",3],[-17,ink,6],[-19,"#d99150",2],[-36,ink,12],[-37,"#944621",8],[-40,gold,3]]){
         line(u,v+dy,a,b+dy,col,size);
       }
     }
     if(heavy){
       ellipse(a,b-42,10,5,ink);ellipse(a,b-44,9,4,gold);
       ellipse(a,b-46,6,3,"#fff1aa");
     }
     ellipse(a,b-28,2,2,gold);
   }
 }
 function bowCannon(){
   c.drawImage(art("bow-cannon"),2766,-116,220,130);
 }
 // Near side of the ship: from the deck edge down to the waterline.
 const keel=a=>a<340?392-150*((340-a)/325)**2:a>2560?392-392*((a-2560)/420)**2.2:392;
 const rim=a=>a<145?100+(width(145)-100)*(a-15)/130:a>2840?width(2840)*(1-((a-2840)/140)**1.6):width(a);
 function strip(from,to){
   c.beginPath();
   for(let i=0;i<=120;i++){const a=15+2965*i/120;c.lineTo(a,from(a));}
   for(let i=120;i>=0;i--){const a=15+2965*i/120;c.lineTo(a,to(a));}
   c.closePath();
 }
 function hull(){
   const at=f=>a=>rim(a)+Math.max(0,keel(a)-rim(a))*f;
   // reflection and contact shadow on the water
   strip(at(.8),a=>at(1)(a)+46);c.fillStyle="#04242c66";c.fill();
   const g=c.createLinearGradient(0,150,0,392);
   g.addColorStop(0,"#8a4a2a");g.addColorStop(.45,"#6a3621");g.addColorStop(.8,"#43231a");g.addColorStop(1,"#241411");
   strip(rim,at(1));c.fillStyle=g;c.fill();
   c.save();strip(rim,at(1));c.clip();
   for(let k=1;k<9;k++){   // curved strakes
     for(const [dy,col,w] of [[0,"#1d0f0bbb",3],[3,"#d8945033",2]]){
       c.beginPath();
       for(let i=0;i<=90;i++){const a=15+2965*i/90;c.lineTo(a,at(k/9)(a)+dy);}
       c.strokeStyle=col;c.lineWidth=w;c.stroke();
     }
     for(let a=60+(k*137)%260;a<2900;a+=260)line(a,at((k-1)/9)(a),a,at(k/9)(a),"#1d0f0b99",2);
   }
   strip(at(.8),at(1));c.fillStyle="#0d2b2e88";c.fill();   // wet band
   for(let a=250;a<2800;a+=250){   // brass-bound timbers
     beam(a,rim(a),16,keel(a)-rim(a));
     for(let t=.12;t<.95;t+=.16){ellipse(a+8,at(t)(a),4,4,ink);ellipse(a+8,at(t)(a),2.6,2.6,gold);}
   }
   for(let a=375;a<2000;a+=250){   // gun ports
     const y=at(.42)(a);
     c.fillStyle=ink;c.fillRect(a-27,y-25,54,48);c.fillStyle=brass;c.fillRect(a-24,y-22,48,42);
     c.fillStyle="#160e0c";c.fillRect(a-18,y-16,36,30);
     ellipse(a,y,13,13,"#3b424a");ellipse(a,y,9,9,"#10151a");ellipse(a-3,y-4,3,2,"#8d98a0");
     for(const u of [-21,21])for(const v of [-19,17])ellipse(a+u,y+v,2,2,"#ffe6a4");
   }
   for(const [t,w] of [[.13,11],[.66,7]]){   // gold trim
     for(const [dy,col,size] of [[0,ink,w+3],[0,brass,w],[-2,"#ffe2a0",2]]){
       c.beginPath();
       for(let i=0;i<=90;i++){const a=15+2965*i/90;c.lineTo(a,at(t)(a)+dy);}
       c.strokeStyle=col;c.lineWidth=size;c.stroke();
     }
   }
   c.restore();
   // foam along the waterline
   for(const [dy,col,w] of [[0,"#d9fbf6cc",5],[9,"#b4faf177",4],[20,"#b4faf133",3]]){
     c.beginPath();
     for(let i=0;i<=240;i++){const a=15+2965*i/240;c.lineTo(a,keel(a)+dy+3*Math.sin(a*.045+time*2.4+dy));}
     c.strokeStyle=col;c.lineWidth=w;c.stroke();
   }
 }
 function planks(){
   c.save();c.transform(1,-.105,0,1,0,480);
   hull();
   outline();c.fillStyle="#b17a42";c.fill();
   c.save();c.lineWidth=12;c.strokeStyle="#61351e";outline();c.stroke();c.restore();
   c.save();outline();c.clip();
   for(let j=0;j<23;j++)for(let i=-1;i<16;i++){
     const a=i*215+(j*73)%215,b=j*20-220;
     c.drawImage(wood[(i+5*j+5)%4],5,5,118,118,a,b,215,20);
     line(a,b,a+215,b,"#2d130c99",1);line(a,b,a,b+20,"#40231777",1);
     ellipse(a+5,b+5,1.5,1,"#4e3223");
   }
   c.fillStyle="#ffac502c";c.fillRect(0,-220,3000,440);c.restore();
   rail(-1);
   for(const side of [-1,1]){
     let last=[60,side*width(60)-36];
     for(let j=1;j<=5;j++){
       const a=60-44*Math.sin(j*Math.PI/10),b=side*width(60)*(1-j/5);
       beam(a-4,b-36,9,37);line(...last,a,b-36,ink,9);line(last[0],last[1]-3,a,b-39,gold,2);last=[a,b-36];
     }
   }
   bowCannon();
   yard(163,-46,134,92);
   c.fillStyle="#120d0b";c.fillRect(175,-34,110,68);
   c.save();c.beginPath();c.rect(175,-40,110,74);c.clip();
   c.drawImage(art("ladder-tile"),199,-40,62,145);
   const depth=c.createLinearGradient(0,-34,0,34);
   depth.addColorStop(0,"rgba(10,6,4,0)");depth.addColorStop(1,"rgba(10,6,4,.88)");
   c.fillStyle=depth;c.fillRect(175,-34,110,68);c.restore();
   for(const [a,b] of [[169,-40],[291,-40],[169,40],[291,40]]){
     ellipse(a,b,6,6,ink);ellipse(a,b,4,4,brass);
   }
   if(im["rope-coil"])for(const a of [330,1260,2010,2630])c.drawImage(im["rope-coil"],a,78,83,51);
   // Raised bow with a physically traversable staircase.
   yard(2592,-115,165,124);
   for(let i=0;i<8;i++)yard(2592+i*21,-84,19,111);
   for(let i=0;i<8;i++)yard(2592+i*21,-187,21,120);
   for(let j=0;j<4;j++){
     const a=2605+j*41;
     yard(a,-57,28,39);c.fillStyle="#ffbb59";c.fillRect(a+4,-53,20,29);
     line(a+14,-53,a+14,-24,ink,3);line(a+4,-38,a+24,-38,ink,3);
   }
   yard(2591,-73,171,9);yard(2592,0,170,7);
   for(let i=0;i<=4;i++)beam(2590+i*41,-218,9,38);
   yard(2588,-220,175,8);
   for(let i=0;i<10;i++)yard(2460+i*13.2,-104-i*8.2,13.2,116);
   for(const b of [-105,12]){
     for(let i=0;i<=4;i++)beam(2456+i*33,b-36-i*20.5,9,38);
     line(2460,b-36,2592,b-118,ink,8);line(2460,b-39,2592,b-121,gold,2);
   }
   c.restore();
 }
 const brass="#cc8b39";
 // Twisted rope between two points; w is the visible thickness.
 function cord(a,b,u,v,w=5){
   const length=Math.hypot(u-a,v-b), h=w*1.5;
   c.save();c.translate(a,b);c.rotate(Math.atan2(v-b,u-a));
   for(let d=0;d<length;){
     const step=Math.min(length-d,220*h/18);
     c.drawImage(art("zip-rope"),0,0,step*18/h,18,d,-h/2,step+.5,h);d+=step;
   }
   c.restore();
 }
 function ladder(){
   c.drawImage(art("ladder-tile"),-90,0,72,160);
 }
 function banner(top){
   c.save();c.translate(0,top-52);
   c.drawImage(art("mast-pole"),0,0,72,120,-7,0,14,52);
   const flag=art("mast-flag");
   for(let a=0;a<150;a+=2){
     const h=Math.sin(a*.05-time*3.2)*a*.075;
     c.drawImage(flag,a*1.6,0,3.4,100,a+3,h-2,2.4,62);
     const fold=Math.cos(a*.05-time*3.2)*a/150;
     if(flag&&a>6&&a<112){c.fillStyle=fold>0?"rgba(255,230,190,"+fold*.16+")":"rgba(30,0,10,"+-fold*.28+")";c.fillRect(a+3,h+8,2,42);}
   }
   c.drawImage(art("mast-finial"),-20,-30,40,56);
   c.restore();
 }
 const art=name=>scene.textures.get("deck-"+name).getSourceImage();
 // sail-frames: 4x8 cells. 0-23 = slack to fully stretched, 24-31 = tearing.
 function sailFrame(i,dw,dh,alpha){
   c.globalAlpha=alpha;
   c.drawImage(art("sail-frames"),(i%4)*480,Math.floor(i/4)*268,480,268,-dw/2,0,dw,dh);
   c.globalAlpha=1;
 }
 function cloth(r,score,active,stretch,tornAt){
   const f=score?1:active?Math.min(1,(time-opened)*2):0;
   c.save();c.translate(0,-145);
   if(f===0)c.drawImage(art("sail-furled"),-r,0,2*r,32);
   else{
     const dw=2*r*480/430, dh=(32+83*f+16*stretch)*268/227;
     const pos=score===55?23+8*clamp((time-(tornAt??0))/.8,0,1):23*clamp(stretch,0,1);
     const i=Math.floor(pos);
     sailFrame(i,dw,dh,1);
     if(pos>i)sailFrame(i+1,dw,dh,pos-i);
   }
   c.restore();
 }
 // Three readable states. Nothing here depends on how tight the sail is.
 function spaceKey(a,b,text){
   const w=text.length*6.5+12;
   c.fillStyle="#10222bd9";c.beginPath();c.roundRect(a,b-9,w,18,5);c.fill();
   c.strokeStyle="#e8c37f99";c.lineWidth=1;c.stroke();
   c.fillStyle="#ffe7b8";c.font="bold 9.5px Georgia";c.textAlign="center";c.fillText(text,a+w/2,b+3.5);
 }
 // A faint halo along the whole rope, so the next sail is easy to find from afar.
 function ropeGlow(a,end){
   const mid=(-138+end)/2, half=(end+138)/2+14, k=.22+.06*Math.sin(time*2.4);
   c.save();c.translate(a,mid);c.scale(1,half/15);
   const g=c.createRadialGradient(0,0,0,0,0,15);
   g.addColorStop(0,"rgba(255,230,165,"+k+")");g.addColorStop(.55,"rgba(255,224,150,"+k*.55+")");g.addColorStop(1,"rgba(255,224,150,0)");
   ellipse(0,0,15,15,g);c.restore();
 }
 function clasp(a,active,nearby,target){
   const holding=active&&pull!==null;
   const opening=clamp((time-opened)*4,0,1);
   const h=!active?-52:holding?-26+Math.sin(time*34)*.6:-56+10*opening+Math.sin(time*4)*2;
   if(target)ropeGlow(a,h+(active?6:14));
   ellipse(a,-138,5,6,ink);ellipse(a,-138,3.5,4.5,brass);ellipse(a,-138,1.5,2,ink);
   if(!active){                       // 1. knotted: release it first
     cord(a,-138,a,-64,3);
     c.drawImage(art("sail-knot"),a-15,-67,30,34);
     if(nearby)spaceKey(a+19,-50,"SPACE");
     return;
   }
   cord(a,-138,a,h-9,3);             // 2. loose grip with arrows  3. held down
   c.drawImage(art("sail-grip"),a-14,h-12,28,24);
   if(!holding&&nearby){
     c.lineCap="round";c.lineJoin="round";c.lineWidth=1.6;
     for(let i=0;i<3;i++){
       const y=h+16+i*6, alpha=.2+.6*Math.max(0,Math.sin(time*5-i*1.1));
       c.beginPath();c.moveTo(a-4.5,y);c.lineTo(a,y+3.5);c.lineTo(a+4.5,y);
       c.strokeStyle="rgba(255,236,190,"+alpha+")";c.stroke();
     }
     spaceKey(a+19,h,"HOLD SPACE");
   }
 }
 function zipLine(m){
   const run=landing(m)-m.x, y0=-height(m.n-1)-153, y1=-103-.105*run;
   const slope=(y1-y0)/(run-12), endX=run+36, endY=y1+slope*36;
   c.drawImage(art("zip-post"),endX-26,endY-18,52,-.105*endX+46-(endY-18));
   const length=Math.hypot(endX-12,endY-y0);
   c.save();c.translate(12,y0);c.rotate(Math.atan2(endY-y0,endX-12));
   for(let d=0;d<length;d+=220){
     const w=Math.min(220,length-d);
     c.drawImage(art("zip-rope"),0,0,w,18,d,-7,w,14);
   }
   c.restore();
   ellipse(12,y0,10,10,ink);ellipse(12,y0,8,8,brass);ellipse(12,y0,3,3,ink);
 }
 function mast(m){
   c.save();c.translate(m.x,base(m.x));
   const top=-height(m.n-1)-208;
   ellipse(0,-26,52,19,"#3d191577");
   cord(-30,top+75,-215,-126,4);
   cord(0,top+70,210,-120,4);
   const len=-top-14, pole=art("mast-pole");
   c.drawImage(pole,0,0,72,720,-26,top,52,len);
   c.drawImage(art("mast-foot"),-48,-54,96,58);
   for(const b of [-84,top+52])c.drawImage(art("mast-band"),-31,b,62,21);
   for(let i=0;i<m.n-1;i++)c.drawImage(art("mast-wrap"),-30,-height(i)-42,60,30);
   c.drawImage(art("crows-nest"),-46,top-6,92,59);
   banner(top);
   const riding=mode==="slide"&&m===masts[index];
   if(!riding)zipLine(m);
   for(let i=0;i<m.n;i++){
     const b=-height(i),r=155-i*13;
     const score=m.scores[i],active=m===masts[index]&&i===m.scores.length&&unbound;
     // Same scale as the live pull, so releasing never makes the cloth jump.
     const stretch=active?(pull??0)/maxPull:score===100?.92:score===55?1:score?(score-60)/35*safePull/maxPull:0;
     c.save();c.translate(0,b);
     cloth(r,score,active,stretch,m.tornAt?.[i]);
     yard(-r-11,-154,2*r+22,10);
     yard(-168,0,336,13);
     for(const a of [-147,-119,117,148])for(let k=-3;k<=3;k+=3)cord(a+k,0,a+k,13,2);
     ladder();
     if(!score)clasp(tie(i)+58,active,m===masts[index]&&tier===i&&atTie(m),m===masts[index]&&i===m.scores.length);
     c.restore();
   }
   if(riding)zipLine(m);
   c.restore();
 }
 function player(){
   const data=atlas[anim],i=Math.floor(time*data.meta.grab3d.clips[0].fps)%16;
   const f=data.frames[anim+"_"+face+"_"+String(i).padStart(2,"0")]||Object.values(data.frames)[0];
   const b=mode==="slide"?base(x)+y-z:mix(base(x)+y-z,base(masts[index]?.x??x)-z,closeUp);
   const size=mix(151,88,closeUp);
   c.save();
   if(mode==="emerge"&&elapsed<.85){
     c.beginPath();c.rect(x-65,b-180,130,207);c.clip();c.translate(0,145*(1-elapsed/.85));
   }else if(!["slide","up","fall"].includes(mode))ellipse(x,b,size*.16,size*.052,"#290e0a60");
   if(time<flash&&Math.floor(time*12)%2)c.globalAlpha=.24;
   const a=f.frame;
   c.drawImage(im[anim],a.x,a.y,a.w,a.h,x-size*f.pivot.x,b-size*f.pivot.y,size,size);c.restore();
 }
 function label(s,a,b,w){
   c.fillStyle="#10222bf0";c.beginPath();c.roundRect(a-w/2,b-19,w,38,10);c.fill();
   c.strokeStyle="#dfb575";c.lineWidth=1;c.stroke();c.textAlign="center";c.fillStyle="#ffe7b8";
   c.font="bold 17px Georgia";c.fillText(s,a,b+6,w-18);
 }
 // The gangway meets the cargo-hold doorway below the foredeck rail.
 // All quayside coordinates stay fixed while the ship moves away.
 function dock(sail,bob){
   const t=mode==="depart"?elapsed:0;
   const smooth=f=>{const u=clamp(f,0,1);return u*u*(3-2*u)};
   const raised=smooth(t/1.15), slack=smooth((t-1.15)/.88);
   function rope(ax,ay,bx,by,bend){
     let px=ax,py=ay;
     for(let i=1;i<=10;i++){
       const t=i/10, x1=ax+(bx-ax)*t, y1=ay+(by-ay)*t+2*bend*t*(1-t);
       cord(px,py,x1+(x1-px)*.04,y1+(y1-py)*.04,6);px=x1;py=y1;
     }
   }
   function post(a,b){
     ellipse(a,b+2,26,8,"#2b15096b");beam(a-15,b-78,30,79);
     ellipse(a,b-78,16,7,ink);ellipse(a,b-80,14,5,"#d5a669");
     ellipse(a,b-80,8,3,"#97623b");
     for(let j=0;j<4;j++)cord(a-16,b-48-j*5,a+16,b-45-j*5,6);
   }
   // Door trim, brass studs and landing travel with the hull.
   c.save();c.translate(sail,bob-sail*.32);c.transform(1,-.105,0,1,0,480);
   const door=width(2680);
   yard(2618,door+3,124,86);
   c.fillStyle="#221812";c.fillRect(2627,door+9,106,76);
   if(raised>0){
     c.save();c.beginPath();c.rect(2627,door+9,106*raised,76);c.clip();
     for(let j=0;j<6;j++)yard(2627+j*18,door+9,18,76);
     for(const off of [19,70])line(2627,door+off,2733,door+off,ink,6);
     c.restore();
   }
   yard(2613,door+81,135,10);
   for(const a of [2622,2737])for(const h of [10,74])ellipse(a,door+h,3,3,gold);
   c.restore();

   // Plank pier along the foreground edge of the harbour.
   c.save();c.translate(2780,565);c.transform(1,-.056,0,1,0,0);
   c.fillStyle="#15343199";c.fillRect(-600,-4,2050,260);
   for(let i=-13;i<29;i++){
     c.save();c.translate(i*46,0);c.transform(1,0,.24,1,0,0);
     c.drawImage(wood[(i+16)%4],6,6,115,115,0,0,46,270);
     line(0,0,0,270,ink,2);
     for(const j of [16,25,172])ellipse(7,j,2,1.5,ink);c.restore();
   }
   yard(-600,-4,2050,12);
   for(const a of [-500,-295,214,530,860])post(a,22);
   for(const [a,b,id] of [[-445,75,36],[-374,68,27],[-390,113,18],[278,66,36],[343,88,27],[418,50,18]]){
      const image=cargoImages[id],h=Math.min(82,69*image.height/image.width),w=h*image.width/image.height;
      ellipse(a,b,w*.62,13,"#28180e70");c.drawImage(image,a-w/2,b-h,w,h);
   }
   if(im["rope-coil"])c.drawImage(im["rope-coil"],105,22,85,52);
   c.restore();
   // Hinged gangway: lift the ship end back toward its pier hinge.
   const endX=mix(2680,2778,raised),endY=mix(base(2680)+door+82+bob,455,raised);
   const point=(f,side)=>[mix(endX,2780,f)+side*(54+14*f),mix(endY,574,f)-side*5];
   for(const side of [-1,1])line(...point(0,side),...point(1,side),"#452a1c",12);
   for(let j=0;j<12;j++){
     const a=point(j/12,-1),b=point(j/12,1),d=point((j+1)/12,-1);
     c.save();c.transform((b[0]-a[0])/120,(b[1]-a[1])/120,(d[0]-a[0])/12,(d[1]-a[1])/12,...a);
     yard(0,0,120,12);
     for(const u of [9,111])ellipse(u,6,2,1.5,ink);
     c.restore();
   }
   for(const side of [-1,1]){
     let prev;
     for(let j=0;j<=3;j++){
       const [a,b]=point(j/3,side);
       beam(a-4,b-31,9,35);ellipse(a,b-31,5,2,gold);
       if(prev)rope(...prev,a,b-27,10);prev=[a,b-27];
     }
   }
   if(slack<1){
     for(const [a,b,u,v] of [[2340,base(2340)+width(2340)-30,2485,552],[2814,base(2814)+width(2814)-32,2994,524]]){
       rope(mix(a,u,slack),mix(b+bob,v,slack),u,v,(43+slack*98)*(1-slack));
     }
   }
 }

 function chain(a,b,u,v){
   const length=Math.hypot(u-a,v-b);
   c.save();c.translate(a,b);c.rotate(Math.atan2(v-b,u-a));
   for(let d=0,i=0;d<length;d+=8,i++){
     for(const [col,w] of [["#15171c",4.5],["#8a919c",2]]){
       c.beginPath();c.ellipse(d+4,0,6.5,i%2?1.5:4.5,0,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
     }
   }
   c.restore();
 }
 function drawAnchor(){
   const ax=2100, water=base(ax)+392, hawse=base(ax)+width(ax)+34;
   const t=anchor?1:mode==="raise"?clamp(elapsed/1.2,0,1):0, lift=t*t*(3-2*t);
   const top=mix(water-26,hawse+14,lift);
   const paint=()=>{chain(ax,hawse,ax,top+6);if(im.anchor)c.drawImage(im.anchor,ax-38,top,76,98)};
   c.save();c.beginPath();c.rect(ax-60,hawse-20,120,water-hawse+20);c.clip();paint();c.restore();
   c.save();c.beginPath();c.rect(ax-60,water,120,160);c.clip();c.globalAlpha=.3;paint();c.restore();
   ellipse(ax,hawse,15,13,ink);ellipse(ax,hawse,11,10,brass);ellipse(ax,hawse,7,6,"#140d0a");
   chain(ax,hawse,ax,hawse+16);
   if(top<water&&top+98>water)for(let i=0;i<3;i++){
     const k=(time*.6+i/3)%1;
     c.beginPath();c.ellipse(ax,water+2,14+40*k,3+9*k,0,0,Math.PI*2);
     c.strokeStyle="rgba(217,251,246,"+(1-k)*.8+")";c.lineWidth=2;c.stroke();
   }
   if(mode==="raise")for(let i=0;i<9;i++){
     const k=(time*1.7+i*.37)%1;
     ellipse(ax-30+(i*23)%60,top+70+k*(water-top-60),1.6,4,"#d9fbf6cc");
   }
 }
 function bolt(a,b,u,v,seed){
   const points=[[a,b]];
   for(let i=1;i<6;i++)points.push([mix(a,u,i/6)+Math.sin(seed*13+i*7.3)*7,mix(b,v,i/6)]);
   points.push([u,v]);
   for(const [col,w] of [["rgba(150,200,255,.3)",6],["#bfe3ff",2.2],["#ffffff",.9]]){
     c.beginPath();c.moveTo(a,b);for(const p of points)c.lineTo(p[0],p[1]);
     c.strokeStyle=col;c.lineWidth=w;c.stroke();
   }
 }
 function storm(){
   const f=clamp((time-wind.start)/wind.duration,0,1),b=base(masts[index].x)-height(tier);
   const sway=Math.sin(f*Math.PI)*(wind.x>masts[index].x?-46:46), appear=clamp(f*6,0,1);
   c.save();c.lineCap="round";c.lineJoin="round";
   // where it will strike: fills in as the storm gets closer
   c.beginPath();c.ellipse(wind.x,b-1,wind.radius,6,0,0,Math.PI*2);
   c.fillStyle="rgba(40,30,80,"+(.12+.3*f)+")";c.fill();
   c.strokeStyle="rgba(176,208,255,"+(.3+.5*f)+")";c.lineWidth=1.2;
   c.setLineDash([5,5]);c.lineDashOffset=-time*18;c.stroke();c.setLineDash([]);
   c.translate(wind.x+sway,b-37-125*(1-f));c.globalAlpha=appear;
   const aura=c.createRadialGradient(0,-8,4,0,-8,62);
   aura.addColorStop(0,"rgba(90,80,170,.38)");aura.addColorStop(1,"rgba(90,80,170,0)");ellipse(0,-8,62,62,aura);
   // rain
   c.lineWidth=.9;c.strokeStyle="rgba(190,225,255,.55)";
   for(let i=0;i<16;i++){
     const k=(time*2.1+i*.173)%1, px=-38+(i*29)%76, py=-22+k*56;
     c.beginPath();c.moveTo(px,py);c.lineTo(px-3,py+8);c.stroke();
   }
   // twisting funnel, wide at the cloud and narrow at the tip
   for(let i=0;i<13;i++){
     const k=i/12, w=mix(29,4,Math.pow(k,.8)), y=-28+k*63, ox=Math.sin(time*7+i*.65)*5*k;
     const a=time*(9+k*5)+i*1.9;
     c.beginPath();c.ellipse(ox,y,w,2.5+w*.16,-.08,a,a+4.4);
     c.strokeStyle=i%3===0?"rgba(225,242,255,.95)":i%3===1?"rgba(140,170,230,.8)":"rgba(82,70,150,.85)";
     c.lineWidth=2.8-k*1.4;c.stroke();
   }
   // flying debris
   for(let i=0;i<6;i++){
     const a=time*6+i*1.05, k=(i+.5)/6, w=mix(34,9,k);
     ellipse(Math.cos(a)*w,-22+k*52+Math.sin(a)*4,1.7,1.1,i%2?"#d9b77c":"#eaf6ff");
   }
   c.drawImage(art("storm-cloud"),-50,-66+Math.sin(time*3)*1.5,100,58);
   // lightning: flickers, more often just before the strike
   const flicker=Math.sin(time*23)+Math.sin(time*37);
   if(flicker>(f>.72?.7:1.6)){
     const lit=c.createRadialGradient(0,-34,0,0,-34,30);lit.addColorStop(0,"rgba(215,235,255,.4)");lit.addColorStop(1,"rgba(215,235,255,0)");ellipse(0,-34,30,30,lit);
     bolt(-12,-24,-22,14,Math.floor(time*12));
     if(f>.72)bolt(14,-24,9,32,Math.floor(time*12)+3);
   }
   c.restore();
 }
 function draw(){
   const sail=mode==="depart"?Math.pow(Math.max(0,elapsed-2.1),2)*99:0;
   c.save();c.translate((-camX-time*12-sail)%480-480,(-camY*.5+time*5)%480-480);
   c.fillStyle=ocean;c.fillRect(0,0,2160,1700);c.restore();
   c.fillStyle="#069dab66";c.fillRect(0,0,1080,630);
   for(let i=0;i<215;i++){
     const a=((i*3137-time*18-sail)%1120+1120)%1120,b=(i*271)%630;
     ellipse(a,b,6+5*Math.sin(time*2+i),1,"#d0f6ed70");
   }
   const f=clamp((camX-1450)/520,0,1), wide=f*f*(3-2*f);
   const scale=mix(mix(.84,.71,wide),1.68,closeUp), bob=Math.sin(time*1.4)*2;
   const focus=masts[index]||masts[2];
   const left=mix(camX-mix(103,145,wide)+sail*.80,focus.x-540/1.68,closeUp);
   const top=mix(mix(camY,Math.min(-142,camY+110),wide),base(focus.x)-z-223,closeUp);
   c.save();c.scale(scale,scale);c.translate(-left,-top);
   c.save();c.translate(sail,bob-sail*.32);
   planks();
   const layers=[];
   for(const [a,b,id] of cargo)layers.push([b,()=>{
     ellipse(a,base(a)+b,41,15,"#3c1a0e66");
     const image=cargoImages[id];
     const h=Math.min(78,70*image.height/image.width),w=h*image.width/image.height;
     c.drawImage(image,a-w/2,base(a)+b-h,w,h);
   }]);
   for(const a of guns)layers.push([-94,()=>{
     ellipse(a,base(a)-120,47,17,"#351b1166");
     c.drawImage(gun,a-46,base(a)-198,90,106);
   }]);
   for(const m of masts)layers.push([0,()=>{
     if(m===masts[index]&&closeUp>.001){
       c.fillStyle="rgba(9,31,40,"+(.48*closeUp)+")";
       c.fillRect(left-10,top-10,1600,980);
     }
     mast(m);
   }]);
   layers.push([-60,()=>c.drawImage(helm,2638,base(2700)-293,126,160)]);
   layers.push([107,()=>{
     const b=base(2500)+107;
     ellipse(2500,b+4,56,16,"#1c0d0866");
     chain(2476,b-12,2426,b+24);
     ellipse(2424,b+26,15,7,ink);ellipse(2424,b+26,11,5,brass);ellipse(2424,b+26,7,3,ink);
     c.drawImage(art("capstan"),2452,b-78,96,90);
     const spin=mode==="raise"?elapsed*4:.3;
     const bars=[0,1,2,3,4,5].map(i=>spin+i*Math.PI/3).sort((p,q)=>Math.sin(p)-Math.sin(q));
     for(const angle of bars){
       const u=2500+62*Math.cos(angle), v=b-53+21*Math.sin(angle);
       c.save();c.translate(2500,b-55);c.rotate(Math.atan2(v-(b-55),u-2500));
       c.drawImage(art("capstan-bar"),0,-6,Math.hypot(u-2500,v-(b-55)),12);c.restore();
     }
     c.drawImage(art("capstan-cap"),2476,b-74,48,24);
   }]);
   layers.push([mode==="walk"?y:500,player]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,fn])=>fn());
   c.save();c.transform(1,-.105,0,1,0,480);rail(1);c.restore();
   drawAnchor();
   c.restore();
   if(left+1080/scale>2180)dock(sail,bob);
   c.save();c.translate(sail,bob-sail*.32);
   if(mode==="slide"){
     const grip=base(x)+y-z-154+8*clamp((elapsed-.52)/2,0,1);
     if(elapsed>=.52){
       const m=masts[index], run=landing(m)-m.x;
       const angle=Math.atan2(-103-.105*run-(-height(m.n-1)-153),run-12);
       c.drawImage(art("zip-handle"),x-26,grip+6,52,42);
       c.save();c.translate(x,grip);c.rotate(angle);
       c.drawImage(art("zip-pulley"),-24,-24,48,48);
       c.restore();
     }
   }
   if(wind)storm();
   c.restore();
   c.restore();
   let tip=task(),m=masts[index];
   if(mode==="walk"){
     if(m)tip=Math.abs(x-m.x+54)<46&&y>=18&&y<76?"↑ Climb mast "+(index+1):"Reach mast "+(index+1)+(x<m.x-54?"  →":"  ←");
     else tip=anchor?(near(2700,-60,94)&&z===82?"Space · Take the helm":(x>2460&&y>=28?"← Walk around to the foot of the stairs":"Climb the stairs to the wheel")):(near(2500,107)?"Space · Raise anchor":"Reach the anchor winch");
   }else if(mode==="beam"){
     tip=tier<m.scores.length?"Return to the ladder · ↑ climb":!atTie(m)?(x<m.x+tie(tier)?"Walk to the sail rope →":"← Walk to the sail rope"):pull===null?(!unbound?"Space · Untie the knot":"Hold Space · Pull the sail tight"):"Watch the sail · Release Space before it tears";
     if(wind)tip="Wind!   ·   "+tip;
   }else tip=({emerge:"Coming on deck",up:"Climbing",slide:"Sliding down",fall:"Lost footing",helm:"Taking the helm",raise:"Raising anchor",lost:"Overpowered by the wind",depart:elapsed<1.15?"Lifting gangway…":elapsed<2.1?"Casting off…":"Under way · Ship quality "+integrity()+"%"})[mode];
   if(time<expires&&!wind&&pull===null&&!["depart","lost","raise"].includes(mode))tip=message;
   label(tip,mode==="depart"||(wide>.85&&closeUp<.5)?340:540,592,Math.max(300,tip.length*9+42));
   label("Sails  "+count()+" / 9     ·     Lives  "+hearts+" / 6",154,36,262);
   if(index<3&&count()>0&&closeUp>.8){
     const scores=masts.flatMap(m=>m.scores);
     label("Last sail  "+scores[scores.length-1]+"%",939,36,222);
   }
   if(index===3||mode==="depart")label("Ship quality  "+integrity()+"%",939,36,222);
 }
 publish();draw();
 return {update,action,release,cancel:()=>{pull=null},snapshot:()=>({mode,x,y,z,tier,index,hearts,wind,pull,unbound,anchor,quality:integrity(),sails:count()})};
}
