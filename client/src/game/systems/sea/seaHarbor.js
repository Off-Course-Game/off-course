// Level-local harbor visuals. Bridge colliders are registered in seaWorld;
// this module never changes a physics body, docking rule, or game event.
import { SEA } from "../../config/seaConfig.js";
import { mooringLayout, drawMooringGuide, drawMooringRopes } from "./seaMooring.js";
const clamp01 = n => Math.max(0, Math.min(1,n));
const smooth = n => { const v=clamp01(n);return v*v*(3-2*v); };
export function bridgeGeometry(objects, mapWidth) {
    const decks=objects.filter(o=>o.kind==="deck");
    const blockers=objects.filter(o=>o.kind==="barrier"||o.kind==="rail");
    if(decks.length!==1||blockers.length!==4||objects.length!==5)throw new Error("Invalid Bridge layer");
    const deck=decks[0];
    if (![deck,...blockers].every(o=>[o.x,o.y,o.width,o.height].every(Number.isFinite)&&o.width>0&&o.height>0&&o.x>=0&&o.x+o.width<=mapWidth))throw new Error("Invalid bridge geometry");
    if(deck.width < 2*Math.max(SEA.hullWidth,SEA.hullHeight)+40)throw new Error("Bridge passage too narrow");
    const y=deck.y+deck.height/2;
    const spans=blockers.filter(o=>o.y<=y&&o.y+o.height>=y).sort((a,b)=>a.x-b.x);
    if(spans.length!==4||spans[0].x!==0||spans[0].x+spans[0].width!==spans[1].x||spans[1].x+spans[1].width!==deck.x||spans[2].x!==deck.x+deck.width||spans[2].x+spans[2].width!==spans[3].x||spans[3].x+spans[3].width!==mapWidth)throw new Error("Bridge barrier has a bypass gap");
    const rails=blockers.filter(o=>o.kind==="rail").sort((a,b)=>a.x-b.x);
    if(rails.length!==2||rails[0].x+rails[0].width!==deck.x||rails[1].x!==deck.x+deck.width||rails.some(o=>o.y!==deck.y||o.height!==deck.height))throw new Error("Invalid bridge rails");
    return {deck,blockers};
}
export function bridgeElevation(deck,x,y) {
    if(x<deck.x||x>deck.x+deck.width||y<deck.y||y>deck.y+deck.height)return 0;
    const ramp=deck.height*.32;
    return smooth(Math.min((y-deck.y)/ramp,(deck.y+deck.height-y)/ramp));
}
// The bridge must never enter the damage/cooldown branch used for older obstacles.
export function isDamagingObstacle(record) { return record.nonDamaging!==true; }
function timber(g,x,y,w,h,raised=false){
    g.fillStyle(0x0b2930,.32).fillRoundedRect(x-8,y+7,w+16,h+8,6);
    g.fillStyle(0x493126).fillRoundedRect(x-4,y-3,w+8,h+6,4);
    for(let row=0;row<Math.ceil(h/12);row++){
        const yy=y+row*12,hh=Math.min(11,h-row*12);
        const palette=[0x98724e,0xaa8055,0x8c6647,0xb48a5d,0x9d7954];
        g.fillStyle(palette[(row*7+3)%palette.length]).fillRect(x,yy,w,hh);
        g.lineStyle(1,0xe0b98b,.54).lineBetween(x+3,yy+2,x+w-3,yy+2);
        g.lineStyle(1,0x563c2a,.46).lineBetween(x+3,yy+hh-1,x+w-3,yy+hh-1);
        for(let j=0;j<3;j++){
            const start=x+((row*31+j*73)%Math.max(8,w-28));
            g.lineStyle(1,0x63442e,.30).lineBetween(start,yy+5,Math.min(x+w-3,start+17+j*5),yy+6);
        }
        if(raised){const f=bridgeElevation({x,y,width:w,height:h},x+w/2,yy+hh/2);g.fillStyle(0x28190e,.23*(1-f)).fillRect(x,yy,w,hh);}
        for(const xx of [x+7,x+w-7])g.fillStyle(0x443a30,.8).fillCircle(xx,yy+hh/2,1.3);
    }
    g.lineStyle(4,0x62452e,.9).lineBetween(x+2,y,x+2,y+h).lineBetween(x+w-2,y,x+w-2,y+h);
}
function post(g,x,y,r=7){
    g.fillStyle(0x3c2b23).fillCircle(x,y+3,r+2);
    g.fillStyle(0x946a44).fillCircle(x,y,r);
    g.lineStyle(1,0xc39d70,.9).strokeCircle(x,y,r*.7);
    g.fillStyle(0xe2c294,.86).fillCircle(x-2,y-2,2);
}
function rope(g,x1,y1,x2,y2){
    const mx=(x1+x2)/2,my=(y1+y2)/2+5;
    g.lineStyle(3,0x423324,.9).lineBetween(x1,y1,mx,my).lineBetween(mx,my,x2,y2);
    g.lineStyle(1.4,0xd7bb88,.88).lineBetween(x1,y1-1,mx,my-1).lineBetween(mx,my-1,x2,y2-1);
}
export function createSeaHarbor(scene,map,bridge){
    const owned=[];let destroyed=false;
    const makeGraphics=depth=>{const g=scene.add.graphics();owned.push(g);g.setDepth(depth);return g;};
    let island,structure,marker,shadow;
    const {deck,blockers}=bridge;
    const mooring=mooringLayout(map);
    let readyLast=null,bridgeRaised=false,originalScaleX=1,originalScaleY=1,lastSprite=null;
    try {
        // Shape the island headland only inside the original solid shore.
        // The full-width shore remains visible and its existing damage/physics stay unchanged.
        island=makeGraphics(-9997.6);
        const cx=map.dock.x+map.dock.width/2;
        // Rounded headland landscaping, inside the existing solid coastline.
        // Do not paint a false navigable channel over any original shore body.
        island.fillStyle(0xbca16c,.68).fillEllipse(cx,112,560,210);
        island.fillStyle(0xd0b783,.52).fillEllipse(cx-58,117,415,186);
        island.fillStyle(0x476d43,.90).fillEllipse(cx,105,455,165);
        island.fillStyle(0x648448,.91).fillEllipse(cx-110,89,240,136);
        island.fillStyle(0x597d46,.83).fillEllipse(cx+118,113,220,125);
        island.fillStyle(0x799650,.52).fillEllipse(cx-22,62,184,96);
        island.fillStyle(0xbca16c,.75).fillEllipse(cx+126,173,103,49);
        island.fillStyle(0xc5ae7a,.62).fillEllipse(cx+127,210,52,61);
        for(let i=0;i<9;i++){
            const x=cx-236+i*55,y=105+(i*39)%76;
            const rock=scene.add.image(x,y,`sea-rock-${1+i%10}`);owned.push(rock);
            rock.setDisplaySize(42+(i%3)*11,32+(i%3)*9).setDepth(-9997.4).setTint(0xc5ba91);
        }
        for(let i=0;i<12;i++){
            const x=cx-248+i*45,y=52+(i*53)%79;
            const bush=scene.add.image(x,y,`sea-shrub-${1+i%4}`);owned.push(bush);
            bush.setDisplaySize(54+(i%3)*13,40+(i%3)*8).setDepth(-9997.2).setTint(0xbcd38b);
        }
        structure=makeGraphics(-9996);
        // Existing pier footprint is untouched; detail it with planks, piles, ropes and crates.
        for(const o of map.harbor){
            timber(structure,o.x,o.y,o.width,o.height);
            for(let y=o.y+15;y<=o.y+o.height-8;y+=45){
                for(const x of [o.x+5,o.x+o.width-5]){post(structure,x,y);if(y+45<=o.y+o.height-8)rope(structure,x,y,x,y+45);}
            }
            for(let i=0;i<3;i++){
                const x=o.x+o.width*.34,y=o.y+37+i*35;
                structure.fillStyle(0x563b28).fillRoundedRect(x,y,22,19,2);
                structure.fillStyle(0xb68a58).fillRect(x+2,y+2,18,15);
                structure.lineStyle(2,0x765031).lineBetween(x+3,y+3,x+19,y+16).lineBetween(x+19,y+3,x+3,y+16);
            }
        }
        for(const o of blockers.filter(o=>o.kind==="barrier")){
            structure.fillStyle(0x293e3e,.9).fillRoundedRect(o.x,o.y+10,o.width,o.height-20,9);
            for(let x=o.x+18,i=0;x<o.x+o.width;x+=36,i++){
                const rock=scene.add.image(x,o.y+o.height*.50+(i%3-1)*11,`sea-rock-${1+i%10}`);owned.push(rock);
                rock.setDisplaySize(53+(i%3)*9,65+(i%4)*7).setDepth(-9995.8).setTint(0xaeb8a8);
            }
            for(let x=o.x+9;x<o.x+o.width;x+=34){post(structure,x,o.y+o.height-5,8);if(x+34<o.x+o.width)rope(structure,x,o.y+o.height-5,x+34,o.y+o.height-5);}
        }
        timber(structure,deck.x,deck.y,deck.width,deck.height,true);
        for(const o of blockers.filter(o=>o.kind==="rail")){
            const x=o.x+o.width/2;
            structure.fillStyle(0x5a3c2a).fillRect(o.x,o.y,o.width,o.height);
            for(let y=o.y+5;y<=o.y+o.height-5;y+=29){post(structure,x,y,9);if(y+29<=o.y+o.height-5)rope(structure,x,y,x,y+29);}
            structure.lineStyle(4,0xc09b6d,.95).lineBetween(x,o.y,x,o.y+o.height);
        }
        marker=makeGraphics(-8);
        shadow=scene.add.ellipse(0,0,94,44,0x211b16,.35);owned.push(shadow);shadow.setDepth(2).setVisible(false);
    }catch(error){for(const object of owned)object.destroy();throw error;}
    function setReady(ready){
        if(destroyed||readyLast===ready)return;readyLast=ready;
        drawMooringGuide(marker,mooring,ready);
    }
    function render(player,sprite,ready){
        if(destroyed)return;setReady(ready);
        if(!sprite)return;
        const elevation=bridgeElevation(deck,player.x,player.y);
        if(elevation>0){
            if(!bridgeRaised){originalScaleX=sprite.scaleX;originalScaleY=sprite.scaleY;bridgeRaised=true;lastSprite=sprite;}
            sprite.setScale(originalScaleX*(1+.13*elevation),originalScaleY*(1+.13*elevation));
            sprite.setPosition(sprite.x,sprite.y-13*elevation);
            shadow.setPosition(player.x,player.y+7).setScale(1+.12*elevation).setAlpha(.23+.19*elevation).setVisible(true);
        }else{
            if(bridgeRaised){sprite.setScale(originalScaleX,originalScaleY);bridgeRaised=false;lastSprite=null;}
            shadow.setVisible(false);
        }
    }
    function destroy(){if(destroyed)return;destroyed=true;if(bridgeRaised&&lastSprite?.active)lastSprite.setScale(originalScaleX,originalScaleY);for(const object of owned)object.destroy();owned.length=0;}
    setReady(false);
    return {render,destroy};
}

// Same 450 ms terminal animation window and completion callback as the original.
export function playAnchorDrop(scene,player,onComplete,map=null){
    const g=scene.add.graphics().setDepth(85002);
    const animation={progress:0};let disposed=false,tween,completed=false;
    const mooring=map?mooringLayout(map):null;
    const lines=mooring?scene.add.graphics().setDepth(85001):null;
    const x=player.x+29,y=player.y+13;
    function draw(){
        if(disposed||completed)return;
        const t=clamp01(animation.progress),fall=smooth(t/.48),ay=y-21+fall*39;
        g.clear();
        if(lines){lines.clear();drawMooringRopes(lines,mooring,player,t);}
        g.lineStyle(2,0xcfc3a4,.9);
        for(let yy=y-17;yy<ay-5;yy+=6)g.strokeCircle(x,yy,2.6);
        g.lineStyle(3,0xe2d1ac,.98).strokeCircle(x,ay,3.8).lineBetween(x,ay+4,x,ay+22).lineBetween(x-9,ay+9,x+9,ay+9);
        g.lineBetween(x-12,ay+15,x-9,ay+21).lineBetween(x-9,ay+21,x,ay+24).lineBetween(x,ay+24,x+9,ay+21).lineBetween(x+9,ay+21,x+12,ay+15);
        if(t>=.48){
            const u=clamp01((t-.48)/.52);
            for(let i=0;i<2;i++){const radius=5+u*27+i*7;g.lineStyle(2,0xd5f8ee,(1-u)*(.78-i*.22)).strokeEllipse(x,ay+23,radius*2,radius*.95);}
            for(let i=0;i<11;i++){const a=i*Math.PI*2/11,r=7+u*23;g.fillStyle(0xe0faff,(1-u)*.83).fillCircle(x+Math.cos(a)*r,ay+20+Math.sin(a)*r*.55-Math.sin(u*Math.PI)*12,1.5+(i%3)*.55);}
        }
    }
    function dispose(){if(disposed)return;disposed=true;if(!completed){tween?.stop();g.destroy();}lines?.destroy();}
    try{
        draw();tween=scene.tweens.add({targets:animation,progress:1,duration:450,ease:"Linear",onUpdate:draw,onComplete:()=>{if(disposed||completed)return;completed=true;if(lines){lines.clear();drawMooringRopes(lines,mooring,player,1);}g.destroy();if(!lines)disposed=true;onComplete();}});
    }catch(error){dispose();throw error;}
    return dispose;
}
