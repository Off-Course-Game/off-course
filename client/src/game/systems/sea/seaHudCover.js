// The shared HUD lies over the lower part of the canvas. This returns how many game pixels it
// hides, so the camera and the on-screen guidance can stay above it (0 when there is no HUD).
export function hudCoverage(canvas, viewHeight, doc = globalThis.document) {
    const hud = doc?.querySelector?.(".hud-wrap");
    if (!hud || !canvas?.getBoundingClientRect) return 0;
    const view = canvas.getBoundingClientRect(), bar = hud.getBoundingClientRect();
    if (!view.height || !bar.height) return 0;
    return Math.round(Math.max(0, Math.min(.4, (view.bottom - bar.top) / view.height)) * viewHeight);
}
