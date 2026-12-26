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
    ["untie", /untie the knot|to the sail rope/, "At the sail rope, press Space to untie the knot"],
    ["pull", /pull the sail|sail tears/, "Hold Space to pull the sail, release before it tears"],
    ["anchor", /raise the anchor/],
    ["helm", /take the helm/]
];
const SHOW_MS = 4500;
const MIN_MS = 1500;

export function createHintQueue(publish) {
    const seen = new Set();
    let left = 0;
    let current = null;
    return {
        offer(text) {
            const rule = text && IMPORTANT.find(([, pattern]) => pattern.test(text));
            if (!rule || seen.has(rule[0])) return;
            // Show it at once. A hint cut off too soon to be read may come back.
            if (left > SHOW_MS - MIN_MS) seen.delete(current);
            current = rule[0];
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
