// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { fireEvent } from "@testing-library/react";

import { disableEscapeKey } from "./disableEscapeKey.js";

describe("disableEscapeKey", () => {
  it("cancels only Escape, until it is removed", () => {
    const remove = disableEscapeKey();

    // fireEvent returns false when the default action was cancelled.
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
    expect(fireEvent.keyDown(document.body, { key: "Enter" })).toBe(true);

    remove();
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
  });
});
