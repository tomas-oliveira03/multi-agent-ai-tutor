export type UserRole = "student" | "tutor";

export const WebSocketEvent = {
  CONNECTION_STATUS: "connectionStatus",
  CHAT_MESSAGE_COMPLETED: "chatMessageCompleted",
  CHAT_MESSAGE_FAILED: "chatMessageFailed",
  CHAT_PREVIEW_TEXT_UPDATED: "chatPreviewTextUpdated",
} as const;

export type WebSocketEvent =
  (typeof WebSocketEvent)[keyof typeof WebSocketEvent];

export const ConnectionStatus = {
  CONNECTED: "connected",
  DISCONNECTED: "disconnected",
} as const;

export type ConnectionStatus =
  (typeof ConnectionStatus)[keyof typeof ConnectionStatus];

export type WebSocketMessage =
  | {
      event: typeof WebSocketEvent.CONNECTION_STATUS;
      data: {
        status: ConnectionStatus;
        message: string;
      };
      timestamp: Date | string;
    }
  | {
      event: typeof WebSocketEvent.CHAT_MESSAGE_COMPLETED;
      data: {
        chatId: string;
        studentMessageId: string;
        tutorMessageId: string;
        content: string;
        createdAt: string;
      };
      timestamp: Date | string;
    }
  | {
      event: typeof WebSocketEvent.CHAT_MESSAGE_FAILED;
      data: {
        chatId: string;
        studentMessageId: string;
        error: string;
      };
      timestamp: Date | string;
    }
  | {
      event: typeof WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED;
      data: {
        chatId: string;
        previewText: string;
      };
      timestamp: Date | string;
    };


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

export interface ApiQueuedStudentMessage {
  id: string;
  content: string;
  createdAt: string;
}

export interface ApiQueueMessageResponse {
  jobId: string;
  status: "queued";
  studentMessage: ApiQueuedStudentMessage;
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

export interface PendingQueuedMessage {
  studentMessageId: string;
  chatId: string;
  content: string;
  createdAt: string;
  status: "queued" | "failed" | "completed";
  error?: string;
}
