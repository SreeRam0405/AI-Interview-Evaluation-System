
import { ThemeToggle } from "./ThemeToggle";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";

export default function AppHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="border-b border-app-border bg-app-surface text-app-text">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link
          to="/dashboard"
          className="text-lg font-bold text-app-primary-text"
        >
          AI Interview Evaluator
        </Link>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="text-sm text-app-subtext">
            {user?.full_name}
          </span>

          {/* Theme selection controls */}
          <ThemeToggle />

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-app-md border border-app-border-strong px-3 py-1.5 text-sm font-medium text-app-text transition-colors hover:bg-app-hover"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
