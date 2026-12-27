import { afterEach, describe, expect, it, vi } from "vitest";
import { captureGameFrame } from "./captureGameFrame.js";

const FRAME = "data:image/png;base64,ZmFrZQ==";

afterEach(() => {
    vi.useRealTimers();
});

describe("terminal frame capture", () => {
    it("captures a Phaser WebGL or Canvas renderer frame", async () => {
        let completeSnapshot;
        const snapshot = vi.fn(callback => {
            completeSnapshot = callback;
        });

        const pending = captureGameFrame({ renderer: { snapshot } });
        expect(snapshot).toHaveBeenCalledOnce();
        expect(snapshot.mock.calls[0][1]).toBe("image/png");

        completeSnapshot({ src: FRAME });
        expect(await pending).toBe(FRAME);
    });

    it("does not block a terminal outcome if renderer is absent", async () => {
        expect(await captureGameFrame(null)).toBeNull();
        expect(await captureGameFrame({ renderer: {} })).toBeNull();
    });

    it("rejects an invalid snapshot and renderer exceptions", async () => {
        const invalid = captureGameFrame({
            renderer: { snapshot: callback => callback(undefined) }
        });
        expect(await invalid).toBeNull();

        const broken = captureGameFrame({
            renderer: { snapshot: () => { throw new Error("broken"); } }
        });
        expect(await broken).toBeNull();
    });

    it("times out cleanly and ignores a late callback", async () => {
        vi.useFakeTimers();
        let lateCallback;
        const pending = captureGameFrame({
            renderer: { snapshot: callback => { lateCallback = callback; } }
        }, 150);

        await vi.advanceTimersByTimeAsync(150);
        expect(await pending).toBeNull();
        lateCallback({ src: FRAME });
    });
});
