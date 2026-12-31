import { useEffect, useRef } from "react";
import styles from "./ModalOverlay.module.css";

export default function ModalOverlay({
  children,
  ariaLabel
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.overlay}
      aria-label={ariaLabel}
      onCancel={(event) => event.preventDefault()}
    >
      {children}
    </dialog>
  );
}