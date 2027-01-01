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
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link to="/dashboard" className="text-lg font-bold text-indigo-600">
          AI Interview Evaluator
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-600">{user?.full_name}</span>
          <button
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}