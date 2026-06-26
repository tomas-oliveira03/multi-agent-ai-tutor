import {
  useReducer,
  useState,
  useCallback,
  useEffect,
  useRef,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Link,
  Routes,
  Route,
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";
import Sidebar from "../components/Sidebar";
import ChatWindow from "../components/ChatWindow";
import StatisticsDashboard from "../components/StatisticsDashboard";
import { chatReducer, apiMessageToMessage, generateId } from "../state/chatStore";
import {
  getAuthToken,
  getAuthUser,
  getAuthWebSocketUrl,
  getStoredWebSocketConnectionStatus,
  setStoredWebSocketConnectionStatus,
  clearAuthSession,
} from "../lib/auth";
import type {
  Chat,
  Message,
  ChatState,
  ChatAction,
  ApiChatResponse,
  ApiChatSummary,
  ApiQueueMessageResponse,
  PendingQueuedMessage,
  WebSocketMessage,
} from "../types/chat";
import { ConnectionStatus, WebSocketEvent } from "../types/chat";

const API_BASE_URL = "http://localhost:3001";
const WS_RECONNECT_DELAY_MS = 1500;

function queuedStudentMessageToMessage(
  studentMessage: ApiQueueMessageResponse["studentMessage"]
): Message {
  return {
    id: studentMessage.id,
    senderType: "student",
    content: studentMessage.content,
    timestamp: Date.parse(studentMessage.createdAt) || Date.now(),
  };
}

function parseWebSocketMessage(payload: string): WebSocketMessage | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const message = parsed as Record<string, unknown>;

  if (message.event === WebSocketEvent.CONNECTION_STATUS) {
    const data = message.data;
    if (!data || typeof data !== "object") return null;

    const status = (data as Record<string, unknown>).status;
    const statusMessage = (data as Record<string, unknown>).message;

    if (
      (status === ConnectionStatus.CONNECTED ||
        status === ConnectionStatus.DISCONNECTED) &&
      typeof statusMessage === "string"
    ) {
      return parsed as WebSocketMessage;
    }

    return null;
  }

  if (message.event === WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED) {
    const data = message.data;
    if (!data || typeof data !== "object") return null;

    const chatId = (data as Record<string, unknown>).chatId;
    const previewText = (data as Record<string, unknown>).previewText;

    if (typeof chatId === "string" && typeof previewText === "string") {
      return parsed as WebSocketMessage;
    }

    return null;
  }

  if (message.event === WebSocketEvent.CHAT_MESSAGE_COMPLETED) {
    const data = message.data;
    if (!data || typeof data !== "object") return null;

    const chatId = (data as Record<string, unknown>).chatId;
    const studentMessageId = (data as Record<string, unknown>).studentMessageId;
    const tutorMessageId = (data as Record<string, unknown>).tutorMessageId;
    const content = (data as Record<string, unknown>).content;
    const createdAt = (data as Record<string, unknown>).createdAt;

    if (
      typeof chatId === "string" &&
      typeof studentMessageId === "string" &&
      typeof tutorMessageId === "string" &&
      typeof content === "string" &&
      typeof createdAt === "string"
    ) {
      return parsed as WebSocketMessage;
    }

    return null;
  }

  if (message.event === WebSocketEvent.CHAT_MESSAGE_FAILED) {
    const data = message.data;
    if (!data || typeof data !== "object") return null;

    const chatId = (data as Record<string, unknown>).chatId;
    const studentMessageId = (data as Record<string, unknown>).studentMessageId;
    const error = (data as Record<string, unknown>).error;

    if (
      typeof chatId === "string" &&
      typeof studentMessageId === "string" &&
      typeof error === "string"
    ) {
      return parsed as WebSocketMessage;
    }

    return null;
  }

  return null;
}

function ChatsHome({
  onNewChat,
  onStartChatWithMessage,
  isLoading,
}: {
  onNewChat: () => void;
  onStartChatWithMessage: (content: string) => void;
  isLoading: boolean;
}) {
  const [inputValue, setInputValue] = useState("");

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    onStartChatWithMessage(trimmed);
    setInputValue("");
  };

  return (
    <div className="flex-1 flex items-center justify-center h-full w-full px-6">
      <div className="soft-panel text-center max-w-2xl w-full rounded-3xl px-8 py-10">
        <div className="h-20 w-20 mx-auto mb-6 rounded-3xl bg-cyan-400/15 border border-cyan-300/30 flex items-center justify-center">
          <svg className="h-9 w-9 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-4l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
          </svg>
        </div>
        <h2 className="font-display text-3xl font-bold text-white mb-3">
          Faça a sua primeira pergunta
        </h2>
        <p className="text-slate-400 mb-8 leading-relaxed">
          Inicie já uma nova conversa. A sua mensagem vai criar uma conversa
          e será enviada automaticamente.
        </p>
        <div className="field-shell relative rounded-2xl shadow-xl">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escreva a sua pergunta..."
            className="w-full bg-transparent text-white placeholder-slate-500 resize-none min-h-[64px] max-h-[160px] px-5 py-4 pr-14 focus:outline-none text-sm leading-relaxed"
            rows={2}
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isLoading}
            className="accent-button absolute right-3 bottom-3 h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 disabled:hover:scale-100"
            aria-label="Enviar primeira mensagem"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <div className="mt-6 flex items-center justify-center gap-3 text-sm text-slate-500">
          <span>ou</span>
          <button
            onClick={onNewChat}
            className="ghost-button px-4 py-2 rounded-lg font-medium"
          >
            Iniciar conversa vazia
          </button>
        </div>
      </div>
    </div>
  );
}

function UtilityPageFrame({
  title,
  subtitle,
  headerAction,
  children,
}: {
  title: string;
  subtitle: string;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-white/10 backdrop-blur-xl bg-slate-950/40 flex-shrink-0 w-full">
        <div className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          {headerAction}
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300/35 to-teal-300/35 border border-cyan-300/35 flex items-center justify-center">
            <svg className="h-5 w-5 text-cyan-100" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20V10m5 10V4m5 16v-7" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm text-cyan-100 font-semibold truncate">{title}</div>
            <div className="text-xs text-slate-500">{subtitle}</div>
          </div>
        </div>
      </header>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}

function PlaceholderPage({
  title,
  description,
  isSidebarHidden,
  onToggleSidebar,
}: {
  title: string;
  description: string;
  isSidebarHidden: boolean;
  onToggleSidebar: () => void;
}) {
  return (
    <UtilityPageFrame
      title={title}
      subtitle="Página utilitária do espaço de trabalho"
      headerAction={
        <button
          onClick={onToggleSidebar}
          className="ghost-button inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
          aria-label={isSidebarHidden ? "Mostrar barra lateral" : "Ocultar barra lateral"}
          title={isSidebarHidden ? "Mostrar barra lateral" : "Ocultar barra lateral"}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth="2" />
            <line x1="8" y1="4" x2="8" y2="20" strokeWidth="2" />
          </svg>
          <span className="hidden sm:inline">
            {isSidebarHidden ? "Mostrar barra lateral" : "Ocultar barra lateral"}
          </span>
        </button>
      }
    >
      <div className="h-full overflow-y-auto">
        <div className="flex min-h-full items-center justify-center w-full px-6 py-8">
          <div className="soft-panel w-full max-w-2xl rounded-3xl px-8 py-10 text-center">
            <div className="h-20 w-20 mx-auto mb-6 rounded-3xl bg-cyan-400/15 border border-cyan-300/30 flex items-center justify-center">
              <svg className="h-8 w-8 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
              </svg>
            </div>
            <div className="text-xs font-semibold text-cyan-300 uppercase tracking-[0.2em] mb-3">
              Em breve
            </div>
            <h2 className="font-display text-3xl font-bold text-white mb-3">
              {title}
            </h2>
            <p className="text-slate-400 leading-relaxed mb-8">{description}</p>
            <Link
              to="/chats"
              className="ghost-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Voltar às conversas
            </Link>
          </div>
        </div>
      </div>
    </UtilityPageFrame>
  );
}

function SettingsPage({
  buildHeaders,
}: {
  buildHeaders: (includeJsonContentType?: boolean) => HeadersInit;
}) {
  const settingSections = [
    {
      id: "password",
      label: "Palavra-passe",
      title: "Alterar palavra-passe",
      description: "Atualize a palavra-passe usada para iniciar sessão na sua conta.",
      available: true,
    },
    {
      id: "profile",
      label: "Perfil",
      title: "Definições de perfil",
      description: "Gira os dados pessoais e as preferências da conta.",
      available: false,
    },
    {
      id: "notifications",
      label: "Notificações",
      title: "Definições de notificações",
      description: "Controle as preferências de comunicação por email e na aplicação.",
      available: false,
    },
    {
      id: "sessions",
      label: "Sessões",
      title: "Gestão de sessões",
      description: "Reveja as sessões ativas e o acesso por dispositivo.",
      available: false,
    },
  ] as const;

  const [activeSection, setActiveSection] = useState<(typeof settingSections)[number]["id"]>("password");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const selectedSection =
    settingSections.find((section) => section.id === activeSection) ?? settingSections[0];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword || !newPassword || !confirmNewPassword || isSubmitting) {
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setSuccessMessage(null);
      setErrorMessage("A confirmação da nova palavra-passe não coincide.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/password`, {
        method: "PATCH",
        headers: buildHeaders(true),
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (response.status === 401) {
        setErrorMessage("A palavra-passe atual está incorreta.");
        return;
      }

      if (!response.ok) {
        setErrorMessage("Não foi possível atualizar a palavra-passe neste momento. Tente novamente.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setSuccessMessage("Palavra-passe atualizada com sucesso.");
    } catch {
      setErrorMessage("Erro de ligação. Confirme se o servidor está em execução.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <UtilityPageFrame
      title="Definições"
      subtitle="Gira a segurança da sua conta"
      headerAction={
        <Link
          to="/chats"
          className="ghost-button inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Voltar às conversas
        </Link>
      }
    >
      <div className="h-full overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-6xl items-start px-6 py-8">
          <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
            <section className="soft-panel rounded-3xl border border-white/10 p-5 sm:p-6">
              <div className="mb-5 px-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                  Menu de definições
                </div>
                <h2 className="font-display mt-3 text-2xl font-bold text-white">
                  Definições da conta
                </h2>
                <p className="mt-2 text-sm leading-7 text-slate-400">
                  Escolha uma área das definições. A alteração da palavra-passe já está disponível; as restantes ficam reservadas para próximas versões.
                </p>
              </div>
              <div className="space-y-2">
                {settingSections.map((section) => {
                  const isActive = activeSection === section.id;

                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => setActiveSection(section.id)}
                      className={`w-full rounded-2xl border px-4 py-4 text-left transition-all ${
                        isActive
                          ? "border-cyan-300/45 bg-cyan-400/15 shadow-lg shadow-cyan-950/20"
                          : "border-white/8 bg-slate-900/35 hover:border-cyan-300/20 hover:bg-slate-900/55"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-white">{section.label}</div>
                          <div className="mt-1 text-xs leading-6 text-slate-400">
                            {section.description}
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${
                            section.available
                              ? "border border-emerald-300/25 bg-emerald-400/10 text-emerald-200"
                              : "border border-white/10 bg-slate-800/80 text-slate-400"
                          }`}
                        >
                          {section.available ? "Ativo" : "Em breve"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {selectedSection.id === "password" ? (
              <section className="soft-panel rounded-3xl border border-white/10 p-7 sm:p-8">
                <div className="mb-8">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                    Segurança
                  </div>
                  <h2 className="font-display text-3xl font-bold text-white">
                    {selectedSection.title}
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
                    Atualize a palavra-passe desta conta. O pedido é enviado para o endpoint autenticado de palavra-passe com o seu token bearer atual.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <label className="block">
                    <span className="mb-2 block text-sm text-slate-300">Palavra-passe atual</span>
                    <div className="field-shell rounded-xl px-4 py-3">
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        placeholder="Introduza a sua palavra-passe atual"
                        autoComplete="current-password"
                        required
                        className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm text-slate-300">Nova palavra-passe</span>
                    <div className="field-shell rounded-xl px-4 py-3">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="Introduza a sua nova palavra-passe"
                        autoComplete="new-password"
                        required
                        className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm text-slate-300">Confirmar nova palavra-passe</span>
                    <div className="field-shell rounded-xl px-4 py-3">
                      <input
                        type="password"
                        value={confirmNewPassword}
                        onChange={(event) => setConfirmNewPassword(event.target.value)}
                        placeholder="Repita a sua nova palavra-passe"
                        autoComplete="new-password"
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

                  {successMessage && (
                    <p className="rounded-xl border border-emerald-300/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                      {successMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="accent-button inline-flex items-center justify-center rounded-xl px-5 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? "A atualizar..." : "Atualizar palavra-passe"}
                  </button>
                </form>
              </section>
            ) : (
              <section className="soft-panel rounded-3xl border border-white/10 p-7 sm:p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-slate-900/60">
                  <svg className="h-6 w-6 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M4.93 19h14.14c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.2 16c-.77 1.33.19 3 1.73 3z"
                    />
                  </svg>
                </div>
                <div className="mt-6">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-300">
                    Em breve
                  </div>
                  <h2 className="font-display text-3xl font-bold text-white">
                    {selectedSection.title}
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
                    {selectedSection.description} Esta área aparece nas definições,
                    mas ainda não está implementada.
                  </p>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </UtilityPageFrame>
  );
}

function ChatPage({
  state,
  dispatch,
  isLoading,
  setIsLoading,
  pendingQueuedMessages,
  queueMessageForChat,
  isSidebarHidden,
  onToggleSidebar,
  buildHeaders,
  onUnauthorized,
}: {
  state: ChatState;
  dispatch: React.Dispatch<ChatAction>;
  isLoading: boolean;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  pendingQueuedMessages: Record<string, PendingQueuedMessage>;
  queueMessageForChat: (chatId: string, content: string) => Promise<void>;
  isSidebarHidden: boolean;
  onToggleSidebar: () => void;
  buildHeaders: (includeJsonContentType?: boolean) => HeadersInit;
  onUnauthorized: () => void;
}) {
  const { chatId } = useParams<{ chatId: string }>();
  const chat = state.chats.find((c) => c.id === chatId) || null;
  const requestedChatIdsRef = useRef<Set<string>>(new Set());
  const chatQueuedMessages = Object.fromEntries(
    Object.values(pendingQueuedMessages)
      .filter((queuedMessage) => queuedMessage.chatId === chatId)
      .map((queuedMessage) => [queuedMessage.studentMessageId, queuedMessage])
  );
  const hasPendingReply = Object.values(chatQueuedMessages).some(
    (queuedMessage) => queuedMessage.status === "queued"
  );

  useEffect(() => {
    if (!chatId) return;
    if (requestedChatIdsRef.current.has(chatId)) return;

    const fetchMessages = async () => {
      try {
        requestedChatIdsRef.current.add(chatId);
        const res = await fetch(`${API_BASE_URL}/api/chat/${chatId}`, {
          headers: buildHeaders(),
        });

        if (res.status === 401) {
          onUnauthorized();
          return;
        }

        if (!res.ok) {
          throw new Error(`Failed to fetch chat: ${res.status}`);
        }

        const data: ApiChatResponse = await res.json();
        const messages = data.messages.map(apiMessageToMessage);

        dispatch({
          type: "SET_CHAT_MESSAGES",
          payload: { chatId, messages },
        });
      } catch (err) {
        console.error("Failed to fetch messages:", err);
      }
    };

    if (chat && chat.messages.length === 0) {
      fetchMessages();
    }
  }, [chatId, chat, dispatch, buildHeaders, onUnauthorized]);

  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!chatId || !chat || isLoading) return;

      setIsLoading(true);
      try {
        await queueMessageForChat(chatId, content);
      } catch (err) {
        console.error("Failed to send message:", err);
        const errorMessage: Message = {
          id: generateId(),
          senderType: "tutor",
          content: "Desculpe, ocorreu um erro. Tente novamente.",
          timestamp: Date.now(),
        };
        dispatch({
          type: "ADD_MESSAGE",
          payload: { chatId, message: errorMessage },
        });
      } finally {
        setIsLoading(false);
      }
    },
    [chatId, chat, dispatch, isLoading, queueMessageForChat, setIsLoading]
  );

  return (
    <ChatWindow
      chat={chat}
      onSendMessage={handleSendMessage}
      isLoading={isLoading}
      hasPendingReply={hasPendingReply}
      queuedMessagesById={chatQueuedMessages}
      isSidebarHidden={isSidebarHidden}
      onToggleSidebar={onToggleSidebar}
    />
  );
}

export default function Chat() {
  const [state, dispatch] = useReducer(chatReducer, { chats: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarHidden, setIsSidebarHidden] = useState(false);
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [pendingQueuedMessages, setPendingQueuedMessages] = useState<
    Record<string, PendingQueuedMessage>
  >({});
  const [authToken, setAuthToken] = useState<string | null>(() => getAuthToken());
  const [authUser, setAuthUser] = useState(() => getAuthUser());
  const [wsUrl] = useState<string | null>(() => getAuthWebSocketUrl());
  const [wsConnectionStatus, setWsConnectionStatus] = useState<ConnectionStatus | null>(
    () => getStoredWebSocketConnectionStatus()
  );
  const requestedChatsRef = useRef(false);
  const socketRef = useRef<WebSocket | null>(null);
  const toggleSidebar = useCallback(() => {
    setIsSidebarHidden((v) => !v);
  }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const { chatId: currentChatId } = useParams<{ chatId: string }>();
  const isStatisticsRoute = location.pathname === "/chats/statistics";
  const shouldShowSidebar = !isSidebarHidden && !isStatisticsRoute;

  const clearClientSession = useCallback(() => {
    clearAuthSession();
    setAuthToken(null);
    setAuthUser(null);
    setWsConnectionStatus(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearClientSession();
    navigate("/login", { replace: true });
  }, [clearClientSession, navigate]);

  const buildHeaders = useCallback(
    (includeJsonContentType = false): HeadersInit => {
      const headers: HeadersInit = {};

      if (includeJsonContentType) {
        headers["Content-Type"] = "application/json";
      }

      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      return headers;
    },
    [authToken]
  );

  const queueMessageForChat = useCallback(
    async (chatId: string, content: string) => {
      const trimmedContent = content.trim();
      if (!trimmedContent) return;

      const res = await fetch(`${API_BASE_URL}/api/chat/message`, {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({
          chatId,
          content: trimmedContent,
        }),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (res.status !== 202) {
        throw new Error(`Failed to queue message: ${res.status}`);
      }

      const data: ApiQueueMessageResponse = await res.json();
      const studentMessage = queuedStudentMessageToMessage(data.studentMessage);

      dispatch({
        type: "ADD_MESSAGE",
        payload: { chatId, message: studentMessage },
      });

      setPendingQueuedMessages((current) => ({
        ...current,
        [data.studentMessage.id]: {
          studentMessageId: data.studentMessage.id,
          chatId,
          content: data.studentMessage.content,
          createdAt: data.studentMessage.createdAt,
          status: "queued",
        },
      }));
    },
    [buildHeaders, handleUnauthorized]
  );

  useEffect(() => {
    if (!authToken || !authUser) {
      navigate("/login", { replace: true });
      setIsLoadingChats(false);
      return;
    }

    if (requestedChatsRef.current) return;

    const fetchChats = async () => {
      try {
        requestedChatsRef.current = true;
        const res = await fetch(
          `${API_BASE_URL}/api/chat/user/${authUser.id}`,
          {
            headers: buildHeaders(),
          }
        );

        if (res.status === 401) {
          handleUnauthorized();
          return;
        }

        if (!res.ok) {
          throw new Error(`Failed to fetch chats: ${res.status}`);
        }

        const data: ApiChatSummary[] = await res.json();

        const fetchedChats: Chat[] = data.map((apiChat) => ({
          id: apiChat.id,
          title: apiChat.previewText ?? "Nova conversa",
          updatedAt: Date.parse(apiChat.updatedAt) || Date.now(),
          messages: [],
        }));

        fetchedChats.sort((a, b) => b.updatedAt - a.updatedAt);

        dispatch({ type: "SET_CHATS", payload: fetchedChats });
      } catch (err) {
        console.error("Failed to fetch chats from API:", err);
      } finally {
        setIsLoadingChats(false);
      }
    };

    fetchChats();
  }, [authToken, authUser, buildHeaders, handleUnauthorized, navigate]);

  useEffect(() => {
    if (!authToken || !wsUrl) return;

    let shouldReconnect = true;
    let reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        setWsConnectionStatus(ConnectionStatus.CONNECTED);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        const wsMessage = parseWebSocketMessage(event.data);
        if (!wsMessage) return;

        if (wsMessage.event === WebSocketEvent.CONNECTION_STATUS) {
          setWsConnectionStatus(wsMessage.data.status);
          return;
        }

        if (wsMessage.event === WebSocketEvent.CHAT_MESSAGE_COMPLETED) {
          dispatch({
            type: "ADD_MESSAGE",
            payload: {
              chatId: wsMessage.data.chatId,
              message: {
                id: wsMessage.data.tutorMessageId,
                senderType: "tutor",
                content: wsMessage.data.content,
                timestamp: Date.parse(wsMessage.data.createdAt) || Date.now(),
              },
            },
          });

          setPendingQueuedMessages((current) => {
            if (!(wsMessage.data.studentMessageId in current)) {
              return current;
            }

            const next = { ...current };
            delete next[wsMessage.data.studentMessageId];
            return next;
          });
          return;
        }

        if (wsMessage.event === WebSocketEvent.CHAT_MESSAGE_FAILED) {
          setPendingQueuedMessages((current) => {
            const existing = current[wsMessage.data.studentMessageId];
            if (!existing) {
              return current;
            }

            return {
              ...current,
              [wsMessage.data.studentMessageId]: {
                ...existing,
                status: "failed",
                error: wsMessage.data.error,
              },
            };
          });
          return;
        }

        if (wsMessage.event === WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED) {
          dispatch({
            type: "UPDATE_CHAT_TITLE",
            payload: {
              chatId: wsMessage.data.chatId,
              title: wsMessage.data.previewText || "Nova conversa",
            },
          });
        }
      };

      socket.onerror = (event) => {
        console.error("WebSocket error:", event);
      };

      socket.onclose = () => {
        if (socketRef.current === socket) {
          socketRef.current = null;
        }

        setWsConnectionStatus(ConnectionStatus.DISCONNECTED);

        if (shouldReconnect) {
          reconnectTimeoutId = setTimeout(connect, WS_RECONNECT_DELAY_MS);
        }
      };
    };

    connect();

    return () => {
      shouldReconnect = false;
      if (reconnectTimeoutId) {
        clearTimeout(reconnectTimeoutId);
      }

      const socket = socketRef.current;
      if (socketRef.current === socket) {
        socketRef.current = null;
      }

      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        socket.close();
      }
    };
  }, [authToken, wsUrl, dispatch]);

  useEffect(() => {
    if (!wsConnectionStatus) return;
    setStoredWebSocketConnectionStatus(wsConnectionStatus);
  }, [wsConnectionStatus]);

  const handleNewChat = useCallback(async () => {
    if (!authUser) {
      handleUnauthorized();
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat/`, {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ userId: authUser.id }),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (res.status !== 201) {
        throw new Error(`Unexpected status: ${res.status}`);
      }

      const data: ApiChatSummary = await res.json();

      const newChat: Chat = {
        id: data.id,
        title: "Nova conversa",
        updatedAt: Date.parse(data.updatedAt) || Date.now(),
        messages: [],
      };

      dispatch({ type: "ADD_CHAT", payload: newChat });
      navigate(`/chats/${newChat.id}`);
    } catch (err) {
      console.error("Failed to create chat via API, falling back:", err);
      const fallbackChat: Chat = {
        id: generateId(),
        title: "Nova conversa",
        updatedAt: Date.now(),
        messages: [],
      };
      dispatch({ type: "ADD_CHAT", payload: fallbackChat });
      navigate(`/chats/${fallbackChat.id}`);
    }
  }, [dispatch, navigate, authUser, buildHeaders, handleUnauthorized]);

  const handleStartChatWithMessage = useCallback(
    async (content: string) => {
      if (!authUser) {
        handleUnauthorized();
        return;
      }

      const trimmed = content.trim();
      if (!trimmed || isLoading) return;

      setIsLoading(true);

      let newChat: Chat | null = null;

      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/`, {
          method: "POST",
          headers: buildHeaders(true),
          body: JSON.stringify({ userId: authUser.id }),
        });

        if (res.status === 401) {
          handleUnauthorized();
          return;
        }

        if (res.status !== 201) {
          throw new Error(`Unexpected status: ${res.status}`);
        }

        const data: ApiChatSummary = await res.json();

        newChat = {
          id: data.id,
          title: "Nova conversa",
          updatedAt: Date.parse(data.updatedAt) || Date.now(),
          messages: [],
        };
      } catch (err) {
        console.error("Failed to create chat via API, falling back:", err);
        newChat = {
          id: generateId(),
          title: "Nova conversa",
          updatedAt: Date.now(),
          messages: [],
        };
      }

      dispatch({ type: "ADD_CHAT", payload: newChat });
      navigate(`/chats/${newChat.id}`);

      try {
        await queueMessageForChat(newChat.id, trimmed);
      } catch (err) {
        console.error("Failed to send message:", err);
        const errorMessage: Message = {
          id: generateId(),
          senderType: "tutor",
          content: "Desculpe, ocorreu um erro. Tente novamente.",
          timestamp: Date.now(),
        };
        dispatch({
          type: "ADD_MESSAGE",
          payload: { chatId: newChat.id, message: errorMessage },
        });
      } finally {
        setIsLoading(false);
      }
    },
    [
      authUser,
      buildHeaders,
      dispatch,
      handleUnauthorized,
      isLoading,
      navigate,
      queueMessageForChat,
    ]
  );

  const handleDeleteChat = useCallback(
    async (chatId: string) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/${chatId}`, {
          method: "DELETE",
          headers: buildHeaders(),
        });

        if (res.status === 401) {
          handleUnauthorized();
          return;
        }

        if (res.status !== 204) {
          throw new Error(`Failed to delete chat: ${res.status}`);
        }

        dispatch({ type: "DELETE_CHAT", payload: { chatId } });
        setPendingQueuedMessages((current) =>
          Object.fromEntries(
            Object.entries(current).filter(
              ([, queuedMessage]) => queuedMessage.chatId !== chatId
            )
          )
        );

        if (currentChatId === chatId) {
          navigate("/chats");
        }
      } catch (err) {
        console.error("Failed to delete chat:", err);
      }
    },
    [
      buildHeaders,
      currentChatId,
      dispatch,
      handleUnauthorized,
      navigate,
      setPendingQueuedMessages,
    ]
  );

  const handleLogout = useCallback(async () => {
    try {
      if (authToken) {
        const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });

        if (!response.ok && response.status !== 401) {
          console.error(`Failed to log out via API: ${response.status}`);
        }
      }
    } catch (error) {
      console.error("Failed to log out via API:", error);
    } finally {
      clearClientSession();
      navigate("/login", { replace: true });
    }
  }, [authToken, clearClientSession, navigate]);

  if (isLoadingChats) {
    return (
      <div className="h-screen app-shell flex items-center justify-center">
        <div className="soft-panel text-center rounded-3xl px-10 py-8">
          <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-cyan-400/10 border border-cyan-300/20 flex items-center justify-center animate-pulse">
            <svg className="h-8 w-8 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-4l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
            </svg>
          </div>
          <p className="text-slate-400">A carregar conversas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen app-shell flex overflow-hidden text-slate-100">
      {shouldShowSidebar && (
        <Sidebar
          chats={state.chats}
          onNewChat={handleNewChat}
          onDeleteChat={handleDeleteChat}
          userName={authUser?.name ?? "Utilizador"}
          onLogout={handleLogout}
        />
      )}
      <main className="flex-1 min-w-0 overflow-hidden flex flex-col bg-[radial-gradient(circle_at_top,rgba(13,24,41,0.68),rgba(5,10,18,0.94))]">
        <Routes>
          <Route
            index
            element={
              <ChatsHome
                onNewChat={handleNewChat}
                onStartChatWithMessage={handleStartChatWithMessage}
                isLoading={isLoading}
              />
            }
          />
          <Route
            path="statistics"
            element={
              <UtilityPageFrame
                title="Estatísticas"
                subtitle="Histórico do perfil e tendências de aprendizagem"
                headerAction={
                  <Link
                    to="/chats"
                    className="ghost-button inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    Voltar ao menu
                  </Link>
                }
              >
                {authUser ? (
                  <StatisticsDashboard
                    userId={authUser.id}
                    buildHeaders={buildHeaders}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <PlaceholderPage
                    title="Estatísticas"
                    description="As estatísticas não estão disponíveis porque não foi encontrado nenhum utilizador autenticado."
                    isSidebarHidden={isSidebarHidden}
                    onToggleSidebar={toggleSidebar}
                  />
                )}
              </UtilityPageFrame>
            }
          />
          <Route
            path="settings"
            element={
              <SettingsPage buildHeaders={buildHeaders} />
            }
          />
          <Route
            path=":chatId"
            element={
              <ChatPage
                state={state}
                dispatch={dispatch}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
                pendingQueuedMessages={pendingQueuedMessages}
                queueMessageForChat={queueMessageForChat}
                isSidebarHidden={isSidebarHidden}
                onToggleSidebar={toggleSidebar}
                buildHeaders={buildHeaders}
                onUnauthorized={handleUnauthorized}
              />
            }
          />
          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Página não encontrada"
                description="Esta secção não existe."
                isSidebarHidden={isSidebarHidden}
                onToggleSidebar={toggleSidebar}
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}
