import { promises as fs } from "fs";
import path from "path";

import QuestionAgent from "@/agents/QuestionAgent";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";
import {
    BloomLevel,
    Detail,
    QuestionAnswer,
    QuestionType,
    Style,
    Tone,
} from "@/helpers/types";

interface QuestionAgentProfileInput {
    globalLevel: number;
    confidence: number;
    topicLevels: Record<string, number>;
    strengths: string[];
    difficulties: string[];
    preferedStyle: Style;
    preferedDetail: Detail;
    preferedTone: Tone;
    summary: string;
}

interface QuestionAgentQuestionInput {
    id: string;
    topic: string;
    type: QuestionType;
    difficultyLevel: number;
    bloomLevel: BloomLevel;
    content: string;
    answer: QuestionAnswer;
    source: string;
}

interface QuestionAgentCase {
    id: number;
    profile: QuestionAgentProfileInput;
    question: QuestionAgentQuestionInput;
}

interface QuestionAgentResult {
    id: number;
    response: string;
    time_taken: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAgent/inputs/questions.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAgent/outputs/", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function toQuestion(question: QuestionAgentQuestionInput, caseId: number): Question {
    return Object.assign(new Question(), {
        id: question.id,
        topic: question.topic,
        type: question.type,
        difficultyLevel: question.difficultyLevel,
        bloomLevel: question.bloomLevel,
        content: question.content,
        answer: question.answer,
        source: question.source,
        createdAt: new Date(caseId),
    });
}

function toProfile(profile: QuestionAgentProfileInput, caseId: number): Profile {
    return Object.assign(new Profile(), {
        id: `question-profile-${caseId}`,
        userId: `question-user-${caseId}`,
        globalLevel: profile.globalLevel,
        confidence: profile.confidence,
        topicLevels: profile.topicLevels,
        strengths: profile.strengths,
        difficulties: profile.difficulties,
        preferedStyle: profile.preferedStyle,
        preferedDetail: profile.preferedDetail,
        preferedTone: profile.preferedTone,
        summary: profile.summary,
    });
}

async function loadDataset(datasetPath: string): Promise<QuestionAgentCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Question agent dataset must be a JSON array.");
    }

    return parsedDataset as QuestionAgentCase[];
}

async function writeResults(outputPath: string, results: QuestionAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: QuestionAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const question = toQuestion(testCase.question, testCase.id);
            const profile = toProfile(testCase.profile, testCase.id);
            const response = await QuestionAgent.generate(question, profile);
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                response,
                time_taken: timeTaken,
            });

            console.log(`Generated response for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                response: "error",
                time_taken: timeTaken,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Question agent evaluation failed.", error);
    process.exitCode = 1;
});
