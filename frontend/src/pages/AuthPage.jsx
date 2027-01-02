import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useAuth } from "../auth-context";
import { Input, PasswordInput, Button, Alert } from "../components/ui";
import { ThemeToggle } from "../components/ThemeToggle";
import Brand from "../components/Brand";
import Signal from "../components/Signal";
import "../styles/auth.css";

function Strength({ value }) {
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((re) =>
    re.test(value),
  ).length;
  const level = !value
    ? 0
    : value.length < 8
      ? 1
      : Math.min(
          4,
          1 +
            Number(value.length >= 12) +
            Number(value.length >= 16) +
            Number(variety >= 3),
        );
  return (
    <div className="strength" role="status">
      <div aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} data-active={level >= i} />
        ))}
      </div>
      {
        [
          "Use at least 8 characters.",
          "Too short · Use at least 8 characters.",
          "Weak · Try a longer passphrase.",
          "Moderate",
          "Strong",
        ][level]
      }
    </div>
  );
}

export default function AuthPage({ register }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const heading = register ? "Create your account" : "Welcome back";
  useEffect(() => {
    document.title = heading + " · AI Interview Evaluator";
  }, [heading]);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = values.get("email").trim();
    const name = values.get("name")?.trim();
    const issues = {};
    if (register && name.length < 2)
      issues.name = "Enter at least two characters.";
    if (!email || !form.elements.email.validity.valid)
      issues.email = "Enter a valid email address.";
    if (!password) issues.password = "Enter your password.";
    else if (register && password.length < 8)
      issues.password = "Use at least 8 characters.";
    if (register && values.get("confirm") !== password)
      issues.confirm = "Passwords do not match.";
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      form.elements[first].focus();
      return;
    }
    setBusy(true);
    try {
      if (register) await auth.register(name, email, password);
      else await auth.login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setErrors({ form: error.message });
      setBusy(false);
    }
  }
  return (
    <main className={register ? "auth" : "auth sign-in"}>
      <div className="stage auth-art">
        <Brand />
        <Signal />
        <div className="auth-copy">
          <p>
            Find your
            <br />
            <em>interview rhythm.</em>
          </p>
          <span>Practice at your own pace. Review every answer.</span>
        </div>
      </div>
      <div className="auth-side">
        <header>
          <Brand />
          <ThemeToggle />
        </header>
        <form
          onSubmit={submit}
          className="app-fade-in"
          noValidate
          onChange={(e) =>
            setErrors({ ...errors, [e.target.name]: null, form: null })
          }
        >
          <div className="mb-2">
            <h1>{heading}</h1>
            <p className="text-app-subtext mt-2">
              {register
                ? "Start practicing for your next interview."
                : "Log in to continue your interview practice."}
            </p>
          </div>
          {errors.form && <Alert>{errors.form}</Alert>}
          {register && (
            <Input
              label="Full name"
              icon={UserRound}
              name="name"
              placeholder="Your full name"
              maxLength={100}
              autoComplete="name"
              required
              error={errors.name}
            />
          )}
          <Input
            label="Email"
            icon={Mail}
            name="email"
            placeholder="you@example.com"
            type="email"
            autoComplete="email"
            required
            error={errors.email}
          />
          <PasswordInput
            icon={LockKeyhole}
            name="password"
            placeholder={
              register ? "At least 8 characters" : "Enter your password"
            }
            autoComplete={register ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            maxLength={register ? 128 : undefined}
            error={errors.password}
            hint={register ? <Strength value={password} /> : null}
          />
          {register && (
            <PasswordInput
              icon={LockKeyhole}
              label="Confirm password"
              name="confirm"
              placeholder="Repeat your password"
              autoComplete="new-password"
              required
              maxLength={128}
              error={errors.confirm}
            />
          )}
          <Button size="lg" className="mt-1" type="submit" loading={busy}>
            {register ? "Create account" : "Log in"}
            {!busy && <ArrowRight size={18} />}
          </Button>
          <p className="text-center text-app-subtext">
            {register ? "Already have an account?" : "New here?"}{" "}
            <Link
              className="font-semibold text-app-primary-text hover:underline"
              to={register ? "/login" : "/register"}
            >
              {register ? "Log in" : "Create an account"}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
