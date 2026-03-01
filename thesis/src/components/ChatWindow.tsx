import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import type { Chat, Message } from "../types/chat";

interface ChatWindowProps {
  chat: Chat | null;
  onSendMessage: (content: string) => void;
  isLoading: boolean;
  isSidebarHidden: boolean;
  onToggleSidebar: () => void;
}

interface MessageBubbleProps {
  message: Message;
  formatTime: (timestamp: number) => string;
  isLast: boolean;
}

export default function ChatWindow({
  chat,
  onSendMessage,
  isLoading,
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
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (chat === null) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md px-8">
          <div className="h-20 w-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center">
            <span className="text-4xl">🔍</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Chat not found</h2>
          <p className="text-slate-400 mb-6">
            The conversation you're looking for doesn't exist or has been deleted.
          </p>
          <Link
            to="/chats"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    // Center the whole chat column
    <div className="flex flex-col h-full items-center">
      {/* Header */}
      <header className="border-b border-white/5 backdrop-blur-xl bg-slate-900/30 flex-shrink-0 w-full">
        <div className="w-full max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-sm"
            aria-label={isSidebarHidden ? "Show sidebar" : "Hide sidebar"}
            title={isSidebarHidden ? "Show sidebar" : "Hide sidebar"}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              {/* Simple sidebar toggle icon */}
              <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth="2" />
              <line x1="8" y1="4" x2="8" y2="20" strokeWidth="2" />
            </svg>
            <span className="hidden sm:inline">
              {isSidebarHidden ? "Show Sidebar" : "Hide Sidebar"}
            </span>
          </button>
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center">
            <span className="text-lg">💬</span>
          </div>
        </div>
      </header>

      {/* Messages */}
      {/* Make the outer area full-width and center the inner container */}
      <div className="flex-1 w-full overflow-y-auto flex justify-center">
        <div className="w-full max-w-4xl px-6 py-6 space-y-6">
          {chat.messages.length === 0 ? (
            <div className="text-center py-20">
              <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center">
                <span className="text-3xl">✨</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Start a conversation
              </h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">
                Type your message below to begin chatting.
              </p>
            </div>
          ) : (
            chat.messages.map((message: Message, index: number) => (
              <MessageBubble
                key={message.id}
                message={message}
                formatTime={formatTime}
                isLast={index === chat.messages.length - 1}
              />
            ))
          )}
          
          {isLoading && (
            <div className="w-full flex gap-4 message-animate">
              <div className="flex-shrink-0 h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
                <span className="text-white text-sm font-bold">AI</span>
              </div>
              <div className="flex-1">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-slate-800/80 border border-white/5 px-5 py-4">
                  <span className="typing-dot h-2 w-2 rounded-full bg-violet-400"></span>
                  <span className="typing-dot h-2 w-2 rounded-full bg-violet-400"></span>
                  <span className="typing-dot h-2 w-2 rounded-full bg-violet-400"></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input - exactly the same width as messages */}
      <div className="w-full flex-shrink-0 py-4 flex justify-center">
        <div className="w-full max-w-4xl px-6">
          <div className="relative rounded-2xl bg-slate-800/80 border border-white/10 shadow-xl focus-within:border-cyan-500/50 focus-within:shadow-cyan-500/10">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message..."
              className="w-full bg-transparent text-white placeholder-slate-500 resize-none min-h-[56px] max-h-[150px] px-5 py-4 pr-14 focus:outline-none text-sm leading-relaxed"
              rows={1}
              disabled={isLoading}
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isLoading}
              className="absolute right-3 bottom-3 h-10 w-10 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-white flex items-center justify-center shadow-lg disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 disabled:hover:scale-100"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <p className="text-center text-xs text-slate-500 mt-3">
            Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">Enter</kbd> to send · <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">Shift + Enter</kbd> for new line
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, formatTime, isLast }: MessageBubbleProps) {
  const isUser = message.senderType === "student";
  const bubbleWidth = isUser ? "max-w-[70%]" : "max-w-[78%]";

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
              ? "bg-slate-100 text-slate-950 rounded-tr-md"
              : "bg-slate-900/60 border border-white/5 text-slate-100 rounded-tl-md"
          }`}
        >
          {message.content}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {formatTime(message.timestamp)}
        </div>
      </div>
    </div>
  );
}
