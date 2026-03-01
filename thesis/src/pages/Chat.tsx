import { useReducer, useState, useCallback, useEffect, useRef } from "react";
import {
  Routes,
  Route,
  useParams,
  useNavigate,
} from "react-router-dom";
import Sidebar from "../components/Sidebar";
import ChatWindow from "../components/ChatWindow";
import { chatReducer, apiMessageToMessage, generateId } from "../state/chatStore";
import type {
  Chat,
  Message,
  ChatState,
  ChatAction,
  ApiChatResponse,
  ApiChatSummary,
} from "../types/chat";

const API_BASE_URL = "http://localhost:3001";
const DEFAULT_USER_ID = "34ceea75-4724-47ec-b08d-938939585805";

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

  const handleSend = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    onStartChatWithMessage(trimmed);
    setInputValue("");
  };

  return (
    <div className="flex-1 flex items-center justify-center h-full w-full">
      <div className="text-center max-w-2xl px-8">
        <div className="h-24 w-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center glow-effect">
          <span className="text-5xl">💬</span>
        </div>
        <h2 className="text-3xl font-bold text-white mb-3">
          Ask your first question
        </h2>
        <p className="text-slate-400 mb-8 leading-relaxed">
          Start a new conversation right away. Your message will create a chat
          and send automatically.
        </p>
        <div className="relative rounded-2xl bg-slate-800/80 border border-white/10 shadow-xl focus-within:border-cyan-500/50 focus-within:shadow-cyan-500/10">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type your question..."
            className="w-full bg-transparent text-white placeholder-slate-500 resize-none min-h-[64px] max-h-[160px] px-5 py-4 pr-14 focus:outline-none text-sm leading-relaxed"
            rows={2}
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isLoading}
            className="absolute right-3 bottom-3 h-10 w-10 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-white flex items-center justify-center shadow-lg disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 disabled:hover:scale-100"
            aria-label="Send first message"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <div className="mt-6 flex items-center justify-center gap-3 text-sm text-slate-500">
          <span>or</span>
          <button
            onClick={onNewChat}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
          >
            Start Blank Chat
          </button>
        </div>
      </div>
    </div>
  );
}

function ChatPage({
  state,
  dispatch,
  isLoading,
  setIsLoading,
  isSidebarHidden,
  onToggleSidebar,
}: {
  state: ChatState;
  dispatch: React.Dispatch<ChatAction>;
  isLoading: boolean;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  isSidebarHidden: boolean;
  onToggleSidebar: () => void;
}) {
  const { chatId } = useParams<{ chatId: string }>();
  const chat = state.chats.find((c) => c.id === chatId) || null;
  const requestedChatIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!chatId) return;
    if (requestedChatIdsRef.current.has(chatId)) return;

    const fetchMessages = async () => {
      try {
        requestedChatIdsRef.current.add(chatId);
        const res = await fetch(`${API_BASE_URL}/api/chat/${chatId}`);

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
  }, [chatId, chat, dispatch]);

  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!chatId || !chat) return;

      const userMessage: Message = {
        id: generateId(),
        senderType: "student",
        content,
        timestamp: Date.now(),
      };

      dispatch({
        type: "ADD_MESSAGE",
        payload: { chatId, message: userMessage },
      });

      if (chat.messages.length === 0) {
        const title =
          content.length > 30 ? content.substring(0, 30) + "..." : content;
        dispatch({
          type: "UPDATE_CHAT_TITLE",
          payload: { chatId, title },
        });
      }

      setIsLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/message`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chatId: chatId,
            content: content,
          }),
        });

        if (res.status !== 201) {
          throw new Error(`Failed to send message: ${res.status}`);
        }

        // After sending, fetch the updated messages to get the tutor's response
        const chatRes = await fetch(`${API_BASE_URL}/api/chat/${chatId}`);
        
        if (!chatRes.ok) {
          throw new Error(`Failed to fetch updated messages: ${chatRes.status}`);
        }

        const chatData: ApiChatResponse = await chatRes.json();
        const messages = chatData.messages.map(apiMessageToMessage);

        dispatch({
          type: "SET_CHAT_MESSAGES",
          payload: { chatId, messages },
        });
      } catch (err) {
        console.error("Failed to send message:", err);
        const errorMessage: Message = {
          id: generateId(),
          senderType: "tutor",
          content: "Sorry, I encountered an error. Please try again.",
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
    [chatId, chat, dispatch, setIsLoading]
  );

  return (
    <ChatWindow
      chat={chat}
      onSendMessage={handleSendMessage}
      isLoading={isLoading}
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
  const requestedChatsRef = useRef(false);
  const toggleSidebar = useCallback(() => {
    setIsSidebarHidden((v) => !v);
  }, []);
  const navigate = useNavigate();
  const { chatId: currentChatId } = useParams<{ chatId: string }>();

  useEffect(() => {
    if (requestedChatsRef.current) return;

    const fetchChats = async () => {
      try {
        requestedChatsRef.current = true;
        const res = await fetch(
          `${API_BASE_URL}/api/chat/user/${DEFAULT_USER_ID}`
        );

        if (!res.ok) {
          throw new Error(`Failed to fetch chats: ${res.status}`);
        }

        const data: ApiChatSummary[] = await res.json();

        const fetchedChats: Chat[] = data.map((apiChat) => ({
          id: apiChat.id,
          title: apiChat.previewText ?? "New Chat",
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
  }, []);

  const handleNewChat = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/chat/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: DEFAULT_USER_ID }),
      });

      if (res.status !== 201) {
        throw new Error(`Unexpected status: ${res.status}`);
      }

      const data: ApiChatSummary = await res.json();

      const newChat: Chat = {
        id: data.id,
        title: data.previewText ?? "New Chat",
        updatedAt: Date.parse(data.updatedAt) || Date.now(),
        messages: [],
      };

      dispatch({ type: "ADD_CHAT", payload: newChat });
      navigate(`/chats/${newChat.id}`);
    } catch (err) {
      console.error("Failed to create chat via API, falling back:", err);
      const fallbackChat: Chat = {
        id: generateId(),
        title: "New Chat",
        updatedAt: Date.now(),
        messages: [],
      };
      dispatch({ type: "ADD_CHAT", payload: fallbackChat });
      navigate(`/chats/${fallbackChat.id}`);
    }
  }, [dispatch, navigate]);

  const handleStartChatWithMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isLoading) return;

      setIsLoading(true);

      let newChat: Chat | null = null;

      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: DEFAULT_USER_ID }),
        });

        if (res.status !== 201) {
          throw new Error(`Unexpected status: ${res.status}`);
        }

        const data: ApiChatSummary = await res.json();

        newChat = {
          id: data.id,
          title: data.previewText ?? "New Chat",
          updatedAt: Date.parse(data.updatedAt) || Date.now(),
          messages: [],
        };
      } catch (err) {
        console.error("Failed to create chat via API, falling back:", err);
        newChat = {
          id: generateId(),
          title: "New Chat",
          updatedAt: Date.now(),
          messages: [],
        };
      }

      dispatch({ type: "ADD_CHAT", payload: newChat });
      navigate(`/chats/${newChat.id}`);

      const userMessage: Message = {
        id: generateId(),
        senderType: "student",
        content: trimmed,
        timestamp: Date.now(),
      };

      dispatch({
        type: "ADD_MESSAGE",
        payload: { chatId: newChat.id, message: userMessage },
      });

      const title =
        trimmed.length > 30 ? trimmed.substring(0, 30) + "..." : trimmed;
      dispatch({
        type: "UPDATE_CHAT_TITLE",
        payload: { chatId: newChat.id, title },
      });

      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/message`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chatId: newChat.id,
            content: trimmed,
          }),
        });

        if (res.status !== 201) {
          throw new Error(`Failed to send message: ${res.status}`);
        }

        const chatRes = await fetch(`${API_BASE_URL}/api/chat/${newChat.id}`);

        if (!chatRes.ok) {
          throw new Error(`Failed to fetch updated messages: ${chatRes.status}`);
        }

        const chatData: ApiChatResponse = await chatRes.json();
        const messages = chatData.messages.map(apiMessageToMessage);

        dispatch({
          type: "SET_CHAT_MESSAGES",
          payload: { chatId: newChat.id, messages },
        });
      } catch (err) {
        console.error("Failed to send message:", err);
        const errorMessage: Message = {
          id: generateId(),
          senderType: "tutor",
          content: "Sorry, I encountered an error. Please try again.",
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
    [dispatch, navigate, isLoading]
  );

  const handleDeleteChat = useCallback(
    async (chatId: string) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/chat/${chatId}`, {
          method: "DELETE",
        });

        if (res.status !== 204) {
          throw new Error(`Failed to delete chat: ${res.status}`);
        }

        dispatch({ type: "DELETE_CHAT", payload: { chatId } });

        if (currentChatId === chatId) {
          navigate("/chats");
        }
      } catch (err) {
        console.error("Failed to delete chat:", err);
      }
    },
    [dispatch, navigate, currentChatId]
  );

  if (isLoadingChats) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center animate-pulse">
            <span className="text-3xl">💬</span>
          </div>
          <p className="text-slate-400">Loading chats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden text-slate-100">
      {!isSidebarHidden && (
        <Sidebar
          chats={state.chats}
          onNewChat={handleNewChat}
          onDeleteChat={handleDeleteChat}
        />
      )}
      <main className="flex-1 min-w-0 overflow-hidden bg-slate-950">
        <Routes>
          <Route
            path="/"
            element={
              <ChatsHome
                onNewChat={handleNewChat}
                onStartChatWithMessage={handleStartChatWithMessage}
                isLoading={isLoading}
              />
            }
          />
          <Route
            path="/:chatId"
            element={
              <ChatPage
                state={state}
                dispatch={dispatch}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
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
