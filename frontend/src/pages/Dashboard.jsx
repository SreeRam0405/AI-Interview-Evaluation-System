import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <span className="text-lg font-bold text-indigo-600">AI Interview Evaluator</span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{user.full_name}</span>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900">
          Hi {user.full_name.split(" ")[0]}, ready to practice?
        </h1>
        <p className="mt-2 text-slate-500">Your interview sessions and scores will appear here.</p>

        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400">
          Start Interview (coming in Phase 4)
        </div>
      </main>
    </div>
  );
}