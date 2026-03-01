import { Message } from "@/db/entities/Message";
import { ChatRole } from "@/baml/baml_client";
import type { ChatMessage, ExplanationAgentInput } from "@/baml/baml_client";
import { SenderType } from "@/helpers/types";
import { Profile } from "@/db/entities/Profile";

// Helper functions
export function convertChatHistoryToBaml(chatHistory: Message[]): ChatMessage[] {
    return chatHistory.map(msg => ({
        role: msg.senderType === SenderType.STUDENT ? ChatRole.Student : ChatRole.Tutor,
        content: msg.content,
    }));
}




// Agent-specific functions can be added here
export function convertOrchestratorAgentToBaml(chatHistory: Message[]): ChatMessage[] {
    const chat = convertChatHistoryToBaml(chatHistory);
    return chat;
}


export function convertExplanationAgentToBaml(profile: Profile, question: string, contextChunks: string[], chatHistory: Message[]): ExplanationAgentInput {
    const chat = convertChatHistoryToBaml(chatHistory);
    return {
        chatHistory: chat,
        question: question,
        student_level: profile.globalLevel,
        context_chunks: contextChunks,
    }

}