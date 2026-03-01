import { b } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { Profile } from "@/db/entities/Profile";
import { convertQuestionAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Question } from "@/db/entities/Question";

class QuestionAgent {

    async generate(question: Question): Promise<string> {
        
        const bamlInput = convertQuestionAgentToBaml(question);

        const bamlResponse = await b.QuestionAgentRequest(bamlInput);

        return bamlResponse;
    }


    async handleRequest(profileId: string): Promise<string> {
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
                difficultyLevel: profile.globalLevel, 
            }
        });
        if (!question) {
            throw new Error("Question not found");
        }

        const answer = await this.generate(question);

        return answer;
    }

}

export default new QuestionAgent();
