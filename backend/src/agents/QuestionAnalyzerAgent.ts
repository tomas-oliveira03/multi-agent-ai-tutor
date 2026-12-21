import { b } from "@/baml/baml_client";
import { convertQuestionAnalyzerToBaml } from "@/baml/baml_converter/convert-to-baml";
import { convertQuestionAnalyzerFromBaml } from "@/baml/baml_converter/convert-from-baml";
import { Question } from "@/db/entities/Question";
import { BloomLevel, QuestionAnswer, QuestionType } from "@/helpers/types";

class QuestionAnalyzerAgent {

    async generate(question: {
        topic: string;
        type: QuestionType;
        content: string;
        answer: QuestionAnswer;
        source: string;
    }): Promise<{
        difficultyLevel: number;
        bloomLevel: BloomLevel;
    }> {

        const bamlInput = convertQuestionAnalyzerToBaml(question);

        const bamlResponse = await b.QuestionAnalyzerRequest(bamlInput);

        const parsedResponse = convertQuestionAnalyzerFromBaml(bamlResponse);

        return {
            bloomLevel: parsedResponse.bloomLevel,
            difficultyLevel: parsedResponse.difficultyLevel,
        };
    }

}

export default new QuestionAnalyzerAgent();
