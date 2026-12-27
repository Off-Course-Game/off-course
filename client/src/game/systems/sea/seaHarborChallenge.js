// Experimental C05/C06/C07 harbor approach. No production success-rule changes.
import { SEA } from '../../config/seaConfig.js';
import { clamp } from './seaRules.js';
export function harborChallengeEnabled(development, pathname) {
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
    const harbor = map.regions[4], bottom = harbor.y + harbor.height;
    const top = map.bridge.deck.y + map.bridge.deck.height + 220;
    const count = SEA.harborTrial.parachuteCount;
    if (bottom - top < 700) throw new Error('Harbor approach too short for parachutes');
    return Array.from({length: count}, (_, i) => ({
        id: i, x: map.width * [0.25,0.65,0.45,0.78,0.22,0.56,0.76,0.33,0.59,0.23][i%10],
        y: top + 100 + (bottom-top-300) * i/Math.max(1,count-1),
        phase: (i * 2.37) % SEA.harborTrial.parachutePeriod, drift: i%2 ? 68 : -68, period: SEA.harborTrial.parachutePeriod, radius: SEA.harborTrial.parachuteRadius
    }));
}
export function parachutePose(route, time) {
    const elapsed = time + route.phase;
    const cycle = Math.floor(elapsed / route.period), age = elapsed - cycle * route.period;
    const duration = SEA.harborTrial.parachuteDescent;
    const landingEnd = duration + SEA.harborTrial.parachuteLanding;
    const descent = clamp(age / duration, 0, 1);
    const x = route.x + Math.sin(cycle * 1.7 + route.id) * 44;
    return { cycle, age, x, y:route.y, airX:x + route.drift*(1-descent), airY:route.y-155*(1-descent),
        visible: age < landingEnd, landing: age >= duration && age < landingEnd, radius:route.radius };
}
// One contact per drop. No injury simulation; canopy/gear fouls the rigging.
export function parachuteContact(pose, player, spentCycle) {
    return pose.landing && pose.cycle !== spentCycle && Math.hypot(player.x-pose.x,player.y-pose.y) < pose.radius + 36;
}
export function createHarborChallenge(scene,map,collision) {
    const sections=gateGeometry(map), middle=sections[1], routes=planParachutes(map), spent=new Map();
    const bodies=[]; let gate, drops, progress=0, disposed=false;
    function release(record) {
        if(!record || record.released)return;
        record.released=true;if(record.handle!==null)collision.unregisterObstacle(record.handle);record.target.destroy();
    }
    function destroy(){if(disposed)return;disposed=true;for(const record of bodies)release(record);gate?.destroy();drops?.destroy();spent.clear();}
    try {
        for(const o of sections){
            const target=scene.add.rectangle(o.x+o.width/2,o.y+o.height/2,o.width,o.height,0xffffff,0);
            const record={target,handle:null,released:false};bodies.push(record);
            scene.physics.add.existing(target,true);record.handle=collision.registerObstacle(target);
        }
        gate=scene.add.graphics().setDepth(8);drops=scene.add.graphics().setDepth(85000);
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
    }
    function drawDrop(p, id){
        drops.lineStyle(2,0xf5d58e,p.landing?.9:.55).strokeEllipse(p.x,p.y,p.radius*2,p.radius*1.45);
        drops.fillStyle(0x132b35,.22).fillEllipse(p.x,p.y,52,28);
        const x=p.airX,y=p.airY;
        const color=[0xc28e59,0xd8c49a,0x9bafa1,0xc69a80][id%4];
        drops.fillStyle(0x3b342d,.85).fillEllipse(x,y-15,72,37);
        drops.fillStyle(color,.98).fillEllipse(x,y-17,68,32);
        drops.fillStyle(0xf0e0b9,.75).fillEllipse(x,y-20,21,28);
        drops.lineStyle(1.4,0xe4d3a9,.9).lineBetween(x-29,y-8,x,y+25).lineBetween(x+29,y-8,x,y+25).lineBetween(x,y-6,x,y+25);
        // Tiny abstract figure and harness; no impact/injury animation.
        drops.fillStyle(0x443a32).fillCircle(x,y+19,4).fillRoundedRect(x-4,y+23,8,13,3);
        if(p.landing)drops.lineStyle(2,0xdaefe3,.65).strokeEllipse(p.x,p.y,45+(p.age-SEA.harborTrial.parachuteDescent)*50,20+(p.age-SEA.harborTrial.parachuteDescent)*25);
    }
    drawGate();
    function update(player,time,defeated,dt){
        if(disposed)return {damage:0,warning:''};
        if(defeated && progress<1){progress=Math.min(1,progress+Math.max(0,dt)/SEA.harborTrial.gateOpenSeconds);if(progress===1)release(bodies[1]);drawGate();}
        drops.clear();let damage=0,warning='';
        for(const route of routes){
            if(Math.abs(route.y-player.y)>850)continue;
            const p=parachutePose(route,time);if(!p.visible)continue;
            drawDrop(p,route.id);
            if(Math.hypot(player.x-p.x,player.y-p.y)<p.radius+115)warning='Incoming parachutes — avoid the landing circles';
            if(parachuteContact(p,player,spent.get(route.id))){spent.set(route.id,p.cycle);damage=Math.max(damage,SEA.harborTrial.parachuteDamage);warning='Parachute rigging impact — steer clear';}
        }
        if(progress<1 && player.y>middle.y-80 && player.y<middle.y+330 && !warning)warning=defeated?'Harbor gate opening':'Defeat the enemy ship to unlock the harbor';
        return {damage,warning};
    }
    return {update,isOpen:()=>progress>=1,destroy};
}
