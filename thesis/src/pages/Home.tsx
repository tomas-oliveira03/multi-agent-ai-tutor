import { Link } from "react-router-dom";
import { isAuthenticated } from "../lib/auth";

export default function Home() {
  const authenticated = isAuthenticated();

  return (
    <div className="app-shell h-dvh w-full overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col px-4 py-4 sm:px-6 sm:py-6 md:px-8 lg:px-12 lg:py-8 2xl:px-14">
        <header className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300 to-teal-400 flex items-center justify-center text-slate-900 font-bold">
              T
            </div>
            <div>
              <p className="font-display text-lg font-bold brand-text">TutorApp</p>
              <p className="text-xs text-slate-500">Professional Learning Workspace</p>
            </div>
          </div>
          <div className="ml-4 flex shrink-0 items-center gap-3">
            {!authenticated && (
              <Link
                to="/login"
                className="ghost-button rounded-xl px-5 py-3 text-sm font-medium leading-none"
              >
                Sign In
              </Link>
            )}
            <Link
              to={authenticated ? "/chats" : "/register"}
              className="accent-button rounded-xl px-5 py-3 text-sm font-medium leading-none"
            >
              {authenticated ? "Open Workspace" : "Create Account"}
            </Link>
          </div>
        </header>

        <main className="relative grid flex-1 items-center gap-6 py-6 sm:gap-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,520px)] lg:gap-10">
          <div>
            <p className="mb-5 text-sm uppercase tracking-[0.2em] text-cyan-200/90">
              Built For High-Performance Study Sessions
            </p>
            <h1 className="font-display max-w-4xl text-5xl font-bold leading-[1.04] text-slate-100 sm:text-6xl lg:text-7xl">
              Learn faster with an interface that feels
              <span className="brand-text"> modern, clean, and precise.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">
              Get instant explanations, keep your context between questions, and work in a focused environment that looks as sharp as the work you do in it.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to={authenticated ? "/chats" : "/login"}
                className="accent-button inline-flex items-center gap-3 rounded-xl px-8 py-4 text-base leading-none"
              >
                {authenticated ? "Enter Workspace" : "Sign In to Continue"}
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
              {!authenticated && (
                <Link
                  to="/register"
                  className="ghost-button rounded-xl px-6 py-4 text-sm font-medium leading-none"
                >
                  Zero setup, instant tutoring
                </Link>
              )}
            </div>
            <div className="mt-12 flex flex-wrap gap-7 text-sm text-slate-400">
              <div>
                <p className="font-display text-3xl text-cyan-200">24/7</p>
                <p>Always-on support</p>
              </div>
              <div>
                <p className="font-display text-3xl text-teal-200">&lt;2s</p>
                <p>Fast responses</p>
              </div>
              <div>
                <p className="font-display text-3xl text-sky-200">Focused</p>
                <p>Low-distraction UI</p>
              </div>
            </div>
          </div>

          <aside className="w-full px-1 sm:px-2 lg:px-4">
            <div className="mx-auto grid w-full max-w-[520px] gap-4">
              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Why It Feels Better</p>
                <h3 className="mt-3 font-display text-2xl text-slate-100">A workspace, not just another chat box.</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  Built for long study sessions with structure, clarity, and consistent context.
                </p>
              </div>

              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-cyan-300" />
                    <p className="text-sm text-slate-300">Smart context across every follow-up question</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-teal-300" />
                    <p className="text-sm text-slate-300">Clean visual hierarchy for faster scanning</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-sky-300" />
                    <p className="text-sm text-slate-300">Reliable performance even during heavy usage</p>
                  </div>
                </div>
              </div>

              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <p className="font-display text-3xl text-cyan-200">Trusted Workflow</p>
                <p className="mt-2 text-sm text-slate-400">
                  Start with one question, iterate quickly, and keep every insight organized in one place.
                </p>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
