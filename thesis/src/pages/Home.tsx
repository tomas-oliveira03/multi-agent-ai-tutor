import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="h-screen w-screen flex items-center justify-center bg-slate-950">
      <div className="text-center max-w-2xl px-8">
        <div className="h-32 w-32 mx-auto mb-8 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center glow-effect">
          <span className="text-7xl">🎓</span>
        </div>
        
        <h1 className="text-5xl font-bold text-white mb-4">
          Welcome to{" "}
          <span className="gradient-text">TutorApp</span>
        </h1>
        
        <p className="text-xl text-slate-400 mb-12 leading-relaxed">
          Your AI-powered learning companion. Start chatting to get help with your studies,
          ask questions, and explore new topics.
        </p>
        
        <Link
          to="/chats"
          className="inline-flex items-center gap-3 px-10 py-5 bg-gradient-to-r from-cyan-500 to-violet-500 text-white text-lg rounded-xl font-semibold shadow-lg hover:shadow-cyan-500/25 hover:scale-105 active:scale-95 transition-all"
        >
          <svg
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          Go to Chats
        </Link>
      </div>
    </div>
  );
}
