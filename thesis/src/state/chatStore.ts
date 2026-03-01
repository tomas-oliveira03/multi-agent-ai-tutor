import type {
  Message,
  Chat,
  ChatState,
  ChatAction,
  ApiMessage,
} from "../types/chat";

// Re-export types for convenience
export type { Message, Chat, ChatState, ChatAction };


// Convert API message to internal Message format
export function apiMessageToMessage(apiMsg: ApiMessage): Message {
  return {
    id: apiMsg.id,
    senderType: apiMsg.senderType,
    content: apiMsg.content,
    timestamp: Date.parse(apiMsg.createdAt),
  };
}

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
