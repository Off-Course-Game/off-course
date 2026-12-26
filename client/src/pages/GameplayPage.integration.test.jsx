// @vitest-environment jsdom

import { useId } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { MemoryRouter, Routes, Route, Link } from "react-router-dom";

import GameplayPage from "./GameplayPage.jsx";
import { ProgressProvider } from "../context/ProgressProvider.jsx";
import { useProgress } from "../hooks/useProgress.js";
import { ApiError } from "../utils/authErrors.js";

const { requestProtected } = vi.hoisted(() => ({
  requestProtected: vi.fn(),
}));

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: () => ({ requestProtected }),
}));

const METRICS = {
  1: { score: 1000, stones: 10 },
  2: { shipIntegrity: 85, waterLevel: 0, shipReady: true },
  3: { shipIntegrity: 80 },
  4: { mapCollected: true },
  5: { puzzlesSolved: 1, puzzleProgress: 100, treasureReady: true },
};

vi.mock("../game/components/GameScreen.jsx", () => ({
  default: function MockGameScreen({ levelId, shipIntegrity, onOutcome }) {
    const attemptId = useId();

    return (
      <div>
        <h1>Mock level {levelId}</h1>

        <p>Ship integrity: {shipIntegrity}</p>

        <button
          onClick={() => {
            const outcome = {
              type: "success",
              levelId,
              attemptId,
              result: {
                metrics: METRICS[levelId],
                ...(levelId === 2 && {
                  shipState: { shipIntegrity: 85 },
                }),
              },
            };

            // Simulate a duplicate outcome.
            onOutcome(outcome);
            onOutcome(outcome);
          }}
        >
          Win attempt
        </button>

        <button
          onClick={() =>
            onOutcome({
              type: "failure",
              levelId,
              attemptId,
              reason: "UNKNOWN",
            })
          }
        >
          Fail attempt
        </button>

        <Link to="/status">Leave test page</Link>
      </div>
    );
  },
}));

function progressAfter(count) {
  const completedLevels = Array.from(
    { length: count },
    (_, index) => index + 1,
  );

  return {
    currentLevel: Math.min(count + 1, 5),
    completedLevels,
    gameCompleted: count === 5,
    shipState: count >= 2 ? { shipIntegrity: 85 } : null,
    levelResults: completedLevels.map((levelId) => ({
      levelId,
      metrics: METRICS[levelId],
    })),
  };
}

function ProgressProbe() {
  const { levelStatuses } = useProgress();

  return (
    <div>
      <output data-testid="level-2">{levelStatuses[2]}</output>
    </div>
  );
}

function mount(count = 0, levelId = count + 1) {
  requestProtected.mockResolvedValueOnce({
    progress: progressAfter(count),
  });

  render(
    <MemoryRouter initialEntries={[`/gameplay/${levelId}`]}>
      <ProgressProvider>
        <ProgressProbe />

        <Routes>
          <Route path="/gameplay/:levelId" element={<GameplayPage />} />

          <Route path="/status" element={<h1>Map</h1>} />
        </Routes>
      </ProgressProvider>
    </MemoryRouter>,
  );
}

function postCalls() {
  return requestProtected.mock.calls.filter(
    ([, options]) => options?.method === "POST",
  );
}

beforeEach(() => {
  requestProtected.mockReset();
});

afterEach(cleanup);

//actual tests
describe("E06 gameplay integration", () => {

  it.each([
    [
      "incorrect current level",
      () => ({
        ...progressAfter(1),
        currentLevel: 4,
      }),
    ],
    [
      "skipped level",
      () => ({
        ...progressAfter(2),
        completedLevels: [1, 3],
      }),
    ],
    [
      "duplicate completed level",
      () => ({
        ...progressAfter(2),
        completedLevels: [1, 1],
      }),
    ],
    [
      "missing level result",
      () => ({
        ...progressAfter(1),
        levelResults: [],
      }),
    ],
    [
      "duplicate level result",
      () => ({
        ...progressAfter(2),
        levelResults: [
          progressAfter(1).levelResults[0],
          progressAfter(1).levelResults[0],
        ],
      }),
    ],
    [
      "missing required metric",
      () => ({
        ...progressAfter(1),
        levelResults: [
          { levelId: 1, metrics: { score: 1000 } },
        ],
      }),
    ],
    [
      "premature game completion",
      () => ({
        ...progressAfter(1),
        gameCompleted: true,
      }),
    ],
    [
      "unexpected ship state",
      () => ({
        ...progressAfter(1),
        shipState: { shipIntegrity: 85 },
      }),
    ],
    [
      "missing ship state",
      () => ({
        ...progressAfter(2),
        shipState: null,
      }),
    ],
    [
      "inconsistent ship integrity",
      () => ({
        ...progressAfter(2),
        shipState: { shipIntegrity: 40 },
      }),
    ],
  ])("rejects progress with %s", async (_, createProgress) => {
    requestProtected.mockResolvedValueOnce({
      progress: createProgress(),
    });

    render(
      <MemoryRouter>
        <ProgressProvider>
          <ProgressProbe />
        </ProgressProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Could not load progress",
      }),
    ).toBeTruthy();

    expect(screen.queryByTestId("level-2")).toBeNull();
    expect(postCalls()).toHaveLength(0);
  });

  it("does not unlock the next level after an inconsistent save response", async () => {
    mount();

    requestProtected
      .mockResolvedValueOnce({
        progress: {
          ...progressAfter(1),
          currentLevel: 4,
        },
      })
      .mockResolvedValueOnce({
        progress: progressAfter(0),
      });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    await screen.findByRole("button", {
      name: "Retry Save",
    });

    expect(screen.getByTestId("level-2").textContent)
      .toBe("locked");

    expect(
      screen.queryByRole("button", {
        name: "Next Level",
      }),
    ).toBeNull();

    expect(screen.getByRole("alert").textContent)
      .toContain("Your progress could not be confirmed.");

    expect(postCalls()).toHaveLength(1);
  });

  it("blocks a locked level", async () => {
    mount(0, 2);

    expect(await screen.findByRole("heading", { name: "Map" })).toBeTruthy();

    expect(postCalls()).toHaveLength(0);
  });

  it("does not save on failure, retry or exit", async () => {
    mount();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Fail attempt",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Level Failed",
      }),
    ).toBeTruthy();

    expect(postCalls()).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Mock level 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Leave test page" }));

    expect(await screen.findByRole("heading", { name: "Map" })).toBeTruthy();

    expect(postCalls()).toHaveLength(0);
  });

  it("saves once and unlocks only after confirmation", async () => {
    mount();

    let resolveSave;

    requestProtected.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    expect(postCalls()).toHaveLength(1);

    expect(screen.getByTestId("level-2").textContent).toBe("locked");

    expect(
      screen.getByRole("button", {
        name: "Next Level",
      }).disabled,
    ).toBe(true);

    await act(async () => {
      resolveSave({ progress: progressAfter(1) });
    });

    expect(screen.getByTestId("level-2").textContent).toBe("available");

    fireEvent.click(screen.getByRole("button", { name: "Next Level" }));

    expect(await screen.findByText("Mock level 2")).toBeTruthy();

    expect(postCalls()).toHaveLength(1);
  });

  it("keeps the next level locked until retry save succeeds", async () => {
    mount();

    requestProtected
      .mockRejectedValueOnce(new ApiError("SERVICE_UNAVAILABLE", 503))
      .mockResolvedValueOnce({ progress: progressAfter(0) })
      .mockResolvedValueOnce({ progress: progressAfter(0) })
      .mockResolvedValueOnce({ progress: progressAfter(1) });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    const retry = await screen.findByRole("button", {
      name: "Retry Save",
    });

    expect(screen.getByTestId("level-2").textContent).toBe("locked");

    expect(postCalls()).toHaveLength(1);

    fireEvent.click(retry);

    await screen.findByText("Progress saved successfully.");

    expect(screen.getByTestId("level-2").textContent).toBe("available");

    expect(postCalls()).toHaveLength(2);

    // The retry must submit the same result.
    expect(postCalls()[1]).toEqual(postCalls()[0]);
  });
  it("recovers a saved result after a request timeout", async () => {
    mount();

    requestProtected
      .mockRejectedValueOnce(new ApiError("REQUEST_TIMEOUT"))
      .mockResolvedValueOnce({
        progress: progressAfter(1),
      });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    await screen.findByText("Progress saved successfully.");

    expect(screen.getByTestId("level-2").textContent).toBe("available");

    expect(postCalls()).toHaveLength(1);
  });


  it("recovers after both save and reconciliation fail", async () => {
    mount();

    requestProtected
      .mockRejectedValueOnce(new ApiError("REQUEST_TIMEOUT"))
      .mockRejectedValueOnce(new ApiError("NETWORK_ERROR"))
      .mockResolvedValueOnce({
        progress: progressAfter(1),
      });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    const retry = await screen.findByRole("button", {
      name: "Retry Save",
    });

    expect(screen.getByTestId("level-2").textContent)
      .toBe("locked");

    fireEvent.click(retry);

    await screen.findByText("Progress saved successfully.");

    expect(screen.getByTestId("level-2").textContent)
      .toBe("available");

    expect(postCalls()).toHaveLength(1);
  });

  it("does not submit another save when retry reconciliation is invalid", async () => {
    mount();

    requestProtected
      .mockRejectedValueOnce(new ApiError("REQUEST_TIMEOUT"))
      .mockResolvedValueOnce({
        progress: progressAfter(0),
      })
      .mockResolvedValueOnce({
        progress: {
          ...progressAfter(0),
          currentLevel: 3,
        },
      });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Retry Save",
      }),
    );

    await screen.findByRole("button", {
      name: "Retry Save",
    });

    expect(postCalls()).toHaveLength(1);

    expect(screen.getByTestId("level-2").textContent)
      .toBe("locked");
  });

  it("reconciles a completion conflict without another POST", async () => {
    mount();

    requestProtected
      .mockRejectedValueOnce(
        new ApiError("LEVEL_ALREADY_COMPLETED", 409),
      )
      .mockResolvedValueOnce({
        progress: progressAfter(1),
      });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    await screen.findByText("Progress saved successfully.");

    expect(postCalls()).toHaveLength(1);

    expect(screen.getByTestId("level-2").textContent)
      .toBe("available");
  });

  it.each([400, 401, 403, 429])(
    "does not offer retry for a blocked HTTP status %s",
    async (status) => {
      mount();

      requestProtected
        .mockRejectedValueOnce(
          new ApiError("REQUEST_TIMEOUT"),
        )
        .mockRejectedValueOnce(
          new ApiError("INVALID_RESPONSE", status),
        );

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Win attempt",
        }),
      );

      await screen.findByRole("alert");

      expect(
        screen.queryByRole("button", {
          name: "Retry Save",
        }),
      ).toBeNull();

      expect(screen.getByTestId("level-2").textContent)
        .toBe("locked");

      expect(postCalls()).toHaveLength(1);
    },
  );

  it("passes confirmed ship state from level 2 to level 3", async () => {
    mount(1, 2);

    requestProtected.mockResolvedValueOnce({
      progress: progressAfter(2),
    });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    await screen.findByText("Progress saved successfully.");

    expect(postCalls()).toEqual([
      [
        "/game/levels/2/complete",
        {
          method: "POST",
          body: {
            metrics: {
              shipIntegrity: 85,
              waterLevel: 0,
              shipReady: true,
            },
            shipState: {
              shipIntegrity: 85,
            },
          },
        },
      ],
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Next Level" }));

    expect(await screen.findByText("Mock level 3")).toBeTruthy();

    expect(screen.getByText("Ship integrity: 85")).toBeTruthy();
  });

  it("shows final victory only after level 5 is confirmed", async () => {
    mount(4, 5);

    let resolveSave;

    requestProtected.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Win attempt",
      }),
    );

    expect(
      screen.queryByRole("heading", {
        name: "Journey Complete",
      }),
    ).toBeNull();

    await act(async () => {
      resolveSave({
        progress: progressAfter(5),
      });
    });

    expect(
      await screen.findByRole("heading", {
        name: "Journey Complete",
      }),
    ).toBeTruthy();

    expect(screen.getByText("All 5 Levels Completed")).toBeTruthy();

    expect(postCalls()).toHaveLength(1);
  });
});
