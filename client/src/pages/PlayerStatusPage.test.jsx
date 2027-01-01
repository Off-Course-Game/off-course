// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";

import PlayerStatusPage from "./PlayerStatusPage.jsx";
import { useAuth } from "../hooks/useAuth.js";

vi.mock("../hooks/useAuth.js", () => ({ useAuth: vi.fn() }));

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

// jsdom does not implement the native dialog used by the real overlay.
vi.mock("../components/menus/ModalOverlay.jsx", () => ({
  default: ({ children, ariaLabel }) => (
    <div role="dialog" aria-label={ariaLabel}>
      {children}
    </div>
  ),
}));

const requestProtected = vi.fn();
const refreshSession = vi.fn();
const logout = vi.fn();

beforeEach(() => {
  requestProtected.mockReset().mockResolvedValue({});
  refreshSession.mockReset().mockResolvedValue({});
  logout.mockReset().mockResolvedValue({});

  vi.mocked(useAuth).mockReturnValue({
    user: { characterName: "Marina" },
    requestProtected,
    refreshSession,
    logout,
  });
});

afterEach(cleanup);

function TestGameplayDestination() {
  const { levelId } = useParams();
  return <h1>Gameplay level {levelId}</h1>;
}

function renderStatus() {
  return render(
    <MemoryRouter initialEntries={["/status"]}>
      <Routes>
        <Route path="/status" element={<PlayerStatusPage />} />
        <Route
          path="/gameplay/:levelId"
          element={<TestGameplayDestination />}
        />
        <Route path="/" element={<h1>Welcome</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function updateName(name) {
  fireEvent.click(screen.getByRole("button", { name: /edit profile/i }));
  fireEvent.change(screen.getByRole("textbox", { name: "Character name" }), {
    target: { value: name },
  });
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
}

describe("PlayerStatusPage", () => {
  it.each([
    "Behind Enemy Lines, available",
    "Stage 4: Behind Enemy Lines, available",
  ])(
    "navigates to the available gameplay route from %s",
    async (buttonName) => {
      renderStatus();

      fireEvent.click(screen.getByRole("button", { name: buttonName }));

      expect(
        await screen.findByRole("heading", { name: "Gameplay level 4" }),
      ).toBeTruthy();
    },
  );

  it("updates the profile through the protected API and refreshes the session", async () => {
    renderStatus();

    updateName("Captain");

    await waitFor(() => {
      expect(requestProtected).toHaveBeenCalledTimes(1);
      expect(requestProtected).toHaveBeenCalledWith("/users/me", {
        method: "PATCH",
        body: { characterName: "Captain" },
      });
      expect(refreshSession).toHaveBeenCalledTimes(1);
      expect(
        screen.queryByRole("textbox", { name: "Character name" }),
      ).toBeNull();
    });

    expect(requestProtected.mock.invocationCallOrder[0]).toBeLessThan(
      refreshSession.mock.invocationCallOrder[0],
    );
  });

  it("reports a failed profile update without refreshing the session", async () => {
    requestProtected.mockRejectedValue(new Error("Network failure"));
    renderStatus();

    updateName("Captain");

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(refreshSession).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Character name" }).value).toBe(
      "Captain",
    );
  });

  it("opens the game instructions and closes them with the X button", () => {
    renderStatus();

    fireEvent.click(screen.getByRole("button", { name: /instructions/i }));
    expect(
      screen.getByRole("dialog", { name: "Game instructions" }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Close instructions" }),
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(requestProtected).not.toHaveBeenCalled();
  });

  it("logs out using the shared authentication system and returns home", async () => {
    renderStatus();

    fireEvent.click(screen.getByRole("button", { name: /log out/i }));

    expect(
      await screen.findByRole("heading", { name: "Welcome" }),
    ).toBeTruthy();
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
