import { Message } from "@/db/entities/Message";
import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { Profile } from "@/db/entities/Profile";
import { convertExplanationAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import RagHandler from "@/server/services/RagHandler";

class ExplanationAgent {

    async generate(profile: Profile, question: string, contextChunks: string[], chatHistory: Message[]): Promise<string> {
        
        const bamlInput = convertExplanationAgentToBaml(profile, question, contextChunks, chatHistory);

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

        let chatHistory = (await AppDataSource.getRepository(Message).find({ 
            where: {
                chatId: chatId 
            }, 
            order: {
                createdAt: "DESC" 
            },
            take: 5
        })).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

        if (chatHistory.length === 0) {
            throw new Error("Chat history not found");
        }
        const question = chatHistory[chatHistory.length - 1]!.content;
        chatHistory = chatHistory.slice(0, -1);

        const contextChunks = await RagHandler.query(question);

        const answer = await this.generate(profile, question, contextChunks, chatHistory);

        return answer;
    }

}

export default new ExplanationAgent();
