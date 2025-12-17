import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import type { Chat, Message } from "../state/chatStore";

interface ChatWindowProps {
  chat: Chat | null;
  onSendMessage: (content: string) => void;
  isLoading: boolean;
}

export default function ChatWindow({
  chat,
  onSendMessage,
  isLoading,
}: ChatWindowProps) {
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat?.messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        200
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
    if (trimmed && !isLoading) {
      onSendMessage(trimmed);
      setInputValue("");
    }
  };

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Chat not found state
  if (chat === null) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-950 h-full w-full">
        <div className="text-center max-w-md px-8">
          <div className="text-6xl mb-4">🔍</div>
          <h2 className="text-2xl font-semibold text-slate-50 mb-2">
            Chat not found
          </h2>
          <p className="text-slate-400 mb-6">
            The chat you're looking for doesn't exist.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-emerald-400/50"
          >
            Go to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-slate-950">
      {/* Chat Header */}
      <header className="px-8 py-5 border-b border-white/5 bg-slate-950/80 backdrop-blur supports-[backdrop-filter]:backdrop-blur-md flex-shrink-0">
        <h1 className="text-lg font-semibold text-slate-50 truncate max-w-5xl mx-auto">
          {chat.title}
        </h1>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mx-auto w-full max-w-6xl space-y-8">
          {chat.messages.length === 0 ? (
            <div className="text-center text-slate-500 py-12">
              <div className="text-4xl mb-4">💬</div>
              <p>Ask a question to get things started.</p>
            </div>
          ) : (
            chat.messages.map((message: Message) => (
              <MessageBubble
                key={message.id}
                message={message}
                formatTime={formatTime}
              />
            ))
          )}
          {isLoading && (
            <div className="flex items-start gap-3">
              <Avatar label="AI" className="border border-emerald-400/40 bg-emerald-400/15 text-emerald-100" />
              <div className="rounded-3xl border border-white/10 bg-slate-900/70 px-4 py-3">
                <div className="flex gap-2">
                  <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" />
                  <span
                    className="w-2 h-2 rounded-full bg-slate-500 animate-bounce"
                    style={{ animationDelay: "0.1s" }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-slate-500 animate-bounce"
                    style={{ animationDelay: "0.2s" }}
                  />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-white/5 bg-slate-950/90 px-4 py-5 flex-shrink-0">
        <div className="max-w-5xl mx-auto w-full">
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 shadow-[0_20px_60px_rgba(0,0,0,0.45)] px-4 py-3">
            <div className="flex items-end gap-3">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message "
                className="w-full bg-transparent text-slate-100 placeholder-slate-500 resize-none min-h-[52px] max-h-44 leading-relaxed focus:outline-none"
                rows={1}
                disabled={isLoading}
              />
              <button
                onClick={handleSend}
                disabled={!inputValue.trim() || isLoading}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                </svg>
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2 text-center">
              Press Enter to send · Shift+Enter for a new line
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface MessageBubbleProps {
  message: Message;
  formatTime: (timestamp: number) => string;
}

function MessageBubble({ message, formatTime }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex w-full gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && (
        <Avatar
          label="AI"
          className="border border-emerald-400/40 bg-emerald-400/15 text-emerald-100"
        />
      )}

      <div
        className={`flex flex-col max-w-full ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        <div
          className={`w-full max-w-[70ch] rounded-3xl border px-5 py-4 text-sm leading-relaxed shadow-xl shadow-black/20 whitespace-pre-wrap break-words ${
            isUser
              ? "bg-emerald-500/10 border-emerald-400/50 text-emerald-50"
              : "bg-slate-900/80 border-white/10 text-slate-100"
          }`}
        >
          {message.content}
        </div>
        <span
          className={`mt-2 text-[11px] uppercase tracking-[0.2em] ${
            isUser ? "text-emerald-200/70" : "text-slate-500"
          }`}
        >
          {formatTime(message.timestamp)}
        </span>
      </div>

      {isUser && (
        <Avatar
          label="U"
          className="border border-white/10 bg-slate-900/60 text-slate-100"
        />
      )}
    </div>
  );
}

function Avatar({ label, className }: { label: string; className: string }) {
  return (
    <div
      className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold ${className}`}
    >
      {label}
    </div>
  );
}
