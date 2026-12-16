import { Component } from 'react'

import styles from './ErrorBoundary.module.css'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)

    this.state = {
      hasError: false,
    }
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    }
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error(
        'Application rendering error:',
        error,
        errorInfo
      )
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className={styles.screen}>

          <img
            className={styles.logo}
            src="/assets/ui/off-course-logo.png"
            alt="OFF COURSE"
          />

          <img
            className={styles.ornament}
            src="/assets/ui/decorations/nautical-divider.png"
            alt=""
          />

          <section
            className={styles.panel}
            role="alert"
            aria-labelledby="application-error-title"
          >

            <span
              className={styles.warningIcon}
              aria-hidden="true"
            >
              ⚠
            </span>

            <h1
              id="application-error-title"
              className={styles.title}
            >
              Something Went Wrong
            </h1>

            <div className={styles.divider} />

            <p className={styles.description}>
              An unexpected application error occurred.
            </p>

            <p className={styles.warning}>
              Unsaved progress may be lost.
            </p>

            <button
              className={styles.homeButton}
              type="button"
              onClick={() => window.location.assign('/')}
            >
              Return to Home
            </button>

          </section>

        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary