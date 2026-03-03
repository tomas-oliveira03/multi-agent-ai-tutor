import PreviewAgent from "@/agents/PreviewAgent";
import { AppDataSource } from "@/db";
import { Chat } from "@/db/entities/Chat";
import { webSocketEvents } from "./WebSocketEvents";


// Syncronously update the chat preview for a given chat ID
export async function updateChatPreview(userId: string, chatId: string): Promise<void> {
    try{
        console.log(`Updating chat preview for chat ID: ${chatId}...`);

        const chatPreview = await PreviewAgent.handleRequest(chatId);

        await AppDataSource.getRepository(Chat).update(
            { id: chatId }, 
            { 
                previewText: chatPreview,
                updatedAt: new Date()
            }
        );

        webSocketEvents.chatPreviewTextUpdated(userId, chatId, chatPreview);
        
    }
    catch(error){
        console.error("Error updating chat preview:", error);
    }
}