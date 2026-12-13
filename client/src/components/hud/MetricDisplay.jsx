
import { METRIC_TYPES } from "../../game/config/hudConfig.js";

const COMPASS_DIRECTIONS = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW"
];

function formatNumber(value) {
    return new Intl.NumberFormat("en", {
        maximumFractionDigits: 2
    }).format(value);
}

function formatTimer(remainingMs) {
    const totalSeconds = Math.ceil(
        remainingMs / 1000
    );

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return (
        `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`
    );
}

function formatCompass(value) {
    const index = Math.round(value / 45) % 8;

    return COMPASS_DIRECTIONS[index];
}

function MetricValue({ definition, value }) {
    const { type, label, min, max, unit } =
        definition;

    // Missing values must not be displayed as zero.
    if (value === undefined) {
        return (
            <span
                className="hud-metric__missing"
                aria-label="Value unavailable"
            >
                —
            </span>
        );
    }

    switch (type) {
        case METRIC_TYPES.COUNTER:
            return (
                <span className="hud-metric__value">
                    {formatNumber(value)}
                    {unit ? ` ${unit}` : ""}
                </span>
            );

        case METRIC_TYPES.PROGRESS: {
            // Presentation conversion only.
            const percentage =
                ((value - min) / (max - min)) * 100;

            return (
                <div className="hud-progress">
                    <div
                        className="hud-progress__track"
                        role="progressbar"
                        aria-label={label}
                        aria-valuemin={min}
                        aria-valuemax={max}
                        aria-valuenow={value}
                    >
                        <div
                            className="hud-progress__fill"
                            style={{
                                width: `${percentage}%`
                            }}
                        />
                    </div>

                    <span className="hud-metric__value">
                        {formatNumber(value)}
                        {unit ?? ""}
                    </span>
                </div>
            );
        }

        case METRIC_TYPES.TEXT:
            return (
                <span className="hud-metric__value">
                    {value}
                </span>
            );

        case METRIC_TYPES.STATUS:
            return (
                <span
                    className="hud-status"
                    data-active={value}
                >
                    <span aria-hidden="true">
                        {value ? "✓" : "✕"}
                    </span>

                    <span>
                        {value ? "Yes" : "No"}
                    </span>
                </span>
            );

        case METRIC_TYPES.TIMER:
            return (
                <span className="hud-metric__value">
                    {formatTimer(value)}
                </span>
            );

        case METRIC_TYPES.COMPASS:
            return (
                <div className="hud-compass">
                    <span
                        className="hud-compass__needle"
                        style={{
                            transform: `rotate(${value}deg)`
                        }}
                        aria-hidden="true"
                    >
                        ↑
                    </span>

                    <span className="hud-metric__value">
                        {formatCompass(value)} {value}°
                    </span>
                </div>
            );

        default:
            return null;
    }
}

/**
 * Render any supported metric definition.
 */
export function MetricDisplay({
    definition,
    value
}) {
    return (
        <div className="hud-metric">
            <span className="hud-metric__label">
                {definition.label}
            </span>

            <MetricValue
                definition={definition}
                value={value}
            />
        </div>
    );
}
