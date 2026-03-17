import { b } from "@/baml/baml_client";
import { convertSocialAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Message } from "@/db/entities/Message";
import MemoryService from "@/server/services/MemoryService";
import { MemoryAgentName } from "@/helpers/types";

class SocialAgent {

    async generate(chatHistory: Message[]): Promise<string> {
        const bamlInput = convertSocialAgentToBaml(chatHistory);

        const bamlResponse = await b.SocialAgentRequest(bamlInput);
        return bamlResponse;
    }

    async handleRequest(chatId: string): Promise<string> {
        const chatHistory = await MemoryService.getRecentMessagesForAgent(chatId, MemoryAgentName.SOCIAL);

        return this.generate(chatHistory);
    }
}

export default new SocialAgent();
