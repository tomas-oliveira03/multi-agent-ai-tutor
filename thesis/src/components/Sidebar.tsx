import { Link, useLocation, useParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import type { Chat } from "../types/chat";
import ConfirmDialog from "./ConfirmDialog";

interface SidebarProps {
  chats: Chat[];
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
  userName: string;
  onLogout: () => void;
  onToggleSidebar: () => void;
}

export default function Sidebar({
  chats,
  onNewChat,
  onDeleteChat,
  userName,
  onLogout,
  onToggleSidebar,
}: SidebarProps) {
  const { chatId } = useParams<{ chatId: string }>();
  const location = useLocation();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    chatId: string | null;
    chatTitle: string | null;
  }>({ isOpen: false, chatId: null, chatTitle: null });
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const sortedChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  const userInitial = userName.trim().charAt(0).toUpperCase() || "U";
  const isUserMenuRoute =
    location.pathname === "/chats/statistics" ||
    location.pathname === "/chats/settings";

  const formatTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Agora mesmo";
    if (minutes < 60) return `há ${minutes} min`;
    if (hours < 24) return `há ${hours} h`;
    return `há ${days} d`;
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

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setIsUserMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <aside className="w-80 shrink-0 h-full soft-panel border-r border-white/10 flex flex-col overflow-hidden">
        <div className="px-5 py-6 border-b border-white/10">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300 to-teal-400 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <svg
                className="h-5 w-5 text-slate-900"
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
            <div>
              <div className="font-display text-lg font-bold brand-text">TutorApp</div>
              <div className="text-xs text-slate-400">Espaço profissional de aprendizagem</div>
            </div>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="ghost-button ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:text-slate-100"
              aria-label="Ocultar barra lateral"
              title="Ocultar barra lateral"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth="2" />
                <line x1="8" y1="4" x2="8" y2="20" strokeWidth="2" />
              </svg>
            </button>
          </div>

          <button
            onClick={onNewChat}
            className="accent-button w-full flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm hover:scale-[1.01] active:scale-[0.99]"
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
            Nova conversa
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.15em] px-3 py-2">
            Conversas recentes
          </div>

          {sortedChats.length === 0 ? (
            <div className="text-slate-500 text-sm text-center py-10 px-4">
              Ainda não existem conversas.
            </div>
          ) : (
            <ul className="space-y-1">
              {sortedChats.map((chat) => (
                <li key={chat.id} className="relative group">
                  <Link
                    to={`/chats/${chat.id}`}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 transition-all duration-200 ${
                      chatId === chat.id
                        ? "bg-cyan-400/15 border border-cyan-300/45 shadow-lg shadow-cyan-800/20"
                        : "hover:bg-slate-800/70 border border-transparent"
                    }`}
                  >
                    <div
                      className={`flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center text-sm ${
                        chatId === chat.id
                          ? "bg-cyan-300/90 text-slate-900"
                          : "bg-slate-800 text-slate-400 group-hover:bg-slate-700"
                      }`}
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 10h.01M12 10h.01M16 10h.01M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-4l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z"
                        />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0 pr-8">
                      <div
                        className={`truncate text-sm font-medium ${
                          chatId === chat.id
                            ? "text-white"
                            : "text-slate-300 group-hover:text-slate-100"
                        }`}
                      >
                        <span key={chat.title} className="chat-preview-animate block truncate">{chat.title}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatTime(chat.updatedAt)}
                      </div>
                    </div>
                  </Link>

                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDeleteClick(chat, e)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-slate-900/90 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-all"
                    title="Eliminar conversa"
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

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div ref={menuRef} className="relative flex-1">
              {isUserMenuOpen && (
                <div className="absolute bottom-full left-0 mb-3 w-full rounded-2xl border border-white/10 bg-slate-950/95 p-2 shadow-2xl shadow-cyan-950/30 backdrop-blur-xl">
                  <Link
                    to="/chats/statistics"
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                      location.pathname === "/chats/statistics"
                        ? "bg-cyan-400/15 text-white"
                        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    <svg className="h-4 w-4 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20V10m5 10V4m5 16v-7" />
                    </svg>
                    Estatísticas
                  </Link>
                  <Link
                    to="/chats/settings"
                    className={`mt-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                      location.pathname === "/chats/settings"
                        ? "bg-cyan-400/15 text-white"
                        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                    }`}
                  >
                    <svg className="h-4 w-4 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10.325 4.317a1 1 0 011.35-.936l.543.244a1 1 0 00.82 0l.543-.244a1 1 0 011.35.936l.058.593a1 1 0 00.57.79l.53.27a1 1 0 01.41 1.35l-.272.529a1 1 0 000 .82l.272.53a1 1 0 01-.41 1.35l-.53.27a1 1 0 00-.57.79l-.058.593a1 1 0 01-1.35.936l-.543-.244a1 1 0 00-.82 0l-.543.244a1 1 0 01-1.35-.936l-.058-.593a1 1 0 00-.57-.79l-.53-.27a1 1 0 01-.41-1.35l.272-.53a1 1 0 000-.82l-.272-.529a1 1 0 01.41-1.35l.53-.27a1 1 0 00.57-.79l.058-.593z"
                      />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 12a2 2 0 100-4 2 2 0 000 4z" />
                    </svg>
                    Definições
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsUserMenuOpen((open) => !open)}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-all duration-200 ${
                  isUserMenuOpen || isUserMenuRoute
                    ? "bg-cyan-400/15 border border-cyan-300/45 shadow-lg shadow-cyan-800/20"
                    : "border border-transparent hover:bg-slate-800/70"
                }`}
                aria-label="Abrir opções do utilizador"
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                title="Abrir opções do utilizador"
              >
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-cyan-300 to-teal-400 flex items-center justify-center text-slate-900 text-xs font-bold">
                  {userInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-200 truncate">
                    {userName}
                  </div>
                </div>
                <svg
                  className={`h-4 w-4 text-slate-400 transition-transform ${isUserMenuOpen ? "rotate-180" : ""}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>
            <button
              onClick={onLogout}
              className="ghost-button rounded-lg px-3 py-1.5 text-xs"
              title="Terminar sessão"
            >
              Terminar sessão
            </button>
          </div>
        </div>
      </aside>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Eliminar conversa"
        message={`Tem a certeza de que pretende eliminar "${deleteConfirm.chatTitle}"? Esta ação não pode ser anulada.`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        isDestructive
      />
    </>
  );
}
