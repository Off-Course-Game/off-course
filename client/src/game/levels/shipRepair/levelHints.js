/**
 * Only the instructions a player cannot guess, each shown once per attempt.
 * Everything else a runtime reports is ignored.
 */
const IMPORTANT = [
    ["wind", /^Wind!/, "Wind! Step away from the swirl"],
    ["crates", /over the crates/],
    ["barrels", /rolling barrels/],
    ["crane", /duck/],
    ["door", /cross the gangway/],
    ["door-locked", /hammer and all the planks/],
    ["plank", /attach a plank/],
    ["strike", /spray stops/, "Press Space when the spray stops · 3 nails"],
    ["ladder", /climb to the deck/],
    ["mast", /climb mast/, "Press ↑ to climb the mast"],
    ["untie", /untie the knot/],
    ["pull", /pull the sail|sail tears/, "Hold Space to pull the sail, release before it tears"],
    ["anchor", /raise the anchor/],
    ["helm", /take the helm/]
];
const SHOW_MS = 4500;
const MIN_MS = 1500;
// These cannot wait: the player needs them at this very moment.
const URGENT = ["wind", "untie", "pull"];

export function createHintQueue(publish) {
    const seen = new Set();
    let left = 0;
    return {
        offer(text) {
            const rule = text && IMPORTANT.find(([, pattern]) => pattern.test(text));
            if (!rule || seen.has(rule[0])) return;
            // Let the current one be read first; this one is offered again next frame.
            if (left > SHOW_MS - MIN_MS && !URGENT.includes(rule[0])) return;
            seen.add(rule[0]);
            left = SHOW_MS;
            publish(rule[2] ?? text);
        },
        update(delta) {
            if (left <= 0) return;
            left -= delta;
            if (left <= 0) publish(null);
        }
    };
}
