export enum WebSocketEvent {
    CONNECTION_STATUS = 'connectionStatus',
    CHAT_PREVIEW_TEXT_UPDATED = 'chatPreviewTextUpdated',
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
    };