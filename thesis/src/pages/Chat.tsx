import { useReducer, useState, useCallback, useEffect } from "react";
import {
  Routes,
  Route,
  useParams,
  useNavigate,
  Navigate,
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
  ApiMessage,
} from "../types/chat";

const API_BASE_URL = "http://localhost:8000";
const DEFAULT_USER_ID = "03ab5d03-1e3c-4ffe-a7d5-e2cc324faa92";

function ChatsHome({ chats, onNewChat }: { chats: Chat[]; onNewChat: () => void }) {
  if (chats.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center h-full w-full">
        <div className="text-center max-w-md px-8">
          <div className="h-24 w-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center glow-effect">
            <span className="text-5xl">💬</span>
          </div>
          <h2 className="text-3xl font-bold text-white mb-3">
            No conversations yet
          </h2>
          <p className="text-slate-400 mb-8 leading-relaxed">
            Start a conversation and experience the future of AI-powered chat.
          </p>
          <button
            onClick={onNewChat}
            className="px-8 py-4 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-semibold shadow-lg hover:shadow-cyan-500/25 hover:scale-105 active:scale-95 transition-all"
          >
            Start New Chat
          </button>
        </div>
      </div>
    );
  }

  const sortedChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  return <Navigate to={`/chats/${sortedChats[0].id}`} replace />;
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

  useEffect(() => {
    if (!chatId) return;

    const fetchMessages = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/chats/${chatId}`);

        if (!res.ok) {
          throw new Error(`Failed to fetch chat: ${res.status}`);
        }

        const data: ApiChatResponse = await res.json();
        const messages = data.messages.map(apiMessageToMessage).reverse();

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
        role: "student",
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
        const res = await fetch(`${API_BASE_URL}/api/messages/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            content: content,
          }),
        });

        if (res.status !== 201) {
          throw new Error(`Failed to send message: ${res.status}`);
        }

        // After sending, fetch the updated messages to get the tutor's response
        const chatRes = await fetch(`${API_BASE_URL}/api/chats/${chatId}`);
        
        if (!chatRes.ok) {
          throw new Error(`Failed to fetch updated messages: ${chatRes.status}`);
        }

        const chatData: ApiChatResponse = await chatRes.json();
        const messages = chatData.messages.map(apiMessageToMessage).reverse();

        dispatch({
          type: "SET_CHAT_MESSAGES",
          payload: { chatId, messages },
        });
      } catch (err) {
        console.error("Failed to send message:", err);
        const errorMessage: Message = {
          id: generateId(),
          role: "tutor",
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
  const toggleSidebar = useCallback(() => {
    setIsSidebarHidden((v) => !v);
  }, []);
  const navigate = useNavigate();
  const { chatId: currentChatId } = useParams<{ chatId: string }>();

  useEffect(() => {
    const fetchChats = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/chats/users/${DEFAULT_USER_ID}`
        );

        if (!res.ok) {
          throw new Error(`Failed to fetch chats: ${res.status}`);
        }

        const data: ApiChatSummary[] = await res.json();

        const fetchedChats: Chat[] = data.map((apiChat) => ({
          id: apiChat.id,
          title: apiChat.preview_text ?? "New Chat",
          updatedAt: Date.parse(apiChat.updated_at) || Date.now(),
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
      const res = await fetch(`${API_BASE_URL}/api/chats/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: DEFAULT_USER_ID }),
      });

      if (res.status !== 201) {
        throw new Error(`Unexpected status: ${res.status}`);
      }

      const data: ApiChatSummary = await res.json();

      const newChat: Chat = {
        id: data.id,
        title: data.preview_text ?? "New Chat",
        updatedAt: Date.parse(data.updated_at) || Date.now(),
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

  const handleDeleteChat = useCallback(
    async (chatId: string) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/chats/${chatId}`, {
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
            element={<ChatsHome chats={state.chats} onNewChat={handleNewChat} />}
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
