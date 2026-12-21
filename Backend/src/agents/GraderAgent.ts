import { Message } from "@/db/entities/Message";
import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { convertGraderAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";
import { QuestionStatus } from "@/helpers/types";
import { convertGradeAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";
import { ChatQuestion } from "@/db/entities/ChatQuestion";

class GraderAgent {

    async generate(question: Question, userAnswer: string, profile: Profile) {
        
        const bamlInput = convertGraderAgentToBaml(question, userAnswer, profile);

        const bamlResponse = await b.GraderAgentRequest(bamlInput);

        const parsedResponse = convertGradeAgentFromBaml(bamlResponse);

        return parsedResponse;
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

        const lastMessage = await AppDataSource.getRepository(Message).findOne({
            where: {
                chatId: chatId
            },
            order: {
                createdAt: "DESC"
            }
        });
        if (!lastMessage) {
            throw new Error("Last message not found");
        }

        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: {
                id: profileId
            }
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        const answer = await this.generate(latestChatQuestion.question, lastMessage.content, profile);
        const gradedAt = new Date();

        
        await AppDataSource.getRepository(ChatQuestion).update({
            id: latestChatQuestion.id
        }, {
            status: QuestionStatus.ANSWERED,
            answeredAt: gradedAt,
            gradeLabel: answer.grade,
            gradedAt,
        });

        return answer.rationale;
    }

}

export default new GraderAgent();
