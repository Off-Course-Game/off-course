// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEA } from '../../config/seaConfig.js';
import { parseSeaMap } from './seaWorld.js';
import { createShipState, stepSurvival, enemyPursuitSpeed, trafficPose, dockingStatus } from './seaRules.js';
const root = new URL('../../../../public/assets/maps/sea/', import.meta.url);
const raw = JSON.parse(readFileSync(new URL('sea.json', root),'utf8'));
const author = JSON.parse(readFileSync(new URL('sea-authoring.tmj', root),'utf8'));
const map = parseSeaMap(raw);
const layer = (m,n) => m.layers.find(l=>l.name===n);
const index = y => map.regions.find(r=>y>=r.y && y<r.y+r.height)?.index;
// Conservative geometric clearance check; actual arcade physics still needs playtesting.
function hasClearPassage(region, blocked) {
    const step=16, margin=64, nx=Math.floor((map.width-2*margin)/step)+1;
    const ny=Math.floor((region.height-2*margin)/step)+1;
    const queue=[], visited=new Set();
    function add(i,j){
        if(i<0||j<0||i>=nx||j>=ny) return;
        const key=i+nx*j;
        if(visited.has(key)||blocked(margin+i*step,region.y+margin+j*step)) return;
        visited.add(key);queue.push([i,j]);
    }
    for(let i=0;i<nx;i++)add(i,ny-1);
    for(let k=0;k<queue.length;k++){
        const [i,j]=queue[k];if(j===0)return true;
        add(i-1,j);add(i+1,j);add(i,j-1);add(i,j+1);
    }
    return false;
}
describe('C05/C06 — expanded sea route',()=>{
    it('keeps five contiguous regions, each twice the previous expanded length',()=>{
        const original=[1920,2048,2560,2048,1664];
        assert.equal(map.width,1152);assert.equal(map.height,20480);assert.equal(map.height,SEA.height);
        assert.equal(map.regions.length,5);
        map.regions.forEach((r,i)=>{assert.equal(r.height,original[i]*2);assert.equal(r.index,i);if(i)assert.equal(r.y+r.height,map.regions[i-1].y);});
        assert.equal(map.regions[4].y,0);assert.equal(map.regions[0].y+map.regions[0].height,map.height);
        assert.equal(index(map.start.y),0);assert.equal(index(map.goal.y),4);
    });
    it('retains both synchronized Tiled maps, unique IDs, and all new decoration counts',()=>{
        assert.equal(raw.height,author.height);
        assert.deepEqual(raw.layers.filter(l=>!['UnderwaterDecor','UnderwaterPlants'].includes(l.name)),author.layers.filter(l=>!['UnderwaterDecor','UnderwaterPlants'].includes(l.name)));
        const ids=raw.layers.flatMap(l=>(l.objects??[]).map(o=>o.id));
        assert.equal(ids.length,new Set(ids).size);assert.ok(raw.nextobjectid>Math.max(...ids));
        assert.equal(map.underwaterPlants.length,782);assert.equal(map.underwaterDecor.length,176);
    });
    it('preserves 18 rocks and adds ten without blocking a hull-width passage',()=>{
        assert.equal(map.rocks.length,28);assert.ok(map.rocks.every(o=>index(o.y+o.height/2)===0));
        assert.ok(hasClearPassage(map.regions[0],(x,y)=>map.rocks.some(o=>Math.abs(x-o.x-o.width/2)<o.width*.36+64&&Math.abs(y-o.y-o.height/2)<o.height*.245+64)));
    });
    it('keeps four original traffic speeds and introduces eight faster routes with changing headings',()=>{
        assert.equal(map.traffic.length,12);
        assert.deepEqual(map.traffic.slice(0,4).map(o=>o.speed),[105,113,121,129]);
        assert.deepEqual(map.traffic.slice(4).map(o=>o.speed),[148,164,180,178,190,202,214,225]);
        assert.ok(map.traffic.slice(4).filter(o=>Math.abs(o.endY-o.y)>100).length>=2);
        for(const route of map.traffic)for(let t=0;t<60;t+=.25){const pose=trafficPose(route,t);assert.equal(index(pose.y),1);assert.ok(pose.x>=64&&pose.x<=map.width-64);}
    });
    it('adds thirteen vortices over the original four including small ones and leaves a geometric escape route',()=>{
        assert.equal(map.whirlpools.length,17);
        assert.deepEqual(map.whirlpools.slice(0,4).map(o=>o.width),[360,390,400,340]);
        assert.ok(map.whirlpools.slice(4).filter(o=>o.width<=190).length>=3);
        assert.ok(map.whirlpools.every(o=>index(o.y)===2&&index(o.y+o.height)===2&&o.width===o.height));
        assert.ok(hasClearPassage(map.regions[2],(x,y)=>map.whirlpools.some(o=>Math.hypot(x-o.x-o.width/2,y-o.y-o.height/2)<o.width/2+64)));
        assert.ok(SEA.bailRate>SEA.whirlWater);
    });
    it('applies 45 percent extra passive wear only in the traffic region',()=>{
        for(const initial of [5,25,85,100]){
            const a=createShipState(initial),b=createShipState(initial),c=createShipState(initial);
            stepSurvival(a,1,{regionIndex:0});stepSurvival(b,1,{regionIndex:1});stepSurvival(c,1,{regionIndex:2});
            assert.ok(Math.abs((initial-b.integrity)-(initial-a.integrity)*1.45)<1e-9);
            assert.equal(a.integrity,c.integrity);assert.equal(a.initial,initial);assert.equal(b.initial,initial);
        }
    });
    it('keeps the close-range fight pace and boosts only distant pirate pursuit',()=>{
        assert.equal(enemyPursuitSpeed(200,100),0);assert.equal(enemyPursuitSpeed(300,100),135);
        assert.ok(enemyPursuitSpeed(500,100)>135&&enemyPursuitSpeed(500,100)<220);
        assert.equal(enemyPursuitSpeed(700,100),220);assert.ok(enemyPursuitSpeed(700,50)<220);
        assert.ok(SEA.enemyPursuitSpeed<SEA.maxSpeed);
        assert.equal(index(map.enemy.y),3);assert.equal(SEA.enemyCombatHits,3);assert.equal(SEA.combatHits,5);
    });
    it('preserves bridge geometry and the original successful docking location',()=>{
        assert.equal(map.goal.x,569);assert.equal(map.goal.y,492);
        assert.equal(map.bridge.deck.y,650);assert.equal(map.bridge.deck.width,280);
        assert.equal(dockingStatus(createShipState(85),{x:569,y:492,vx:0,vy:0},map.dock),'Ready');
    });
});
