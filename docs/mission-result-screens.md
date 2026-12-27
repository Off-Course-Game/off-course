# OFF COURSE - Mission Instructions and Result Screens

Issue: #28 (E04)

Integration contract reference: v2.0.0, 2026-12-14.
Development baseline: f077ea0.

## Overview

Reusable React components for mission instructions,
successful and failed attempts, and final game completion.

The components support all five game levels through
shared configuration and presentation logic.

The components do not send HTTP requests, persist
progress or implement Phaser gameplay mechanics.

## File structure

Mission instructions:

- client/src/components/mission/LevelInstructions.jsx
- client/src/components/mission/LevelInstructions.module.css
- client/src/components/mission/levelContent.js

Result screens:

- client/src/components/results/SuccessScreen.jsx
- client/src/components/results/FailureScreen.jsx
- client/src/components/results/VictoryScreen.jsx
- client/src/components/results/ResultLayout.jsx
- client/src/components/results/PerformanceSummary.jsx
- client/src/components/results/resultPresentation.js
- client/src/components/results/victoryPresentation.js

Shared visual components:

- client/src/components/ui/Button.jsx
- client/src/components/ui/Panel.jsx

See ui-components.md for shared Button and Panel usage.

## Supported levels

| levelId | Mission            |
| ------- | ------------------ |
| 1       | The Burning Trail  |
| 2       | Ready to Sail      |
| 3       | Into the Unknown   |
| 4       | Behind Enemy Lines |
| 5       | More Than Gold     |

levelId must be an integer between 1 and 5.

Mission content and result presentation are selected
according to levelId.

## LevelInstructions

Location:
`client/src/components/mission/LevelInstructions.jsx`

Displays mission-specific information before each attempt.

### Props

| Prop     | Type     | Default | Description                               |
| -------- | -------- | ------- | ----------------------------------------- |
| levelId  | number   | -       | Current level                             |
| isReady  | boolean  | false   | Whether the game is ready to start        |
| onStart  | function | -       | Requests starting the attempt             |
| onBack   | function | -       | Requests returning to the previous screen |
| controls | array    | []      | Optional mission control information      |

### Example

```jsx
<LevelInstructions
  levelId={levelId}
  isReady={isReady}
  onStart={handleStart}
  onBack={handleBack}
/>
```

E06 must derive readiness from the active attempt and
the game lifecycle.

Loading a level must not start gameplay automatically.

The instructions must be displayed again before a
new attempt starts following a retry.

## SuccessScreen

Location:
`client/src/components/results/SuccessScreen.jsx`

Displays the mission result and its save status.

A locally completed attempt is not equivalent to
server-confirmed progress.

### Props

| Prop             | Type     | Default | Description                                        |
| ---------------- | -------- | ------- | -------------------------------------------------- |
| levelId          | number   | -       | Completed level                                    |
| result           | object   | -       | Local LevelResult from LEVEL_COMPLETED.data.result |
| saveStatus       | string   | IDLE    | Current save state                                 |
| progress         | object   | -       | Server-confirmed GameProgressDTO                   |
| canRetrySave     | boolean  | false   | Whether retrying the save is permitted             |
| onRetrySave      | function | -       | Requests retrying the save                         |
| onNextLevel      | function | -       | Requests advancing to the next level               |
| onReturnToStatus | function | -       | Requests returning to Status                       |

### Save states

| State       | Behaviour                                            |
| ----------- | ---------------------------------------------------- |
| IDLE        | Save has not started; navigation is blocked          |
| SAVING      | Save is in progress; navigation is blocked           |
| SAVED       | Server confirmation is required before progression   |
| SAVE_FAILED | Displays save failure and permitted recovery actions |

SAVED must only be supplied after reliable server confirmation.

The component checks the returned progress before
enabling progression.

Confirmed saved metrics take precedence over local
attempt metrics.

After SAVE_FAILED, leaving requires confirmation
that the unconfirmed result may be lost.

Retry Save must only be enabled when E06 determines
that resubmission is permitted.

### Example

```jsx
<SuccessScreen
  key={attemptId}
  levelId={levelId}
  result={levelResult}
  saveStatus={saveStatus}
  progress={progress}
  canRetrySave={canRetrySave}
  onRetrySave={handleRetrySave}
  onNextLevel={handleNextLevel}
  onReturnToStatus={handleReturnToStatus}
/>
```

The key is a suggested React integration practice
for isolating local UI state between attempts.

No next-level action is offered for level 5.

## FailureScreen

Location:
`client/src/components/results/FailureScreen.jsx`

Displays the failure reason and recovery actions.

### Props

| Prop             | Type     | Description                  |
| ---------------- | -------- | ---------------------------- |
| levelId          | number   | Failed level                 |
| reason           | string   | Failure reason code          |
| onRetry          | function | Requests a new attempt       |
| onReturnToStatus | function | Requests returning to Status |

### Supported failure reasons

| Reason               | Level |
| -------------------- | ----- |
| PIRATES_ESCAPED      | 1     |
| SHIP_FLOODED         | 2     |
| SHIP_CRITICAL_DAMAGE | 2     |
| SHIP_DESTROYED       | 3     |
| PLAYER_DETECTED      | 4     |

Unknown reasons use a generic failure message.

Level 5 failure codes remain subject to E05/E07 coordination.

### Example

```jsx
<FailureScreen
  levelId={levelId}
  reason={failureReason}
  onRetry={handleRetry}
  onReturnToStatus={handleReturnToStatus}
/>
```

Failure must not initiate a completion request.

A retry must reset the current attempt using its
original initialData.

Technical loading and saving errors are not
gameplay failure events.

## VictoryScreen

Location:
`client/src/components/results/VictoryScreen.jsx`

Displays final achievements, saved metrics,
treasure artwork and a Return to Map action.

### Props

| Prop             | Type     | Description                      |
| ---------------- | -------- | -------------------------------- |
| progress         | object   | Server-confirmed GameProgressDTO |
| onReturnToStatus | function | Requests returning to Status     |

### Completion requirements

- gameCompleted must be true.
- currentLevel must be 5.
- completedLevels must contain all five levels in order.
- levelResults must contain one result for each level.

The component does not render the victory screen
when these confirmation requirements are not met.

E06 must still validate the authenticated account
and the origin of the progress data.

### Example

```jsx
<VictoryScreen progress={progress} onReturnToStatus={handleReturnToStatus} />
```

### Final metrics

| Display                  | Source                              |
| ------------------------ | ----------------------------------- |
| Levels Completed         | completedLevels                     |
| Chase Score              | Level 1 saved metrics.score         |
| Ship Integrity (Level 3) | Level 3 saved metrics.shipIntegrity |

The final ship integrity is not taken from shipState.

shipState retains the value saved after level 2
for the initial state of level 3.

Missing or invalid final metric values are displayed
as Unavailable rather than fabricated values.

### Achievements

- All 5 Levels Completed
- Map Fragment Recovered
- Treasure Discovered

Achievements are derived from confirmed completion
and saved result metrics.

They are presentation indicators, not a separate
persistent achievement system.

### Ending-flow coordination

The current E04 implementation displays the victory
summary directly without an intermediate final letter.

The team decision to remove the final letter was
reported during E04 development.

Integration Contracts v2.0.0, sections 8 and 13,
and Game Design v4.0 still include the final letter.

## PerformanceSummary

Location:
`client/src/components/results/PerformanceSummary.jsx`

Reusable presentation of mission result metrics.

### Props

| Prop    | Type   | Description                    |
| ------- | ------ | ------------------------------ |
| levelId | number | Level configuration identifier |
| metrics | object | Result metrics                 |

### Supported metrics

| Level | Fields                               |
| ----- | ------------------------------------ |
| 1     | score, stones                        |
| 2     | shipIntegrity, waterLevel, shipReady |
| 3     | shipIntegrity                        |
| 4     | mapCollected                         |
| 5     | objectiveCompleted                   |

The component supports numeric values, percentages
and boolean status values.

Missing values are not replaced with invented zeros.

Valid percentage values can be displayed using
progress bars.

The component is a presentation layer and does not
replace server-side validation.

## ResultLayout

Location:
`client/src/components/results/ResultLayout.jsx`

Internal reusable layout for success and failure screens.

Provides shared panel presentation, headings,
mission information, result metrics, messages
and action buttons.

Supports custom content and action overrides.

E06 should normally consume SuccessScreen and
FailureScreen rather than constructing result
screens directly from ResultLayout.

## E06 integration responsibilities

1. Verify authentication and server-confirmed progress.
2. Load only the currently available level.
3. Register listeners and track levelId and attemptId.
4. Show instructions before starting each attempt.
5. Enable Start only when the active attempt is READY.
6. Handle LEVEL_COMPLETED once per attempt.
7. Extract only the permitted completion fields.
8. Maintain at most one active completion request.
9. Pass save status and confirmed progress to SuccessScreen.
10. Enable progression only after server confirmation.
11. Handle LEVEL_FAILED without saving partial progress.
12. Retry failed attempts using original initialData.
13. Reconcile uncertain saves through GET /api/game/progress.
14. Clear stale results and listeners between attempts.
15. Prevent results from a previous account being reused.
16. Clean up the game lifecycle when leaving a level.
17. Show VictoryScreen only after confirmed game completion.

## Save recovery

For uncertain completion responses, E06 must reconcile
progress before resubmitting the original result.

This includes network errors, timeouts and relevant
already-completed responses.

Do not blindly retry validation or authorization errors.

Do not restart a successfully completed attempt
merely because its save response was lost.

E06 must manage authentication, request cancellation
or stale-response protection, and retry eligibility.

The components must not be treated as authorization
or persistence enforcement mechanisms.

## Level 5 completion

After a successful local result:

- Maintain the save flow until completion is confirmed.
- Do not expose a next-level action.
- Use the server-confirmed GameProgressDTO for victory.
- Do not allow replay of completed levels.

The current UI displays the treasure and final
summary directly, subject to the documented
ending-flow coordination requirement.

## Development previews

Start Vite:

```bash
npm --prefix client run dev
```

Mission instructions:

http://localhost:5173/previews/e04-preview.html

Result screens:

http://localhost:5173/previews/e04-results-preview.html

These previews use illustrative development data.

They are not production game routes and must not
bypass authentication or progress validation.

Do not add preview entry points to the production
application or expose development fixtures as
an alternative production flow.

## Assets

E04 assets are located under:

- client/public/assets/ui/mission/
- client/public/assets/ui/results/
- client/public/assets/ui/victory/

The screens also consume shared UI artwork,
Button backgrounds and Panel frames.

See docs/assets/ASSET_LICENSES.md for provenance
and licensing status.

## Verification

Verified locally after syncing with
development baseline f077ea0:

| Verification                 | Result     |
| ---------------------------- | ---------- |
| E04 unit and component tests | 171 passed |
| Full client test suite       | 489 passed |
| Client test files            | 36 passed  |
| SuccessScreen tests          | 38 passed  |
| ESLint                       | Passed     |
| Client production build      | Passed     |

The verification includes the App Shell,
routing and HUD changes merged into dev.

E04 remains a presentation-layer implementation.

Run focused tests:

```bash
npm --prefix client test -- src/components/mission/ src/components/results/
```

Run full client verification:

```bash
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

These results do not establish completed E06
integration or end-to-end gameplay verification.

## Pending coordination

- Update official ending-flow requirements.
- Verify asset provenance and redistribution permissions.
- Resolve potential duplicate shared artwork.
- Confirm mission-specific control instructions
  with the corresponding gameplay implementations.
- Verify desktop screen layouts within the real GameScreen.
- Complete E06 integration and end-to-end testing.
- Complete pull request review and approval.
- Review and approve the result and victory panel
  aspect-ratio overrides used by E04.
  The current visual design is intentionally preserved
  pending team coordination.
