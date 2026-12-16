import Button from "../ui/Button.jsx";
import Panel from "../ui/Panel.jsx";
import ModalOverlay from "./ModalOverlay.jsx";

import styles from "./ExitConfirmation.module.css";

const ASSET_PATH = `${import.meta.env.BASE_URL}assets/ui/`;

export default function ExitConfirmation({
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  busy = false
}) {
  return (
    <ModalOverlay ariaLabel={title}>
      <div className={styles.container}>

        <div className={styles.panelSlot}>
          <Panel
            variant="nautical"
            className={styles.panel}
            contentClassName={styles.content}
          >
            {/* Anchor decoration */}

            <img
              src={`${ASSET_PATH}decorations/exit-anchor-crest.png`}
              className={styles.anchor}
              alt=""
              draggable={false}
            />

            {/* Title */}

            <div className={styles.titlePlaque}>
              <h2 className={styles.title}>
                {title}
              </h2>
            </div>

            {/* Warning icon and ornaments */}

            <div className={styles.warningRow}>

              <img
                src={`${ASSET_PATH}decorations/exit-divider-left.png`}
                className={styles.divider}
                alt=""
                draggable={false}
              />

              <img
                src={`${ASSET_PATH}icons/exit-warning-icon.png`}
                className={styles.warningIcon}
                alt=""
                draggable={false}
              />

              <img
                src={`${ASSET_PATH}decorations/exit-divider-right.png`}
                className={styles.divider}
                alt=""
                draggable={false}
              />

            </div>

            {/* Confirmation message */}

            <p className={styles.message}>
              {message}
            </p>

            {/* Action buttons */}

            <div className={styles.actions}>

              <Button
                variant="teal"
                className={styles.cancelButton}
                onClick={onCancel}
                disabled={busy}
              >
                {cancelLabel}
              </Button>

              <Button
                variant="burgundy"
                className={styles.confirmButton}
                onClick={onConfirm}
                disabled={busy}
              >
                {confirmLabel}
              </Button>

            </div>

            {/* Bottom wave decoration */}

            <img
              src={`${ASSET_PATH}decorations/exit-waves.png`}
              className={styles.waves}
              alt=""
              draggable={false}
            />

            {/* Close button */}

            <button
              type="button"
              className={styles.closeButton}
              aria-label="Close confirmation"
              onClick={onCancel}
              disabled={busy}
            />

          </Panel>
        </div>
      </div>
    </ModalOverlay>
  );
}