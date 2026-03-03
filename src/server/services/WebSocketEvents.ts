import { AppDataSource } from "@/db";
import { User } from "@/db/entities/User";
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
}


export const webSocketEvents = new WebSocketEvents();

