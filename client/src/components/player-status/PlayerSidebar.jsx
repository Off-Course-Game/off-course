import { useState } from "react";
import "./PlayerSidebar.css";
import Button from "../ui/Button.jsx";
import { AUTH_RULES } from "../../config/authConfig.js";
import { STAGES } from "./stageData.js";

function PlayerSidebar({
  characterName = "Marina",
  levelStatuses = {},
  onStageSelect,
  onSaveCharacterName,
  onOpenInstructions,
  onOpenSettings,
  onLogout,
  selectedStage,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(characterName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const completedCount = STAGES.filter(
    (stage) => levelStatuses[stage.id] === "completed",
  ).length;

  const isGameCompleted = completedCount === STAGES.length;

  const firstAvailableStage = STAGES.find(
    (stage) => levelStatuses[stage.id] === "available",
  );

  let currentWorldName = "Progress Unavailable";

  if (isGameCompleted) {
    currentWorldName = "Journey Complete";
  } else if (firstAvailableStage) {
    currentWorldName = firstAvailableStage.name;
  }

  async function handleSaveName() {
    if (isSaving) return;

    const newName = nameDraft.trim();
    if (!newName || [...newName].length > AUTH_RULES.characterNameMax) {
      setError(
        `Name must contain 1–${AUTH_RULES.characterNameMax} characters.`,
      );
      return;
    }

    setIsSaving(true);
    setError("");

    try {
      const result = await onSaveCharacterName?.(newName);

      if (!result?.success) {
        setError(result?.message || "Could not save name.");
        return;
      }

      setIsEditing(false);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <img
        className="asset logo"
        src="/assets/ui/off-course-logo.png"
        alt="Off Course"
      />

      <img
        className="asset pirate"
        src="/assets/ui/player-status/pirat.png"
        alt={`Player character ${characterName}`}
      />

      <section className="profile-panel" aria-label="Player profile">
        <div className="profile-identity">
          <div className="profile-field-label">PLAYER NAME</div>
          {isEditing ? (
            <input
              className="profile-name-input"
              aria-label="Character name"
              value={nameDraft}
              disabled={isSaving}
              autoFocus
              onChange={(event) => {
                const value = event.target.value;

                if ([...value].length <= AUTH_RULES.characterNameMax) {
                  setNameDraft(value);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.repeat) {
                  event.preventDefault();
                  handleSaveName();
                }
                if (event.key === "Escape") {
                  setNameDraft(characterName);
                  setIsEditing(false);
                  setError("");
                }
              }}
            />
          ) : (
            <div className="profile-character-name">{characterName}</div>
          )}

          <Button
            variant="parchment"
            size="medium"
            className="profile-edit-button"
            loading={isSaving}
            onClick={() => {
              if (isEditing) {
                handleSaveName();
              } else {
                setNameDraft(characterName);
                setIsEditing(true);
                setError("");
              }
            }}
          >
            {isSaving ? "SAVING..." : isEditing ? "SAVE" : "EDIT PROFILE"}
          </Button>
        </div>

        {error && (
          <p className="profile-error" role="alert">
            {error}
          </p>
        )}

        <div className="current-world-group">
          <div className="current-world-label">Current World</div>

          <div className="current-world-name">{currentWorldName}</div>
        </div>

        <div className="journey-meta">
          <span>Levels Completed:</span>
          <span>
            {completedCount} of {STAGES.length}
          </span>{" "}
        </div>
      </section>

      <section className="journey-panel" aria-label="Journey progress">
        <div className="journey-icons">
          {STAGES.map(({ id: stageId, name }) => {
            const status = levelStatuses[stageId] || "locked";
            const isCurrent = stageId === firstAvailableStage?.id;
            return (
              <button
                key={stageId}
                className={`journey-node is-${status} ${
                  isCurrent ? "is-current" : ""
                } ${selectedStage === stageId ? "is-selected" : ""}`}
                aria-pressed={selectedStage === stageId}
                type="button"
                disabled={status !== "available"}
                data-sidebar-stage={stageId}
                aria-label={`Stage ${stageId}: ${name}, ${status}`}
                onClick={() => onStageSelect?.(stageId)}
              >
                <img
                  src={`/assets/ui/player-status/stage ${stageId} icon.png`}
                  alt=""
                />
              </button>
            );
          })}
        </div>
      </section>

      <div className="sidebar-divider profile-divider" aria-hidden="true" />

      <nav className="sidebar-actions" aria-label="Player actions">
        <Button
          variant="parchment"
          size="medium"
          className="sidebar-action instructions"
          onClick={onOpenInstructions}
        >
          GAME INSTRUCTIONS
        </Button>

        <Button
          variant="teal"
          size="medium"
          className="sidebar-action settings"
          onClick={onOpenSettings}
        >
          SETTINGS
        </Button>

        <Button
          variant="burgundy"
          size="medium"
          className="sidebar-action logout"
          onClick={onLogout}
        >
          LOG OUT
        </Button>
      </nav>

      <div className="sidebar-divider actions-divider" aria-hidden="true" />
    </>
  );
}

export default PlayerSidebar;
