import { Link, useParams } from "react-router-dom";
import type { Chat } from "../state/chatStore";

interface SidebarProps {
  chats: Chat[];
  onNewChat: () => void;
}

export default function Sidebar({ chats, onNewChat }: SidebarProps) {
  const { chatId } = useParams<{ chatId: string }>();

  // Sort chats by updatedAt descending (most recent first)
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
    <aside className="w-72 shrink-0 h-full border-r border-white/5 bg-slate-950/90 backdrop-blur supports-[backdrop-filter]:backdrop-blur-md flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-6 border-b border-white/5">
        <button
          onClick={onNewChat}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-emerald-400/60 hover:text-emerald-100"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
              clipRule="evenodd"
            />
          </svg>
          New chat
        </button>
      </div>

      {/* Chat List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {sortedChats.length === 0 ? (
          <div className="text-slate-500 text-sm text-center py-4">
            No chats yet
          </div>
        ) : (
          <ul className="space-y-2">
            {sortedChats.map((chat) => (
              <li key={chat.id}>
                <Link
                  to={`/chat/${chat.id}`}
                  className={`group block rounded-xl border px-4 py-3 transition ${
                    chatId === chat.id
                      ? "border-emerald-400/50 bg-slate-900 text-slate-100 shadow-inner"
                      : "border-white/5 bg-transparent text-slate-400 hover:border-white/20 hover:bg-slate-900/60 hover:text-slate-100"
                  }`}
                >
                  <div className="truncate text-sm font-medium">
                    {chat.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {formatTime(chat.updatedAt)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>

    </aside>
  );
}
