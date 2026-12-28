// Visual-only arrival party: lanterns along the berth and fireworks over the harbor.
// No physics, no gameplay state; the caller decides what happens when it ends.
const COLORS = [0xffd34d, 0xff7a59, 0x7ee8a2, 0x8ad8ff, 0xf6a6ff];
export const CELEBRATION_MS = 2600;
const clamp01 = n => Math.max(0, Math.min(1, n));

export function fireworkPlan(width, height) {
    return Array.from({ length: 9 }, (_, i) => ({
        at: 0.04 + i * 0.085,
        x: width * [0.24, 0.72, 0.48, 0.14, 0.84, 0.38, 0.64, 0.2, 0.76][i],
        y: height * [0.3, 0.22, 0.16, 0.5, 0.45, 0.34, 0.4, 0.2, 0.28][i],
        color: COLORS[i % COLORS.length],
        radius: 70 + (i * 37) % 60,
    }));
}

export function playHarborCelebration(scene, dock, onComplete, onBurst) {
    const { width, height } = scene.scale;
    const lanterns = scene.add.graphics().setDepth(85002);
    const sky = scene.add.graphics().setScrollFactor(0).setDepth(99000);
    const title = scene.add.text(width / 2, height * 0.62, "You reached the Hidden Harbor!", {
        fontFamily: "Georgia, serif", fontSize: "32px", color: "#ffe9a8",
        stroke: "#102c3d", strokeThickness: 7,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(99001).setAlpha(0);
    const plan = fireworkPlan(width, height), burst = new Set();
    const animation = { progress: 0 };
    let disposed = false;

    function destroy() {
        if (disposed) return;
        disposed = true;
        tween?.stop();
        lanterns.destroy(); sky.destroy(); title.destroy();
    }

    function draw() {
        if (disposed) return;
        const t = animation.progress;
        lanterns.clear();
        for (let i = 0; i < 10; i++) {
            const x = dock.x + (i % 2 ? dock.width + 14 : -14);
            const y = dock.y + 12 + Math.floor(i / 2) * (dock.height - 24) / 4 - clamp01(t - i * 0.04) * 46;
            const glow = clamp01((t - i * 0.04) * 5);
            lanterns.fillStyle(0xffc366, 0.16 * glow).fillCircle(x, y, 22);
            lanterns.fillStyle(0xffc366, 0.35 * glow).fillCircle(x, y, 12);
            lanterns.fillStyle(0xffe9a8, glow).fillEllipse(x, y, 10, 14);
        }
        sky.clear();
        plan.forEach((shot, i) => {
            const age = (t - shot.at) / 0.3;
            if (age < 0 || age > 1) return;
            if (!burst.has(i)) { burst.add(i); onBurst?.(i); }
            const spread = shot.radius * (1 - (1 - age) ** 3), alpha = 1 - age ** 2;
            sky.fillStyle(0xffffff, Math.max(0, 0.5 - age * 2)).fillCircle(shot.x, shot.y, 26);
            for (let k = 0; k < 22; k++) {
                const a = k / 22 * Math.PI * 2 + i, r = spread * (k % 2 ? 1 : 0.62);
                const x = shot.x + Math.cos(a) * r, y = shot.y + Math.sin(a) * r + age * age * 34;
                sky.lineStyle(2, shot.color, alpha * 0.55)
                    .lineBetween(x - Math.cos(a) * 12 * (1 - age), y - Math.sin(a) * 12 * (1 - age), x, y);
                sky.fillStyle(shot.color, alpha).fillCircle(x, y, 3);
            }
        });
        title.setAlpha(clamp01(t * 4)).setScale(0.85 + 0.15 * clamp01(t * 3));
    }

    draw();
    const tween = scene.tweens.add({
        targets: animation, progress: 1, duration: CELEBRATION_MS, ease: "Linear",
        onUpdate: draw,
        onComplete: () => { if (!disposed) onComplete(); },
    });
    return destroy;
}
