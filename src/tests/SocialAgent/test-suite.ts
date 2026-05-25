import { promises as fs } from "fs";
import path from "path";

import SocialAgent from "@/agents/SocialAgent";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { Detail, SenderType, Style, Tone } from "@/helpers/types";

interface SocialAgentMessage {
    senderType: string;
    content: string;
}

interface SocialAgentCase {
    id: number;
    messages: SocialAgentMessage[];
}

interface SocialAgentResult {
    id: number;
    response: string;
    time_taken: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/SocialAgent/inputs/conversations.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/SocialAgent/outputs/", OUTPUT_FILE_NAME);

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

function toMessageHistory(messages: SocialAgentMessage[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `social-eval-${caseId}-${index + 1}`,
        chatId: `social-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<SocialAgentCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Social agent dataset must be a JSON array.");
    }

    return parsedDataset as SocialAgentCase[];
}

async function writeResults(outputPath: string, results: SocialAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

function buildDefaultProfile(caseId: number): Profile {
    return Object.assign(new Profile(), {
        id: `social-profile-${caseId}`,
        userId: `social-user-${caseId}`,
        globalLevel: 2,
        confidence: 60,
        topicLevels: {
            "Revolução Francesa": 2,
        },
        strengths: ["Mostra vontade de aprender"],
        difficulties: ["Beneficia de instruções claras"],
        preferedStyle: Style.DIRECT,
        preferedDetail: Detail.MEDIUM,
        preferedTone: Tone.NEUTRAL,
        summary: "Aluno do 3.º ciclo que beneficia de respostas curtas e objetivas.",
    });
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: SocialAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const profile = buildDefaultProfile(testCase.id);
            const response = await SocialAgent.generate(profile, chatHistory);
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
    console.error("Social agent evaluation failed.", error);
    process.exitCode = 1;
});
