import ChaseDirectionArrow from "./ChaseDirectionArrow.jsx";
import { METRIC_TYPES } from "../../game/config/hudConfig.js";

const HUD_ASSET_PATH =
    `${import.meta.env.BASE_URL}assets/ui/hud/`;

if (typeof Image !== "undefined") {
    ["hud-icon-heart.png", "hud-icon-heart-empty.png"].forEach((name) => {
        new Image().src = `${HUD_ASSET_PATH}${name}`;
    });
}

const COMPASS_DIRECTIONS = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW"
];

function formatNumber(value) {
    return new Intl.NumberFormat("en-US", {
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

/**
 * Reusable decorative HUD icon.
 */
function MetricIcon({
    icon,
    className = "hud-metric__icon"
}) {
    if (!icon) {
        return null;
    }

    return (
        <img
            className={className}
            src={`${HUD_ASSET_PATH}${icon}`}
            alt=""
            aria-hidden="true"
            draggable={false}
        />
    );
}

/**
 * Shared graphical progress bar.
 *
 * Converts the actual metric value into a
 * presentation percentage without changing
 * the original gameplay value.
 */
function MetricProgress({
    label,
    value,
    min,
    max,
    unit
}) {
    const percentage =
        ((value - min) / (max - min)) * 100;

    return (
        <>
            <span className="hud-metric__value">
                {formatNumber(value)}
                {unit ?? ""}
            </span>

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
        </>
    );
}

/**
 * Shared boolean status indicator.
 */
function MetricStatus({ value }) {
    return (
        <span
            className="hud-metric__value hud-status"
            data-active={value}
        >
            <MetricIcon
                icon={
                    value
                        ? "hud-icon-check.png"
                        : "hud-icon-cross.png"
                }
                className="hud-status__icon"
            />

            <span>
                {value ? "Yes" : "No"}
            </span>
        </span>
    );
}

/**
 * Render the value according to its
 * configured metric type.
 */
function MetricValue({
    definition,
    value,
    showChaseArrow = false,
    chaseTarget = "pirates"
}) {
    const {
        type,
        label,
        min,
        max,
        unit
    } = definition;

    // Missing values must not be displayed as zero.
    if (value === undefined) {
        return (
            <span
                className="hud-metric__value hud-metric__missing"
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

        case METRIC_TYPES.PROGRESS:
            return (
                <MetricProgress
                    label={label}
                    value={value}
                    min={min}
                    max={max}
                    unit={unit}
                />
            );

        case METRIC_TYPES.TEXT:
            if (definition.symbols) {
                return (
                    <span className="hud-symbols" role="img" aria-label={value}>
                        {[...value].map((symbol, index) => (
                            <MetricIcon
                                key={index}
                                icon={definition.symbols[symbol]}
                                className="hud-symbols__icon"
                            />
                        ))}
                    </span>
                );
            }

            return (
                <span className="hud-metric__value hud-metric__value--text">
                    {value}
                </span>
            );

        case METRIC_TYPES.STATUS:
            return (
                <MetricStatus value={value} />
            );

        case METRIC_TYPES.TIMER:
            return (
                <span className="hud-metric__value">
                    {formatTimer(value)}
                </span>
            );

        case METRIC_TYPES.COMPASS:
            if (showChaseArrow) {
                return (
                    <ChaseDirectionArrow
                        heading={value}
                        target={chaseTarget}
                    />
                );
            }

            // The Level 3 compass is a navigation arrow, not a raw angle readout.
            // Keep the numeric compass contract and the legacy rendering for other metrics.
            if (definition.metricId === "compassHeading") {
                return (
                    <svg
                        viewBox="0 0 44 44"
                        width="38"
                        height="38"
                        role="img"
                        aria-label="Direction to the destination"
                        style={{ display: "block", maxWidth: "100%" }}
                    >
                        <circle cx="22" cy="22" r="20" fill="#143d43" stroke="#c8a663" strokeWidth="1.5" />
                        <g transform={`rotate(${value} 22 22)`}>
                            <path d="M22 4 L32 34 L22 28 L12 34 Z" fill="#f8d58b" stroke="#76542c" strokeWidth="1.2" />
                            <path d="M22 4 L22 28 L12 34 Z" fill="#b98949" />
                        </g>
                    </svg>
                );
            }
            return (
                <span className="hud-metric__value hud-metric__value--text">
                    {formatCompass(value)} {value}°
                </span>
            );

        default:
            return null;
    }
}

/**
 * Configuration-driven metric display.
 *
 * Shared by all game levels.
 */
export function MetricDisplay({
    definition,
    value,
    showChaseArrow = false,
    chaseTarget = "pirates"
}) {
    return (
        <div
            className={
                `hud-metric${
                    definition.icon && definition.metricId !== "compassHeading"
                        ? ""
                        : " hud-metric--no-icon"
                }`
            }
            data-metric={definition.metricId}
        >
            {definition.metricId !== "compassHeading" && <MetricIcon icon={definition.icon} />}

            <div className="hud-metric__info">
                <span className="hud-metric__label">
                    {definition.label}
                </span>

                <MetricValue
                    definition={definition}
                    value={value}
                    showChaseArrow={showChaseArrow}
                    chaseTarget={chaseTarget}
                />
            </div>
        </div>
    );
}
