// @vitest-environment node
import { describe,it } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync,existsSync } from 'node:fs';
import { parseSeaMap } from './seaWorld.js';
import { createSeaVortices, loadSeaVortexAssets, vortexGeometry, inwardParticle } from './seaVortex.js';
const map=parseSeaMap(JSON.parse(readFileSync(new URL('../../../../public/assets/maps/sea/sea.json',import.meta.url),'utf8')));
function fakeScene(){
    const center=vortexGeometry(map.whirlpools[0]);
    const items=[];const make=(x=0,y=0)=>{const o={x,y,visible:true,rotations:0,destroyed:0};for(const m of ['setDepth','setDisplaySize','clear','fillStyle','fillCircle'])o[m]=()=>o;o.setVisible=v=>{o.visible=v;return o;};o.setRotation=v=>{o.rotation=v;o.rotations++;return o;};o.destroy=()=>o.destroyed++;items.push(o);return o;};
    return {items,scene:{add:{image:make,graphics:()=>make()},cameras:{main:{worldView:{x:0,y:center.y-270,width:500,height:540}}}}};
}
describe('Decorative whirlpool upgrade',()=>{
    it('uses exactly the original centers and radii',()=>{for(const w of map.whirlpools)assert.deepEqual(vortexGeometry(w),{x:w.x+w.width/2,y:w.y+w.height/2,radius:w.width/2});});
    it('keeps particles inside the radius, repeats at fixed game time and travels inward within a cycle',()=>{
        for(let i=0;i<42;i++)for(let t=0;t<12;t+=.17){const p=inwardParticle(t,i);assert.ok(Math.hypot(p.x,p.y)<=.94+1e-9);assert.ok(p.alpha>=0&&p.alpha<=.66);assert.deepEqual(p,inwardParticle(t,i));}
        const a=inwardParticle(0,0),b=inwardParticle(1,0);assert.ok(Math.hypot(b.x,b.y)<Math.hypot(a.x,a.y));
    });
    it('loads only existing textures, animates only nearby vortices, and destroys objects once',()=>{
        const paths=[];loadSeaVortexAssets({load:{image:(_key,url)=>paths.push(url)}},'assets/');assert.equal(paths.length,3);for(const p of paths)assert.ok(existsSync(new URL('../../../../public/'+p,import.meta.url)));
        const {scene,items}=fakeScene(),v=createSeaVortices(scene,map);v.render(vortexGeometry(map.whirlpools[0]),1);
        const close=items.find(o=>o.visible&&o.rotations>0),far=items.find(o=>!o.visible&&o.x>0);assert.ok(close&&far);assert.equal(far.rotations,0);
        const angle=close.rotation;v.render(vortexGeometry(map.whirlpools[0]),1);assert.equal(close.rotation,angle);v.render(vortexGeometry(map.whirlpools[0]),2);assert.notEqual(close.rotation,angle);assert.equal(far.rotations,0);
        v.destroy();v.destroy();assert.ok(items.every(o=>o.destroyed===1));
    });
});
