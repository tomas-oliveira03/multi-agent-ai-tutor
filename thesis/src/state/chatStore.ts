// Chat and Message types
export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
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
  | { type: "ADD_MESSAGE"; payload: { chatId: string; message: Message } }
  | { type: "UPDATE_CHAT_TITLE"; payload: { chatId: string; title: string } };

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

// Mock seed data
export const initialChatState: ChatState = {
  chats: [
    {
      id: "chat-1",
      title: "React Best Practices",
      updatedAt: Date.now() - 3600000, // 1 hour ago
      messages: [
        {
          id: "msg-1-1",
          role: "user",
          content: "What are some React best practices I should follow?",
          timestamp: Date.now() - 3600000,
        },
        {
          id: "msg-1-2",
          role: "assistant",
          content:
            "Great question! Here are some key React best practices:\n\n1. **Use functional components** with hooks instead of class components\n2. **Keep components small** and focused on a single responsibility\n3. **Lift state up** only when necessary\n4. **Use TypeScript** for better type safety\n5. **Memoize expensive computations** with useMemo and useCallback",
          timestamp: Date.now() - 3590000,
        },
      ],
    },
    {
      id: "chat-2",
      title: "TypeScript Tips",
      updatedAt: Date.now() - 7200000, // 2 hours ago
      messages: [
        {
          id: "msg-2-1",
          role: "user",
          content: "Can you explain TypeScript generics?",
          timestamp: Date.now() - 7200000,
        },
        {
          id: "msg-2-2",
          role: "assistant",
          content:
            "Absolutely! Generics in TypeScript allow you to write reusable, type-safe code. They act as placeholders for types that are specified when the function or class is used.\n\nExample:\n```typescript\nfunction identity<T>(arg: T): T {\n  return arg;\n}\n```\n\nHere, `T` is a type variable that captures the type provided by the caller.",
          timestamp: Date.now() - 7190000,
        },
        {
          id: "msg-2-3",
          role: "user",
          content: "That makes sense! What about generic constraints?",
          timestamp: Date.now() - 7180000,
        },
        {
          id: "msg-2-4",
          role: "assistant",
          content:
            "Generic constraints let you limit what types can be used with a generic. Use the `extends` keyword:\n\n```typescript\ninterface HasLength {\n  length: number;\n}\n\nfunction logLength<T extends HasLength>(arg: T): void {\n  console.log(arg.length);\n}\n```\n\nNow `T` must have a `length` property!",
          timestamp: Date.now() - 7170000,
        },
      ],
    },
    {
      id: "chat-3",
      title: "Tailwind CSS Setup",
      updatedAt: Date.now() - 86400000, // 1 day ago
      messages: [
        {
          id: "msg-3-1",
          role: "user",
          content: "How do I set up Tailwind CSS with Vite?",
          timestamp: Date.now() - 86400000,
        },
        {
          id: "msg-3-2",
          role: "assistant",
          content:
            "Setting up Tailwind CSS with Vite is straightforward! Here are the steps:\n\n1. Install Tailwind and its Vite plugin:\n```bash\nnpm install tailwindcss @tailwindcss/vite\n```\n\n2. Add the plugin to `vite.config.ts`\n\n3. Import Tailwind in your CSS:\n```css\n@import \"tailwindcss\";\n```\n\nThat's it! You're ready to use Tailwind classes.",
          timestamp: Date.now() - 86390000,
        },
      ],
    },
  ],
};
