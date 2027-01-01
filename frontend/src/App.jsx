import AppLayout from "./components/AppHeader";
import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { AuthProvider } from "./AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import StartInterview from "./pages/StartInterview";
import Interview from "./pages/Interview";
import SessionSummary from "./pages/SessionSummary";

const Showcase = import.meta.env.DEV
  ? lazy(() => import("./pages/Showcase"))
  : null;
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {import.meta.env.DEV && (
            <Route
              path="/dev/ui"
              element={
                <Suspense>
                  <Showcase />
                </Suspense>
              }
            />
          )}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            element={
              <ProtectedRoute>
                <Outlet />
              </ProtectedRoute>
            }
          >
            <Route element={<AppLayout />}>
              <Route path="/history" element={<Dashboard historyOnly />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/start" element={<StartInterview />} />

              <Route path="/sessions/:id" element={<SessionSummary />} />
            </Route>
            <Route path="/interview/:id" element={<Interview />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
