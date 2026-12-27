import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../hooks/useAuth.js";

import { AuthGuard } from "../components/auth/AuthGuard.jsx";
import { AuthSessionNotice } from "../components/auth/AuthSessionNotice.jsx";

import { ProgressProvider } from "../context/ProgressProvider.jsx";

export function GuestOnlyRoute({ authForm = false }) {
  const { status, isAuthenticated, user } = useAuth();

  if (isAuthenticated) {
    const destination =
      user?.tutorialCompleted === true ? "/status" : "/onboarding";

    return <Navigate to={destination} replace />;
  }

  if (status === "anonymous" || authForm) {
    return <Outlet />;
  }

  return <AuthSessionNotice />;
}

export function ProtectedRoute() {
  return (
    <AuthGuard unauthenticated={<Navigate to="/" replace />}>
      <ProgressProvider>
        <Outlet />
      </ProgressProvider>
    </AuthGuard>
  );
}

export function TutorialCompletedRoute() {
  const { user } = useAuth();

  if (user?.tutorialCompleted !== true) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

// The introduction is shown only until it has been completed once.
export function TutorialPendingRoute() {
  const { user } = useAuth();

  if (user?.tutorialCompleted === true) {
    return <Navigate to="/status" replace />;
  }

  return <Outlet />;
}
