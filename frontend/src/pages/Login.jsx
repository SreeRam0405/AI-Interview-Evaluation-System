
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";
import { ThemeToggle } from "../components/ThemeToggle";

const inputClass =
  "w-full rounded-app-md border border-app-border-strong bg-app-surface-secondary px-3 py-2 text-app-text outline-none transition-colors focus:border-app-primary focus:ring-2 focus:ring-app-primary/30";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-app-bg text-app-text">

      {/* Theme selection */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link
          to="/"
          className="text-lg font-bold text-app-primary-text"
        >
          AI Interview Evaluator
        </Link>

        <ThemeToggle />
      </header>

      {/* Login form */}
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md space-y-5 rounded-app-xl border border-app-border bg-app-surface p-6 shadow-app-lg sm:p-8"
        >
          <div>
            <h1 className="text-2xl font-bold text-app-text">
              Welcome back
            </h1>

            <p className="mt-1 text-sm text-app-subtext">
              Log in to continue your interview practice.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-app-md bg-app-danger-soft p-3 text-sm text-app-danger"
            >
              {error}
            </p>
          )}

          {/* Email */}
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Email
            </label>

            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Password
            </label>

            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-app-md bg-app-primary py-2.5 font-semibold text-app-on-primary transition-colors hover:bg-app-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Logging in..." : "Log in"}
          </button>

          <p className="text-center text-sm text-app-subtext">
            New here?{" "}
            <Link
              to="/register"
              className="font-medium text-app-primary-text hover:underline"
            >
              Create an account
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
