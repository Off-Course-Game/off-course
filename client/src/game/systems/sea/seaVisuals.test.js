// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { parseSeaMap } from './seaWorld.js';
import { decorationPose, planSurfaceWaves, createSeaVisuals, loadSeaVisualAssets } from './seaVisuals.js';
const dir = new URL('../../../../public/assets/maps/sea/', import.meta.url);
const runtime = JSON.parse(readFileSync(new URL('sea.json',dir),'utf8'));
const author = JSON.parse(readFileSync(new URL('sea-authoring.tmj',dir),'utf8'));
const map = parseSeaMap(runtime);
const properties = o => Object.fromEntries((o.properties ?? []).map(p=>[p.name,p.value]));
const layer = (m,n) => m.layers.find(l=>l.name===n);
function mockScene() {
    const images = [];
    const scene = { scale:{width:960,height:540}, cameras:{main:{worldView:{x:0,y:map.start.y-610,width:960,height:540}}}, add:{image(x,y,key){
        const obj={x,y,key,visible:true,updates:0,destroyed:0};
        for(const name of ['setDepth','setVisible','setDisplaySize','setAngle','setAlpha','setRotation','setPosition','setTexture']) obj[name]=(...args)=>{
            obj.updates++; if(name==='setVisible')obj.visible=args[0];if(name==='setPosition'){obj.x=args[0];obj.y=args[1];}if(name==='setTexture')obj.key=args[0];if(name==='setRotation')obj.rotation=args[0];return obj;
        };
        obj.destroy=()=>{obj.destroyed++;};images.push(obj);return obj;
    }}};
    return {scene,images};
}
describe('Sea visual-only upgrade',()=>{
    it('keeps all non-decorative map layers identical and GIDs in SeaTerrain',()=>{
        const names=['UnderwaterDecor','UnderwaterPlants'];
        expect(runtime.layers.filter(l=>!names.includes(l.name))).toEqual(author.layers.filter(l=>!names.includes(l.name)));
        expect(runtime.tilesets).toHaveLength(1);
        expect(runtime.layers.filter(l=>l.type==='tilelayer').every(l=>l.data.every(g=>g>=0&&g<=80))).toBe(true);
    });
    it('syncs centers, rotations, sizes and variants without duplicate objects',()=>{
        for(const name of ['UnderwaterDecor','UnderwaterPlants']){
            const a=layer(author,name).objects,r=layer(runtime,name).objects;
            expect(r.length).toBe(name==='UnderwaterPlants'?782:176);
            expect(new Set(r.map(o=>o.id)).size).toBe(r.length);
            for(let i=0;i<r.length;i++){
                const rp=decorationPose({...r[i],...properties(r[i])}),ap=decorationPose({...a[i],...properties(a[i])});
                expect(rp.x).toBeCloseTo(ap.x,3);expect(rp.y).toBeCloseTo(ap.y,3);expect(rp.angle).toBe(ap.angle);
                expect(r[i].width).toBe(a[i].width);expect(r[i].height).toBe(a[i].height);
                expect(properties(r[i]).variant).toBe(properties(a[i]).variant);
            }
        }
    });
    it('loads existing textures and deterministic surface positions',()=>{
        const paths=[];loadSeaVisualAssets({load:{image:(key,url)=>paths.push(url)}},'assets/');
        expect(paths).toHaveLength(49);
        for(const file of paths)expect(existsSync(new URL('../../../../public/'+file,import.meta.url))).toBe(true);
        expect(planSurfaceWaves(map)).toEqual(planSurfaceWaves(map));
        expect(planSurfaceWaves(map).length).toBeGreaterThan(45);
    });
    it('updates only nearby decorations, uses supplied gameplay time, and destroys all objects once',()=>{
        const {scene,images}=mockScene();const visuals=createSeaVisuals(scene,map);
        const player={x:540,y:map.start.y-270};const traffic=map.traffic.map(route=>({heading:0,vessel:{bodyObject:{x:route.x,y:route.y,body:{velocity:{x:0,y:0}}}}}));
        visuals.render(player,-Math.PI/2,100,0,traffic);
        const far=images.find(o=>o.y>0&&o.y<3000&&!o.visible);
        expect(far).toBeTruthy();const updates=far.updates;
        const near=images.find(o=>o.visible&&o.key.includes('plant-'));
        expect(near).toBeTruthy();const key=near.key;
        visuals.render(player,-Math.PI/2,100,1.2,traffic);
        expect(far.updates).toBe(updates);expect(near.key).not.toBe(key);
        // Same gameplay time means same frame; no timer drives these images.
        const frozen=near.key;visuals.render(player,-Math.PI/2,100,1.2,traffic);expect(near.key).toBe(frozen);
        visuals.destroy();visuals.destroy();expect(images.every(o=>o.destroyed===1)).toBe(true);
    });
    it('reverses the wake direction and hides it at rest without changing the body',()=>{
        const {scene,images}=mockScene();const visuals=createSeaVisuals(scene,map);const player={x:540,y:map.start.y-270};
        visuals.render(player,-Math.PI/2,100,1,[]);const wake=images.find(o=>o.visible&&o.key.includes('wake-'));
        expect(wake.y).toBeGreaterThan(player.y);
        visuals.render(player,-Math.PI/2,-100,1,[]);expect(wake.y).toBeLessThan(player.y);
        visuals.render(player,-Math.PI/2,0,1,[]);expect(wake.visible).toBe(false);expect(player).toEqual({x:540,y:map.start.y-270});visuals.destroy();
    });
});
