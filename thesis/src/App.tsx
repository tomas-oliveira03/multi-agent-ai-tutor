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
      <div className="flex-1 flex items-center justify-center bg-slate-950 h-full w-full">
        <div className="text-center max-w-md px-8">
          <div className="text-6xl mb-4">💬</div>
          <h2 className="text-2xl font-semibold text-slate-50 mb-2">
            Welcome to Chat
          </h2>
          <p className="text-slate-400 mb-6 leading-relaxed">
            Start a new conversation to get started.
          </p>
          <button
            onClick={onNewChat}
            className="px-6 py-3 bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 rounded-xl font-semibold transition-colors"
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
}: {
  state: ChatState;
  dispatch: React.Dispatch<ChatAction>;
  isLoading: boolean;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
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
    />
  );
}

// Main layout component
function AppLayout() {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [isLoading, setIsLoading] = useState(false);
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
    <div className="h-screen w-screen flex overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar chats={state.chats} onNewChat={handleNewChat} />
      <div className="flex-1 flex flex-col overflow-hidden">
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
              />
            }
          />
        </Routes>
      </div>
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
