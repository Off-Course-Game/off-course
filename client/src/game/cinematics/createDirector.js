import { CINEMATIC_INPUT, CINEMATIC_STATE } from "./cinematicChannel.js";

/**
 * Small helper for running a scripted, skippable scene inside a level.
 * Every wait resolves at once after Skip or when the level is torn down.
 */
export function createDirector(scene) {
    const pending = new Set();
    const props = [];
    let view = { active: true, caption: "", inWorld: true, map: null };
    const director = { skipped: false, aborted: false, onGrab: null, onMove: null };

    const publish = (change) => {
        view = { ...view, ...change };
        scene.game.events.emit(CINEMATIC_STATE, view);
    };

    function task(run) {
        if (director.skipped) return Promise.resolve();

        return new Promise(resolve => {
            let stop = null;
            const done = () => {
                if (!pending.delete(done)) return;
                stop?.();
                resolve();
            };
            pending.add(done);
            stop = run(done);
        });
    }

    function skip() {
        director.skipped = true;
        for (const done of [...pending]) done();
    }

    function handleInput(input) {
        if (input?.type === "skip") skip();
        if (input?.type === "grab") director.onGrab?.();
        if (input?.type === "move") director.onMove?.();
    }

    function abort() {
        director.aborted = true;
        skip();
    }

    scene.game.events.on(CINEMATIC_INPUT, handleInput);
    scene.events.once("shutdown", abort);
    publish({});

    return Object.assign(director, {
        publish,
        task,
        wait: ms => task(done => {
            const timer = scene.time.delayedCall(ms, done);
            return () => timer.remove(false);
        }),
        tween: config => task(done => {
            const tween = scene.tweens.add({ ...config, onComplete: done });
            return () => tween.stop();
        }),
        /** Objects that exist only for the duration of the cinematic. */
        prop(object) {
            props.push(object);
            return object;
        },
        finish({ keepFrame = false } = {}) {
            scene.game.events.off(CINEMATIC_INPUT, handleInput);
            scene.events.off("shutdown", abort);
            if (!director.aborted) {
                for (const object of props) {
                    scene.tweens.killTweensOf(object);
                    object.destroy();
                }
            }
            // keepFrame leaves the HUD hidden until the result screen takes over.
            publish({ active: keepFrame, caption: "", map: null, done: true });
        }
    });
}
