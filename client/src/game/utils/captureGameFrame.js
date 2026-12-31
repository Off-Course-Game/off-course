/**
 * Capture one finished Phaser frame before the game host is unmounted.
 * Phaser's renderer.snapshot supports Canvas and WebGL renderers.
 * Returns null if the renderer cannot provide an image in time.
 */
export function captureGameFrame(game, timeoutMs = 1500) {
    if (typeof game?.renderer?.snapshot !== "function") {
        return Promise.resolve(null);
    }

    return new Promise(resolve => {
        let settled = false;
        let timeoutId;

        const finish = imageSrc => {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            resolve(imageSrc);
        };

        timeoutId = setTimeout(() => finish(null), timeoutMs);

        try {
            // A paused scene keeps rendering, so a snapshot can be
            // taken on the next rendered frame without resuming play.
            game.renderer.snapshot(image => {
                const src = image?.src;
                finish(
                    typeof src === "string" &&
                    /^data:image\/(png|jpeg|webp);base64,/i.test(src)
                        ? src
                        : null
                );
            }, "image/png");
        } catch {
            finish(null);
        }
    });
}
