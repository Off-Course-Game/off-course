// @vitest-environment jsdom

import {
    cleanup,
    render,
    screen
} from "@testing-library/react";

import {
    afterEach,
    describe,
    expect,
    it
} from "vitest";

import { MetricDisplay } from "./MetricDisplay.jsx";
import { METRIC_TYPES } from "../../game/config/hudConfig.js";

afterEach(cleanup);

const compassDefinition = {
    metricId: "compassHeading",
    label: "Compass",
    type: METRIC_TYPES.COMPASS
};

describe("MetricDisplay chase arrow", () => {
    it("renders the arrow when explicitly enabled", () => {
        render(
            <MetricDisplay
                definition={compassDefinition}
                value={90}
                showChaseArrow
            />
        );

        expect(
            screen.getByRole("img", {
                name: "Chase direction: 90 degrees"
            })
        ).toBeTruthy();
    });

    it("preserves the existing compass display by default", () => {
        render(
            <MetricDisplay
                definition={{
                    metricId: "chaseDirection",
                    type: "compass",
                    label: "Compass"
                }} value={90}
            />
        );

        expect(screen.getByText(/E 90/)).toBeTruthy();

        expect(
            screen.queryByRole("img", {
                name: /Chase direction/
            })
        ).toBeNull();
    });
});