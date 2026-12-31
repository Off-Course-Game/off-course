import { useEffect, useId, useState } from "react";

import Button from "../ui/Button.jsx";
import Panel from "../ui/Panel.jsx";
import ModalOverlay from "./ModalOverlay.jsx";

import { useAuth } from "../../hooks/useAuth.js";

import {
  DEFAULT_GAME_SETTINGS,
  getGameSettings,
  setGameSettings,
} from "../../game/config/gameSettings.js";

import styles from "./SettingsDialog.module.css";

const ICONS = "/assets/ui/icons";

function getAudioState(settings) {
  return {
    musicVolume:
      settings.musicVolume > 0
        ? settings.musicVolume
        : DEFAULT_GAME_SETTINGS.musicVolume,

    effectsVolume:
      settings.effectsVolume > 0
        ? settings.effectsVolume
        : DEFAULT_GAME_SETTINGS.effectsVolume,

    muteMusic:
      settings.muteAll || settings.muteMusic || settings.musicVolume === 0,

    muteEffects:
      settings.muteAll || settings.muteEffects || settings.effectsVolume === 0,
  };
}

function SectionHeading({ id, icon, children }) {
  return (
    <h3 id={id} className={styles.sectionHeading}>
      <img
        className={styles.sectionIcon}
        src={`${ICONS}/settings-icon-${icon}.png`}
        alt=""
      />
      <span>{children}</span>
      <span className={styles.headingRule} aria-hidden="true" />
    </h3>
  );
}

function VolumeControl({
  id,
  label,
  volume,
  muted,
  onVolumeChange,
  onMuteToggle,
  disabled,
}) {
  return (
    <div className={styles.audioControl}>
      <div className={styles.sliderMain}>
        <div className={styles.sliderLabel}>
          <label htmlFor={id}>{label}</label>
          <span className={styles.volumeValue}>{volume}%</span>
        </div>
        <input
          id={id}
          className={styles.volumeSlider}
          type="range"
          min="0"
          max="100"
          value={volume}
          style={{ "--volume-percent": `${volume}%` }}
          onChange={(event) => onVolumeChange(Number(event.target.value))}
          disabled={disabled}
        />
      </div>
      <button
        type="button"
        className={styles.audioToggle}
        aria-label={`Mute ${label.toLowerCase()}`}
        aria-pressed={muted}
        title={
          muted
            ? `Unmute ${label.toLowerCase()}`
            : `Mute ${label.toLowerCase()}`
        }
        disabled={disabled}
        onClick={onMuteToggle}
      >
        <img
          src={`${ICONS}/settings-icon-speaker-${muted ? "muted" : "on"}-gold.png`}
          alt=""
        />
      </button>
    </div>
  );
}

export default function SettingsDialog({
  children,
  onClose,
  busy = false,
  gameController,
  fullscreenTarget,
}) {
  const { user, requestProtected, checkAuth } = useAuth();
  const id = useId();

  const [characterName, setCharacterName] = useState(user?.characterName ?? "");

  const [initialAudioSettings] = useState(getGameSettings);

  const [audioSettings, setAudioSettings] = useState(() => ({
    ...initialAudioSettings,
  }));

  const [initialFullscreen] = useState(() =>
    Boolean(document.fullscreenElement),
  );

  const [isFullscreen, setIsFullscreen] = useState(() =>
    Boolean(document.fullscreenElement),
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Native fullscreenchange also fires when the user exits via Escape.
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (gameController) {
      gameController.applySettings(getGameSettings());
    }
  }, [gameController]);

  function updateAudioSettings(update) {
    setNotice("");

    setAudioSettings((previous) => {
      const current = getAudioState(previous);

      const patch = typeof update === "function" ? update(current) : update;

      const next = {
        ...current,
        ...patch,
      };

      return {
        ...next,
        muteAll: next.muteMusic && next.muteEffects,
      };
    });
  }

  function changeVolume(volumeKey, muteKey, volume) {
    if (volume === 0) {
      updateAudioSettings({ [muteKey]: true });
      return;
    }
    updateAudioSettings({ [volumeKey]: volume, [muteKey]: false });
  }

  function toggleMute(muteKey) {
    updateAudioSettings((current) => ({
      [muteKey]: !current[muteKey],
    }));
  }

  function toggleMuteAll() {
    updateAudioSettings((current) => {
      const nextMute = !(current.muteMusic && current.muteEffects);

      return {
        muteMusic: nextMute,
        muteEffects: nextMute,
      };
    });
  }

  const audio = getAudioState(audioSettings);
  const allMuted = audio.muteMusic && audio.muteEffects;

  async function saveProfile(event) {
    event.preventDefault();

    if (saving || busy) return;

    setError("");
    setNotice("");

    const normalizedName = characterName.trim();

    const nameChanged = normalizedName !== (user?.characterName ?? "");

    const originalAudio = getAudioState(initialAudioSettings);
    const nextAudio = getAudioState(audioSettings);

    const audioChanged =
      originalAudio.musicVolume !== nextAudio.musicVolume ||
      originalAudio.effectsVolume !== nextAudio.effectsVolume ||
      originalAudio.muteMusic !== nextAudio.muteMusic ||
      originalAudio.muteEffects !== nextAudio.muteEffects;

    const fullscreenChanged =
      Boolean(document.fullscreenElement) !== initialFullscreen;

    if (!nameChanged && !audioChanged && !fullscreenChanged) {
      setNotice("No changes to save.");
      return;
    }

    if (nameChanged) {
      const length = [...normalizedName].length;

      if (length < 1 || length > 40) {
        setError("Character name must contain 1-40 characters.");
        return;
      }
    }

    setSaving(true);

    try {
      if (nameChanged) {
        await requestProtected("/users/me", {
          method: "PATCH",
          body: { characterName: normalizedName },
        });

        await checkAuth();
      }

      if (audioChanged) {
        const updated = setGameSettings({
          ...nextAudio,
          muteAll: nextAudio.muteMusic && nextAudio.muteEffects,
        });

        if (gameController) {
          gameController.applySettings(updated);
        }
      }
    } catch (err) {
      setError(
        err.code === "VALIDATION_ERROR"
          ? "Invalid character name."
          : "Could not save settings. Please try again.",
      );

      return;
    } finally {
      setSaving(false);
    }

    onClose();
  }

  async function toggleFullscreen() {
    setError("");

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = fullscreenTarget ?? document.documentElement;
        await target.requestFullscreen();
      }
    } catch {
      setError("Fullscreen is not available in this browser.");
    }
  }

  return (
    <ModalOverlay ariaLabel="Game settings">
      <Panel
        variant="about"
        className={styles.settingsPanel}
        contentClassName={styles.settingsContent}
      >
        {/* The title is rendered separately from the shared panel artwork. */}
        <h2 className={styles.dialogTitle}>Settings</h2>

        <button
          type="button"
          aria-label="Close settings"
          className={styles.closeButton}
          onClick={onClose}
          disabled={busy || saving}
        />

        <div className={styles.columns}>
          <div className={styles.leftColumn}>
            <section
              className={styles.displaySection}
              aria-labelledby={`${id}-display`}
            >
              <SectionHeading id={`${id}-display`} icon="display-gold">
                Display
              </SectionHeading>
              <Button
                variant="teal"
                size="small"
                className={styles.fullscreenButton}
                icon={
                  <img
                    src={`${ICONS}/settings-icon-${isFullscreen ? "exit-fullscreen" : "fullscreen"}-gold.png`}
                    alt=""
                  />
                }
                onClick={toggleFullscreen}
                disabled={busy}
              >
                {isFullscreen ? "Exit Full Screen" : "Full Screen"}
              </Button>
            </section>

            <section
              className={styles.audioSection}
              aria-labelledby={`${id}-audio`}
            >
              <SectionHeading id={`${id}-audio`} icon="audio-header-gold">
                Audio
              </SectionHeading>

              <VolumeControl
                id={`${id}-music-volume`}
                label="Background Music"
                volume={audio.muteMusic ? 0 : audio.musicVolume}
                muted={audio.muteMusic}
                onVolumeChange={(volume) =>
                  changeVolume("musicVolume", "muteMusic", volume)
                }
                onMuteToggle={() => toggleMute("muteMusic")}
                disabled={busy}
              />

              <VolumeControl
                id={`${id}-effects-volume`}
                label="Sound Effects"
                volume={audio.muteEffects ? 0 : audio.effectsVolume}
                muted={audio.muteEffects}
                onVolumeChange={(volume) =>
                  changeVolume("effectsVolume", "muteEffects", volume)
                }
                onMuteToggle={() => toggleMute("muteEffects")}
                disabled={busy}
              />

              <Button
                variant="teal"
                size="small"
                className={styles.muteAllButton}
                onClick={toggleMuteAll}
                aria-pressed={allMuted}
                disabled={busy}
              >
                {allMuted ? "Unmute All" : "Mute All"}
              </Button>
            </section>
          </div>

          <div className={styles.columnDivider} aria-hidden="true" />

          <section
            className={styles.profileSection}
            aria-labelledby={`${id}-profile`}
          >
            <SectionHeading id={`${id}-profile`} icon="profile-captain-gold">
              Player Profile
            </SectionHeading>

            <form
              id={`${id}-profile-form`}
              className={styles.profileForm}
              onSubmit={saveProfile}
            >
              <div className={styles.field}>
                <label htmlFor={`${id}-character-name`}>Character Name</label>
                <input
                  id={`${id}-character-name`}
                  className={styles.characterInput}
                  type="text"
                  value={characterName}
                  maxLength={40}
                  onChange={(event) => setCharacterName(event.target.value)}
                  disabled={saving || busy}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor={`${id}-username`}>Username</label>
                <div className={styles.lockedField}>
                  <input
                    id={`${id}-username`}
                    className={styles.usernameInput}
                    type="text"
                    value={user?.username ?? ""}
                    disabled
                  />
                  <img src={`${ICONS}/settings-icon-lock-dark.png`} alt="" />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor={`${id}-email`}>Email Address</label>
                {/* Keep the existing API contract: email editing is not implemented yet. */}
                <div className={styles.lockedField}>
                  <input
                    id={`${id}-email`}
                    className={styles.emailInput}
                    type="email"
                    value={user?.email ?? ""}
                    disabled
                  />
                  <img src={`${ICONS}/settings-icon-lock-dark.png`} alt="" />
                </div>
              </div>
            </form>
          </section>
        </div>

        <footer className={styles.footer}>
          <Button
            type="submit"
            form={`${id}-profile-form`}
            variant="parchment"
            size="medium"
            className={styles.saveButton}
            icon={
              <span className={styles.saveIconGroup}>
                <img src={`${ICONS}/settings-icon-save-dark.png`} alt="" />
                <span className={styles.saveIconDivider} aria-hidden="true" />
              </span>
            }
            loading={saving}
            disabled={saving || busy}
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>

          <div className={styles.feedback}>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : notice ? (
              <p className={styles.notice} role="status">
                {notice}
              </p>
            ) : null}
          </div>
          {children}
        </footer>
      </Panel>
    </ModalOverlay>
  );
}
