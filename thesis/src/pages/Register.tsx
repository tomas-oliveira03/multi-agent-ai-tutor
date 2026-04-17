import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAuthenticated } from "../lib/auth";

const API_BASE_URL = "http://localhost:3001";

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isAuthenticated()) {
    return <Navigate to="/chats" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password || !confirmPassword || !dateOfBirth || isSubmitting) return;
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          name: name.trim(),
          dateOfBirth,
        }),
      });

      if (response.status === 201) {
        navigate("/login", { replace: true });
        return;
      }

      if (response.status === 409) {
        setErrorMessage("An account with this email already exists.");
        return;
      }

      setErrorMessage("Unable to register with the provided data.");
    } catch {
      setErrorMessage("Connection error. Please verify the server is running.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-shell h-dvh w-full overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto flex min-h-full w-full max-w-[1600px] items-start justify-center md:items-center">
        <div className="soft-panel w-full max-w-xl rounded-3xl p-7 sm:p-10">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200/90">Create Account</p>
            <h1 className="font-display mt-3 text-4xl font-bold text-slate-100 sm:text-5xl">
              Join
              <span className="brand-text"> TutorApp</span>
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-400">
              Create your account to start structured study sessions with your AI tutor.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Name</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Jane Doe"
                  autoComplete="name"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Email</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Password</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Confirm Password</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Date of Birth</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  required
                  className="w-full bg-transparent text-sm text-slate-100 outline-none"
                />
              </div>
            </label>

            {errorMessage && (
              <p className="rounded-xl border border-rose-300/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="accent-button inline-flex w-full items-center justify-center rounded-xl px-5 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-cyan-200 hover:text-cyan-100">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
