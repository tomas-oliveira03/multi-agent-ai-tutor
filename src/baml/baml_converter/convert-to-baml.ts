import { Message } from "@/db/entities/Message";
import { ChatRole } from "@/baml/baml_client";
import type { ChatMessage } from "@/baml/baml_client";
import { SenderType } from "@/helpers/types";

// Helper functions
export function convertChatHistoryToBaml(chatHistory: Message[]): ChatMessage[] {
    return chatHistory.map(msg => ({
        role: msg.senderType === SenderType.STUDENT ? ChatRole.Student : ChatRole.Tutor,
        content: msg.content,
    }));
}




// Agent-specific functions can be added here
export function orchestratorAgentToBaml(chatHistory: Message[]): ChatMessage[] {
    const chat = convertChatHistoryToBaml(chatHistory);
    return chat;
}
