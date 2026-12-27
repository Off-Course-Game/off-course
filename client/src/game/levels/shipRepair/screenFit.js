/**
 * Level 2 fills the whole window. The 1080×630 world is scaled to cover the
 * screen, so a little is cropped at two edges, and the shared HUD lies over the
 * bottom. This reports both, in world pixels, so the cameras and on-screen
 * markers stay inside what the player can actually see.
 */
export function measureView(scene, display) {
    const view = { bottom: 0, side: 0 };
    const canvas = scene.game.canvas.getBoundingClientRect();
    const host = scene.game.canvas.parentElement?.getBoundingClientRect();
    if (!canvas.width || !host?.width) return view;
    const left = display.x - display.displayWidth / 2;
    const top = display.y - display.displayHeight / 2;
    const worldX = x => ((x - canvas.left) * scene.scale.width / canvas.width - left) / display.scaleX;
    const worldY = y => ((y - canvas.top) * scene.scale.height / canvas.height - top) / display.scaleY;
    view.side = Math.max(0, worldX(host.left));
    const hud = document.querySelector(".gameplay-screen .game-hud")?.getBoundingClientRect();
    const visibleBottom = Math.min(host.bottom, hud?.height ? hud.top : host.bottom);
    view.bottom = Math.min(280, Math.max(0, display.height - worldY(visibleBottom)));
    return view;
}
