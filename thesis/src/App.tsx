import { useReducer, useState, useCallback } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useParams,
  useNavigate,
  Navigate,
} from "react-router-dom";
import Sidebar from "./components/Sidebar";
import ChatWindow from "./components/ChatWindow";
import {
  chatReducer,
  initialChatState,
  generateId,
  getRandomMockResponse,
  getRandomDelay,
  type Chat,
  type Message,
  type ChatState,
  type ChatAction,
} from "./state/chatStore";

// Home component - redirects to most recent chat or shows empty state
function Home({
  chats,
  onNewChat,
}: {
  chats: Chat[];
  onNewChat: () => void;
}) {
  if (chats.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center h-full w-full">
        <div className="text-center max-w-md px-8">
          <div className="h-24 w-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center glow-effect">
            <span className="text-5xl">💬</span>
          </div>
          <h2 className="text-3xl font-bold text-white mb-3">
            Welcome to{" "}
            <span className="gradient-text" style={{ fontWeight: "bold" }}>
              ChatApp
            </span>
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

  // Redirect to most recent chat
  const sortedChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  return <Navigate to={`/chat/${sortedChats[0].id}`} replace />;
}

// Chat page component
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

  const handleSendMessage = useCallback(
    (content: string) => {
      if (!chatId || !chat) return;

      // Add user message
      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content,
        timestamp: Date.now(),
      };

      dispatch({
        type: "ADD_MESSAGE",
        payload: { chatId, message: userMessage },
      });

      // Update title if it's the first message
      if (chat.messages.length === 0) {
        const title =
          content.length > 30 ? content.substring(0, 30) + "..." : content;
        dispatch({
          type: "UPDATE_CHAT_TITLE",
          payload: { chatId, title },
        });
      }

      // Simulate assistant response
      setIsLoading(true);
      setTimeout(() => {
        const assistantMessage: Message = {
          id: generateId(),
          role: "assistant",
          content: getRandomMockResponse(),
          timestamp: Date.now(),
        };

        dispatch({
          type: "ADD_MESSAGE",
          payload: { chatId, message: assistantMessage },
        });
        setIsLoading(false);
      }, getRandomDelay());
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

// Main layout component
function AppLayout() {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarHidden, setIsSidebarHidden] = useState(false);
  const toggleSidebar = useCallback(() => {
    setIsSidebarHidden((v) => !v);
  }, []);
  const navigate = useNavigate();

  const handleNewChat = useCallback(() => {
    const newChat: Chat = {
      id: generateId(),
      title: "New Chat",
      updatedAt: Date.now(),
      messages: [],
    };

    dispatch({ type: "ADD_CHAT", payload: newChat });
    navigate(`/chat/${newChat.id}`);
  }, [navigate]);

  return (
    <div className="h-screen flex overflow-hidden text-slate-100">
      {!isSidebarHidden && <Sidebar chats={state.chats} onNewChat={handleNewChat} />}
      <main className="flex-1 min-w-0 overflow-hidden bg-slate-950">
        <Routes>
          <Route
            path="/"
            element={<Home chats={state.chats} onNewChat={handleNewChat} />}
          />
          <Route
            path="/chat/:chatId"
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

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;
