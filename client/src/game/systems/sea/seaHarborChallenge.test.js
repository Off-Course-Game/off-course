// @vitest-environment node
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enemyPursuitSpeed, trialPursuitSpeed } from './seaRules.js';
import { parseSeaMap } from './seaWorld.js';
import { sandboxToolsEnabled, gateGeometry, planParachutes, parachutePose, parachuteContact, createHarborChallenge } from './seaHarborChallenge.js';
const map = parseSeaMap(JSON.parse(readFileSync(new URL('../../../../public/assets/maps/sea/sea.json',import.meta.url),'utf8')));
function fixture(){
    const registered=new Set(), all=[];
    function object(x=0,y=0,w=0,h=0){const o={x,y,w,h,destroyed:0};for(const method of ['setDepth','clear','fillStyle','fillRect','fillRoundedRect','fillEllipse','fillCircle','lineStyle','lineBetween','strokeEllipse'])o[method]=()=>o;o.destroy=()=>o.destroyed++;all.push(o);return o;}
    const scene={add:{rectangle:object,graphics:()=>object()},physics:{add:{existing(o,isStatic){assert.equal(isStatic,true);o.body={};}}}};
    const collision={registerObstacle(o){registered.add(o);return o;},unregisterObstacle(o){registered.delete(o);}};
    return {scene,collision,registered,all};
}
describe('Harbor gate and parachutes',()=>{
    it('enables the start-at-part shortcut only in the Vite development sandbox',()=>{
        assert.equal(sandboxToolsEnabled(true,'/game-sandbox.html'),true);
        assert.equal(sandboxToolsEnabled(true,'/off-course/game-sandbox.html'),true);
        assert.equal(sandboxToolsEnabled(false,'/game-sandbox.html'),false);
        assert.equal(sandboxToolsEnabled(true,'/game/3'),false);
        assert.equal(sandboxToolsEnabled(undefined,'/game-sandbox.html'),false);
    });
    it('only boosts distant pursuit in trial mode, preserving close combat and damaged-enemy slowdown',()=>{
        for(const distance of [100,300,580,800])assert.equal(trialPursuitSpeed(distance,100,true),enemyPursuitSpeed(distance,100));
        assert.equal(trialPursuitSpeed(1600,100,false),220);assert.equal(trialPursuitSpeed(1600,100,true),290);
        assert.ok(trialPursuitSpeed(1600,50,true)<290);
    });
    it('covers the whole map at the bridge entrance with no bypass and preserves the original deck width',()=>{
        const parts=gateGeometry(map),deck=map.bridge.deck;
        assert.equal(parts[1].x,deck.x);assert.equal(parts[1].width,deck.width);
        assert.ok(parts.every(p=>p.y===deck.y+deck.height));
        for(let x=.5;x<map.width;x+=1)assert.equal(parts.filter(p=>x>=p.x&&x<p.x+p.width).length,1);
    });
    it('keeps collision closed indefinitely until defeated, releases the middle exactly once after opening',()=>{
        const f=fixture(),gate=createHarborChallenge(f.scene,map,f.collision),p={x:569,y:1050};
        assert.equal(f.registered.size,3);assert.equal(gate.isOpen(),false);
        gate.update(p,1,false,10);assert.equal(gate.isOpen(),false);assert.equal(f.registered.size,3);
        gate.update(p,1.4,true,.4);assert.equal(gate.isOpen(),false);assert.equal(f.registered.size,3);
        gate.update(p,1.9,true,.5);assert.equal(gate.isOpen(),true);assert.equal(f.registered.size,2);
        gate.update(p,2,true,.1);assert.equal(f.registered.size,2);
        gate.destroy();gate.destroy();assert.equal(f.registered.size,0);assert.ok(f.all.every(o=>o.destroyed===1));
    });
    it('stays locked after the pirate sinks until every golden key is collected',()=>{
        const f=fixture(),gate=createHarborChallenge(f.scene,map,f.collision),p={x:569,y:1050};
        const locked=gate.update(p,1,true,5,{keysLeft:1,keyCount:3});assert.equal(gate.isOpen(),false);assert.match(locked.warning,/1 golden key still missing/);
        gate.update(p,2,false,5,{keysLeft:0,keyCount:3});assert.equal(gate.isOpen(),false);
        gate.update(p,3,true,5,{keysLeft:0,keyCount:3});assert.equal(gate.isOpen(),true);gate.destroy();
    });
    it('pushes a ship that slipped into the locked gate back below it',()=>{
        const f=fixture(),gate=createHarborChallenge(f.scene,map,f.collision);
        const moved=[],ship=y=>({x:300,y,body:{height:98,reset:(x,ny)=>moved.push([x,ny])}});
        gate.update(ship(1041),1,false,.05);assert.deepEqual(moved,[]);
        gate.update(ship(1017),2,false,.05);assert.deepEqual(moved,[[300,1041]]);
        gate.update(ship(1017),3,true,5);assert.equal(moved.length,1);gate.destroy();
    });
    it('plans the telegraphed landing locations in harbor water and keeps the berth and bridge clear',()=>{
        const routes=planParachutes(map);assert.equal(routes.length,24);
        for(const route of routes)for(let t=0;t<100;t+=.2){const p=parachutePose(route,t);assert.ok(p.x-p.radius>0&&p.x+p.radius<map.width);assert.ok(p.y-p.radius>map.bridge.deck.y+map.bridge.deck.height);assert.ok(p.y+p.radius<map.regions[3].y+map.regions[3].height/2);assert.ok(p.airX>=0&&p.airX<=map.width);assert.deepEqual(p,parachutePose(route,t));}
    });
    it('damages only during the landing window, once per drop, and not when steering clear',()=>{
        const r=planParachutes(map)[0], early=parachutePose(r,1-r.phase),late=parachutePose(r,3.5-r.phase);
        assert.equal(early.landing,false);assert.equal(parachuteContact(early,early,undefined),false);
        assert.equal(late.landing,true);assert.equal(parachuteContact(late,late,undefined),true);
        assert.equal(parachuteContact(late,late,late.cycle),false);assert.equal(parachuteContact(late,{x:late.x+200,y:late.y},undefined),false);
        const f=fixture(),gate=createHarborChallenge(f.scene,map,f.collision);
        assert.equal(gate.update(late,3.5-r.phase,false,.05).damage,10);
        assert.equal(gate.update(late,3.6-r.phase,false,.05).damage,0);
        assert.equal(gate.update({x:map.goal.x,y:map.goal.y},3.6-r.phase,false,.05).damage,0);gate.destroy();
    });
});
