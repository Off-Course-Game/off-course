// Contract 2.0.0 §11.2: values must be approved by A07 and E05.
// null deliberately blocks completion of the affected level until coordination.
// Do not use sample values from the contract as production defaults.
export const LEVEL_COMPLETION_RULES = Object.freeze({
    level1MinimumScore: null,
    level5RequiredPuzzles: null
});
