import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './WelcomePage.css'

const ASSET_PATH = '/assets/welcome'

function WelcomePage() {
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const aboutDialogRef = useRef(null)

  useEffect(() => {
    const dialog = aboutDialogRef.current

    if (isAboutOpen && dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [isAboutOpen])

  function closeAbout() {
    if (aboutDialogRef.current?.open) {
      aboutDialogRef.current.close()
    } else {
      setIsAboutOpen(false)
    }
  }

  return (
    <section className="welcome-screen" aria-labelledby="welcome-title">
      <div className="welcome-composition">
        <h1 id="welcome-title" className="welcome-visually-hidden">
          OFF COURSE
        </h1>

        <img
          className="welcome-logo"
          src={`${ASSET_PATH}/logo-off-course.webp`}
          alt="OFF COURSE"
          fetchPriority="high"
        />

        <img
          className="welcome-banner"
          src={`${ASSET_PATH}/slogan-banner.webp`}
          alt="A Journey Beyond the Known Seas."
        />

        <img
          className="welcome-divider"
          src={`${ASSET_PATH}/nautical-divider.webp`}
          alt=""
          aria-hidden="true"
        />

        <nav className="welcome-panel" aria-label="Main menu">
          <img
            className="welcome-panel-frame"
            src={`${ASSET_PATH}/panel-nautical.webp`}
            alt=""
            aria-hidden="true"
          />

          <div className="welcome-panel-content">
            <div className="welcome-actions">
              <Link
                className="welcome-button welcome-button--register"
                to="/register"
              >
                <img
                  className="welcome-button-frame"
                  src={`${ASSET_PATH}/button-parchment.webp`}
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="welcome-button-icon"
                  src={`${ASSET_PATH}/icon-register-teal.webp`}
                  alt=""
                  aria-hidden="true"
                />
                <span>Create Account</span>
              </Link>

              <Link
                className="welcome-button welcome-button--login"
                to="/login"
              >
                <img
                  className="welcome-button-frame"
                  src={`${ASSET_PATH}/button-teal.webp`}
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="welcome-button-icon"
                  src={`${ASSET_PATH}/icon-login-gold.webp`}
                  alt=""
                  aria-hidden="true"
                />
                <span>Sign In</span>
              </Link>
            </div>

            <button
              className="welcome-button welcome-button--about"
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isAboutOpen}
              onClick={() => setIsAboutOpen(true)}
            >
              <img
                className="welcome-button-frame"
                src={`${ASSET_PATH}/button-teal.webp`}
                alt=""
                aria-hidden="true"
              />
              <img
                className="welcome-button-icon"
                src={`${ASSET_PATH}/icon-info-gold.webp`}
                alt=""
                aria-hidden="true"
              />
              <span>About the Game</span>
            </button>
          </div>
        </nav>
      </div>

      <dialog
        ref={aboutDialogRef}
        className="welcome-dialog"
        aria-labelledby="about-game-title"
        onClose={() => setIsAboutOpen(false)}
        onClick={(event) => {
          if (event.target === aboutDialogRef.current) {
            closeAbout()
          }
        }}
      >
        <h2 id="about-game-title">About the Game</h2>
        <p>
          Off Course is a story-driven pirate adventure. Follow the mystery
          surrounding your father&apos;s death and set out to find the treasure
          he hid. Your journey combines chases, navigation, puzzles, stealth,
          ship repairs and skill challenges.
        </p>
        <button
          className="welcome-button welcome-button--dialog"
          type="button"
          onClick={closeAbout}
        >
          <span>Back</span>
        </button>
      </dialog>
    </section>
  )
}

export default WelcomePage
