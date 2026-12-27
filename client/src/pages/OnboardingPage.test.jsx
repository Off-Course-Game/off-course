// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import OnboardingPage from "./OnboardingPage.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { ApiError } from "../utils/authErrors.js";

vi.mock("../hooks/useAuth.js", () => ({ useAuth: vi.fn() }));

const requestProtected = vi.fn();
const checkAuth = vi.fn();
const completed = { user: { tutorialCompleted: true } };

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ requestProtected, checkAuth });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

function openLastPage() {
  render(<OnboardingPage />);
  click("Next");
  click("Next");
  click("Next");
}

describe("OnboardingPage", () => {
  it("walks through the four pages without a way to skip", () => {
    render(<OnboardingPage />);

    for (const title of ["The Letter", "Your Quest", "The Journey"]) {
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /skip|close|continue/i })).toBeNull();
      click("Next");
    }

    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(requestProtected).not.toHaveBeenCalled();
  });

  it("replays from the status screen without saving", () => {
    const onClose = vi.fn();
    render(<OnboardingPage onClose={onClose} />);

    click("Close instructions");
    click("Next");
    click("Next");
    click("Next");
    click("Close");

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(requestProtected).not.toHaveBeenCalled();
    expect(checkAuth).not.toHaveBeenCalled();
  });

  it("saves completion and refreshes the user", async () => {
    requestProtected.mockResolvedValue(completed);
    openLastPage();
    click("Continue");

    await waitFor(() => expect(checkAuth).toHaveBeenCalledOnce());
    expect(requestProtected).toHaveBeenCalledWith("/users/me/tutorial", {
      method: "PATCH",
      body: { tutorialCompleted: true },
    });
  });

  it("stays open when the server rejects the request", async () => {
    requestProtected.mockRejectedValue(new ApiError("CSRF_VALIDATION_FAILED", 403));
    openLastPage();
    click("Continue");

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(requestProtected).toHaveBeenCalledOnce();
    expect(checkAuth).not.toHaveBeenCalled();
  });

  it("asks the server after an uncertain failure", async () => {
    requestProtected
      .mockRejectedValueOnce(new ApiError("NETWORK_ERROR"))
      .mockResolvedValueOnce(completed);
    openLastPage();
    click("Continue");

    await waitFor(() => expect(checkAuth).toHaveBeenCalledOnce());
    expect(requestProtected).toHaveBeenLastCalledWith("/auth/me");
  });

  it("does not assume completion when the check also fails", async () => {
    requestProtected.mockRejectedValue(new ApiError("REQUEST_TIMEOUT"));
    openLastPage();
    click("Continue");

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(checkAuth).not.toHaveBeenCalled();
  });
});
