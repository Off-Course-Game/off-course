
// @vitest-environment jsdom
import { StrictMode } from "react";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    act,
    cleanup,
    render,
    waitFor
} from "@testing-library/react";


const {
    controllers,
    constructorCalls,
    MockGameController
} = vi.hoisted(() => ({
    controllers: [],
    constructorCalls: [],
    MockGameController: class {
        constructor(options) {
            constructorCalls.push(options);

            const controller = controllers.shift();

            if (!controller) {
                throw new Error("No mock controller provided");
            }

            return controller;
        }
    }
}));

vi.mock("../systems/GameController.js", () => ({
    GameController: MockGameController
}));

function createDeferred() {
    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
}

function createController() {
    return {
        ensureGame: vi.fn().mockResolvedValue(undefined),
        destroyLevel: vi.fn().mockResolvedValue({
            ok: true,
            state: "DESTROYED",
            levelId: null,
            attemptId: null
        })
    };
}

describe("GameHost", () => {
    let GameHost;
    let controller;
    let scenes;
    let onControllerReady;

    beforeEach(async () => {
        vi.resetModules();

        ({ GameHost } = await import("./GameHost.jsx"));

        controllers.length = 0;
        constructorCalls.length = 0;

        controller = createController();
        controllers.push(controller);

        scenes = {
            TestScene: class TestScene {}
        };

        onControllerReady = vi.fn();
    });

    afterEach(async () => {
        await act(async () => {
            cleanup();
        });

        vi.restoreAllMocks();
    });

    it("renders the Phaser parent container", () => {
        const { container } = render(
            <GameHost scenes={scenes} />
        );

        expect(
            container.querySelector("#game-host")
        ).not.toBeNull();
    });

    it("creates one controller and initializes Phaser", async () => {
        render(
            <GameHost
                scenes={scenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(constructorCalls).toHaveLength(1);
            expect(controller.ensureGame).toHaveBeenCalledOnce();
        });

        expect(constructorCalls[0]).toEqual(
            expect.objectContaining({ scenes })
        );

        expect(controller.destroyLevel).not.toHaveBeenCalled();

        expect(onControllerReady).toHaveBeenCalledWith(
            controller
        );
    });

    it("notifies React when the controller is destroyed", async () => {
        const { unmount } = render(
            <GameHost
                scenes={scenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(onControllerReady).toHaveBeenCalledWith(
                controller
            );
        });

        unmount();

        await waitFor(() => {
            expect(controller.destroyLevel).toHaveBeenCalledOnce();
        });

        expect(onControllerReady).toHaveBeenLastCalledWith(null);
    });

    it("waits for initialization before destroying the controller", async () => {
        const deferred = createDeferred();

        controller.ensureGame.mockReturnValue(
            deferred.promise
        );

        const { unmount } = render(
            <GameHost scenes={scenes} />
        );

        await waitFor(() => {
            expect(controller.ensureGame).toHaveBeenCalledOnce();
        });

        unmount();

        expect(controller.destroyLevel).not.toHaveBeenCalled();

        await act(async () => {
            deferred.resolve();
            await deferred.promise;
        });

        await waitFor(() => {
            expect(controller.destroyLevel).toHaveBeenCalledOnce();
        });
    });

    it("does not notify React if unmounted during initialization", async () => {
        const deferred = createDeferred();

        controller.ensureGame.mockReturnValue(
            deferred.promise
        );

        const { unmount } = render(
            <GameHost
                scenes={scenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(controller.ensureGame).toHaveBeenCalledOnce();
        });

        unmount();

        await act(async () => {
            deferred.resolve();
            await deferred.promise;
        });

        await waitFor(() => {
            expect(controller.destroyLevel).toHaveBeenCalledOnce();
        });

        expect(onControllerReady).not.toHaveBeenCalledWith(controller);

        expect(onControllerReady).toHaveBeenLastCalledWith(null);
    });

    it("does not notify React when initialization fails", async () => {
        const error = new Error("Initialization failed");

        const consoleError = vi
            .spyOn(console, "error")
            .mockImplementation(() => { });

        controller.ensureGame.mockRejectedValue(error);

        render(
            <GameHost
                scenes={scenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(consoleError).toHaveBeenCalledWith(
                "Failed to initialize game:",
                error
            );
        });

        expect(onControllerReady).not.toHaveBeenCalled();
    });

    it("cleans up the previous controller before creating another", async () => {
        const firstController = controller;
        const secondController = createController();

        const { rerender } = render(
            <GameHost
                scenes={scenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(firstController.ensureGame).toHaveBeenCalledOnce();
        });

        const updatedScenes = {
            AnotherScene: class AnotherScene { }
        };

        controllers.push(secondController);

        rerender(
            <GameHost
                scenes={updatedScenes}
                onControllerReady={onControllerReady}
            />
        );

        await waitFor(() => {
            expect(firstController.destroyLevel).toHaveBeenCalledOnce();
            expect(secondController.ensureGame).toHaveBeenCalledOnce();
        });

        expect(constructorCalls).toHaveLength(2);
        expect(constructorCalls[1]).toEqual(
            expect.objectContaining({
                scenes: updatedScenes
            })
        );
    });



    it("does not create duplicate controllers under React StrictMode", async () => {
        const { unmount } = render(
            <StrictMode>
                <GameHost
                    scenes={scenes}
                    onControllerReady={onControllerReady}
                />
            </StrictMode>
        );

        await waitFor(() => {
            expect(constructorCalls).toHaveLength(1);
            expect(controller.ensureGame).toHaveBeenCalledOnce();
        });

        expect(controller.destroyLevel).not.toHaveBeenCalled();

        unmount();

        await waitFor(() => {
            expect(controller.destroyLevel).toHaveBeenCalledOnce();
        });

        expect(constructorCalls).toHaveLength(1);
    });

it("waits for destruction before mounting a new GameHost", async () => {
    const firstController = controller;
    const secondController = createController();
    const deferred = createDeferred();

    firstController.destroyLevel.mockReturnValue(
        deferred.promise
    );

    const { unmount } = render(
        <GameHost
            scenes={scenes}
            onControllerReady={onControllerReady}
        />
    );

    await waitFor(() => {
        expect(firstController.ensureGame)
            .toHaveBeenCalledOnce();
    });

    controllers.push(secondController);

    unmount();

    await waitFor(() => {
        expect(firstController.destroyLevel)
            .toHaveBeenCalledOnce();
    });

    try {
        await act(async () => {
            render(
                <GameHost
                    scenes={scenes}
                    onControllerReady={onControllerReady}
                />
            );
        });

        expect(secondController.ensureGame)
            .not.toHaveBeenCalled();

        expect(constructorCalls).toHaveLength(1);
    } finally {
        await act(async () => {
            deferred.resolve({
                ok: true,
                state: "DESTROYED",
                levelId: null,
                attemptId: null
            });
        });
    }

    await waitFor(() => {
        expect(secondController.ensureGame)
            .toHaveBeenCalledOnce();
    });
});

it("does not create another controller when cleanup fails", async () => {
    const firstController = controller;
    const secondController = createController();

    firstController.destroyLevel.mockResolvedValue({
        ok: false,
        code: "CLEANUP_FAILED",
        state: "FAILED",
        levelId: 1,
        attemptId: "test-attempt"
    });

    const { rerender } = render(
        <GameHost
            scenes={scenes}
            onControllerReady={onControllerReady}
        />
    );

    await waitFor(() => {
        expect(firstController.ensureGame)
            .toHaveBeenCalledOnce();
    });

    controllers.push(secondController);

    const updatedScenes = {
        AnotherScene: class AnotherScene {}
    };

    await act(async () => {
        rerender(
            <GameHost
                scenes={updatedScenes}
                onControllerReady={onControllerReady}
            />
        );
    });

    expect(firstController.destroyLevel)
        .toHaveBeenCalledOnce();

    expect(secondController.ensureGame)
        .not.toHaveBeenCalled();

    expect(constructorCalls).toHaveLength(1);
});
});
