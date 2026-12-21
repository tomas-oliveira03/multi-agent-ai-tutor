import { b } from "@/baml/baml_client";
import { convertHintAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { ChatQuestion } from "@/db/entities/ChatQuestion";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";
import { MemoryAgentName, QuestionStatus } from "@/helpers/types";
import MemoryService from "@/server/services/MemoryService";

class HintAgent {

    async generate(question: Question, chatHistory: Message[], profile: Profile): Promise<string> {
        const bamlInput = convertHintAgentToBaml(question, chatHistory, profile);

        const bamlResponse = await b.HintAgentRequest(bamlInput);

        return bamlResponse;
    }

    async handleRequest(profileId: string, chatId: string): Promise<string | null> {
        const latestChatQuestion = await AppDataSource.getRepository(ChatQuestion).findOne({
            where: {
                chatId: chatId,
                status: QuestionStatus.PENDING
            },
            order: {
                createdAt: "DESC"
            },
            relations: {
                question: true
            }
        });
        if (!latestChatQuestion) {
            return null;
        }
        if (!latestChatQuestion.question) {
            throw new Error("Question not found");
        }

        const chatHistory = await MemoryService.getRecentMessagesForAgent(chatId, MemoryAgentName.HINT);
        if (chatHistory.length === 0) {
            throw new Error("Chat history not found");
        }

        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: {
                id: profileId
            }
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        return this.generate(latestChatQuestion.question, chatHistory, profile);
    }
}

export default new HintAgent();
