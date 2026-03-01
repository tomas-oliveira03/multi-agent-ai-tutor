import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAuthenticated, setAuthSession } from "../lib/auth";

const API_BASE_URL = "http://localhost:3001";

interface LoginResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    dateOfBirth: string;
    createdAt: string;
    updatedAt: string;
  };
}

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isAuthenticated()) {
    return <Navigate to="/chats" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      if (response.status === 401) {
        setErrorMessage("Invalid credentials.");
        return;
      }

      if (!response.ok) {
        setErrorMessage("Unable to sign in right now. Please try again.");
        return;
      }

      const data: LoginResponse = await response.json();
      setAuthSession(data.token, data.user);
      navigate("/chats", { replace: true });
    } catch {
      setErrorMessage("Connection error. Please verify the server is running.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-shell min-h-dvh w-full px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-[1600px] items-center justify-center">
        <div className="soft-panel w-full max-w-xl rounded-3xl p-7 sm:p-10">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200/90">Welcome Back</p>
            <h1 className="font-display mt-3 text-4xl font-bold text-slate-100 sm:text-5xl">
              Sign in to
              <span className="brand-text"> TutorApp</span>
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-400">
              Continue your focused study sessions and pick up right where you left off.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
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
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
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
              {isSubmitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            New here?{" "}
            <Link to="/register" className="font-medium text-cyan-200 hover:text-cyan-100">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

