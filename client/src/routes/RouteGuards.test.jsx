// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { useAuth } from "../hooks/useAuth.js";
import {
  GuestOnlyRoute,
  ProtectedRoute,
  TutorialCompletedRoute,
  TutorialPendingRoute,
} from "./RouteGuards.jsx";

vi.mock("../hooks/useAuth.js", () => ({ useAuth: vi.fn() }));

afterEach(cleanup);

function setSession(isAuthenticated, tutorialCompleted = true) {
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated,
    status: isAuthenticated ? "authenticated" : "anonymous",
    revision: 1,
    error: null,
    user: isAuthenticated ? { tutorialCompleted } : null,
    requestProtected: vi.fn().mockResolvedValue({
      progress: {
        currentLevel: 1,
        completedLevels: [],
        gameCompleted: false,
        shipState: null,
        levelResults: [],
      },
    }),
  });
}

function renderRoutes(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<GuestOnlyRoute />}>
          <Route path="/" element={<h1>Welcome</h1>} />
        </Route>
        <Route element={<GuestOnlyRoute authForm />}>
          <Route path="/login" element={<h1>Login</h1>} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<TutorialPendingRoute />}>
            <Route path="/onboarding" element={<h1>Introduction</h1>} />
          </Route>
          <Route element={<TutorialCompletedRoute />}>
            <Route path="/status" element={<h1>Player Status</h1>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("RouteGuards", () => {
  it("redirects unauthenticated access to the protected status route", async () => {
    setSession(false);
    renderRoutes("/status");

    expect(
      await screen.findByRole("heading", { name: "Welcome" }),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Player Status" })).toBeNull();
  });

  it.each(["/", "/login"])(
    "redirects an authenticated user away from guest-only route %s",
    async (path) => {
      setSession(true);
      renderRoutes(path);

      expect(
        await screen.findByRole("heading", { name: "Player Status" }),
      ).toBeTruthy();
    },
  );

  it.each(["/", "/login", "/status"])(
    "sends a new player from %s to the introduction",
    async (path) => {
      setSession(true, false);
      renderRoutes(path);

      expect(
        await screen.findByRole("heading", { name: "Introduction" }),
      ).toBeTruthy();
    },
  );

  it("does not show the introduction again", async () => {
    setSession(true, true);
    renderRoutes("/onboarding");

    expect(
      await screen.findByRole("heading", { name: "Player Status" }),
    ).toBeTruthy();
  });
});
