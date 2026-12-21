# Frontend: TutorApp

The learner's web interface for the adaptive tutor: conversations with real-time replies, learning statistics and account settings. The interface is in European Portuguese.

[Project overview](../README.md) · [Backend](../backend/README.md) · [Thesis (PDF)](../Thesis.pdf)

## Stack

| Concern | Technology |
| --- | --- |
| UI | React 19, TypeScript 5.9 |
| Routing | React Router 7 |
| Styling | Tailwind CSS 4 |
| Build and development | Vite 7 |
| Linting | ESLint 9 |

State uses a React reducer, and charts are drawn without a chart library.

## Getting started

You need Node.js 20.19+ or 22.12+, and the [backend](../backend/README.md#getting-started) API **and worker** running on port 3001.

Run these from `frontend/`:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173, create an account and start a conversation.

| Command | Description |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Configuration

There are no environment variables. The API address is a constant, `API_BASE_URL = "http://localhost:3001"`, repeated in four files:

- [`src/pages/Login.tsx`](src/pages/Login.tsx)
- [`src/pages/Register.tsx`](src/pages/Register.tsx)
- [`src/pages/Chat.tsx`](src/pages/Chat.tsx)
- [`src/components/StatisticsDashboard.tsx`](src/components/StatisticsDashboard.tsx)

To use another backend, change all four. The WebSocket address comes from the login response, so it must also be changed in the backend.

## Pages

| Route | Access | Contents |
| --- | --- | --- |
| `/` | Public | Landing page |
| `/login`, `/register` | Guests only | Authentication |
| `/chats` | Signed in | Conversation list and new conversation |
| `/chats/:chatId` | Signed in | Conversation with the tutor |
| `/chats/statistics` | Signed in | Level, confidence, topics, strengths and preference history |
| `/chats/settings` | Signed in | Password change; the other sections are marked "Em breve" (coming soon) |

## How it works

**Sending a message.** The message appears immediately and is sent to `POST /api/chat/message`. The API replies `202`, and the tutor's answer arrives later over the WebSocket. Until then the message shows as queued, or as failed if something goes wrong.

**Real-time connection.** [`Chat.tsx`](src/pages/Chat.tsx) opens the WebSocket and reconnects 1.5 seconds after a drop. It handles these events:

| Event | Effect |
| --- | --- |
| `connectionStatus` | Updates the connection state |
| `chatPreviewTextUpdated` | Updates the conversation title |
| `chatMessageCompleted` | Adds the tutor's reply |
| `chatMessageFailed` | Marks the message as failed |

**Session.** [`auth.ts`](src/lib/auth.ts) keeps the token, user and WebSocket details in `localStorage`. A `401` response signs the user out.

**State.** [`chatStore.ts`](src/state/chatStore.ts) contains the reducer for conversations and messages.

## Project structure

```text
frontend/
├── public/                         Static files
├── src/
│   ├── components/
│   │   ├── ChatWindow.tsx          Messages and composer
│   │   ├── Sidebar.tsx             Conversations and user menu
│   │   ├── StatisticsDashboard.tsx Learner statistics
│   │   └── ConfirmDialog.tsx       Confirmation dialog
│   ├── lib/auth.ts                 Session storage
│   ├── pages/                      Home, Login, Register, Chat
│   ├── state/chatStore.ts          Chat reducer
│   ├── types/                      Chat and profile types
│   ├── App.tsx                     Routes and access guards
│   └── main.tsx                    Entry point
└── vite.config.ts
```

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Sign-in or registration cannot reach the server | The API is not running on port 3001 |
| A message stays queued | The backend worker is not running |
| Replies do not appear until a refresh | The WebSocket is disconnected |
| Statistics are empty | The profile has no history yet; it updates every 10 messages. For demo data, see `seed:profile-history` in the [backend commands](../backend/README.md#commands) |

## Known limitations

- Deleting a conversation fails, because the backend has no matching route.
- Current difficulties may be missing from statistics, because the API does not return them.
- `npm run lint` reports three existing errors. The production build succeeds.
- There are no automated tests.

## Licence

The source code is licensed under [PolyForm Noncommercial 1.0.0](../LICENSE.md): non-commercial use only. See the [project licence summary](../README.md#licence) for the thesis, images and datasets.
