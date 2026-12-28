// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseSeaMap } from "./seaWorld.js";
import { SEA } from "../../config/seaConfig.js";
const raw = JSON.parse(readFileSync(new URL("../../../../public/assets/maps/sea/sea.json", import.meta.url), "utf8"));
const map = parseSeaMap(raw);
describe("Level 3 Tiled layout", () => {
    it("contains real tile layers with valid GIDs and complete water coverage", () => {
        expect(raw.tilesets[0].name).toBe("SeaTerrain");
        for (const layer of raw.layers.filter(l => l.type === "tilelayer")) {
            expect(layer.data).toHaveLength(raw.width * raw.height);
            expect(layer.data.every(gid => Number.isInteger(gid) && gid >= 0 && gid <= raw.tilesets[0].tilecount)).toBe(true);
        }
        expect(raw.layers.find(l => l.name === "Water").data.every(gid => gid > 0)).toBe(true);
    });
    it("uses five contiguous regions with the specified challenge placement", () => {
        expect(map.regions.map(r => r.index)).toEqual([0, 1, 2, 3, 4]);
        const index = y => map.regions.find(r => y >= r.y && y < r.y + r.height)?.index;
        expect(index(map.start.y)).toBe(0); expect(index(map.goal.y)).toBe(4); expect(index(map.enemy.y)).toBe(3);
        expect(map.rocks.every(o => index(o.y + o.height / 2) === 0)).toBe(true);
        expect(map.traffic.every(o => index(o.y) === 1 && index(o.endY) === 1)).toBe(true);
        expect(map.whirlpools.every(o => index(o.y + o.height / 2) === 2)).toBe(true);
        expect(map.height).toBe(SEA.height);
    });
    it("rejects incomplete or invalid tile layers", () => {
        const bad = structuredClone(raw); bad.layers = bad.layers.filter(l => l.name !== "Water");
        expect(() => parseSeaMap(bad)).toThrow();
    });
});
