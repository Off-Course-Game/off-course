# D04 — Client Authentication

## Overview

Implements the client-side registration, login, logout and session management flow in accordance with the project integration contracts.

## Implemented Features

- Registration with username, email, character name and password.
- Login using username or email.
- Client-side validation and password confirmation.
- Reusable authentication forms and fields.
- Authentication context and session state management.
- Session restoration and periodic verification.
- Cross-tab authentication synchronization.
- Protected content through AuthGuard.
- Logout and session error recovery.
- Duplicate submission prevention.
- CSRF header handling and cookie-based authentication.
- API timeout and error handling.

## Integration Components

| Component | Responsibility |
|---|---|
| AuthProvider | Authentication state and session lifecycle |
| useAuth | Authentication state and public actions |
| LoginPage | Login screen |
| RegisterPage | Registration screen |
| AuthForm | Shared authentication form |
| AuthField | Reusable input field |
| AuthGuard | Protected content |
| LogoutButton | Logout action |
| AuthSessionNotice | Session feedback and recovery |
| apiClient | HTTP communication |
| authService | Authentication API |
| authStore | Authentication state machine |

## Integration Example

```jsx
const api = createApiClient();
const authService = createAuthService(api);

<AuthProvider service={authService}>
  <App />
</AuthProvider>
```

The application router is responsible for navigation through the page callbacks:

- onAuthenticated
- onHome
- onLogin
- onRegister

Protected API requests should use requestProtected.

## Backend Endpoints

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me

## Design

The authentication screens reuse the shared Button and Panel components, Cinzel font, global design variables and nautical UI assets.

Cinzel is distributed with its SIL Open Font License 1.1.

## Validation

- 36 authentication logic tests.
- 30 React component and provider tests.
- 306 passing client tests in the previously verified full test run.
- ESLint and production build passed.
- Manual authentication integration against the real Express server and MongoDB was reported successful.

## Integration Notes

- D02 and D03 backend implementations are required.
- Application routing remains the responsibility of E02.
- Temporary demonstration files are excluded from production code.
- Full application-level integration must be verified after routing is connected.