import { Link, useParams } from "react-router-dom";
import type { Chat } from "../state/chatStore";

interface SidebarProps {
  chats: Chat[];
  onNewChat: () => void;
}

export default function Sidebar({ chats, onNewChat }: SidebarProps) {
  const { chatId } = useParams<{ chatId: string }>();

  const sortedChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  const formatTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <aside className="w-72 shrink-0 h-full bg-slate-900/50 backdrop-blur-xl border-r border-white/5 flex flex-col overflow-hidden">
      {/* Logo/Brand */}
      <div className="px-5 py-5 border-b border-white/5">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg">
            <svg
              className="h-5 w-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
          </div>
          <span className="text-lg font-bold gradient-text">TutorApp</span>
        </div>

        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:shadow-cyan-500/25 hover:scale-[1.02] active:scale-[0.98]"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          New Chat
        </button>
      </div>

      {/* Chat List */}
      <nav className="flex-1 overflow-y-auto p-3">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
          Recent Chats
        </div>

        {sortedChats.length === 0 ? (
          <div className="text-slate-500 text-sm text-center py-8 px-4">
            <div className="text-3xl mb-2">💭</div>
            No conversations yet
          </div>
        ) : (
          <ul className="space-y-1">
            {sortedChats.map((chat) => (
              <li key={chat.id}>
                <Link
                  to={`/chat/${chat.id}`}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-3 transition-all duration-200 ${
                    chatId === chat.id
                      ? "bg-gradient-to-r from-cyan-500/20 to-violet-500/20 border border-cyan-500/30"
                      : "hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <div
                    className={`flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center text-sm ${
                      chatId === chat.id
                        ? "bg-gradient-to-br from-cyan-400 to-violet-500 text-white"
                        : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                    }`}
                  >
                    💬
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`truncate text-sm font-medium ${
                        chatId === chat.id
                          ? "text-white"
                          : "text-slate-300 group-hover:text-white"
                      }`}
                    >
                      {chat.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {formatTime(chat.updatedAt)}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-white/5">
        <div className="flex items-center gap-3 px-2">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-white text-xs font-bold">
            U
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-200 truncate">
              User
            </div>
            <div className="text-xs text-slate-500">Free Plan</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
