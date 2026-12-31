import { describe, it, expect } from 'vitest';
import { SEA } from '../../config/seaConfig.js';
import { getCannonAim, createShipState, applyCannonHit } from './seaRules.js';
import { createProjectileSystem } from '../projectileSystem.js';

const origin = { x: 100, y: 100 };
describe('C06 — sea combat balance', () => {
    it('sinks an enemy on two confirmed hits and never counts a third', () => {
        const enemy = createShipState(SEA.enemyIntegrity);
        expect(SEA.enemyCombatHits).toBe(2);
        for (let n = 1; n < 2; n++) {
            expect(applyCannonHit(enemy, SEA.enemyCombatHits)).toBe(true);
            expect(enemy.destroyed).toBe(false);
        }
        expect(applyCannonHit(enemy, SEA.enemyCombatHits)).toBe(true);
        expect(enemy).toMatchObject({ integrity: 0, cannonHits: 2, destroyed: true });
        expect(applyCannonHit(enemy, SEA.enemyCombatHits)).toBe(false);
    });
    it('keeps the player at five hits even with saved integrity below 100', () => {
        const player = createShipState(85);
        for (let i = 0; i < 4; i++) applyCannonHit(player);
        expect(player.destroyed).toBe(false);
        applyCannonHit(player);
        expect(player).toMatchObject({ integrity: 0, cannonHits: 5, destroyed: true });
        expect(player.initial).toBe(85);
    });
    it('assists a modest offset inside the aiming cone', () => {
        const aim = getCannonAim(origin, 0, { x: 400, y: 220 }, 660);
        expect(aim.assisted).toBe(true);
        expect(aim.angle).toBeCloseTo(Math.atan2(120, 300));
    });
    it('leads a moving enemy instead of aiming at the old position', () => {
        const speed = 660, target = { x: 430, y: 100, vx: 0, vy: 100 };
        const aim = getCannonAim(origin, 0, target, speed);
        expect(aim.assisted).toBe(true);
        expect(aim.angle).toBeGreaterThan(0);
        const t = (target.x - origin.x) / (speed * Math.cos(aim.angle));
        expect(origin.y + speed * Math.sin(aim.angle) * t).toBeCloseTo(target.y + target.vy * t);
    });
    it('does not assist targets behind, outside the cone, too far, or absent', () => {
        for (const target of [{ x: 0, y: 100 }, { x: 200, y: 400 }, { x: origin.x + SEA.aimAssistRange + 1, y: 100 }, null]) {
            expect(getCannonAim(origin, 0, target, 660)).toEqual({ angle: 0, assisted: false });
        }
    });
    it('does not exceed the cone when predicting a moving target', () => {
        const target = { x: 400, y: 360, vx: 0, vy: 200 };
        expect(getCannonAim(origin, 0, target, 660)).toEqual({ angle: 0, assisted: false });
    });
    it('still hits the first obstacle only; aim assistance cannot bypass it', () => {
        const scene = { add: { circle: () => ({ setStrokeStyle() { return this; }, setDepth() { return this; }, setPosition() {}, destroy() {} }) }, physics: { world: { bounds: { x: 0, y: 0, right: 1200, bottom: 1200 } } } };
        const projectile = createProjectileSystem({ scene });
        const target = x => ({ body: { left: x, right: x + 20, top: 90, bottom: 110, enable: true } });
        const wall = target(200), enemy = target(400), hits = [];
        projectile.spawn({ ...origin, direction: { x: 1, y: 0 }, speed: 660, radius: SEA.cannonHitRadius, maxDistance: 740, lifetimeMs: 1800, targets: [enemy, wall], onHit: ({ target }) => hits.push(target) });
        projectile.update(.5); projectile.update(.5);
        expect(hits).toEqual([wall]); projectile.destroy();
    });
    it('widens the timing window without allowing every timing attempt', () => {
        expect(SEA.cannonTimingEnd - SEA.cannonTimingStart).toBeGreaterThan(.29);
        expect(SEA.cannonTimingStart).toBeGreaterThan(0);
        expect(SEA.cannonTimingEnd).toBeLessThan(1);
    });
});

import { createSeaCombat } from './seaCombat.js';

// Real local combat, timing and projectile code; only Phaser display/physics are stubbed.
function combatFixture({ moving = false, enemyX = 700, enemyY = 100, requireVictory = false, regionIndex = 3, fleet = [] } = {}) {
    const texts = [], shots = [], metrics = {};
    const bodies = [];
    function object(x = 0, y = 0, text = '') {
        const o = { x, y, text, visible: true, active: true, destroyed: false };
        for (const name of ['setOrigin','setScale','setTexture','setAlpha','setTint','setScrollFactor','setStrokeStyle','lineStyle','lineBetween','strokeCircle','fillStyle','fillCircle','fillRoundedRect','fillRect','clear']) o[name] = () => o;
        o.setDepth = d => { o.depth = d; return o; };
        o.setText = t => { o.text = t; return o; };
        o.setVisible = v => { o.visible = v; return o; };
        o.setPosition = (a,b) => { o.x = a; o.y = b; return o; };
        o.destroy = () => { o.destroyed = true; o.active = false; };
        return o;
    }
    function attachBody(o) {
        const b = { enable: true, velocity: {x:0,y:0}, setImmovable(){}, setCollideWorldBounds(){}, setVelocity(x,y){ this.velocity = {x,y}; }, setSize(w,h){ this.left=o.x-w/2;this.right=o.x+w/2;this.top=o.y-h/2;this.bottom=o.y+h/2; } };
        b.setSize(100,48); o.body = b; bodies.push(o);
    }
    const player = object(100,100); attachBody(player);
    const state = createShipState(85); state.heading = 0;
    const scene = { scale:{width:1000}, add:{rectangle:object, image:object, ellipse:object, graphics:()=>object(), text:(x,y,t)=>{const o=object(x,y,t);texts.push(o);return o;}, circle:(x,y)=>{const o=object(x,y);shots.push(o);return o;}}, physics:{add:{existing:attachBody},world:{bounds:{x:0,y:0,right:1200,bottom:1200}}},cameras:{main:{shake(){}}} };
    const combat = createSeaCombat({scene, ship:{bodyObject:player,muzzle:()=>({x:100,y:100})},state,map:{enemy:{x:enemyX,y:enemyY}},world:{obstacles:[]},depth:{registerDynamic(){},unregister(){}},collision:{registerObstacle:()=>1,unregisterObstacle(){}},metrics:{setMetric:(k,v)=>{metrics[k]=v;}}, requireVictory, fleet});
    const region={index:regionIndex,y:0,height:1200};
    const step=(pressed=false)=>{
        if (moving) for (const o of bodies.slice(1)) {
            if (!o.body.enable) continue;
            const dx = o.body.velocity.x * .05, dy = o.body.velocity.y * .05;
            o.x += dx; o.y += dy;
            o.body.left += dx; o.body.right += dx; o.body.top += dy; o.body.bottom += dy;
        }
        return combat.update(.05,pressed,region);
    };
    const advance=n=>{for(let i=0;i<n;i++)step();};
    function fire(){step(true);advance(17);step(true);advance(23);}
    return {combat,step,advance,fire,shots,metrics,state,hitLabel:texts.find(t=>t.depth===100004)};
}
describe('C06 — combat integration without renderer',()=>{
    it('shows each physical hit, sinks on two, and stops accepting new fire',()=>{
        const f=combatFixture();
        f.fire();expect(f.hitLabel.text).toBe('HIT! 1/2');expect(f.hitLabel.visible).toBe(true);f.advance(10);
        f.fire();expect(f.hitLabel.text).toBe('ENEMY SINKING! 2/2');expect(f.metrics.cannonStatus).toBe('Standby');
        const shots=f.shots.length;f.advance(40);f.step(true);f.advance(17);f.step(true);
        expect(f.shots.length).toBe(shots);f.combat.destroy();expect(f.hitLabel.destroyed).toBe(true);
    });
    it('a mistimed shot neither creates a projectile nor shows a hit',()=>{
        const f=combatFixture();f.step(true);f.step(true);f.advance(20);
        expect(f.shots.length).toBe(0);expect(f.hitLabel.visible).toBe(false);f.combat.destroy();
    });
});

describe('C06 — second tuning pass', () => {
    it('keeps a meaningful timing challenge with shorter failed-shot recovery', () => {
        const f = combatFixture();
        f.step(true); f.step(true);
        expect(f.shots.length).toBe(0);
        f.advance(6); f.step(true);
        expect(f.metrics.cannonStatus).toBe('Timing');
        f.combat.destroy();
    });
    it('offers an aiming hint before entering timing', () => {
        const f = combatFixture();
        expect(f.step()).toBe('Target in range — SPACE to aim');
        expect(f.metrics.cannonStatus).toBe('Ready');
        f.combat.destroy();
    });
    it('hits a moving and turning enemy from an offset with a successful timing attempt', () => {
        const f = combatFixture({ moving: true, enemyX: 600, enemyY: 390 });
        f.fire();
        expect(f.hitLabel.text).toBe('HIT! 1/2');
        expect(f.hitLabel.visible).toBe(true);
        f.combat.destroy();
    });
    it('needs two hits per enemy and keeps five player hits with slower enemy fire', () => {
        expect(SEA.enemyCombatHits).toBe(2);
        expect(SEA.combatHits).toBe(5);
        expect(SEA.enemyCannonCooldown).toBeGreaterThan(3);
        expect(SEA.cannonCooldown).toBeLessThan(1);
        expect(SEA.cannonTimingEnd - SEA.cannonTimingStart).toBeGreaterThan(.6);
    });
});


describe('Experimental mandatory combat across harbor boundary',()=>{
    it('keeps firing available in the harbor only in the trial mode',()=>{
        const standard=combatFixture({regionIndex:4});standard.step(true);expect(standard.metrics.cannonStatus).toBe('Standby');standard.combat.destroy();
        const trial=combatFixture({regionIndex:4,requireVictory:true});trial.step(true);expect(trial.metrics.cannonStatus).toBe('Timing');trial.combat.destroy();
    });
    it('signals defeat after two hits and the full sinking animation, not before',()=>{
        const f=combatFixture({regionIndex:4,requireVictory:true});
        f.fire();f.advance(10);expect(f.combat.isEnemyDefeated()).toBe(false);
        f.fire();expect(f.hitLabel.text).toBe('ENEMY SINKING! 2/2');expect(f.combat.isEnemyDefeated()).toBe(false);
        f.advance(70);expect(f.combat.isEnemyDefeated()).toBe(true);f.combat.destroy();
    });
});

describe('Pirate fleet',()=>{
    it('needs any two of the three ships before the harbor counts as won',()=>{
        const f=combatFixture({requireVictory:true,fleet:[[400,100],[900,100]]});
        expect(f.combat.progress()).toEqual({sunk:0,needed:2,total:3});
        f.fire();f.advance(10);f.fire();f.advance(70);
        expect(f.combat.progress().sunk).toBe(1);expect(f.combat.isEnemyDefeated()).toBe(false);
        f.fire();f.advance(10);f.fire();f.advance(70);
        expect(f.combat.progress().sunk).toBe(2);expect(f.combat.isEnemyDefeated()).toBe(true);
        f.combat.destroy();
    });
});
