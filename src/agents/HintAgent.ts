import { b } from "@/baml/baml_client";
import { convertHintAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { ChatQuestion } from "@/db/entities/ChatQuestion";
import { Message } from "@/db/entities/Message";
import { Question } from "@/db/entities/Question";
import { QuestionStatus } from "@/helpers/types";

class HintAgent {

    async generate(question: Question, chatHistory: Message[]): Promise<string> {
        const bamlInput = convertHintAgentToBaml(question, chatHistory);

        const bamlResponse = await b.HintAgentRequest(bamlInput);

        return bamlResponse;
    }

    async handleRequest(chatId: string): Promise<string | null> {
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

        const chatHistory = (await AppDataSource.getRepository(Message).find({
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

        return this.generate(latestChatQuestion.question, chatHistory);
    }
}

export default new HintAgent();
