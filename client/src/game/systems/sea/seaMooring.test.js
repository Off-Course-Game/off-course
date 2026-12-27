// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSeaMap } from './seaWorld.js';
import { createSeaHarbor, playAnchorDrop } from './seaHarbor.js';
import { mooringLayout, drawMooringGuide, drawMooringRopes } from './seaMooring.js';
const folder=new URL('../../../../public/assets/maps/sea/',import.meta.url);
const raw=JSON.parse(readFileSync(new URL('sea.json',folder),'utf8'));
const map=parseSeaMap(raw);
const mockObject=(x=0,y=0)=>{
    const o={x,y,visible:true,active:true,scaleX:1,scaleY:1,destroyed:0,calls:[],body:null};
    for(const m of ['setDepth','setDisplaySize','setTint','setAlpha','setOrigin','setAngle','setRotation','setScrollFactor','setTexture','fillStyle','fillRoundedRect','fillRect','fillCircle','fillEllipse','lineStyle','lineBetween','strokeCircle','strokeRoundedRect','strokeEllipse','clear'])o[m]=(...args)=>{o.calls.push([m,...args]);return o;};
    o.setPosition=(x,y)=>{Object.assign(o,{x,y});return o;};o.setScale=(x,y=x)=>{Object.assign(o,{scaleX:x,scaleY:y});return o;};o.setVisible=v=>{o.visible=v;return o;};
    o.destroy=()=>{o.destroyed++;o.active=false;};return o;
};
function mockScene(){
    const objects=[],tweens=[],bodies=[];
    const make=(x=0,y=0)=>{const o=mockObject(x,y);objects.push(o);return o;};
    const rect=(x,y,w,h)=>{const o=make(x,y);o.width=w;o.height=h;return o;};
    const ctx={scale(){},save(){},restore(){},translate(){},rotate(){},fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
    const scene={add:{image:make,graphics:()=>make(),ellipse:make,rectangle:rect},scale:{width:960,height:540},cameras:{main:{worldView:{x:0,y:400,width:1152,height:900}}},
        textures:{createCanvas:()=>({width:288,height:1664,getContext:()=>ctx,refresh(){}}),remove(){},get:()=>({getSourceImage:()=>({width:256,height:256})})},
        make:{tilemap:()=>({addTilesetImage:()=>({}),createLayer:()=>make(),destroy(){}})},
        physics:{add:{existing(o,isStatic){const b={left:o.x-o.width/2,right:o.x+o.width/2,top:o.y-o.height/2,bottom:o.y+o.height/2,velocity:{x:0,y:0},blocked:{none:true},touching:{none:true},setImmovable(){},setCollideWorldBounds(){},setSize(){},setVelocity(x,y){this.velocity={x,y};}};o.body=b;bodies.push({o,isStatic});}}},
        tweens:{add(config){const handle={stopped:0,stop(){this.stopped++;}};tweens.push({config,handle});return handle;}}};
    return {scene,objects,tweens,bodies};
}
describe('Decorative mooring',()=>{
    it('derives two posts on the authored pier, without changing berth geometry',()=>{
        const before=structuredClone(map.dock),layout=mooringLayout(map),pier=map.harbor[0];
        assert.deepEqual(map.dock,before);assert.equal(layout.posts.length,2);
        assert.ok(layout.posts.every(p=>p.x>=pier.x&&p.x<=pier.x+pier.width&&p.y>=pier.y&&p.y<=pier.y+pier.height));
        assert.ok(layout.posts[0].y<layout.posts[1].y);
    });
    it('draws the warm lantern and no continuous berth rectangle; readiness changes the guides',()=>{
        const g=mockObject(),layout=mooringLayout(map);
        drawMooringGuide(g,layout,false);
        assert.ok(g.calls.some(c=>c[0]==='fillStyle'&&c[1]===0xffdf84));
        assert.ok(!g.calls.some(c=>c[0]==='fillRoundedRect'&&c[3]===map.dock.width&&c[4]===map.dock.height));
        assert.ok(!g.calls.some(c=>c[0]==='lineStyle'&&c[2]===0x91efab));
        g.calls.length=0;drawMooringGuide(g,layout,true);
        assert.ok(g.calls.some(c=>c[0]==='lineStyle'&&c[2]===0x91efab));
    });
    it('extends ropes without physics and keeps the attached ends at the original pier',()=>{
        const layout=mooringLayout(map),g=mockObject(),player={x:569,y:490,body:{width:49,height:98}};
        drawMooringRopes(g,layout,player,0);assert.equal(g.calls.length,0);
        drawMooringRopes(g,layout,player,.3);assert.ok(g.calls.some(c=>c[0]==='lineBetween'));
        g.calls.length=0;drawMooringRopes(g,layout,player,1);
        assert.ok(layout.posts.every(p=>g.calls.some(c=>c[0]==='strokeEllipse'&&c[1]===p.x&&c[2]===p.y+1)));
        assert.deepEqual(player,{x:569,y:490,body:{width:49,height:98}});
    });
    it('keeps the original 450 ms anchor sequence and leaves ropes until cleanup',()=>{
        const {scene,objects,tweens,bodies}=mockScene();let count=0;
        const cleanup=playAnchorDrop(scene,{x:569,y:490,body:{width:49,height:98}},()=>count++,map);
        const {config}=tweens[0];assert.equal(config.duration,450);config.targets.progress=.75;config.onUpdate();
        assert.ok(objects[0].calls.some(c=>c[0]==='strokeEllipse'));assert.ok(objects[1].calls.some(c=>c[0]==='lineBetween'));
        config.onComplete();config.onComplete();assert.equal(count,1);assert.equal(objects[0].destroyed,1);assert.equal(objects[1].destroyed,0);
        cleanup();cleanup();assert.equal(objects[1].destroyed,1);assert.equal(bodies.length,0);
    });
    it('cancels both anchor and mooring graphics without completing a cancelled attempt',()=>{
        const {scene,objects,tweens}=mockScene();let count=0;
        const cleanup=playAnchorDrop(scene,{x:569,y:490},()=>count++,map);
        cleanup();cleanup();tweens[0].config.onComplete();tweens[0].config.onUpdate();
        assert.equal(count,0);assert.ok(objects.every(o=>o.destroyed===1));assert.equal(tweens[0].handle.stopped,1);
    });
});
