"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import styles from "./AppDialogProvider.module.css";

const AppDialogContext = createContext(null);

export function useAppDialog() {
  const context = useContext(AppDialogContext);
  if (!context) {
    throw new Error("useAppDialog must be used inside AppDialogProvider");
  }
  return context;
}

export default function AppDialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState("");
  const inputRef = useRef(null);
  const resolverRef = useRef(null);

  const closeDialog = useCallback((result = null) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
    setValue("");
  }, []);

  const prompt = useCallback((options = {}) => {
    if (resolverRef.current) {
      resolverRef.current(null);
    }
    setValue("");
    setDialog({
      title: options.title || "Enter a value",
      description: options.description || "",
      placeholder: options.placeholder || "",
      confirmLabel: options.confirmLabel || "Continue",
    });
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleConfirm = useCallback(() => {
    const enteredValue = value.trim();
    if (!enteredValue) {
      inputRef.current?.focus();
      return;
    }
    closeDialog(enteredValue);
  }, [value, closeDialog]);

  useEffect(() => {
    if (dialog) inputRef.current?.focus();
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeDialog(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [dialog, closeDialog]);

  return (
    <AppDialogContext.Provider value={{ prompt }}>
      {children}
      {dialog && (
        <div
          className={styles.overlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog(null);
          }}
        >
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ke-app-dialog-title"
            aria-describedby="ke-app-dialog-description"
          >
            <h2 id="ke-app-dialog-title">{dialog.title}</h2>
            {dialog.description && (
              <p id="ke-app-dialog-description">{dialog.description}</p>
            )}
            <input
              ref={inputRef}
              type="url"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={dialog.placeholder}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleConfirm();
                }
              }}
            />
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.cancel}
                onClick={() => closeDialog(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirm}
                onClick={handleConfirm}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </AppDialogContext.Provider>
  );
}
