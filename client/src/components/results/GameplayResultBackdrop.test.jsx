// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import GameplayResultBackdrop from "./GameplayResultBackdrop.jsx";

afterEach(cleanup);

describe("result backdrop", () => {
    it("displays the frozen gameplay frame behind a result", () => {
        const src = "data:image/png;base64,ZmFrZQ==";
        render(<GameplayResultBackdrop imageSrc={src} />);
        const image = screen.getByTestId("gameplay-result-snapshot");
        expect(image.getAttribute("src")).toBe(src);
        expect(image.getAttribute("aria-hidden")).toBe("true");
        expect(image.getAttribute("alt")).toBe("");
    });

    it.each([undefined, null, "", "https://example.com/image.png"])(
        "never injects an untrusted or missing backdrop (%s)",
        imageSrc => {
            render(<GameplayResultBackdrop imageSrc={imageSrc} />);
            expect(screen.queryByTestId("gameplay-result-snapshot")).toBeNull();
        }
    );
});
