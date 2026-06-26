import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import type { Chat, Message, PendingQueuedMessage } from "../types/chat";

interface ChatWindowProps {
  chat: Chat | null;
  onSendMessage: (content: string) => void;
  isLoading: boolean;
  hasPendingReply: boolean;
  queuedMessagesById: Record<string, PendingQueuedMessage>;
  isSidebarHidden: boolean;
  onToggleSidebar: () => void;
}

interface MessageBubbleProps {
  message: Message;
  queuedMessage?: PendingQueuedMessage;
  formatTime: (timestamp: number) => string;
  isLast: boolean;
}

export default function ChatWindow({
  chat,
  onSendMessage,
  isLoading,
  hasPendingReply,
  queuedMessagesById,
  isSidebarHidden,
  onToggleSidebar,
}: ChatWindowProps) {
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat?.messages]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        150
      )}px`;
    }
  }, [inputValue]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    
    onSendMessage(trimmed);
    setInputValue("");
  };

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (chat === null) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="soft-panel text-center max-w-md px-8 py-10 rounded-3xl">
          <div className="h-20 w-20 mx-auto mb-6 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
            <svg className="h-9 w-9 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 10a4 4 0 108 0 4 4 0 00-8 0zm0 0l-6 6" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Conversa não encontrada</h2>
          <p className="text-slate-400 mb-6">
            A conversa que procura não existe ou foi eliminada.
          </p>
          <Link
            to="/chats"
            className="ghost-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full items-center">
      <header className="border-b border-white/10 backdrop-blur-xl bg-slate-950/40 flex-shrink-0 w-full">
        <div className="w-full max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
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
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300/35 to-teal-300/35 border border-cyan-300/35 flex items-center justify-center">
            <svg className="h-5 w-5 text-cyan-100" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-4l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm text-cyan-100 font-semibold truncate">{chat.title}</div>
            <div className="text-xs text-slate-500">Sessão com tutor de IA</div>
          </div>
        </div>
      </header>

      <div className="flex-1 w-full overflow-y-auto flex justify-center">
        <div className="w-full max-w-4xl px-6 py-6 space-y-6">
          {chat.messages.length === 0 ? (
            <div className="text-center py-20 message-animate">
              <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-cyan-400/15 border border-cyan-200/20 flex items-center justify-center">
                <svg className="h-8 w-8 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h10m-10 5h7" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Inicie uma conversa
              </h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">
                Escreva a sua mensagem abaixo para começar a conversar.
              </p>
            </div>
          ) : (
            chat.messages.map((message: Message, index: number) => (
              <MessageBubble
                key={message.id}
                message={message}
                queuedMessage={queuedMessagesById[message.id]}
                formatTime={formatTime}
                isLast={index === chat.messages.length - 1}
              />
            ))
          )}
          
          {hasPendingReply && (
            <div className="w-full flex gap-4 message-animate">
              <div className="flex-shrink-0 h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300 to-teal-300 text-slate-900 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                <span className="text-sm font-bold">IA</span>
              </div>
              <div className="flex-1">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-slate-900/90 border border-white/10 px-5 py-4">
                  <span className="typing-dot h-2 w-2 rounded-full bg-cyan-300"></span>
                  <span className="typing-dot h-2 w-2 rounded-full bg-cyan-300"></span>
                  <span className="typing-dot h-2 w-2 rounded-full bg-cyan-300"></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="w-full flex-shrink-0 py-4 flex justify-center">
        <div className="w-full max-w-4xl px-6">
          <div className="field-shell relative rounded-2xl shadow-xl">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escreva a sua mensagem..."
              className="w-full bg-transparent text-slate-100 placeholder-slate-500 resize-none min-h-[56px] max-h-[150px] px-5 py-4 pr-14 focus:outline-none text-sm leading-relaxed"
              rows={1}
              disabled={isLoading}
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isLoading}
              className="accent-button absolute right-3 bottom-3 h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 disabled:hover:scale-100"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <p className="text-center text-xs text-slate-500 mt-3">
            Prima <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">Enter</kbd> para enviar · <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">Shift + Enter</kbd> para nova linha
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  queuedMessage,
  formatTime,
  isLast,
}: MessageBubbleProps) {
  const isUser = message.senderType === "student";
  const bubbleWidth = isUser ? "max-w-[70%]" : "max-w-[78%]";
  const isQueued = queuedMessage?.status === "queued";
  const hasFailed = queuedMessage?.status === "failed";

  return (
    <div
      className={`w-full ${isUser ? "flex justify-end" : "flex justify-start"} ${
        isLast ? "message-animate" : ""
      }`}
    >
      <div className={`${bubbleWidth} ${isUser ? "text-right" : "text-left"}`}>
        <div
          className={`inline-block rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap break-words ${
            isUser
              ? hasFailed
                ? "bg-rose-300 text-slate-900 rounded-tr-md shadow-lg shadow-rose-900/20"
                : isQueued
                  ? "bg-cyan-300/85 text-slate-900 rounded-tr-md shadow-lg shadow-cyan-900/25"
                  : "bg-cyan-300 text-slate-900 rounded-tr-md shadow-lg shadow-cyan-900/25"
              : "bg-slate-900/85 border border-white/10 text-slate-100 rounded-tl-md"
          }`}
        >
          {message.content}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {formatTime(message.timestamp)}
        </div>
        {isQueued && (
          <div className="mt-1 text-[11px] text-cyan-300">
            A aguardar resposta do tutor...
          </div>
        )}
        {hasFailed && (
          <div className="mt-1 text-[11px] text-rose-300">
            {queuedMessage?.error || "Falha ao gerar resposta."}
          </div>
        )}
      </div>
    </div>
  );
}
