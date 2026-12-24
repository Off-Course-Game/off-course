// Deck coordinates are measured on the planks. Only projection changes screen Y.
const base = x => 480 - .105*x;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const mix = (a,b,f) => a+(b-a)*f;
const height = i => 160*(i+1);
const width = x => 184 + 28*Math.sin(x/2900*Math.PI) - Math.max(0,x-2550)*.37;
const root = "/assets/sprites/props/ship-repair/deck/";
const files = {sea:"water_v01", helm:"steerwheel", gun:"cannon"};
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
   c.save();c.translate(2824,-4);
   ellipse(22,0,82,14,"#381d13a3");
   yard(-39,-41,109,31);yard(-45,-19,125,10);
   for(const a of [-22,55]){
     ellipse(a,-13,19,19,ink);ellipse(a,-13,15,15,"#b46b36");
     ellipse(a,-13,12,12,"#512c1e");
     for(let i=0;i<8;i++)line(a,-13,a+13*Math.cos(i*.785),-13+13*Math.sin(i*.785),"#d18846",3);
     ellipse(a,-13,6,6,ink);ellipse(a,-13,4,4,gold);
   }
   c.translate(8,-49);c.rotate(-.21);
   const steel=c.createLinearGradient(0,-26,0,23);
   ["#15181f","#425567","#96a5a7","#384959","#131e28","#0c1015","#4e4036"].forEach((v,i)=>steel.addColorStop(i/6,v));
   ellipse(-48,0,12,9,gold);ellipse(-25,0,24,24,steel);
   c.beginPath();c.moveTo(-25,-24);c.lineTo(143,-15);c.lineTo(143,15);c.lineTo(-25,24);c.fillStyle=steel;c.fill();
   for(const a of [-25,-19,17,85,124,136]){
     const h=25-(a+25)*.05;
     line(a,-h,a,h,ink,7);line(a,-h,a,h,"#b07836",5);line(a,-h+2,a,-h+10,"#ffe6a4",4);
   }
   ellipse(145,0,11,20,ink);ellipse(146,0,10,18,gold);
   ellipse(148,0,8,14,"#543624");ellipse(150,1,6,12,"#090e13");
   ellipse(0,8,11,11,ink);ellipse(0,8,8,8,gold);ellipse(0,8,5,5,"#60331c");
   c.restore();
 }
 function planks(){
   c.save();c.transform(1,-.105,0,1,0,480);
   for(const [dy,col] of [[98,"#b4faf199"],[91,ink],[82,"#754027"],[72,"#45281b"],[38,"#b17a42"],[34,"#61351e"],[8,gold]]){
     c.save();c.translate(0,dy);outline();c.fillStyle=col;c.fill();c.restore();
   }
   for(let a=110;a<2800;a+=216){
     const b=width(a);beam(a,b,18,85);
     for(const offset of [16,55,76])ellipse(a+9,b+offset,3,3,gold);
     ellipse(a+104,width(a+104)+57,19,14,"#af8155");ellipse(a+104,width(a+104)+57,14,11,"#17181c");
   }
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
   yard(165,-43,130,86);c.fillStyle="#171514";c.fillRect(175,-34,110,68);
   for(let i=0;i<4;i++)line(206,-25+i*16,254,-25+i*16,"#bc8141",6);
   for(const a of [206,254])line(a,-34,a,34,"#a88653",4);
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
 function cord(a,b,u,v,w=5){
   line(a,b,u,v,ink,w+1.6);line(a,b,u,v,"#b37942",w);
   c.save();c.setLineDash([2,2]);line(a-0.6,b-0.6,u-.6,v-.6,"#ffe0a0",w*.48);c.restore();
 }
 function ladder(){
   for(const a of [-75,-33])cord(a,0,a,160,6);
   for(let k=1;k<9;k++){
     const b=k*18;
     line(-81,b+2,-27,b+2,ink,7);line(-81,b,-27,b,"#94512b",6);
     line(-81,b-2,-27,b-2,"#f4bc75",2);
     for(const a of [-75,-33]){
       for(let j=-2;j<=2;j+=2)line(a+j-2,b-4,a+j+2,b+4,"#f4c27c",1.5);
       ellipse(a,b+6,4,2,"#663918");
     }
   }
 }
 function banner(top){
   c.save();c.translate(0,top);
   const wave=a=>Math.sin(a*.063-time*3)*a*.066;
   for(let a=0;a<144;a++){
     const h=wave(a),cut=Math.max(0,a-106)*.64;
     const lit=31+10*Math.sin(a*.063-time*3+1);
     c.fillStyle="hsl(351 73% "+lit+"%)";
     c.fillRect(a,h,1.4,27-cut);c.fillRect(a,26+h+cut,1.4,27-cut);
     c.fillStyle=gold;c.fillRect(a,h+3,1.4,1.6);c.fillRect(a,h+48,1.4,1.6);
   }
   c.translate(51,wave(51)+26);
   for(let j=0;j<8;j++){
     c.rotate(Math.PI/4);c.fillStyle=j%2?gold:"#fff2c7";c.beginPath();c.moveTo(-4,0);c.lineTo(0,j%2?14:21);c.lineTo(4,0);c.fill();
   }
   ellipse(0,0,8,8,ink);ellipse(0,0,6,6,gold);ellipse(0,0,4,4,"#136365");
   c.restore();ellipse(0,top,11,10,ink);ellipse(0,top-2,9,9,brass);ellipse(-3,top-5,4,3,"#fff3ae");
 }
 function cloth(r,score,active,tension){
   const f=score?1:active?Math.min(1,(time-opened)*2):0;
   const slack=1-clamp(tension/.88,0,1);
   const depth=21+f*(104-21*slack);
   c.save();c.translate(0,-145);
   const path=new Path2D();path.moveTo(-r,0);path.lineTo(r,0);
   for(let j=80;j>=0;j--){
     const t=j/80;
     path.lineTo((2*t-1)*(r-6),depth+Math.sin(t*Math.PI)*10+(1-f)*5*Math.sin(t*5*Math.PI)**2+f*slack*6*Math.sin(26*t+time*3));
   }
   path.closePath();
   if(score===55){
     const tear=new Path2D("M38 34 L60 51 58 43 77 68 94 74 78 76 83 99 65 84 67 92 51 73 37 69 50 63 Z");
     path.addPath(tear);
   }
   const g=c.createLinearGradient(0,0,0,depth+9);
   ["#84502e","#ddb883","#fff0ce","#f7d99f","#c59358","#83502c"].forEach((v,j)=>g.addColorStop(j/5,v));
   c.fillStyle=g;c.fill(path,"evenodd");c.strokeStyle="#63381f";c.lineWidth=2;c.stroke(path);c.clip(path,"evenodd");
   for(let j=0;j<depth+15;j+=2)line(-r,j,r,j,"#76471318",.6);
   for(let i=-4;i<=4;i++){
     const a=i*r/4;
     c.beginPath();c.moveTo(a,0);c.quadraticCurveTo(a*.87,depth*.65,a,depth+18);
     c.strokeStyle="#7c482376";c.lineWidth=1.3;c.setLineDash([3,2]);c.stroke();c.setLineDash([]);
   }
   for(let j=0;j<23;j++){
     const a=r*(2*j/22-1),u=a*.74+slack*Math.sin(time*2+j)*8;
     const bottom=j%2===0;
     c.save();c.translate(a,bottom?depth+11:0);
     c.rotate((bottom?-1:1)*(a-u)/depth);
     const h=(bottom?-1:1)*depth*(.27+.43*Math.sin(j*71)**2);
     const shade=c.createLinearGradient(-11,0,11,0);
     shade.addColorStop(0,"#61311400");shade.addColorStop(.42,"#8a4a21aa");shade.addColorStop(.55,"#fff9d6");shade.addColorStop(1,"#fff6d600");
     c.globalAlpha=.16+.44*slack;c.fillStyle=shade;c.beginPath();c.moveTo(-14,0);c.quadraticCurveTo(-3,h*.5,0,h);c.quadraticCurveTo(5,h*.42,13,0);c.fill();c.restore();
   }
   c.restore();
   if(f<1)for(let j=-2;j<=2;j++){
     const a=j*r*.4;cord(a,-150,a+f*18,-115-f*20,4);
   }
 }
 function clasp(a,active,nearby){
   const f=active?clamp((time-opened)*3,0,1):0;
   const h=-40-42*f+(active?(pull??0)*42:0);
   cord(a,-151,a,h,5);
   ellipse(a,-136,9,12,ink);ellipse(a,-136,7,10,brass);ellipse(a,-136,4,6,ink);
   c.save();c.translate(a,h);
   if(nearby){c.shadowColor="#fff180";c.shadowBlur=10}
   for(const side of [-1,1]){
     c.save();c.rotate(side*f*1.25);
     c.beginPath();c.ellipse(side*6,2,6,10,side*.6,0,Math.PI*2);c.strokeStyle=ink;c.lineWidth=6;c.stroke();c.strokeStyle=gold;c.lineWidth=3;c.stroke();
     cord(0,3,side*7,19,3);c.restore();
   }
   ellipse(0,0,7,7,ink);ellipse(0,0,5,5,active&&pull>=safePull?"#65ff94":gold);
   c.restore();
   if(active&&pull!==null){
     c.beginPath();c.arc(a,-40,11,0,7);c.strokeStyle=pull>=safePull?"#74ffab":"#fff4cb";c.lineWidth=3;c.stroke();
   }
 }

 function mast(m){
   c.save();c.translate(m.x,base(m.x));
   const top=-height(m.n-1)-208;
   ellipse(0,-26,52,19,"#3d191577");
   line(-30,top+75,-215,-126,"#462c1e",3);
   line(0,top+70,210,-120,"#462c1e",3);
   beam(-23,top,46,-top-24);
   for(const b of [-80,-42,-32,top+45]){
     line(-25,b,25,b,"#373238",12);line(-25,b-5,25,b-5,gold,2);
     for(const a of [-17,0,17])ellipse(a,b,2.8,2.8,gold);
   }
   banner(top);
   const run=landing(m)-m.x;
   line(12,-height(m.n-1)-92,run,-42-.105*run,"#412717",6);
   line(12,-height(m.n-1)-93,run,-43-.105*run,"#cea476",2);
   for(let i=0;i<m.n;i++){
     const b=-height(i),r=155-i*13;
     const score=m.scores[i],active=m===masts[index]&&i===m.scores.length&&unbound;
     const tension=active?(pull??0):score===100?1:score===55?1.3:score?Math.min(.74,(score-60)/42):0;
     c.save();c.translate(0,b);
     cloth(r,score,active,tension);
     yard(-r-11,-154,2*r+22,10);
     yard(-168,0,336,13);
     for(const a of [-147,-119,117,148])for(let k=-3;k<=3;k+=3)cord(a+k,0,a+k,13,2);
     ladder();
     if(!score)clasp(tie(i)+24,active,m===masts[index]&&tier===i&&atTie(m));
     c.restore();
   }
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
     for(const [color,w,offset] of [[ink,6,1],["#c18846",4,0],["#f4ce89",1.4,-1]]){
       c.beginPath();c.moveTo(ax,ay+offset);
       c.quadraticCurveTo((ax+bx)/2,(ay+by)/2+bend+offset,bx,by+offset);
       c.lineWidth=w;c.strokeStyle=color;c.stroke();
     }
   }
   function post(a,b){
     ellipse(a,b+2,26,8,"#2b15096b");beam(a-15,b-78,30,79);
     ellipse(a,b-78,16,7,ink);ellipse(a,b-80,14,5,"#d5a669");
     ellipse(a,b-80,8,3,"#97623b");
     for(let j=0;j<4;j++)line(a-16,b-48-j*5,a+16,b-45-j*5,j===3?gold:"#a27346",5);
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
   const scale=mix(1-.29*wide,1.68,closeUp), bob=Math.sin(time*1.4)*2;
   const focus=masts[index]||masts[2];
   const left=mix(camX-145*wide+sail*.80,focus.x-540/1.68,closeUp);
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
     beam(2476,b-50,48,50);
     for(let i=0;i<5;i++)ellipse(2500,b-i*10,34,11,i%2?gold:"#594032");
     for(let i=0;i<6;i++){
       const angle=i*Math.PI/3+(mode==="raise"?elapsed*4:0);
       line(2500,b-42,2500+54*Math.cos(angle),b-42+18*Math.sin(angle),ink,7);
     }
     ellipse(2500,b-46,23,9,gold);
   }]);
   layers.push([mode==="walk"?y:500,player]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,fn])=>fn());
   c.save();c.transform(1,-.105,0,1,0,480);rail(1);c.restore();
   const lift=anchor?1:mode==="raise"?elapsed/1.2:0;
   line(2500,base(2500)+74,2535,base(2535)+185-lift*69,ink,7);
   if(im.anchor)c.drawImage(im.anchor,2497,base(2535)+178-lift*69,76,98);
   c.restore();
   if(left+1080/scale>2180)dock(sail,bob);
   c.save();c.translate(sail,bob-sail*.32);
   if(mode==="slide"){
     const grip=base(x)+y-z-93+8*clamp((elapsed-.52)/2,0,1);
     if(elapsed>=.52){
       c.save();c.translate(x,grip);c.rotate(.23);
       for(const a of [-13,13]){
         ellipse(a,0,12,12,ink);ellipse(a,0,10,10,brass);ellipse(a,0,7,7,"#39302b");ellipse(a,0,4,4,gold);
         cord(a,7,0,26,5);
       }
       line(-21,0,21,0,"#5e3421",6);line(-20,-2,20,-2,gold,2);
       c.rotate(-.23);cord(0,23,0,39,6);
       line(-20,39,20,39,ink,10);line(-18,37,18,37,"#cd8542",4);
       for(const a of [-19,19])ellipse(a,39,4,6,gold);
       c.restore();
     }
   }
   if(wind){
     const f=(time-wind.start)/wind.duration,b=base(masts[index].x)-height(tier);
     c.save();c.translate(wind.x,b);
     c.translate(Math.sin(f*Math.PI)*(wind.x>masts[index].x?-46:46),-37-125*(1-f));
     c.scale(.65,.65);
     const halo=c.createRadialGradient(0,0,1,0,0,23);
     halo.addColorStop(0,"#86eaffce");halo.addColorStop(1,"#5289ff00");ellipse(0,0,23,23,halo);
     c.lineCap="round";
     for(let i=0;i<4;i++){
       const a=time*5+i*1.57;
       c.beginPath();c.ellipse(0,i*3-5,14-i*2,5,-.22,a,a+4.65);
       c.strokeStyle="#245685";c.lineWidth=3.4;c.stroke();
       c.strokeStyle=i%2?"#a6efff":"#fffcf0";c.lineWidth=1.8;c.stroke();
       ellipse(15*Math.cos(a),10*Math.sin(a),1.4,1.4,"#ecffff");
     }
     c.restore();
   }
   c.restore();
   c.restore();
   let tip=task(),m=masts[index];
   if(mode==="walk"){
     if(m)tip=Math.abs(x-m.x+54)<46&&y>=18&&y<76?"↑ Climb mast "+(index+1):"Reach mast "+(index+1)+(x<m.x-54?"  →":"  ←");
     else tip=anchor?(near(2700,-60,94)&&z===82?"Space · Take the helm":(x>2460&&y>=28?"← Walk around to the foot of the stairs":"Climb the stairs to the wheel")):(near(2500,107)?"Space · Raise anchor":"Reach the anchor winch");
   }else if(mode==="beam"){
     tip=tier<m.scores.length?"Return to the ladder · ↑ climb":!atTie(m)?(x<m.x+tie(tier)?"Walk to the gold rope →":"← Walk to the gold rope"):pull===null?(!unbound?"Space · Release clasp":"Hold Space · Tighten sail"):pull<safePull?"Keep holding Space · Wait for green":"Release Space now!";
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
