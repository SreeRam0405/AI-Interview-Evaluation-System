
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";
import { ThemeToggle } from "../components/ThemeToggle";

const inputClass =
  "w-full rounded-app-md border border-app-border-strong bg-app-surface-secondary px-3 py-2 text-app-text outline-none transition-colors focus:border-app-primary focus:ring-2 focus:ring-app-primary/30";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      await register(fullName, email, password);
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

      {/* Registration form */}
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md space-y-5 rounded-app-xl border border-app-border bg-app-surface p-6 shadow-app-lg sm:p-8"
        >
          <div>
            <h1 className="text-2xl font-bold text-app-text">
              Create your account
            </h1>

            <p className="mt-1 text-sm text-app-subtext">
              Practice interviews and track your progress.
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

          {/* Full name */}
          <div>
            <label
              htmlFor="register-name"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Full name
            </label>

            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="register-email"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Email
            </label>

            <input
              id="register-email"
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
              htmlFor="register-password"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Password
            </label>

            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Confirm password */}
          <div>
            <label
              htmlFor="register-confirm"
              className="mb-1 block text-sm font-medium text-app-text"
            >
              Confirm password
            </label>

            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-app-md bg-app-primary py-2.5 font-semibold text-app-on-primary transition-colors hover:bg-app-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Sign up"}
          </button>

          <p className="text-center text-sm text-app-subtext">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-medium text-app-primary-text hover:underline"
            >
              Log in
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
