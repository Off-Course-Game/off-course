
const LEVEL_CONTENT = {
    1: {
        title: 'The Burning Trail',
        briefing:
            'They burned your home and stole the map. Chase them and get it back.',
        objective:
            'Catch the pirates and recover the stolen map.',
        instructions: [
            'Follow the pirates through the town.',
            'Avoid obstacles along the way.',
            'Collect stones and throw them at the pirates.',
            'Recover the map.',
        ],
        controls: [
            { key: 'Arrow Keys', action: 'Move' },
            { key: 'Shift', action: 'Run' },
            { key: 'R', action: 'Throw a stone' },
        ],
    },


    2: {
        title: 'Ready to Sail',
        briefing:
            'You have the map, but the ship is not ready to sail. Repair it and prepare for the journey.',
        objective:
            'Repair the ship and prepare it for departure.',
        instructions: [
            'Collect the hammer and six planks on the pier.',
            'Seal all six leaks before the ship floods.',
            'Unfurl the sails on all three masts.',
            'Once every sail is open, the ship raises anchor and sets off.',
        ],
        controls: [
            { key: 'Arrow Keys', action: 'Move and climb' },
            { key: 'Shift', action: 'Run' },
            { key: 'Space', action: 'Jump and repair' },
            { key: 'R', action: 'Hold to duck under the crane' },
            { key: 'Space', action: 'Sail: tap to untie, then hold and release' },
        ],
    },

    3: {
        title: 'Into the Unknown',
        briefing:
            'The ship is ready. Fight past the pirates, unlock the harbor gate and drop anchor.',
        objective:
            'Sink 2 pirate ships, find 3 golden keys and reach the harbor.',
        instructions: [
            'Arrows steer. Hold Shift for full sails.',
            'Avoid rocks, mines and parachutes.',
            'Face the giant waves. Hold R to bail.',
            'Space fires. Pirates sink after 2 hits.',
            'Find 3 golden keys to open the gate.',
            'In the berth, press E to drop anchor.',
        ],
        controls: [
            { key: 'Arrow Keys', action: 'Steer and speed' },
            { key: 'Shift', action: 'Full sails' },
            { key: 'Space', action: 'Fire cannon' },
            { key: 'R', action: 'Hold to bail water' },
            { key: 'E', action: 'Drop anchor' },
        ],
    },

    4: {
        title: 'Behind Enemy Lines',
        briefing:
            'The missing map fragment is inside the fortress. Retrieve it without being detected.',
        objective:
            'Recover the missing map fragment.',
        instructions: [
            'Observe the guards and their patrol routes.',
            'Stay out of their fields of vision.',
            'Use obstacles and walls for cover.',
            'Time your movements carefully.',
            'Collect the missing map fragment.',
        ],
        controls: [
            { key: 'Arrow Keys', action: 'Move' },
            { key: 'Shift', action: 'Run' },
            { key: 'E', action: 'Take the map fragment' },
        ],
    },

    5: {
        title: 'More Than Gold',
        briefing:
            'Your journey has brought you to this mountain, but the past still holds the key to what lies ahead. Four relics of your voyage are hidden among these paths. Find them, and let your memories guide you through the final gate.',
        objective:
            'Discover the four relics and find a way to open the cave gate.',

        instructions: [
            'Explore the mountain and its hidden paths.',
            'Examine objects to uncover clues and collect the four hidden relics.',
            'Select a collected relic in the HUD.',
            'Interact with a pillar to place or retrieve a relic.',
            'Discover how to open the cave gate.',
        ],
        controls: [
            { key: 'Arrow Keys', action: 'Move' },
            { key: 'Shift', action: 'Run' },
            { key: 'E', action: 'Interact' },
            { key: 'Mouse Click', action: 'Select a relic' },
            { key: 'C', action: 'Toggle compass' },
        ],
    },
};

export function getLevelContent(levelId) {
    if (
        !Number.isInteger(levelId) ||
        levelId < 1 ||
        levelId > 5
    ) {
        return null;
    }

    return LEVEL_CONTENT[levelId];
}
