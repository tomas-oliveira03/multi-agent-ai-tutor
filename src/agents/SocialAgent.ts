import { b } from "@/baml/baml_client";
import { convertSocialAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import MemoryService from "@/server/services/MemoryService";
import { MemoryAgentName } from "@/helpers/types";

class SocialAgent {

    async generate(profile: Profile, chatHistory: Message[]): Promise<string> {
        const bamlInput = convertSocialAgentToBaml(chatHistory, profile);

        const bamlResponse = await b.SocialAgentRequest(bamlInput);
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

        const chatHistory = await MemoryService.getRecentMessagesForAgent(chatId, MemoryAgentName.SOCIAL);

        return this.generate(profile, chatHistory);
    }
}

export default new SocialAgent();
