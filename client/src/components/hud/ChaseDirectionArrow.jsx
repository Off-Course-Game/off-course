import { useId } from "react";
import styles from "./ChaseDirectionArrow.module.css";

// The same compass convention as the shared HUD contract:
// 0 = north, 90 = east; angles increase clockwise.
const TICKS = Array.from({ length: 36 }, (_, index) => {
    const angle = index * 10 * (Math.PI / 180);
    const major = index % 3 === 0;
    const fromRadius = 43;
    const toRadius = major ? 49 : 46;

    return {
        x1: 80 + Math.sin(angle) * fromRadius,
        y1: 80 - Math.cos(angle) * fromRadius,
        x2: 80 + Math.sin(angle) * toRadius,
        y2: 80 - Math.cos(angle) * toRadius,
        major
    };
});

const RIVETS = Array.from({ length: 16 }, (_, index) => {
    const angle = index * (Math.PI / 8);
    return {
        x: 80 + Math.sin(angle) * 60,
        y: 80 - Math.cos(angle) * 60
    };
});

export function ChaseDirectionArrow({ heading, target = "pirates" }) {
    const uniqueId = useId().replace(/:/g, "");
    const gold = `${uniqueId}-gold`;
    const face = `${uniqueId}-face`;
    const needle = `${uniqueId}-needle`;
    const tail = `${uniqueId}-tail`;
    const hub = `${uniqueId}-hub`;
    const shadow = `${uniqueId}-shadow`;

    const validHeading =
        typeof heading === "number" &&
        Number.isFinite(heading) &&
        heading >= 0 &&
        heading < 360;

    const targetLabel = target === "map"
        ? "To Map"
        : target === "pirates"
            ? "To Pirates"
            : null;

    if (!validHeading) {
        return (
            <span
                className={styles.unavailable}
                role="status"
                aria-label="Chase direction unavailable"
            >
                —
            </span>
        );
    }

    return (
        <span className={styles.root}>
            <svg
                className={styles.compass}
                viewBox="0 0 160 160"
                role="img"
                aria-label={`Chase direction: ${heading} degrees`}
                data-testid="chase-direction-arrow"
            >
                <defs>
                    <linearGradient id={gold} x1="10%" y1="10%" x2="90%" y2="88%">
                        <stop offset="0%" stopColor="#fff0b2" />
                        <stop offset="19%" stopColor="#ebc574" />
                        <stop offset="52%" stopColor="#bb7d2a" />
                        <stop offset="72%" stopColor="#edb95b" />
                        <stop offset="100%" stopColor="#583414" />
                    </linearGradient>
                    <radialGradient id={face}>
                        <stop offset="0%" stopColor="#134f51" />
                        <stop offset="62%" stopColor="#0a373a" />
                        <stop offset="89%" stopColor="#0b2e2e" />
                        <stop offset="100%" stopColor="#010e12" />
                    </radialGradient>
                    <linearGradient id={needle} x1="0%" y1="15%" x2="100%" y2="80%">
                        <stop offset="0%" stopColor="#fff1ba" />
                        <stop offset="28%" stopColor="#f4ce79" />
                        <stop offset="52%" stopColor="#d3983f" />
                        <stop offset="82%" stopColor="#91501c" />
                        <stop offset="100%" stopColor="#f1c773" />
                    </linearGradient>
                    <linearGradient id={tail} x1="5%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#f5bd69" />
                        <stop offset="38%" stopColor="#9d531e" />
                        <stop offset="65%" stopColor="#552d18" />
                        <stop offset="100%" stopColor="#d2a153" />
                    </linearGradient>
                    <radialGradient id={hub}>
                        <stop offset="0%" stopColor="#fff9d1" />
                        <stop offset="32%" stopColor="#dfb96b" />
                        <stop offset="72%" stopColor="#aa6826" />
                        <stop offset="100%" stopColor="#482a12" />
                    </radialGradient>
                    <filter id={shadow} x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur in="SourceAlpha" stdDeviation="2.1" />
                        <feOffset dx="1" dy="3" result="offset" />
                        <feComponentTransfer>
                            <feFuncA type="linear" slope="0.8" />
                        </feComponentTransfer>
                        <feMerge>
                            <feMergeNode />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>

                <g filter={`url(#${shadow})`}>
                    <circle cx="80" cy="80" r="65" fill="#1f140c" stroke={`url(#${gold})`} strokeWidth="8" />
                    <circle cx="80" cy="80" r="65" fill="none" stroke="#ffdf92" strokeWidth="1.1" />
                    <circle cx="80" cy="80" r="59.5" fill={`url(#${gold})`} stroke="#663b1b" strokeWidth="2.5" />
                    <circle cx="80" cy="80" r="54.2" fill={`url(#${face})`} stroke="#311c10" strokeWidth="2.3" />
                    <circle cx="80" cy="80" r="49.3" fill="none" stroke="#d6a756" strokeWidth="1.5" />
                    <circle cx="80" cy="80" r="41.4" fill="none" stroke="#ba8548" strokeWidth="0.7" opacity="0.6" />
                    {TICKS.map((tick, index) => (
                        <line
                            key={index}
                            x1={tick.x1}
                            y1={tick.y1}
                            x2={tick.x2}
                            y2={tick.y2}
                            stroke={tick.major ? "#e4bf73" : "#a97e43"}
                            strokeWidth={tick.major ? 1.6 : 0.7}
                            opacity={tick.major ? 0.9 : 0.7}
                        />
                    ))}
                    {RIVETS.map((rivet, index) => (
                        <g key={index}>
                            <circle cx={rivet.x} cy={rivet.y} r="2.2" fill="#6d3d18" stroke="#dfb36d" strokeWidth="0.7" />
                            <circle cx={rivet.x - 0.5} cy={rivet.y - 0.6} r="0.55" fill="#ffdf8a" />
                        </g>
                    ))}
                    <circle cx="80" cy="80" r="48" fill="none" stroke="#d8b16a" strokeWidth="0.7" opacity="0.23" strokeDasharray="3 2 1 9" />
                    <path d="M37 86q15-7 28 0t27-2t31-1" fill="none" stroke="#64a19d" opacity="0.1" strokeWidth="1.1" />
                </g>

                <g opacity="0.38" stroke="#d5a354" fill="none" strokeWidth="1">
                    <path d="M47 80L80 47L113 80L80 113Z" />
                    <path d="M80 39L85 75L121 80L85 85L80 122L75 85L39 80L75 75Z" />
                </g>

                <g
                    className={styles.needle}
                    style={{ transform: `rotate(${heading}deg)` }}
                    data-testid="chase-direction-needle"
                >
                    <g transform="translate(17.6 17.6) scale(0.78)" filter={`url(#${shadow})`}>
                        {/* Forward-pointing tip: antique red enamel */}
                        <path d="M80 16L91 77L80 83L69 77Z" fill="#b73c28" stroke="#f0c477" strokeWidth="2" />
                        <path d="M80 19L80 76L70.5 77.2Z" fill="#f18a62" opacity="0.85" />
                        <path d="M80 19L89.8 76.5L80 76Z" fill="#70251b" opacity="0.9" /><path d="M80 143L69 83L80 78L91 83Z" fill={`url(#${tail})`} stroke="#4c2c15" strokeWidth="1.6" />
                        <path d="M80 137L80 88L70.5 83.7Z" fill="#f6c278" opacity="0.45" />
                        <path d="M80 29L80 58" stroke="#fff4cf" strokeWidth="1.1" opacity="0.8" />
                        <path d="M75 63Q80 56 85 63M76 96Q80 103 84 96" fill="none" stroke="#552b16" strokeWidth="1.2" opacity="0.64" />
                        <circle cx="80" cy="80" r="10" fill={`url(#${hub})`} stroke="#3e2410" strokeWidth="2" />
                        <circle cx="80" cy="80" r="7.1" fill="none" stroke="#f8d88a" strokeWidth="1.4" />
                        <circle cx="78" cy="78" r="2.8" fill="#fff2bc" opacity="0.9" />
                    </g>
                </g>

                <g fill="#f0cc7d" stroke="#553519" strokeWidth="0.7" paintOrder="stroke" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="bold" fontSize="13">
                    <text x="80" y="13">N</text>
                    <text x="80" y="155">S</text>
                    <text x="146" y="85">E</text>
                    <text x="14" y="85">W</text>
                </g>
            </svg>
            {targetLabel && <span className={styles.target}>{targetLabel}</span>}
        </span>
    );
}

export default ChaseDirectionArrow;
