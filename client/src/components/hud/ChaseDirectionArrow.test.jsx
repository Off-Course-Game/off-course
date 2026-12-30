// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ChaseDirectionArrow } from "./ChaseDirectionArrow.jsx";

afterEach(() => {
    cleanup();
});

describe("ChaseDirectionArrow", () => {
    it.each([0, 90, 180, 270])(
        "rotates the compass needle to %i degrees",
        heading => {
            render(
                <ChaseDirectionArrow heading={heading} />
            );

            const compass = screen.getByRole("img", {
                name: `Chase direction: ${heading} degrees`
            });

            const needle = screen.getByTestId(
                "chase-direction-needle"
            );

            expect(compass).toBeTruthy();

            expect(needle.style.transform).toBe(
                `rotate(${heading}deg)`
            );
        }
    );

    it.each([null, undefined, NaN, 360])(
        "does not display an invalid direction (%s)",
        heading => {
            render(
                <ChaseDirectionArrow heading={heading} />
            );

            const unavailable = screen.getByRole(
                "status",
                {
                    name: "Chase direction unavailable"
                }
            );

            expect(unavailable).toBeTruthy();

            expect(
                screen.queryByTestId(
                    "chase-direction-needle"
                )
            ).toBeNull();
        }
    );
});