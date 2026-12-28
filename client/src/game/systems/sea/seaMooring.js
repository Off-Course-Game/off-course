// Decorative mooring art. World coordinates are derived from the original pier and berth.
// No physics, timers, gameplay state, or independent event emission.
const clamp01 = n => Math.max(0, Math.min(1, n));
const smooth = n => { const t = clamp01(n); return t*t*(3-2*t); };
const GOLD = 0xe7c994;
export function mooringLayout(map) {
    const d = map.dock;
    const cx = d.x + d.width/2, cy = d.y + d.height/2;
    const pier = [...map.harbor].sort((a,b) => Math.hypot(a.x+a.width/2-cx,a.y+a.height/2-cy)-Math.hypot(b.x+b.width/2-cx,b.y+b.height/2-cy))[0];
    if (!pier) throw new Error('Mooring requires the authored pier');
    const side = pier.x+pier.width/2 >= cx ? 1 : -1;
    const x = side===1 ? pier.x+7 : pier.x+pier.width-7;
    const minY=pier.y+14,maxY=pier.y+pier.height-18;
    const y1=Math.max(minY,Math.min(maxY-28,d.y+22));
    const y2=Math.max(y1+28,Math.min(maxY,d.y+d.height-22));
    return { dock:d, side, posts:[{x,y:y1},{x,y:y2}], lamp:{x:x+side*26,y:y1-17}, sign:{x:x+side*33,y:y1+26} };
}
// Layered rope stroke with a shallow catenary-like bend and individual fibre glints.
function braidedRope(g,a,b,sag=5,alpha=1) {
    const len=Math.hypot(b.x-a.x,b.y-a.y);
    if(len<.3)return;
    const steps=Math.max(3,Math.ceil(len/5));
    const point=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t+Math.sin(t*Math.PI)*sag});
    for(const [width,color,opacity,dy] of [[5,0x2b241c,.65,2],[4,0x76512f,.98,0],[2.5,0xcba36e,.96,0],[1,0xf0d4a3,.8,-.8]]) {
        g.lineStyle(width,color,alpha*opacity);
        for(let i=0;i<steps;i++){const p=point(i/steps),q=point((i+1)/steps);g.lineBetween(p.x,p.y+dy,q.x,q.y+dy);}
    }
    g.lineStyle(.8,0x674728,alpha*.72);
    for(let i=1;i<steps;i++){const p=point(i/steps),q=point((i+1)/steps),dx=q.x-p.x,dy=q.y-p.y,n=Math.hypot(dx,dy)||1;g.lineBetween(p.x-dy/n*1.5-dx/n,p.y+dx/n*1.5-dy/n,p.x+dy/n*1.5+dx/n,p.y-dx/n*1.5+dy/n);}
}
function bollard(g,p,ready) {
    const {x,y}=p;
    g.fillStyle(0x102b30,.35).fillEllipse(x-3,y+7,32,21);
    g.fillStyle(0x3e2b20).fillRoundedRect(x-10,y-2,20,17,5);
    g.fillStyle(0x765133).fillRoundedRect(x-8,y-3,16,15,4);
    for(let i=0;i<3;i++){
        g.lineStyle(3,0x69492d,.95).strokeEllipse(x,y+3+i*3,23,9);
        g.lineStyle(1.3,GOLD,.95).strokeEllipse(x,y+2+i*3,22,8);
    }
    g.fillStyle(0x4e3527).fillEllipse(x,y-5,24,16);
    g.fillStyle(0xb28755).fillEllipse(x,y-6,20,13);
    g.lineStyle(1,0xe0bd88,.85).strokeEllipse(x,y-6,17,10);
    g.lineStyle(.8,0x6d4c30,.72).lineBetween(x-6,y-8,x+5,y-5).lineBetween(x-3,y-10,x+3,y-4);
    g.fillStyle(ready?0x91efab:GOLD,.9).fillCircle(x,y-6,2);
}
function lantern(g,p,side) {
    const {x,y}=p;
    // Several low-alpha ellipses yield a soft warm pool without a shader.
    for(let i=9;i>=1;i--)g.fillStyle(0xffc366,.018+i*.004).fillEllipse(x,y+10,i*10,i*7);
    g.fillStyle(0x493323).fillRoundedRect(x+side*13-3,y-20,6,38,2);
    g.lineStyle(3,0x46382a,.98).lineBetween(x+side*13,y-17,x,y-17).lineBetween(x,y-17,x,y-9);
    g.lineStyle(1,0xd6aa6e,.8).lineBetween(x+side*13,y-18,x,y-18);
    g.fillStyle(0x443326).fillRoundedRect(x-8,y-9,16,22,4);
    g.fillStyle(0xe49d43).fillRoundedRect(x-5,y-5,10,14,2);
    g.fillStyle(0xffdf84,.95).fillRoundedRect(x-3,y-4,6,12,2);
    g.fillStyle(0xfff1b7,.9).fillEllipse(x,y+2,4,10);
    g.lineStyle(1.4,0x795434,.95).lineBetween(x,y-6,x,y+10).lineBetween(x-6,y-2,x+6,y-2);
    g.fillStyle(0x7e5737).fillEllipse(x,y-8,17,6).fillEllipse(x,y+11,17,5);
    g.fillStyle(0xe2bb7b).fillEllipse(x,y-9,10,3);
}
function pennant(g,p,ready){
    const {x,y}=p;
    g.fillStyle(0x382c23,.4).fillRoundedRect(x-13,y-8,28,37,3);
    g.fillStyle(ready?0x365e48:0x785139,.95).fillRoundedRect(x-12,y-10,24,34,2);
    g.lineStyle(1,GOLD,.8).strokeRoundedRect(x-10,y-8,20,29,2);
    g.lineStyle(3,0x533b28).lineBetween(x-15,y-11,x+15,y-11);
    // Hand-drawn E, displayed only when the existing docking rule returns Ready.
    if(ready){g.lineStyle(2,0xf7e7ba,1).lineBetween(x-4,y-4,x-4,y+7).lineBetween(x-4,y-4,x+4,y-4).lineBetween(x-4,y+1,x+2,y+1).lineBetween(x-4,y+7,x+4,y+7);}
    // Nautical knot motif on the pennant.
    g.lineStyle(1.5,GOLD,.92).strokeEllipse(x-3,y+15,8,5).strokeEllipse(x+3,y+15,8,5).lineBetween(x-7,y+15,x+7,y+15);
}
export function drawMooringGuide(g, layout, ready) {
    const {dock:d,posts,side,lamp,sign}=layout;
    const color=ready?0x91efab:0xf0cd83;
    g.clear();
    // Interrupted lane cues: no solid rectangle or tinted rectangular fill.
    for(const x of [d.x+7,d.x+d.width-7]){
        for(let y=d.y+14;y<d.y+d.height-12;y+=29){
            const end=Math.min(y+15,d.y+d.height-12);
            g.lineStyle(5,color,ready?.09:.035).lineBetween(x,y,x,end);
            g.lineStyle(1.8,color,ready?.65:.28).lineBetween(x,y,x,end);
        }
    }
    // Both parallel directions remain valid. Small chevrons sit near the ends, not under the hull.
    const cx=d.x+d.width/2,cy=d.y+d.height/2,ux=Math.cos(d.axis),uy=Math.sin(d.axis),vx=-uy,vy=ux;
    for(const dir of [-1,1]){
        const x=cx+dir*ux*(d.height*.34),y=cy+dir*uy*(d.height*.34);
        g.lineStyle(2.5,color,ready?.9:.55).lineBetween(x-dir*ux*9+vx*7,y-dir*uy*9+vy*7,x,y).lineBetween(x,y,x-dir*ux*9-vx*7,y-dir*uy*9-vy*7);
    }
    // Slack rope along the edge, not an obstacle in the berth.
    const [a,b]=posts;
    const mid={x:a.x-side*13,y:(a.y+b.y)/2};
    braidedRope(g,a,mid,3,.9);braidedRope(g,mid,b,3,.9);
    for(const p of posts){
        g.lineStyle(1,color,.22).strokeEllipse(p.x-side*5,p.y+7,32,17);
        bollard(g,p,ready);
    }
    lantern(g,lamp,side);pennant(g,sign,ready);
}
export function drawMooringRopes(g,layout,player,progress,count=2){
    const {side,posts}=layout;
    const w=player.body?.width??48,h=player.body?.height??96;
    const x=player.x+side*w*.40;
    for(let i=0;i<count;i++){
        const a={x,y:player.y+(i===0?-1:1)*h*.29},b=posts[i];
        const t=smooth((progress-i*.12)/.60);
        if(t<=0)continue;
        const end={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
        braidedRope(g,a,end,Math.sin(Math.PI*t)*10+2,1);
        if(t>=.98){g.lineStyle(2,0xcba36e,.98).strokeEllipse(b.x,b.y+1,23,9);g.lineStyle(1,GOLD,.95).strokeEllipse(b.x,b.y+1,20,7);}
    }
}
