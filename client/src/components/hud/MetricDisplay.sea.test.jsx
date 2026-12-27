// @vitest-environment jsdom

import { afterEach, describe, it, expect } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MetricDisplay } from "./MetricDisplay.jsx";
import { getHudConfig } from "../../game/config/hudConfig.js";

afterEach(cleanup);

describe("Sea navigation compass", () => {
    it("renders an arrow and rotates it without showing numeric angles", () => {
        const definition = getHudConfig(3).find(
            d => d.metricId === "compassHeading"
        );

        const { rerender } = render(
            <MetricDisplay
                definition={definition}
                value={359.23748754580913}
            />
        );

        const arrow = screen.getByRole("img", {
            name: "Direction to the destination"
        });

        expect(
            arrow.querySelector("g").getAttribute("transform")
        ).toBe("rotate(359.23748754580913 22 22)");

        expect(screen.queryByText(/359/)).toBeNull();

        rerender(
            <MetricDisplay definition={definition} value={90} />
        );

        expect(
            arrow.querySelector("g").getAttribute("transform")
        ).toBe("rotate(90 22 22)");
    });

    it("does not invent a compass reading before the first metric", () => {
        const definition = getHudConfig(3).find(
            d => d.metricId === "compassHeading"
        );

        render(
            <MetricDisplay
                definition={definition}
                value={undefined}
            />
        );

        expect(
            screen.queryByRole("img", {
                name: "Direction to the destination"
            })
        ).toBeNull();

        expect(
            screen.getByLabelText("Value unavailable")
        ).toBeTruthy();
    });
});