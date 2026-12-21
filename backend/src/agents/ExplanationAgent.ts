import { Message } from "@/db/entities/Message";
import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { Profile } from "@/db/entities/Profile";
import { convertExplanationAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { MemoryAgentName } from "@/helpers/types";
import RagHandler, { QDRANT_SUBJECT_COLLECTION } from "@/server/services/RagHandler";
import MemoryRetrievalService from "@/server/services/MemoryRetrievalService";
import MemoryReviewService from "@/server/services/MemoryReviewService";
import MemoryService from "@/server/services/MemoryService";

class ExplanationAgent {

    async generate(
        profile: Profile,
        question: string,
        contextChunks: string[],
        chatHistory: Message[],
        relevantMemories: string[],
        relevantEpisodes: string[],
    ): Promise<string> {
        
        const bamlInput = convertExplanationAgentToBaml(profile, question, contextChunks, chatHistory, relevantMemories, relevantEpisodes);

        const bamlResponse = await b.ExplanationAgentRequest(bamlInput);

        return bamlResponse;
    }


    async handleRequest(profileId: string, chatId: string): Promise<string> {
        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: { 
                id: profileId 
            } 
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        const chatHistory = await MemoryService.getRecentMessagesForAgent(chatId, MemoryAgentName.EXPLANATION);
        if (chatHistory.length === 0) {
            throw new Error("Chat history not found");
        }

        const question = chatHistory[chatHistory.length - 1]!;
        const previousMessages = chatHistory.slice(0, -1);
        const relevantMemoryMatches = await MemoryRetrievalService.getRelevantMemoryMatches({
            userId: profile.userId,
            query: question.content,
            limit: 4,
        });
        const relevantMemories = relevantMemoryMatches.map((match) => match.text);
        const relevantEpisodes = await MemoryRetrievalService.getRelevantEpisodes({
            userId: profile.userId,
            chatId,
            query: question.content,
            limit: 2,
        });

        const contextChunks = await RagHandler.query(
            question.content,
            QDRANT_SUBJECT_COLLECTION,
        );

        const answer = await this.generate(profile, question.content, contextChunks, previousMessages, relevantMemories, relevantEpisodes);

        await MemoryReviewService.markMemoriesRetrieved(
            relevantMemoryMatches.map((match) => match.id),
        );

        return answer;
    }

}

export default new ExplanationAgent();
