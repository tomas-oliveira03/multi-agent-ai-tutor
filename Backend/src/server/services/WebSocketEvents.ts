import { ConnectionStatus, WebSocketEvent } from "@/helpers/websocket-types";
import { logger } from "@/lib/logger";
import { webSocketManager } from "./WebsocketManager";


class WebSocketEvents {

    // Send message when user connects to WebSocket
    userConnectedToWebsocket(userId: string) {
        try {
            const message = {
                event: WebSocketEvent.CONNECTION_STATUS as WebSocketEvent.CONNECTION_STATUS,
                data: {
                    status: ConnectionStatus.CONNECTED,
                    message: 'WebSocket connection established successfully',
                },
                timestamp: new Date()
            };

            webSocketManager.sendToUser(userId, message)
        }
        catch(error){
            logger.error(error instanceof Error ? error.message : String(error))
        }
    }

    chatPreviewTextUpdated(userId: string, chatId: string, previewText: string) {
        try {
            const message = {
                event: WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED as WebSocketEvent.CHAT_PREVIEW_TEXT_UPDATED,
                data: {
                    chatId,
                    previewText
                },
                timestamp: new Date()
            };

            webSocketManager.sendToUser(userId, message)
        }
        catch(error){
            logger.error(error instanceof Error ? error.message : String(error))
        }
    }

    chatMessageCompleted(
        userId: string,
        chatId: string,
        studentMessageId: string,
        tutorMessageId: string,
        content: string,
        createdAt: string,
    ) {
        try {
            const message = {
                event: WebSocketEvent.CHAT_MESSAGE_COMPLETED as WebSocketEvent.CHAT_MESSAGE_COMPLETED,
                data: {
                    chatId,
                    studentMessageId,
                    tutorMessageId,
                    content,
                    createdAt,
                },
                timestamp: new Date(),
            };

            webSocketManager.sendToUser(userId, message);
        }
        catch(error){
            logger.error(error instanceof Error ? error.message : String(error))
        }
    }

    chatMessageFailed(userId: string, chatId: string, studentMessageId: string, errorMessage: string) {
        try {
            const message = {
                event: WebSocketEvent.CHAT_MESSAGE_FAILED as WebSocketEvent.CHAT_MESSAGE_FAILED,
                data: {
                    chatId,
                    studentMessageId,
                    error: errorMessage,
                },
                timestamp: new Date(),
            };

            webSocketManager.sendToUser(userId, message);
        }
        catch(error){
            logger.error(error instanceof Error ? error.message : String(error))
        }
    }
}


export const webSocketEvents = new WebSocketEvents();
