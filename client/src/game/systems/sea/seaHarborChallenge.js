// Experimental C05/C06/C07 harbor approach. No production success-rule changes.
import { SEA } from '../../config/seaConfig.js';
import { clamp } from './seaRules.js';
import { circleTouchesHull } from './seaHazards.js';
export function sandboxToolsEnabled(development, pathname) {
    return development === true && /(?:^|\/)game-sandbox\.html$/.test(pathname ?? '');
}
export function gateGeometry(map) {
    const deck = map.bridge.deck, y = deck.y + deck.height;
    return [
        { x: 0, y, width: deck.x, height: SEA.harborTrial.gateHeight },
        { x: deck.x, y, width: deck.width, height: SEA.harborTrial.gateHeight },
        { x: deck.x + deck.width, y, width: map.width - deck.x - deck.width, height: SEA.harborTrial.gateHeight }
    ];
}
export function planParachutes(map) {
    // The airdrop starts half way down the ambush waters, right after the pirate fight.
    const ambush = map.regions[3], bottom = ambush.y + ambush.height / 2;
    const top = map.bridge.deck.y + map.bridge.deck.height + 220;
    const count = SEA.harborTrial.parachuteCount;
    if (bottom - top < 1400) throw new Error('Harbor approach too short for parachutes');
    const radius = SEA.harborTrial.parachuteRadius;
    return Array.from({length: count}, (_, i) => {
        // Some drops land right by the banks, so there is no safe lane along the sides.
        const x = map.width * [0.25,0.93,0.45,0.78,0.07,0.56,0.93,0.33,0.07,0.65][i%10];
        return { id: i, x, min: radius + 2, max: map.width - radius - 2,
            y: top + 100 + (bottom-top-300) * i/Math.max(1,count-1),
            phase: (i * 2.37) % SEA.harborTrial.parachutePeriod, drift: x > map.width/2 ? -68 : 68, period: SEA.harborTrial.parachutePeriod, radius };
    });
}
export function parachutePose(route, time) {
    const elapsed = time + route.phase;
    const cycle = Math.floor(elapsed / route.period), age = elapsed - cycle * route.period;
    const duration = SEA.harborTrial.parachuteDescent;
    const landingEnd = duration + SEA.harborTrial.parachuteLanding;
    const descent = clamp(age / duration, 0, 1);
    const x = clamp(route.x + Math.sin(cycle * 1.7 + route.id) * 44, route.min, route.max);
    return { cycle, age, x, y:route.y, airX:x + route.drift*(1-descent), airY:route.y-SEA.harborTrial.parachuteDrop*(1-descent),
        visible: age < landingEnd, landing: age >= duration && age < landingEnd, descent,
        // Dangerous just before touching the water and for as long as it floats there.
        danger: age >= duration - .35 && age < landingEnd, radius:route.radius };
}
// One contact per drop. No injury simulation; canopy/gear fouls the rigging.
export function parachuteContact(pose, player, spentCycle, heading = -Math.PI / 2) {
    return pose.danger && pose.cycle !== spentCycle && circleTouchesHull(pose.x, pose.y, SEA.harborTrial.parachuteHitRadius, player, heading);
}
export function createHarborChallenge(scene,map,collision) {
    const sections=gateGeometry(map), middle=sections[1], routes=planParachutes(map), spent=new Map();
    const bodies=[]; let gate, progress=0, disposed=false, keysShown=0;
    function release(record) {
        if(!record || record.released)return;
        record.released=true;if(record.handle!==null)collision.unregisterObstacle(record.handle);record.target.destroy();
    }
    function destroy(){if(disposed)return;disposed=true;for(const record of bodies)release(record);gate?.destroy();spent.clear();}
    try {
        for(const o of sections){
            const target=scene.add.rectangle(o.x+o.width/2,o.y+o.height/2,o.width,o.height,0xffffff,0);
            const record={target,handle:null,released:false};bodies.push(record);
            scene.physics.add.existing(target,true);record.handle=collision.registerObstacle(target);
        }
        gate=scene.add.graphics().setDepth(8);
    }catch(error){destroy();throw error;}
    function drawGate(){
        gate.clear();
        for(const o of [sections[0],sections[2]]){
            gate.fillStyle(0x263d40,.93).fillRect(o.x,o.y,o.width,o.height);
            for(let x=o.x+13;x<o.x+o.width;x+=28){gate.fillStyle(0x667d75).fillEllipse(x,o.y+19,38,35);gate.fillStyle(0x9aaba1,.7).fillEllipse(x-3,o.y+12,24,14);}
        }
        const half=middle.width/2, leaf=half*(1-progress);
        for(const x of [middle.x,middle.x+middle.width-leaf])if(leaf>0){
            gate.fillStyle(0x392a22).fillRect(x,middle.y+2,leaf,38);
            for(let xx=x;xx<x+leaf;xx+=12)gate.fillStyle(0x997048).fillRect(xx,middle.y+4,Math.min(10,x+leaf-xx),34);
            gate.lineStyle(4,0x503b2c).lineBetween(x,middle.y+8,x+leaf,middle.y+8).lineBetween(x,middle.y+32,x+leaf,middle.y+32);
        }
        for(const x of [middle.x-8,middle.x+middle.width+8]){
            gate.fillStyle(0x493127).fillRoundedRect(x-10,middle.y-8,20,55,4);
            const color=progress>=1?0x8aefab:0xff8458;
            gate.fillStyle(color,.12).fillCircle(x,middle.y+7,24);gate.fillStyle(0x312921).fillRoundedRect(x-6,middle.y,12,15,3);gate.fillStyle(color,.95).fillRect(x-4,middle.y+3,8,9);
        }
        if(progress<1)for(let i=0;i<3;i++){
            const x=middle.x+middle.width/2+(i-1)*34,lit=i<keysShown;
            gate.fillStyle(0x1d2226,.95).fillCircle(x,middle.y+20,13);
            gate.fillStyle(lit?0xffd34d:0x59636a).fillCircle(x,middle.y+17,6).fillRect(x-2,middle.y+19,4,10).fillRect(x,middle.y+25,6,3);
        }
    }
    drawGate();
    function update(player,time,defeated,dt,{heading=-Math.PI/2,keysLeft=0,keyCount=0}={}){
        if(disposed)return {damage:0,warning:'',drops:[],hit:null};
        const collected=keyCount-keysLeft;
        if(collected!==keysShown){keysShown=collected;drawGate();}
        const unlocked=defeated && keysLeft===0;
        if(unlocked && progress<1){progress=Math.min(1,progress+Math.max(0,dt)/SEA.harborTrial.gateOpenSeconds);if(progress===1)release(bodies[1]);drawGate();}
        // Turning beside the gate grows the hull box, and Arcade ignores deep overlaps with static bodies,
        // so the locked gate also holds the ship back by position.
        const half=(player.body?.height??0)/2, limit=middle.y+middle.height;
        if(progress<1 && half && player.y-half<limit-6)player.body.reset(player.x,limit+half);
        let damage=0,warning='',hit=null;const drops=[];
        for(const route of routes){
            if(Math.abs(route.y-player.y)>850)continue;
            const p=parachutePose(route,time);if(!p.visible)continue;
            drops.push({...p,id:route.id});
            if(Math.hypot(player.x-p.x,player.y-p.y)<p.radius+115)warning='Parachutes falling — stay clear of their shadows';
            if(parachuteContact(p,player,spent.get(route.id),heading)){spent.set(route.id,p.cycle);damage=Math.max(damage,SEA.harborTrial.parachuteDamage);hit={x:p.x,y:p.y};warning='Tangled in a parachute!';}
        }
        if(progress<1 && player.y>middle.y-80 && player.y<middle.y+330 && !hit)
            warning=!defeated?`Sink ${SEA.enemiesRequired} pirate ships to unlock the harbor`:keysLeft?`The gate is locked — ${keysLeft} golden key${keysLeft>1?'s':''} still missing (turn back)`:'Harbor gate opening';
        return {damage,warning,drops,hit};
    }
    return {update,isOpen:()=>progress>=1,solids:()=>bodies.filter(r=>!r.released).map(r=>r.target),destroy};
}
