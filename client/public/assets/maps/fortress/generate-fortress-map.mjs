import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=n=>JSON.parse(fs.readFileSync(path.join(root,n),'utf8'));
const L=read('fortress-layout.json'), A=read('fortress-assets.json');
const {width:W,height:H,tilewidth:TW,tileheight:TH,offsetX:OX,offsetY:OY}=L;
const scale=TW/96;
const shore=y=>-.7+1.15*Math.sin(y*.22)+.35*Math.sin(y*.63);
const north=x=>2.8+.7*Math.sin(x*.39),south=x=>34.1+.7*Math.sin(x*.31),east=y=>44+.65*Math.sin(y*.37);
const inWorld=(x,y,r=0)=>x-r>=shore(y)+.45&&x+r<=east(y)&&y-r>=north(x)&&y+r<=south(x);
const rng=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
const segDist=(x,y,a,b)=>{let dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)};
const onRoad=(x,y)=>L.roads.some((r,i)=>r.slice(1).some((b,j)=>segDist(x,y,r[j],b)<(i===0?.95:.72)));
const mask=(x,y,p)=>[[0,0],[1,0],[0,1],[1,1]].reduce((m,[a,b],i)=>m|(p(x+a,y+b)?1<<i:0),0);
const ground=[],beach=[],water=[],roads=[];
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=i-OX,y=j-OY;
 ground.push(rng(i,j)>.93?2:1);
 const s=mask(x,y,(x,y)=>x<=shore(y)+3.6), w=mask(x,y,(x,y)=>x<=shore(y)), r=mask(x,y,(x,y)=>x>shore(y)+.5&&inWorld(x,y)&&onRoad(x,y));
 beach.push(s?17+s:0);water.push(w?33+w:0);roads.push(r?49+r:0);
}
let lid=0,oid=0;
const layers=[];
function tileLayer(name,data){layers.push({id:++lid,name,type:'tilelayer',x:0,y:0,width:W,height:H,opacity:1,visible:true,data});}
function objectLayer(name,objects,visible=false,draworder='index'){layers.push({id:++lid,name,type:'objectgroup',x:0,y:0,opacity:1,visible,draworder,objects});}
function properties(p){return Object.entries(p).map(([name,value])=>({name,type:typeof value==='boolean'?'bool':typeof value==='number'?(Number.isInteger(value)?'int':'float'):'string',value}));}
function point(name,x,y,p={}){return {id:++oid,name,type:'',point:true,x:(x+OX)*TH,y:(y+OY)*TH,width:0,height:0,rotation:0,visible:true,properties:properties(p)};}
function shape(name,o,p){return {id:++oid,name,type:'',x:(o.x+OX)*TH,y:(o.y+OY)*TH,width:o.w*TH,height:o.h*TH,rotation:0,visible:true,properties:properties(p)};}
function poly(name,points,closed,p={}){const [x,y]=points[0];return {id:++oid,name,type:'',x:(x+OX)*TH,y:(y+OY)*TH,width:0,height:0,rotation:0,visible:true,[closed?'polygon':'polyline']:points.map(([a,b])=>({x:(a-x)*TH,y:(b-y)*TH})),properties:properties(p)};}
const keys=[...new Set(L.props.map(o=>o.key))].sort();
const tiles=keys.map((key,id)=>{const a=A[key];if(!a)throw Error('Missing asset '+key);if(!fs.existsSync(path.resolve(root,a.image)))throw Error('Missing image '+a.image);return {id,image:a.image,imagewidth:a.width,imageheight:a.height,properties:properties({assetKey:key})};});
const gid=k=>65+keys.indexOf(k);
const worldFoot=o=>[o.x+o.w/2+(o.w+o.h)*.1875,o.y+o.h/2+(o.w+o.h)*.1875];
const environment=L.props.map((o,i)=>{const a=A[o.key];let width=o.pw*scale,height=o.ph*scale;if(!o.wall){width=Math.min(width,height*a.width/a.height);height=width*a.height/a.width;}const [x,y]=worldFoot(o);return {id:++oid,name:`${o.key}-${i+1}`,type:'',gid:gid(o.key),x:(x+OX)*TH,y:(y+OY)*TH,width,height,rotation:0,visible:true,properties:properties({assetKey:o.key,layoutIndex:i,depthTileSum:x+y+OX+OY})};}).sort((a,b)=>a.x+a.y-b.x-b.y);
const solids=[],cover=[],lights=[];
for(const [i,o] of L.props.entries()){
 if(o.solid)solids.push(shape(`${o.key}-${i+1}`,o,{layoutIndex:i,solid:true}));
 if(o.cover)cover.push(shape(`${o.key}-${i+1}`,o,{layoutIndex:i,blocksVision:true}));
 if(o.light)lights.push(point(`${o.key}-${i+1}`,o.x+o.w/2,o.y+o.h/2,{intensity:o.light,assetKey:o.key}));
}
// Boundary in logical tile coordinates: consumers must transform to world space.
const outline=[];for(let x=1;x<=44;x+=.5)outline.push([x,north(x)]);for(let y=north(44);y<=south(44);y+=.5)outline.push([east(y),y]);for(let x=44;x>=0;x-=.5)outline.push([x,south(x)]);for(let y=south(0);y>=north(0);y-=.5)outline.push([shore(y)+.45,y]);
const blocked=(x,y,r=.18)=>!inWorld(x,y,r)||L.props.some(o=>o.solid&&x+r>o.x&&x-r<o.x+o.w&&y+r>o.y&&y-r<o.y+o.h);
for(const [name,p] of Object.entries({spawn:L.spawn,goal:L.goal}))if(blocked(p.x,p.y))throw Error(`${name} is blocked`);
for(const [i,r] of L.paths.entries())for(let j=0;j<r.length;j++){
 const a=r[j],b=r[(j+1)%r.length],steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.05);
 for(let k=0;k<=steps;k++){let t=steps?k/steps:0;if(blocked(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))throw Error(`Blocked patrol ${i+1}, segment ${j+1}`);}
}
// Check a path exists at 0.2 tile resolution (geometry only, not gameplay).
const step=5, start=[Math.round(L.spawn.x*step),Math.round(L.spawn.y*step)], end=[Math.round(L.goal.x*step),Math.round(L.goal.y*step)];
const code=(x,y)=>`${x},${y}`, queue=[start], visited=new Set([code(...start)]);
let reached=false;
for(let head=0;head<queue.length;head++){
 const [x,y]=queue[head]; if(x===end[0]&&y===end[1]){reached=true;break;}
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const nx=x+dx,ny=y+dy,k=code(nx,ny);
  if(!visited.has(k)&&!blocked(nx/step,ny/step)){visited.add(k);queue.push([nx,ny]);}
 }
}
if(!reached)throw Error('No geometry path from Player to MapFragment');
console.log(`Geometry check: spawn, goal, all ${L.paths.length} patrols and reachability passed.`);
tileLayer('Ground',ground);tileLayer('Beach',beach);tileLayer('Water',water);tileLayer('Paths',roads);
objectLayer('Environment',environment,true);
objectLayer('CollisionObjects',solids);objectLayer('VisionBlockers',cover);objectLayer('WalkableBoundary',[poly('CampBoundary',outline,true)]);
objectLayer('SpawnPoints',[point('Player',L.spawn.x,L.spawn.y),...L.paths.map((r,i)=>point(`Guard${i+1}`,r[0][0],r[0][1],{patrolId:`guard-${i+1}`}))]);
objectLayer('GuardPaths',L.paths.map((r,i)=>poly(`guard-${i+1}`,[...r,r[0]],false,{patrolId:`guard-${i+1}`,loop:true})));
objectLayer('Goal',[point('MapFragment',L.goal.x,L.goal.y)]);objectLayer('Lights',lights);
const atlas='../../tilesets/fortress/terrain/fortress-ground.png';if(!fs.existsSync(path.resolve(root,atlas)))throw Error('Missing ground atlas');
const map={type:'map',version:'1.10',tiledversion:'1.11.0',orientation:'isometric',renderorder:'right-down',infinite:false,width:W,height:H,tilewidth:TW,tileheight:TH,backgroundcolor:'#203e49',nextlayerid:lid+1,nextobjectid:oid+1,properties:properties({coordinateSpace:'isometric tile plane; object units use tileheight',layoutSource:'fortress-layout.json',levelId:4}),layers,tilesets:[{firstgid:1,name:'FortressGround',tilewidth:128,tileheight:64,tilecount:64,columns:16,margin:0,spacing:0,image:atlas,imagewidth:2048,imageheight:256},{firstgid:65,name:'FortressEnvironment',tilewidth:Math.max(...tiles.map(t=>t.imagewidth)),tileheight:Math.max(...tiles.map(t=>t.imageheight)),tilecount:tiles.length,columns:0,objectalignment:'bottom',tiles}]};
fs.writeFileSync(path.join(root,'fortress.json'),JSON.stringify(map,null,2)+'\n');
console.log(`Generated fortress.json: ${W}x${H}, ${environment.length} objects, ${solids.length} collision footprints, ${cover.length} vision blockers, ${L.paths.length} patrols.`);
