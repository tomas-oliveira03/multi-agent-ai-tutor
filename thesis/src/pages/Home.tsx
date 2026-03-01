import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="app-shell min-h-screen w-screen">
      <div className="mx-auto grid min-h-screen w-full max-w-[1400px] grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-10">
        <section className="soft-panel flex min-h-[58vh] flex-col justify-center rounded-3xl px-8 py-10 sm:px-10 lg:col-span-8 lg:min-h-0 lg:px-14">
          <div className="mb-8 inline-flex w-fit items-center gap-3 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100">
            <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse" />
            AI Study Assistant
          </div>

          <h1 className="font-display max-w-3xl text-4xl font-bold leading-tight text-slate-100 sm:text-5xl lg:text-6xl">
            The learning workspace that feels
            <span className="brand-text"> built for serious work.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
            TutorApp helps you turn confusion into momentum with contextual answers,
            fast iterations, and an interface designed for deep focus.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              to="/chats"
              className="accent-button inline-flex items-center gap-3 rounded-xl px-7 py-4 text-base"
            >
              Open Workspace
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </Link>

            <div className="ghost-button rounded-xl px-5 py-3 text-sm font-medium">
              Trusted by students and mentors
            </div>
          </div>
        </section>

        <aside className="grid gap-4 lg:col-span-4 lg:grid-rows-3">
          <div className="soft-panel rounded-3xl p-6 lg:p-7">
            <p className="text-3xl font-display font-bold text-cyan-200">24/7</p>
            <p className="mt-2 text-sm text-slate-400">Always-on tutoring support with instant context retention.</p>
          </div>
          <div className="soft-panel rounded-3xl p-6 lg:p-7">
            <p className="text-3xl font-display font-bold text-teal-200">Instant</p>
            <p className="mt-2 text-sm text-slate-400">Fast responses that keep momentum while you study.</p>
          </div>
          <div className="soft-panel rounded-3xl p-6 lg:p-7">
            <p className="text-3xl font-display font-bold text-sky-200">Focused</p>
            <p className="mt-2 text-sm text-slate-400">A clean workspace built to reduce noise and drive clarity.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
