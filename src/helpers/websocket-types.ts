export enum WebSocketEvent {
    CONNECTION_STATUS = 'connectionStatus',
    CHAT_PREVIEW_TEXT_UPDATED = 'chatPreviewTextUpdated',
    CHAT_MESSAGE_COMPLETED = 'chatMessageCompleted',
    CHAT_MESSAGE_FAILED = 'chatMessageFailed',
}

export enum ConnectionStatus {
    CONNECTED = 'connected',
    DISCONNECTED = 'disconnected'
}

export type WebSocketMessage =
    {
        event: WebSocketEvent.CONNECTION_STATUS;
        data: {
            status: ConnectionStatus;
            message: string;
        };
        timestamp: Date;
    }
    |
    {
        event: WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED;
        data: {
            chatId: string;
            previewText: string;
        };
        timestamp: Date;
    }
    |
    {
        event: WebSocketEvent.CHAT_MESSAGE_COMPLETED;
        data: {
            chatId: string;
            studentMessageId: string;
            tutorMessageId: string;
            content: string;
            createdAt: string;
        };
        timestamp: Date;
    }
    |
    {
        event: WebSocketEvent.CHAT_MESSAGE_FAILED;
        data: {
            chatId: string;
            studentMessageId: string;
            error: string;
        };
        timestamp: Date;
    };
