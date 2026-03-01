export type UserRole = "student" | "tutor";


// ============================================
// INTERNAL APPLICATION TYPES
// ============================================
export interface Message {
  id: string;
  senderType: UserRole;
  content: string;
  timestamp: number;
}

export interface Chat {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

export interface ChatState {
  chats: Chat[];
}

export type ChatAction =
  | { type: "ADD_CHAT"; payload: Chat }
  | { type: "SET_CHATS"; payload: Chat[] }
  | { type: "ADD_MESSAGE"; payload: { chatId: string; message: Message } }
  | { type: "UPDATE_CHAT_TITLE"; payload: { chatId: string; title: string } }
  | { type: "SET_CHAT_MESSAGES"; payload: { chatId: string; messages: Message[] } }
  | { type: "DELETE_CHAT"; payload: { chatId: string } };


// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiMessage {
  id: string;
  senderType: UserRole;
  content: string;
  createdAt: string;
}

export interface ApiPostMessageResponse {
  id: string;
  content: string;
  createdAt: string;
}

export interface ApiChatSummary {
  id: string;
  userId: string;
  previewText: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiChatResponse {
  id: string;
  userId: string;
  previewText: string | null;
  createdAt: string;
  updatedAt: string;
  messages: ApiMessage[];
}
