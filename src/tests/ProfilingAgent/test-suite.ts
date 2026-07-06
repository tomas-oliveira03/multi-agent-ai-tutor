import { promises as fs } from "fs";
import path from "path";

import ProfilingAgent from "@/agents/ProfilingAgent";
import { convertRecentQuestionPerformanceToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import {
    Detail,
    QuestionGradeLabel,
    QuestionType,
    SenderType,
    Style,
    Tone,
} from "@/helpers/types";

interface ProfilingAgentProfileInput {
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

interface ProfilingAgentMessageInput {
    senderType: string;
    content: string;
}

interface ProfilingRecentPerformanceInput {
    question: string;
    topic: string;
    type: QuestionType;
    grade: QuestionGradeLabel;
}

interface ProfilingAgentCase {
    id: number;
    description: string;
    profile: ProfilingAgentProfileInput;
    messages: ProfilingAgentMessageInput[];
    recentQuestionPerformance: ProfilingRecentPerformanceInput[];
    expected?: {
        notes?: string;
        maxGlobalShift?: number;
        expectedDirection?: "up" | "down" | "stable";
        likelyTopics?: string[];
    };
}

interface ProfilingAgentResult {
    id: number;
    globalLevel: number | "error";
    confidence: number | "error";
    topicLevels: Record<string, number> | null;
    strengths: string[] | null;
    difficulties: string[] | null;
    preferedStyle: Style | "error";
    preferedDetail: Detail | "error";
    preferedTone: Tone | "error";
    summary: string;
    time_taken: number;
    error?: string;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/ProfilingAgent/inputs/profiles.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/ProfilingAgent/outputs/", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function parseSenderType(senderType: string): SenderType {
    if (senderType === SenderType.STUDENT) {
        return SenderType.STUDENT;
    }

    if (senderType === SenderType.TUTOR) {
        return SenderType.TUTOR;
    }

    throw new Error(`Unsupported senderType: ${senderType}`);
}

function toProfile(profile: ProfilingAgentProfileInput, caseId: number): Profile {
    return Object.assign(new Profile(), {
        id: `profiling-profile-${caseId}`,
        userId: `profiling-user-${caseId}`,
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

function toMessageHistory(messages: ProfilingAgentMessageInput[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `profiling-eval-${caseId}-${index + 1}`,
        chatId: `profiling-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<ProfilingAgentCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Profiling agent dataset must be a JSON array.");
    }

    return parsedDataset as ProfilingAgentCase[];
}

async function writeResults(outputPath: string, results: ProfilingAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: ProfilingAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const profile = toProfile(testCase.profile, testCase.id);
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const recentQuestionPerformance = testCase.recentQuestionPerformance.map((item) => (
                convertRecentQuestionPerformanceToBaml(item)
            ));
            const response = await ProfilingAgent.generate(profile, chatHistory, recentQuestionPerformance);
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                globalLevel: response.globalLevel,
                confidence: response.confidence,
                topicLevels: response.topicLevels,
                strengths: response.strengths,
                difficulties: response.difficulties,
                preferedStyle: response.preferedStyle,
                preferedDetail: response.preferedDetail,
                preferedTone: response.preferedTone,
                summary: response.summary,
                time_taken: timeTaken,
            });

            console.log(`Generated profile for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            const message = error instanceof Error ? error.message : String(error);

            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                globalLevel: "error",
                confidence: "error",
                topicLevels: null,
                strengths: null,
                difficulties: null,
                preferedStyle: "error",
                preferedDetail: "error",
                preferedTone: "error",
                summary: "error",
                time_taken: timeTaken,
                error: message,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Profiling agent evaluation failed.", error);
    process.exitCode = 1;
});
