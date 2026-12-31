import { useContext } from "react";
import { ProgressContext } from "../context/ProgressContext.js";

export function useProgress() {
    const context = useContext(ProgressContext);

    if (!context) {
        throw new Error("useProgress requires ProgressProvider");
    }

    return context;
}