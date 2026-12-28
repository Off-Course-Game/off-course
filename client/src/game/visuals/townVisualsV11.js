/**
 * OFF COURSE - The Burning Trail: rendering-only town art direction.
 * No physics, input, navigation, map mutation, gameplay timers or collision changes.
 *
 * Every additional upright sprite is outside the original world bounds; existing
 * market / cargo sprites retain their original anchor, size and depth.
 * All interior additions are flat overlays below world actors.
 */
const ROOT = "/assets/tilesets/town/v11/";
const prefix = "town-v11-";
const art = [
    "harbor-merchant-ship",
    "soft-shadow", "cast-shadow", "drain", "compass-mosaic",
    "market-rug-blue", "market-rug-rust", "scorch", "fire-glow", "ember",
    "rope-coil", "water-ripple", "dock-side-x", "dock-side-y", "quay-side-x"
];
const textures = name => prefix + name;
const market = new Set([94,95,96,97,98]);

// Keep asset keys, atlas indexes, GIDs, original image size and map untouched.
// Redirect only named visual files from the approved map to the new art pack.
export function resolveTownVisualAsset(relativePath) {
    const path=String(relativePath);
    const match=path.match(/^\.\.\/\.\.\/tilesets\/town\/(v8|v9)\/([^/]+)$/);
    if (!match) return relativePath;
    const [,version,name]=match;
    const isNew = version==="v8" && (
        /^house-house-(0[0-9]|1[0-5])\.png$/.test(name) ||
        name==="house-04-burning.png" ||
        /^prop-stall-0[0-4]\.png$/.test(name) ||
        /^prop-prop-(12|18|19|22|36|38)\.png$/.test(name) ||
        /^town-surface-[0-5]\.png$/.test(name)
    ) || version==="v9" && (name==="dock-deck.png" || name==="extra-ground.png");
    return isNew ? path.replace("/"+version+"/","/v11/") : relativePath;
}

export function loadTownVisualAssets(scene) {
    for (const name of art) {
        const key = textures(name);
        if (!scene.textures.exists(key)) {
            scene.load.image(key, ROOT + name + ".png");
        }
    }
}

// Organic clusters outside the playable town, not a straight perimeter road.
const backdrop = [
    [82,-3.9,4.2,282,310],[88,-6.4,5.8,262,288],[81,-3.3,10.3,274,290],
    [90,-6.2,12.1,280,300],[87,-3.8,16.9,280,300],
    [80,-6.5,20.4,262,285],[85,-3.5,24.3,278,290],
    [79,-6.2,27.9,278,304],[86,-3.4,30.7,265,289],
    [89,3.2,-3.5,280,301],[83,6.7,-6.5,272,300],[84,10.5,-3.4,270,288],
    [91,14.8,-5.8,276,301],[80,18.9,-3.9,278,300],[82,23.4,-6.2,282,310],
    [88,26.3,-3.4,273,297],[79,31.4,-4.8,280,307]
];
export function getTownPaddingGid(map,x,y,fallbackGid) {
    if(map.width!==40 || map.height!==34 || x>=34 ||
        (x>=-1 && x<map.width && y>=-1 && y<=map.height)) return fallbackGid;
    const extra=map.tilesets.find(t=>t.name==="Extra ground");
    if(!extra || extra.tilecount<4) return fallbackGid;
    // Only texture sampling on the render-only padding. No game map edits.
    const px=x+.5,py=y+.5;
    const nearHouse=backdrop.some(([,bx,by])=>Math.hypot(px-bx,py-by)<1.85);
    const nearCourtyardLink=backdrop.some(([,ax,ay],i)=>backdrop.slice(i+1).some(([,bx,by])=>{
        const dx=bx-ax,dy=by-ay,dd=dx*dx+dy*dy;
        if(dd>24||dd<1)return false;
        const t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/dd));
        return Math.hypot(px-ax-t*dx,py-ay-t*dy)<.85;
    }));
    const hash= Math.abs((Math.imul(x+349,73856093)^Math.imul(y+571,19349663))|0);
    return extra.firstgid+((nearHouse||nearCourtyardLink)?3:hash%3);
}

const world = (map, x, y) => ({
    x: (x - y) * map.tilewidth / 2 + map.height * map.tilewidth / 2,
    y: (x + y) * map.tileheight / 2
});

// Protect the path and the actor silhouettes, in screen-space, not merely
// grid space. A decorative background sprite is skipped if its bounding box
// could overlap a pirate or player along the supplied escape corridor.
function protectedPoints(map) {
    const spawn = map.layers.find(layer => layer.name === "SpawnPoints")?.objects ?? [];
    const route = map.layers.find(layer => layer.name === "EscapeRoute")?.objects ?? [];
    const pirate = spawn.find(object => object.name === "Pirate");
    const player = spawn.find(object => object.name === "Player");
    const points = [pirate, ...route].filter(Boolean);
    const samples = [];
    for (let i = 0; i < points.length - 1; i++) {
        const a = world(map, points[i].x / map.tileheight, points[i].y / map.tileheight);
        const b = world(map, points[i+1].x / map.tileheight, points[i+1].y / map.tileheight);
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 16));
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            samples.push({x: a.x+(b.x-a.x)*t, y: a.y+(b.y-a.y)*t});
        }
    }
    if (player) samples.push(world(map, player.x / map.tileheight, player.y / map.tileheight));
    return samples;
}
function clearsProtectedActors(sprite, points) {
    return !points.some(p =>
        p.x + 100 > sprite.x - sprite.w / 2 &&
        p.x - 100 < sprite.x + sprite.w / 2 &&
        p.y + 40 > sprite.y - sprite.h &&
        p.y - 140 < sprite.y
    );
}

export function buildTownVisualPlan(map) {
    if (map.width !== 40 || map.height !== 34 || map.tilewidth !== 128 || map.tileheight !== 64) {
        return {ground:[],outskirts:[],signs:[],fire:null};
    }
    const ground=[],outskirts=[],signs=[],points=protectedPoints(map);
    const flat=(name,tx,ty,w,h,alpha=1,depth=-97)=>{
        const p=world(map,tx,ty);
        ground.push({name,...p,w,h,alpha,depth,originY:.5});
    };
    const env=map.layers.find(l=>l.name==="Environment")?.objects??[];
    const fire=env.find(o=>o.gid===128 && Math.abs(o.x/64-6.9)<.01 && Math.abs(o.y/64-29)<.01);
    // Baked-in looking contact and cast shadows are entirely below actors.
    for(const o of env){
        if(o.name!=="Buildings"&&!market.has(o.gid))continue;
        flat("cast-shadow",o.x/64+.38,o.y/64-.26,o.width*1.38,o.width*.49,.49,-97.45);
        flat("soft-shadow",o.x/64+.02,o.y/64+.02,o.width*.92,o.width*.31,.70,-97.2);
    }
    flat("compass-mosaic",18,21.5,172,86,.63,-95);
    for(const [x,y,name] of [
        [16.1,19.85,"market-rug-blue"],[18.5,19.85,"market-rug-rust"],
        [20.7,19.65,"market-rug-blue"],[16.3,21.75,"market-rug-rust"],
        [20.8,21.55,"market-rug-blue"]
    ])flat(name,x,y,117,63,.72,-95);
    for(const [x,y] of [[6.4,21.8],[13.8,24.9],[22.6,22],[31.9,20.3],[14,10.2],
        [22.9,9.8],[33.4,9.7],[34.4,22.5],[5.1,14.5],[10.3,6.9],[24.3,25.3]])
        flat("drain",x,y,45,23,.76,-95);
    for(const [x,y] of [[36.5,5.4],[39.35,5.4],[36.5,20.6],[38.6,22.4]])
        flat("rope-coil",x,y,55,30,.9,-96);
    if(fire){
        flat("scorch",fire.x/64,fire.y/64,375,170,.82,-94);
        flat("scorch",fire.x/64+.95,fire.y/64+.48,220,105,.51,-94);
        flat("fire-glow",fire.x/64,fire.y/64+.3,395,185,.73,-93);
    }
    // The vertical dock/quay fascias are SCREEN decoration at exactly the
    // existing land-water boundary or existing deck edges. They sit above
    // water, below the original top deck and below all world actors.
    function fascia(name,tx,ty,direction,height){
        const p=world(map,tx,ty);
        ground.push({name,x:p.x+(direction==="x"?-32:32),y:p.y,
            w:64,h:height,alpha:1,depth:-98.5,originY:0});
    }
    for(let y=2;y<30;y++){
        if((y>=3&&y<=5)||(y>=20&&y<=22))continue;
        fascia("quay-side-x",36,y,"x",41);
    }
    for(const y0 of [3,20]){
        for(let y=y0;y<=y0+2;y++)fascia("dock-side-x",40,y,"x",47);
        for(let x=36;x<40;x++)fascia("dock-side-y",x,y0+3,"y",47);
    }
    // Backdrops are well beyond map bounds AND checked against the projected
    // 13 waypoint corridor. No added upright sprite is inside playable space.
    const addBackdrop=(gid,tx,ty,w,h,alpha=.94)=>{
        if(!(tx<=-2.6||ty<=-2.6||tx>=map.width+2.6||ty>=map.height+2.6))return;
        const p=world(map,tx,ty);
        const item={key:`town-object-${gid}`,gid,...p,w,h,alpha,depth:Math.max(-92,p.y),originY:1};
        if(clearsProtectedActors(item,points)){
            outskirts.push(item);
            flat("soft-shadow",tx,ty,w*1.01,w*.33,.7,-97.2);
        }
    };
    for(const d of backdrop)addBackdrop(...d);
    for(const d of [
        [119,-3.3,1.1,180,191],[122,-4.3,2.5,165,190],[120,-6.2,3.7,171,186],
        [119,-3.2,8.3,150,166],[121,-5.0,9.7,156,194],
        [122,-3.9,14.8,147,170],[120,-5.6,18.3,185,199],
        [119,-3.1,21.5,175,187],[120,-4.2,26.4,156,177],[122,-3.2,32.5,190,198],
        [122,1.4,-3.2,177,192],[121,5.5,-3.8,165,193],[119,8.7,-3.2,184,196],
        [120,12.1,-3.9,171,192],[119,16.8,-3.7,170,188],[122,20.8,-3.2,172,193],
        [120,24.9,-3.4,177,193],[119,28.6,-3.8,168,192],[123,34.0,-3.3,179,245],
        [121,2.2,37.3,175,203],[120,4.1,38.1,170,183],[119,11.4,37.6,178,193],
        [122,16.7,37.4,178,202],[121,21.0,38.4,164,195],[120,29.0,37.4,176,193]
    ])addBackdrop(...d);
    const shipPos=world(map,43.1,14.8);
    const ship={name:"harbor-merchant-ship",...shipPos,w:377,h:358,alpha:1,depth:shipPos.y,originY:1};
    if(clearsProtectedActors(ship,points)){
        outskirts.push(ship);flat("water-ripple",43.1,14.8,350,133,.75,-96);
    }
    return {ground,outskirts,signs,fire:fire?{...world(map,fire.x/64,fire.y/64),w:fire.width,h:fire.height}:null};
}

function createVisual(scene, item) {
    const key = item.key ?? textures(item.name);
    if (!scene.textures.exists(key)) return null;
    return scene.add.image(item.x,item.y,key)
        .setOrigin(.5,item.originY)
        .setDisplaySize(item.w,item.h)
        .setAlpha(item.alpha)
        .setDepth(item.depth);
}

export function renderTownDressing(scene,map) {
    const plan = buildTownVisualPlan(map);
    let pulse = null;
    for (const item of plan.ground) {
        const sprite = createVisual(scene,item);
        if (item.name === "fire-glow" && sprite) pulse=sprite;
    }
    for (const item of plan.outskirts) createVisual(scene,item);
    for (const item of plan.signs) createVisual(scene,item);
    // Visual-only tweens: they do not use game metrics, scene update callbacks
    // or Math.random (and therefore cannot alter gameplay RNG).
    const tweens=[];
    if (pulse) tweens.push(scene.tweens.add({targets:pulse,alpha:{from:.52,to:.78},
        duration:870,yoyo:true,repeat:-1,ease:"Sine.easeInOut"}));
    if (plan.fire && scene.textures.exists(textures("ember"))) {
        const f=plan.fire;
        for(let i=0;i<12;i++){
            const sx=f.x+f.w*(.09+(i%5)*.024);
            const sy=f.y-f.h*(.50+(i%4)*.031);
            const ember=scene.add.image(sx,sy,textures("ember"))
                .setDisplaySize(7+(i%3)*2,7+(i%3)*2)
                .setAlpha(0).setDepth(f.y+.2);
            tweens.push(scene.tweens.add({
                targets:ember,x:sx+8+i*3,y:sy-41-i*5,
                alpha:{from:.85,to:0},duration:1050+i*118,
                delay:i*137,repeat:-1,repeatDelay:250+i*45,
                ease:"Sine.easeOut"
            }));
        }
    }
    if(tweens.length) scene.registerCleanup(() => {
        for(const tween of tweens) tween.stop();
    });
}
