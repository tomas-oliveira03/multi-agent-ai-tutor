import { b } from "@/baml/baml_client";
import { convertPreviewAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";

class PreviewAgent {

    async generate(chatHistory: Message[]): Promise<string> {
        const bamlInput = convertPreviewAgentToBaml(chatHistory);

        const bamlResponse = await b.PreviewAgentRequest(bamlInput);
        return bamlResponse;
    }

    async handleRequest(chatId: string): Promise<string> {
        const chatHistory = await AppDataSource.getRepository(Message).find({
            where: {
                chatId: chatId
            },
            order: {
                createdAt: "ASC"
            },
            take: 2
        });
        if (chatHistory.length === 0) {
            throw new Error("No messages found for this chat");
        }

        const textPreview = this.generate(chatHistory);

        return textPreview;
    }
}

export default new PreviewAgent();
