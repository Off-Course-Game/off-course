
import Button from "../ui/Button.jsx";
import Panel from "../ui/Panel.jsx";
import ModalOverlay from "./ModalOverlay.jsx";
import styles from "./PauseMenu.module.css";

const ASSET_PATH = `${import.meta.env.BASE_URL}assets/ui/`;

export default function PauseMenu({
  onResume,
  onRestart,
  onExit,
  busy = false
}) {
  return (
    <ModalOverlay ariaLabel="Game paused">
      <div className={styles.container}>

        <Panel
          variant="about"
          className={styles.panel}
          contentClassName={styles.content}
        >
          <h2 className={styles.title}>Paused</h2>

          <div className={styles.illustration}>

            <img
              src={`${ASSET_PATH}decorations/pause-treasure-map.png`}
              className={styles.map}
              alt=""
              draggable={false}
            />

            <img
              src={`${ASSET_PATH}decorations/pause-subtitle-banner.png`}
              className={styles.banner}
              alt="Take a breather, Captain"
              draggable={false}
            />

          </div>

          <div className={styles.actions}>

            <Button
              variant="parchment"
              className={styles.resumeButton}
              icon={
                <img
                  src={`${ASSET_PATH}icons/pause-icon-resume.png`}
                  className={styles.buttonIcon}
                  alt=""
                  draggable={false}
                />
              }
              onClick={onResume}
              disabled={busy}
            >
              Resume
            </Button>

            <Button
              variant="teal"
              className={styles.restartButton}
              icon={
                <img
                  src={`${ASSET_PATH}icons/pause-icon-restart.png`}
                  className={styles.buttonIcon}
                  alt=""
                  draggable={false}
                />
              }
              onClick={onRestart}
              disabled={busy}
            >
              Restart
            </Button>

            <Button
              variant="burgundy"
              className={styles.exitButton}
              icon={
                <img
                  src={`${ASSET_PATH}icons/pause-icon-home.png`}
                  className={styles.buttonIcon}
                  alt=""
                  draggable={false}
                />
              }
              onClick={onExit}
              disabled={busy}
            >
              Main Menu
            </Button>

          </div>

          {/* Close button - same as resume */}

          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close pause menu"
            onClick={onResume}
            disabled={busy}
          />
        </Panel>

        <img
          src={`${ASSET_PATH}characters/pirate-captain.png`}
          className={styles.captain}
          alt=""
          draggable={false}
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />

      </div>
    </ModalOverlay>
  );
}