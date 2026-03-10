import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { Profile } from "@/db/entities/Profile";
import { convertQuestionAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Question } from "@/db/entities/Question";
import { ChatQuestion } from "@/db/entities/ChatQuestion";
import { QuestionStatus, QuestionType } from "@/helpers/types";
import { In } from "typeorm";

class QuestionAgent {

    async generate(question: Question): Promise<string> {
        
        const bamlInput = convertQuestionAgentToBaml(question);

        const bamlResponse = await b.QuestionAgentRequest(bamlInput);

        return bamlResponse;
    }


    async handleRequest(chatId: string, profileId: string, topics: string[] | null, questionTypes: QuestionType[] | null): Promise<string> {
        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: { 
                id: profileId 
            } 
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        const question = await AppDataSource.getRepository(Question).findOne({ 
            where: {
                ...(topics && { topic: In(topics) }),
                ...(questionTypes && { type: In(questionTypes) }),
            }
        });
        if (!question) {
            throw new Error("Question not found");
        }
        console.log(question)

        const answer = await this.generate(question);

        await AppDataSource.getRepository(ChatQuestion).insert({
            chatId: chatId,
            questionId: question.id,
            status: QuestionStatus.PENDING
        });

        return answer;
    }

}

export default new QuestionAgent();
