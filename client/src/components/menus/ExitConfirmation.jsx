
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
        <Panel
          variant="about"
          className={styles.panel}
          contentClassName={styles.content}
        >
          {/* Dialog title */}

          <h2 className={styles.title}>
            {title}
          </h2>

          {/* Warning icon and ornaments */}

          <div
            className={styles.warningRow}
            aria-hidden="true"
          >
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

          {/* Shared action buttons */}

          <div className={styles.actions}>
            <Button
              variant="parchment"
              size="medium"
              onClick={onCancel}
              disabled={busy}
            >
              {cancelLabel}
            </Button>

            <Button
              variant="burgundy"
              size="medium"
              onClick={onConfirm}
              disabled={busy}
            >
              {confirmLabel}
            </Button>
          </div>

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
    </ModalOverlay>
  );
}
