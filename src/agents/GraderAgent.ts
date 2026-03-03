import { Message } from "@/db/entities/Message";
import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { Profile } from "@/db/entities/Profile";
import { convertGraderAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import RagHandler from "@/server/services/RagHandler";
import { Question } from "@/db/entities/Question";
import { QuestionType } from "@/helpers/types";
import { convertGradeAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";

class GraderAgent {

    async generate(question: Question, userAnswer: string) {
        
        const bamlInput = convertGraderAgentToBaml(question, userAnswer);

        const bamlResponse = await b.GraderAgentRequest(bamlInput);

        const parsedResponse = convertGradeAgentFromBaml(bamlResponse);

        return parsedResponse;
    }


    async handleRequest(chatId: string): Promise<string> {
        const chat = await AppDataSource.getRepository(Message).findOne({
            where: {
                chatId: chatId
            },
            order: {
                createdAt: "DESC"
            }
        });
        if (!chat) {
            throw new Error("Chat not found");
        }

        const question = await AppDataSource.getRepository(Question).findOne({
            where: {
                id: "fa36d51e-f61c-4e9d-8a51-e0c4b9ec47c5"
            }
        });
        if (!question) {
            throw new Error("Question not found");
        }

        const answer = await this.generate(question, chat.content);

        return answer.rationale;
    }

}

export default new GraderAgent();
