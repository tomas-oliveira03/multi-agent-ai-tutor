import { b } from "@/baml/baml_client";
import { convertQuestionSelectorAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";
import { convertQuestionSelectorAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";
import { Question } from "@/db/entities/Question";
import { QuestionSelectorResult } from "@/helpers/types";

class QuestionSelectorAgent {

    async generate(chatHistory: Message[], existingQuestionsForTopics: string[]): Promise<QuestionSelectorResult> {
        const bamlInput = convertQuestionSelectorAgentToBaml(chatHistory, existingQuestionsForTopics);

        const bamlResponse = await b.QuestionSelectorAgentRequest(
            bamlInput.chatHistory,
            bamlInput.existingQuestionsForTopics,
        );

        const parsedResponse = convertQuestionSelectorAgentFromBaml(bamlResponse);

        return parsedResponse;
    }

    async handleRequest(chatId: string): Promise<QuestionSelectorResult> {
        const chatHistory = (await AppDataSource.getRepository(Message).find({ 
            where: {
                chatId: chatId
            }, 
            order: {
                createdAt: "DESC" 
            },
            take: 5
        })).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());;

        const topicRows = await AppDataSource.getRepository(Question)
            .createQueryBuilder("question")
            .select("DISTINCT question.topic", "topic")
            .orderBy("question.topic", "ASC")
            .getRawMany<{ topic: string }>();

        const existingQuestionsForTopics = topicRows.map(({ topic }) => topic);

        const result = this.generate(chatHistory, existingQuestionsForTopics);
        return result
    }
}

export default new QuestionSelectorAgent();
