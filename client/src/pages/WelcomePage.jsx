import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';

import './WelcomePage.css';

const ASSET_PATH = '/assets/welcome';
const UI_ICON_PATH = '/assets/ui/icons';

function WelcomePage() {
    const navigate = useNavigate();
    const [isAboutOpen, setIsAboutOpen] = useState(false);
    const aboutDialogRef = useRef(null);

    useEffect(() => {
        const dialog = aboutDialogRef.current;

        if (!dialog) return;

        if (isAboutOpen && !dialog.open) {
            dialog.showModal();
        }

        if (!isAboutOpen && dialog.open) {
            dialog.close();
        }
    }, [isAboutOpen]);

    function closeAbout() {
        const dialog = aboutDialogRef.current;

        if (dialog?.open) {
            dialog.close();
        } else {
            setIsAboutOpen(false);
        }
    }

    return (
        <section
            className="welcome-screen"
            aria-labelledby="welcome-title"
        >
            <div className="welcome-composition">

                <h1
                    id="welcome-title"
                    className="welcome-visually-hidden"
                >
                    OFF COURSE
                </h1>

                {/* Game Logo */}
                <img
                    className="welcome-logo"
                    src={`${ASSET_PATH}/logo-off-course.webp`}
                    alt="OFF COURSE"
                    fetchPriority="high"
                />

                {/* Game Slogan */}
                <img
                    className="welcome-banner"
                    src={`${ASSET_PATH}/slogan-banner.webp`}
                    alt="A Journey Beyond the Known Seas."
                />

                {/* Nautical Divider */}
                <img
                    className="welcome-divider"
                    src={`${ASSET_PATH}/nautical-divider.webp`}
                    alt=""
                    aria-hidden="true"
                />

                {/* Main Navigation Panel */}
                <Panel
                    variant="nautical"
                    className="welcome-panel"
                    contentClassName="welcome-panel-content"
                    role="navigation"
                    aria-label="Main menu"
                >

                    <div className="welcome-actions">

                        {/* Registration */}
                        <Button
                            variant="parchment"
                            size="medium"
                            className="welcome-action-button"
                            icon={
                                <img
                                    src={`${UI_ICON_PATH}/icon-register-teal.png`}
                                    alt=""
                                    aria-hidden="true"
                                />
                            }
                            onClick={() => navigate('/register')}
                        >
                            Create Account
                        </Button>

                        {/* Login */}
                        <Button
                            variant="teal"
                            size="medium"
                            className="welcome-action-button"
                            icon={
                                <img
                                    src={`${UI_ICON_PATH}/icon-login-gold.png`}
                                    alt=""
                                    aria-hidden="true"
                                />
                            }
                            onClick={() => navigate('/login')}
                        >
                            Sign In
                        </Button>

                    </div>

                    {/* About */}
                    <Button
                        variant="teal"
                        size="medium"
                        className="welcome-action-button welcome-about-button"
                        icon={
                            <img
                                src={`${UI_ICON_PATH}/icon-info-gold.png`}
                                alt=""
                                aria-hidden="true"
                            />
                        }
                        aria-haspopup="dialog"
                        aria-expanded={isAboutOpen}
                        aria-controls="welcome-about-dialog"
                        onClick={() => setIsAboutOpen(true)}
                    >
                        About the Game
                    </Button>

                </Panel>

            </div>
            <dialog
                id="welcome-about-dialog"
                ref={aboutDialogRef}
                className="welcome-dialog"
                aria-labelledby="about-game-title"
                aria-describedby="about-game-description"
                onClose={() => setIsAboutOpen(false)}
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        closeAbout();
                    }
                }}
            >
                <Panel
                    variant="about"
                    className="welcome-about-panel"
                    contentClassName="welcome-about-content"
                >
                    <h2 id="about-game-title">
                        About the Game
                    </h2>

                    <p id="about-game-description">
                        Off Course is a story-driven pirate adventure.
                        Follow the mystery surrounding your father's death
                        and set out to find the treasure he hid.
                        Your journey combines chases, navigation, puzzles,
                        stealth, ship repairs and skill challenges.
                    </p>

                    <Button
                        variant="teal"
                        size="small"
                        onClick={closeAbout}
                    >
                        Back
                    </Button>
                </Panel>
            </dialog>
        </section>
    );
}

export default WelcomePage;
