// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import GameplayPage from "./GameplayPage.jsx";

vi.mock("../hooks/useProgress.js", () => ({
  useProgress: () => ({
    progress: {
      currentLevel: 4,
      completedLevels: [1, 2, 3],
      gameCompleted: false,
      shipState: { shipIntegrity: 85 },
    },
    levelStatuses: {
      1: "completed",
      2: "completed",
      3: "completed",
      4: "available",
      5: "locked",
    },
  }),
}));

vi.mock("../game/components/GameScreen.jsx", () => ({
  default: function MockGameScreen({ levelId }) {
    return <h1>Gameplay level {levelId}</h1>;
  },
}));

afterEach(cleanup);

function renderGameplay(levelId) {
  return render(
    <MemoryRouter initialEntries={[`/gameplay/${levelId}`]}>
      <Routes>
        <Route path="/gameplay/:levelId" element={<GameplayPage />} />
        <Route path="/status" element={<h1>Player Status</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("GameplayPage", () => {
  it("renders the available stage", () => {
    renderGameplay(4);

    expect(
      screen.getByRole("heading", { name: "Gameplay level 4" }),
    ).toBeTruthy();
  });

  it.each([1, 2, 3, 5, 99, "invalid"])(
    "redirects unavailable or invalid stage %s to player status",
    async (levelId) => {
      renderGameplay(levelId);

      expect(
        await screen.findByRole("heading", { name: "Player Status" }),
      ).toBeTruthy();

      expect(
        screen.queryByRole("heading", { name: /Gameplay level/ }),
      ).toBeNull();
    },
  );
});
