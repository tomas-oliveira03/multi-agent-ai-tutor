import { promises as fs } from "fs";
import path from "path";

import GraderAgent from "@/agents/GraderAgent";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";
import {
    BloomLevel,
    Detail,
    QuestionAnswer,
    QuestionGradeLabel,
    QuestionType,
    Style,
    Tone,
} from "@/helpers/types";

interface GraderAgentProfileInput {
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

interface GraderAgentQuestionInput {
    id: string;
    topic: string;
    type: QuestionType;
    difficultyLevel: number;
    bloomLevel: BloomLevel;
    content: string;
    answer: QuestionAnswer;
    source: string;
}

interface GraderAgentCase {
    id: number;
    profile: GraderAgentProfileInput;
    question: GraderAgentQuestionInput;
    studentAnswer: string;
}

interface GraderAgentResult {
    id: number;
    grade: QuestionGradeLabel | "error";
    student_answer_interpreted: string;
    rationale: string;
    time_taken: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/GraderAgent/inputs/grades.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/GraderAgent/outputs/", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function toQuestion(question: GraderAgentQuestionInput, caseId: number): Question {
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

function toProfile(profile: GraderAgentProfileInput, caseId: number): Profile {
    return Object.assign(new Profile(), {
        id: `grader-profile-${caseId}`,
        userId: `grader-user-${caseId}`,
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

async function loadDataset(datasetPath: string): Promise<GraderAgentCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Grader agent dataset must be a JSON array.");
    }

    return parsedDataset as GraderAgentCase[];
}

async function writeResults(outputPath: string, results: GraderAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: GraderAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const question = toQuestion(testCase.question, testCase.id);
            const profile = toProfile(testCase.profile, testCase.id);
            const response = await GraderAgent.generate(question, testCase.studentAnswer, profile);
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                grade: response.grade,
                student_answer_interpreted: response.studentAnswerInterpreted,
                rationale: response.rationale,
                time_taken: timeTaken,
            });

            console.log(`Generated response for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                grade: "error",
                student_answer_interpreted: "error",
                rationale: "error",
                time_taken: timeTaken,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Grader agent evaluation failed.", error);
    process.exitCode = 1;
});
