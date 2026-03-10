import { b } from "@/baml/baml_client";
import { convertSocialAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";

class SocialAgent {

    async generate(chatHistory: Message[]): Promise<string> {
        const bamlInput = convertSocialAgentToBaml(chatHistory);

        const bamlResponse = await b.SocialAgentRequest(bamlInput);
        return bamlResponse;
    }

    async handleRequest(chatId: string): Promise<string> {
        const chatHistory = (await AppDataSource.getRepository(Message).find({
            where: {
                chatId: chatId
            },
            order: {
                createdAt: "DESC"
            },
            take: 5
        })).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

        return this.generate(chatHistory);
    }
}

export default new SocialAgent();
