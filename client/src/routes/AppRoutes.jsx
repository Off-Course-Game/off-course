import { Routes, Route, Navigate, useNavigate } from "react-router-dom";

import AppLayout from "../components/layout/AppLayout.jsx";

import WelcomePage from "../pages/WelcomePage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import PlaceholderPage from "../pages/PlaceholderPage.jsx";
import PlayerStatusPage from "../pages/PlayerStatusPage.jsx";
import GameplayPage from "../pages/GameplayPage.jsx";

import {
  GuestOnlyRoute,
  ProtectedRoute,
  TutorialCompletedRoute,
} from "./RouteGuards.jsx";

function RegisterRoute() {
  const navigate = useNavigate();

  return (
    <RegisterPage
      onLogin={() => navigate("/login")}
      onHome={() => navigate("/")}
    />
  );
}

function LoginRoute() {
  const navigate = useNavigate();

  return (
    <LoginPage
      onRegister={() => navigate("/register")}
      onHome={() => navigate("/")}
    />
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route element={<GuestOnlyRoute />}>
          <Route index element={<WelcomePage />} />
        </Route>

        <Route element={<GuestOnlyRoute authForm />}>
          <Route path="register" element={<RegisterRoute />} />

          <Route path="login" element={<LoginRoute />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          {/* Future feature: onboarding screen */}
          {/*
          <Route
            path="onboarding"
            element={<PlaceholderPage title="Onboarding" />}
          />
          */}

          <Route
            path="onboarding"
            element={<Navigate to="/status" replace />}
          />

          <Route element={<TutorialCompletedRoute />}>
            <Route path="status" element={<PlayerStatusPage />} />

            <Route
              path="gameplay"
              element={<PlaceholderPage title="Gameplay" />}
            />

            <Route path="gameplay/:levelId" element={<GameplayPage />} />

            <Route
              path="results"
              element={<PlaceholderPage title="Results" />}
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
