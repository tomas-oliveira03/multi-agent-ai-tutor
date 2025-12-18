import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import type { Chat } from "../state/chatStore";
import ConfirmDialog from "./ConfirmDialog";

interface SidebarProps {
  chats: Chat[];
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
}

export default function Sidebar({ chats, onNewChat, onDeleteChat }: SidebarProps) {
  const { chatId } = useParams<{ chatId: string }>();
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    chatId: string | null;
    chatTitle: string | null;
  }>({ isOpen: false, chatId: null, chatTitle: null });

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

  const handleDeleteClick = (chat: Chat, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteConfirm({
      isOpen: true,
      chatId: chat.id,
      chatTitle: chat.title,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirm.chatId) {
      onDeleteChat(deleteConfirm.chatId);
    }
    setDeleteConfirm({ isOpen: false, chatId: null, chatTitle: null });
  };

  const handleCancelDelete = () => {
    setDeleteConfirm({ isOpen: false, chatId: null, chatTitle: null });
  };

  return (
    <>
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
                <li key={chat.id} className="relative group">
                  <Link
                    to={`/chats/${chat.id}`}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 transition-all duration-200 ${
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
                    <div className="flex-1 min-w-0 pr-8">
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

                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDeleteClick(chat, e)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-all"
                    title="Delete chat"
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
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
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

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Delete Chat"
        message={`Are you sure you want to delete "${deleteConfirm.chatTitle}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        isDestructive
      />
    </>
  );
}
