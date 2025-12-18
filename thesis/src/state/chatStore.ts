// API response type for messages
export type ApiMessageType = "student" | "tutor";

// Chat and Message types
export interface Message {
  id: string;
  role: ApiMessageType;
  content: string;
  timestamp: number;
}


export interface ApiMessage {
  id: string;
  type: ApiMessageType;
  content: string;
  created_at: string;
}

export interface ApiChatWithMessages {
  id: string;
  user_id: string;
  preview_text: string | null;
  created_at: string;
  updated_at: string;
  messages: ApiMessage[];
}

// Convert API message to internal Message format
export function apiMessageToMessage(apiMsg: ApiMessage): Message {
  return {
    id: apiMsg.id,
    role: apiMsg.type,
    content: apiMsg.content,
    timestamp: Date.parse(apiMsg.created_at) || Date.now(),
  };
}

export interface Chat {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

// State type
export interface ChatState {
  chats: Chat[];
}

// Action types
export type ChatAction =
  | { type: "ADD_CHAT"; payload: Chat }
  | { type: "SET_CHATS"; payload: Chat[] }
  | { type: "ADD_MESSAGE"; payload: { chatId: string; message: Message } }
  | { type: "UPDATE_CHAT_TITLE"; payload: { chatId: string; title: string } }
  | { type: "SET_CHAT_MESSAGES"; payload: { chatId: string; messages: Message[] } }
  | { type: "DELETE_CHAT"; payload: { chatId: string } };

// Generate unique ID
export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 11);
};

// Chat reducer
export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "ADD_CHAT":
      return {
        ...state,
        chats: [...state.chats, action.payload],
      };
    case "SET_CHATS":
      return {
        ...state,
        chats: action.payload,
      };
    case "ADD_MESSAGE":
      return {
        ...state,
        chats: state.chats.map((chat) =>
          chat.id === action.payload.chatId
            ? {
                ...chat,
                messages: [...chat.messages, action.payload.message],
                updatedAt: action.payload.message.timestamp,
              }
            : chat
        ),
      };
    case "UPDATE_CHAT_TITLE":
      return {
        ...state,
        chats: state.chats.map((chat) =>
          chat.id === action.payload.chatId
            ? { ...chat, title: action.payload.title }
            : chat
        ),
      };
    case "SET_CHAT_MESSAGES":
      return {
        ...state,
        chats: state.chats.map((chat) =>
          chat.id === action.payload.chatId
            ? { ...chat, messages: action.payload.messages }
            : chat
        ),
      };
    case "DELETE_CHAT":
      return {
        ...state,
        chats: state.chats.filter((chat) => chat.id !== action.payload.chatId),
      };
    default:
      return state;
  }
}

// Mock assistant responses
const mockResponses = [
  "That's a great question! Let me help you with that.",
  "I understand what you're asking. Here's what I think...",
  "Interesting! Based on my knowledge, I would say...",
  "Thanks for sharing that. Here's my perspective on it.",
  "Let me think about that for a moment... Here's my response.",
];

export const getRandomMockResponse = (): string => {
  return mockResponses[Math.floor(Math.random() * mockResponses.length)];
};

export const getRandomDelay = (): number => {
  return Math.floor(Math.random() * 400) + 400; // 400-800ms
};

// Initial state - now empty, will be populated from API
export const initialChatState: ChatState = {
  chats: [],
};
