// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSeaMap, createSeaWorld } from './seaWorld.js';
import { SEA } from '../../config/seaConfig.js';
import { bridgeGeometry, bridgeElevation, createSeaHarbor, playAnchorDrop } from './seaHarbor.js';
const folder=new URL('../../../../public/assets/maps/sea/',import.meta.url);
const raw=JSON.parse(readFileSync(new URL('sea.json',folder),'utf8'));
const author=JSON.parse(readFileSync(new URL('sea-authoring.tmj',folder),'utf8'));
const map=parseSeaMap(raw), {deck,blockers}=map.bridge;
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
describe('Harbor bridge and anchoring',()=>{
    it('has exactly one uninterrupted passage at the authored bridge and both maps agree',()=>{
        assert.deepEqual(raw.layers.find(l=>l.name==='Bridge'),author.layers.find(l=>l.name==='Bridge'));
        assert.equal(deck.x+deck.width/2,map.dock.x+map.dock.width/2);
        assert.equal(deck.y+deck.height/2,800);
        assert.ok(deck.width>=2*Math.max(SEA.hullWidth,SEA.hullHeight)+40);
        for(let x=.5;x<map.width;x+=1){const covered=blockers.some(o=>x>=o.x&&x<o.x+o.width&&800>=o.y&&800<o.y+o.height);assert.equal(covered,x<deck.x||x>=deck.x+deck.width,`gap at ${x}`);}
        const bad=structuredClone([deck,...blockers]);bad.find(o=>o.kind==='barrier').width-=1;assert.throws(()=>bridgeGeometry(bad,map.width),/gap/);
    });
    it('ramps up and down smoothly, leaves the existing dock open',()=>{
        const cx=deck.x+deck.width/2;assert.equal(bridgeElevation(deck,cx,deck.y),0);assert.equal(bridgeElevation(deck,cx,800),1);assert.equal(bridgeElevation(deck,cx,deck.y+deck.height),0);
        assert.ok(bridgeElevation(deck,cx,690)>0&&bridgeElevation(deck,cx,690)<1);assert.equal(bridgeElevation(deck,0,800),0);
        assert.ok(deck.y>map.dock.y+map.dock.height);
    });
    it('draws the ship above the deck, restores original scale and updates berth readiness without physics',()=>{
        const {scene,objects,bodies}=mockScene();const harbor=createSeaHarbor(scene,map,map.bridge),sprite=mockObject(569,800);sprite.setScale(.57);
        harbor.render({x:569,y:800},sprite,false);assert.ok(sprite.scaleX>.57);assert.equal(sprite.y,787);
        sprite.y=640;harbor.render({x:569,y:640},sprite,true);assert.equal(sprite.scaleX,.57);
        assert.ok(objects.some(o=>o.calls.some(c=>c[0]==='fillStyle'&&c[1]===0x91efab)));assert.equal(bodies.length,0);
        harbor.destroy();harbor.destroy();assert.ok(objects.every(o=>o.destroyed===1));
    });
    it('registers only bridge rails and barriers as non-damaging colliders, without changing combat targets',()=>{
        const {scene,bodies}=mockScene();const registered=[],unregistered=[];
        const collision={registerObstacle(target){registered.push(target);return target;},unregisterObstacle(handle){unregistered.push(handle);}};
        const depth={registerStatic(){},registerDynamic(){},unregister(){}};
        const world=createSeaWorld(scene,map,collision,depth);
        const bridgeBodies=registered.filter(o=>blockers.some(b=>o.x===b.x+b.width/2&&o.y===b.y+b.height/2&&o.width===b.width&&o.height===b.height));
        assert.equal(bridgeBodies.length,4);assert.ok(bridgeBodies.every(o=>bodies.some(b=>b.o===o&&b.isStatic===true)));
        assert.ok(bridgeBodies.every(o=>!world.obstacles.some(r=>r.target===o)));
        assert.ok(!registered.some(o=>o.x===569&&o.y===800));
        const target=bridgeBodies[0], b=target.body;
        assert.equal(world.contact({body:{...b,blocked:{none:false},touching:{none:false}}}),null);
        world.destroy();assert.ok(bridgeBodies.every(o=>o.destroyed===1));assert.ok(bridgeBodies.every(o=>unregistered.includes(o)));
    });
    it('keeps the 450ms completion window, releases anchor graphics and never completes after cleanup',()=>{
        const {scene,objects,tweens}=mockScene();let count=0;
        const cleanup=playAnchorDrop(scene,{x:569,y:490},()=>count++);
        const {config}=tweens[0];assert.equal(config.duration,450);config.targets.progress=.7;config.onUpdate();assert.ok(objects[0].calls.some(c=>c[0]==='strokeEllipse'));config.onComplete();config.onComplete();cleanup();assert.equal(count,1);assert.equal(objects[0].destroyed,1);
        const stop=playAnchorDrop(scene,{x:569,y:490},()=>count++);stop();stop();tweens[1].config.onComplete();assert.equal(count,1);assert.equal(objects[1].destroyed,1);assert.equal(tweens[1].handle.stopped,1);
    });
});
