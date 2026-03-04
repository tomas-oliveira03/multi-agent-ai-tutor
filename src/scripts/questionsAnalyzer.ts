import "dotenv/config";
import "tsconfig-paths/register";
import fs from "fs";
import path from "path";
import z from "zod";
import { QuestionType, QuestionAnswer } from "@/helpers/types";
import QuestionAnalyzerAgent from "@/agents/QuestionAnalyzerAgent";

const CONCURRENCY = 5;

const baseQuestionSchema = z.object({
    topic: z.string().min(1),
    type: z.nativeEnum(QuestionType),
    question: z.string().min(1),
    payload: z.unknown(),
    source: z.string().min(1),
});

const trueFalsePayloadSchema = z.object({
    correctOption: z.boolean(),
});

const multipleChoicePayloadSchema = z.object({
    options: z.array(
        z.object({
            id: z.string().min(1),
            text: z.string().min(1),
        }),
    ).min(2),
    correctOptionId: z.string().min(1),
});

const exampleAnswerPayloadSchema = z.object({
    exampleOfCorrectAnswer: z.string().min(1),
});

type TrueFalsePayload = z.infer<typeof trueFalsePayloadSchema>;
type MultipleChoicePayload = z.infer<typeof multipleChoicePayloadSchema>;
type ExampleAnswerPayload = z.infer<typeof exampleAnswerPayloadSchema>;
type QuestionPayload = TrueFalsePayload | MultipleChoicePayload | ExampleAnswerPayload;

function validatePayload(type: QuestionType, payload: unknown): QuestionPayload {
    switch (type) {
        case QuestionType.TRUE_FALSE:
            return trueFalsePayloadSchema.parse(payload);
        case QuestionType.MULTIPLE_CHOICE: {
            const validated = multipleChoicePayloadSchema.parse(payload);
            const ids = new Set(validated.options.map((o) => o.id));
            if (ids.size !== validated.options.length) throw new Error("Duplicate option ids.");
            if (!ids.has(validated.correctOptionId)) throw new Error("correctOptionId not found in options.");
            return validated;
        }
        case QuestionType.SHORT_ANSWER:
        case QuestionType.OPEN_ENDED:
            return exampleAnswerPayloadSchema.parse(payload);
        default:
            throw new Error(`Unsupported type: ${type}`);
    }
}

async function analyzeQuestions(inputPath: string, outputPath: string): Promise<void> {
    const rawJson = await fs.promises.readFile(inputPath, "utf-8");
    const parsed = JSON.parse(rawJson);

    if (!Array.isArray(parsed)) throw new Error("questions.json must be an array.");

    // Parse and validate all questions upfront
    type ParsedQuestion = {
        topic: string;
        type: QuestionType;
        content: string;
        answer: QuestionAnswer;
        source: string;
        original: unknown;
    };

    const questions: ParsedQuestion[] = [];
    let parseSkipped = 0;

    for (const qData of parsed) {
        try {
            const base = baseQuestionSchema.parse(qData);
            const answer = validatePayload(base.type, base.payload) as QuestionAnswer;
            questions.push({
                topic: base.topic,
                type: base.type,
                content: base.question,
                answer,
                source: base.source,
                original: qData,
            });
        } catch (err) {
            const preview = typeof qData?.question === "string" ? qData.question.slice(0, 60) : "?";
            console.error(`✗ Parse error: "${preview}" — ${err instanceof Error ? err.message : err}`);
            parseSkipped++;
        }
    }

    console.log(`Parsed ${questions.length} questions (${parseSkipped} skipped). Starting analysis…\n`);

    // Prepare output file — start JSON array
    const outFd = await fs.promises.open(outputPath, "w");
    await outFd.write("[\n");

    let successCount = 0;
    let failCount = 0;
    let firstEntry = true;

    // Process in batches of CONCURRENCY
    for (let i = 0; i < questions.length; i += CONCURRENCY) {
        const batch = questions.slice(i, i + CONCURRENCY);

        const batchResults = await Promise.allSettled(
            batch.map(async (q) => {
                const analysis = await QuestionAnalyzerAgent.generate({
                    topic: q.topic,
                    type: q.type,
                    content: q.content,
                    answer: q.answer,
                    source: q.source,
                });
                return { question: q.original, analysis };
            }),
        );

        for (let j = 0; j < batchResults.length; j++) {
            const result = batchResults[j]!;
            const q = batch[j]!;

            if (result.status === "fulfilled") {
                const fulfilled = result as PromiseFulfilledResult<{ question: unknown; analysis: { difficultyLevel: number; bloomLevel: string } }>;
                const entry = JSON.stringify(fulfilled.value, null, 2);
                const prefix = firstEntry ? "" : ",\n";
                await outFd.write(`${prefix}${entry}`);
                firstEntry = false;
                successCount++;
                console.log(`✓ [${i + j + 1}/${questions.length}] ${q.topic} — difficulty: ${fulfilled.value.analysis.difficultyLevel}, bloom: ${fulfilled.value.analysis.bloomLevel}`);
            } else {
                const rejected = result as PromiseRejectedResult;
                const rawQuestion = (q.original as Record<string, unknown>)?.question;
                const preview = typeof rawQuestion === "string" ? rawQuestion.slice(0, 60) : "?";
                console.error(`✗ [${i + j + 1}/${questions.length}] Agent error: "${preview}" — ${rejected.reason instanceof Error ? rejected.reason.message : rejected.reason}`);
                failCount++;
            }
        }
    }

    await outFd.write("\n]\n");
    await outFd.close();

    console.log("\n============================================================");
    console.log("Analysis complete!");
    console.log(`Analyzed: ${successCount}`);
    console.log(`Failed:   ${failCount}`);
    console.log(`Skipped (parse): ${parseSkipped}`);
    console.log(`Output:   ${outputPath}`);
    console.log("============================================================");
}

async function main(): Promise<void> {
    const inputFile = path.resolve(__dirname, "..", "..", "docs", "questionsRaw.json");
    const outputFile = path.resolve(__dirname, "..", "..", "docs", "questionsAnalyzed.json");

    if (!fs.existsSync(inputFile)) {
        console.error(`Error: Input file not found at ${inputFile}`);
        process.exit(1);
    }

    console.log(`Input:  ${inputFile}`);
    console.log(`Output: ${outputFile}`);
    console.log("============================================================\n");

    await analyzeQuestions(inputFile, outputFile);
}

main().catch((error) => {
    console.error(`Fatal error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
});
