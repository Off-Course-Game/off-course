// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { parseSeaMap } from './seaWorld.js';
import { planFishGroups, fishPose, createSeaFish, loadSeaFishAssets } from './seaFish.js';
const map = parseSeaMap(JSON.parse(readFileSync(new URL('../../../../public/assets/maps/sea/sea.json', import.meta.url), 'utf8')));
function mockScene() {
    const images = [];
    const scene = { scale: {width:960,height:540}, cameras: {main:{worldView:{x:0,y:map.regions[0].y+350,width:1152,height:700}}}, add:{image(x,y,key){
        const obj={x,y,key,visible:true,updates:0,destroyed:0};
        for(const method of ['setDepth','setDisplaySize','setAlpha','setVisible','setTexture','setPosition','setRotation']) obj[method]=(...args)=>{
            obj.updates++; if(method==='setVisible')obj.visible=args[0]; if(method==='setTexture')obj.key=args[0]; if(method==='setPosition'){obj.x=args[0];obj.y=args[1];} if(method==='setRotation')obj.rotation=args[0]; return obj;
        };
        obj.destroy=()=>{obj.destroyed++;}; images.push(obj); return obj;
    }}};
    return {scene,images};
}
describe('Decorative sea fish',()=>{
    it('plans reproducible schools and solo fish with all four species',()=>{
        const groups=planFishGroups(map);
        expect(groups).toEqual(planFishGroups(map)); expect(groups.length).toBe(34);
        expect(groups.filter(g=>g.members.length===1)).toHaveLength(6);
        expect(new Set(groups.flatMap(g=>g.members.map(m=>m.species))).size).toBe(4);
    });
    it('keeps sampled paths inside the original safe regions and faces motion',()=>{
        for(const g of planFishGroups(map)) for(const m of g.members) for(let t=0;t<=90;t+=.37){
            const p=fishPose(g,m,t), q=fishPose(g,m,t+.01);
            const region=map.regions.find(r=>p.y>=r.y && p.y<r.y+r.height);
            expect([0,1,3].includes(region?.index)).toBe(true);
            expect(p.x>0&&p.x<map.width).toBe(true);
            expect((q.x-p.x)*Math.cos(p.heading)+(q.y-p.y)*Math.sin(p.heading)).toBeGreaterThan(0);
            expect(p.frame>=0&&p.frame<12).toBe(true);
        }
    });
    it('preloads all 48 actual textures',()=>{
        const files=[]; loadSeaFishAssets({load:{image:(_key,url)=>files.push(url)}},'assets/');
        expect(files).toHaveLength(48);
        for(const f of files) expect(existsSync(new URL('../../../../public/'+f,import.meta.url))).toBe(true);
    });
    it('animates nearby fish, freezes at fixed time, culls and cleans up exactly once',()=>{
        const {scene,images}=mockScene(); const fish=createSeaFish(scene,map), player={x:540,y:map.regions[0].y+700};
        fish.render(player,1); const near=images.find(i=>i.visible), far=images.find(i=>!i.visible&&i.y<map.regions[2].y);
        expect(near).toBeTruthy(); expect(far).toBeTruthy(); const before=near.key, updates=far.updates;
        fish.render(player,1.23); expect(near.key).not.toBe(before); expect(far.updates).toBe(updates);
        const pose=[near.key,near.x,near.y,near.rotation]; fish.render(player,1.23); expect([near.key,near.x,near.y,near.rotation]).toEqual(pose);
        fish.destroy(); fish.destroy(); expect(images.every(i=>i.destroyed===1)).toBe(true);
    });
});
