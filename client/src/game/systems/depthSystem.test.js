
import { describe, it, expect, vi } from "vitest";
import { createDepthSystem } from "./depthSystem.js";

function createObject({
    x = 100,
    y = 200,
    bottom
} = {}) {
    return {
        x,
        y,
        body: bottom === undefined
            ? undefined
            : { bottom },
        setDepth: vi.fn()
    };
}

describe("DepthSystem", () => {

    it("registers a static object using its body bottom", () => {
        const system = createDepthSystem();

        const object = createObject({
            y: 100,
            bottom: 250
        });

        system.registerStatic(object);

        expect(object.setDepth).toHaveBeenCalledWith(250);
    });

    it("uses object y when no physics body exists", () => {
        const system = createDepthSystem();

        const object = createObject({
            y: 180
        });

        system.registerStatic(object);

        expect(object.setDepth).toHaveBeenCalledWith(180);
    });

    it("supports an explicit static depth", () => {
        const system = createDepthSystem();

        const object = createObject();

        system.registerStatic(object, 500);

        expect(object.setDepth).toHaveBeenCalledWith(500);
    });

    it("registers a dynamic object with its initial depth", () => {
        const system = createDepthSystem();

        const object = createObject({
            bottom: 300
        });

        system.registerDynamic(object);

        expect(object.setDepth).toHaveBeenCalledWith(300);
    });

    it("updates dynamic depth when the object moves", () => {
        const system = createDepthSystem();

        const object = createObject({
            bottom: 200
        });

        system.registerDynamic(object);

        object.body.bottom = 350;

        system.update();

        expect(object.setDepth).toHaveBeenLastCalledWith(350);
    });

    it("supports a custom depth calculation function", () => {
        const system = createDepthSystem();

        const object = createObject({
            y: 100
        });

        const getDepth = vi.fn(
            target => target.y + 50
        );

        system.registerDynamic(object, getDepth);

        expect(object.setDepth).toHaveBeenLastCalledWith(150);

        object.y = 200;

        system.update();

        expect(object.setDepth).toHaveBeenLastCalledWith(250);
    });

    it("stops updating an object after unregister", () => {
        const system = createDepthSystem();

        const object = createObject({
            bottom: 100
        });

        system.registerDynamic(object);

        system.unregister(object);

        object.body.bottom = 300;

        system.update();

        expect(object.setDepth).toHaveBeenCalledOnce();
    });

    it("removes a dynamic object when registered as static", () => {
        const system = createDepthSystem();

        const object = createObject({
            bottom: 100
        });

        system.registerDynamic(object);

        system.registerStatic(object, 500);

        object.body.bottom = 300;

        system.update();

        expect(object.setDepth).toHaveBeenCalledTimes(2);
        expect(object.setDepth).toHaveBeenLastCalledWith(500);
    });

    it("clears all dynamic objects on destroy", () => {
        const system = createDepthSystem();

        const first = createObject({ bottom: 100 });
        const second = createObject({ bottom: 200 });

        system.registerDynamic(first);
        system.registerDynamic(second);

        system.destroy();

        first.body.bottom = 300;
        second.body.bottom = 400;

        system.update();

        expect(first.setDepth).toHaveBeenCalledOnce();
        expect(second.setDepth).toHaveBeenCalledOnce();
    });

});
