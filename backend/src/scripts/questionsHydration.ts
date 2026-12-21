import fs from "fs";
import path from "path";
import z from "zod";
import { AppDataSource, initializeDatabase } from "@/db";
import { Question } from "@/db/entities/Question";
import { BloomLevel, QuestionAnswer, QuestionType } from "@/helpers/types";

const baseQuestionSchema = z.object({
    topic: z.string().min(1),
    type: z.nativeEnum(QuestionType),
    question: z.string().min(1),
    payload: z.unknown(),
    source: z.string().min(1),
    difficultyLevel: z.number().int().min(1).max(5).optional().default(1),
    bloomLevel: z.nativeEnum(BloomLevel).optional().default(BloomLevel.REMEMBER),
});

const analyzedQuestionSchema = z.object({
    question: baseQuestionSchema.omit({
        difficultyLevel: true,
        bloomLevel: true,
    }),
    analysis: z.object({
        difficultyLevel: z.number().int().min(1).max(5).optional(),
        bloomLevel: z.nativeEnum(BloomLevel).optional(),
    }).optional(),
});

const trueFalsePayloadSchema = z.union([
    z.object({
        correctOption: z.boolean(),
    }),
    z.object({
        correct_option: z.boolean(),
    }),
]);

const multipleChoicePayloadSchema = z.union([
    z.object({
        options: z.array(
            z.object({
                id: z.string().min(1),
                text: z.string().min(1),
            }),
        ).min(2),
        correctOptionId: z.string().min(1),
    }),
    z.object({
        options: z.array(
            z.object({
                id: z.string().min(1),
                text: z.string().min(1),
            }),
        ).min(2),
        correct_option_id: z.string().min(1),
    }),
]);

const exampleAnswerPayloadSchema = z.union([
    z.object({
        exampleOfCorrectAnswer: z.string().min(1),
    }),
    z.object({
        example_of_correct_answer: z.string().min(1),
    }),
]);

type TrueFalsePayload = z.infer<typeof trueFalsePayloadSchema>;
type MultipleChoicePayload = z.infer<typeof multipleChoicePayloadSchema>;
type ExampleAnswerPayload = z.infer<typeof exampleAnswerPayloadSchema>;

type NormalizedQuestion = {
    topic: string;
    type: QuestionType;
    question: string;
    payload: unknown;
    source: string;
    difficultyLevel: number;
    bloomLevel: BloomLevel;
};

function validateQuestionPayload(type: QuestionType, payload: unknown): QuestionAnswer {
    switch (type) {
        case QuestionType.TRUE_FALSE: {
            const validated = trueFalsePayloadSchema.parse(payload);
            return {
                correctOption: "correctOption" in validated ? validated.correctOption : validated.correct_option,
            };
        }
        case QuestionType.MULTIPLE_CHOICE: {
            const validated = multipleChoicePayloadSchema.parse(payload);
            const ids = new Set(validated.options.map((option) => option.id));
            if (ids.size !== validated.options.length) {
                throw new Error("Duplicate option ids in payload.");
            }
            const correctOptionId = "correctOptionId" in validated
                ? validated.correctOptionId
                : validated.correct_option_id;
            if (!ids.has(correctOptionId)) {
                throw new Error("correct_option_id does not match any option id.");
            }
            return {
                options: validated.options,
                correctOptionId,
            };
        }
        case QuestionType.SHORT_ANSWER:
        case QuestionType.OPEN_ENDED:
            {
                const validated = exampleAnswerPayloadSchema.parse(payload);
                return {
                    exampleOfCorrectAnswer: "exampleOfCorrectAnswer" in validated
                        ? validated.exampleOfCorrectAnswer
                        : validated.example_of_correct_answer,
                };
            }
        default:
            throw new Error(`Unsupported question type: ${type}`);
    }
}

function normalizeQuestionData(raw: unknown): NormalizedQuestion {
    const analyzedParsed = analyzedQuestionSchema.safeParse(raw);
    if (analyzedParsed.success) {
        const { question, analysis } = analyzedParsed.data;
        return {
            topic: question.topic,
            type: question.type,
            question: question.question,
            payload: question.payload,
            source: question.source,
            difficultyLevel: analysis?.difficultyLevel ?? 1,
            bloomLevel: analysis?.bloomLevel ?? BloomLevel.REMEMBER,
        };
    }

    const base = baseQuestionSchema.parse(raw);
    return {
        topic: base.topic,
        type: base.type,
        question: base.question,
        payload: base.payload,
        source: base.source,
        difficultyLevel: base.difficultyLevel,
        bloomLevel: base.bloomLevel,
    };
}

async function loadQuestionsFromJson(jsonPath: string): Promise<void> {
    const rawJson = await fs.promises.readFile(jsonPath, "utf-8");
    const parsed = JSON.parse(rawJson);

    if (!Array.isArray(parsed)) {
        throw new Error("Questions JSON must be an array.");
    }

    const validQuestions: Question[] = [];
    let skippedCount = 0;

    for (const qData of parsed) {
        try {
            const normalized = normalizeQuestionData(qData);
            const validatedPayload = validateQuestionPayload(normalized.type, normalized.payload);

            const question = new Question();
            question.topic = normalized.topic;
            question.difficultyLevel = normalized.difficultyLevel;
            question.bloomLevel = normalized.bloomLevel;
            question.type = normalized.type;
            question.content = normalized.question;
            question.answer = validatedPayload;
            question.source = normalized.source;

            validQuestions.push(question);
        } catch (error) {
            const rawQuestion = (qData as { question?: unknown })?.question;
            const nestedQuestion = (rawQuestion as { question?: unknown })?.question;
            const previewText = typeof rawQuestion === "string"
                ? rawQuestion
                : typeof nestedQuestion === "string"
                    ? nestedQuestion
                    : null;
            const preview = previewText ? `${previewText.slice(0, 50)}...` : "Unknown question";
            const message = error instanceof Error ? error.message : String(error);
            console.error(`✗ Invalid question: ${preview} - ${message}`);
            skippedCount += 1;
        }
    }

    if (validQuestions.length > 0) {
        console.log(`\nInserting ${validQuestions.length} questions into database...`);
        await AppDataSource.transaction(async (manager) => {
            await manager.getRepository(Question).save(validQuestions);
        });
        console.log("✓ Bulk insert successful!");
    }

    console.log("\n============================================================");
    console.log("Hydration complete!");
    console.log(`Inserted: ${validQuestions.length}`);
    console.log(`Skipped: ${skippedCount}`);
    console.log("============================================================");
}

async function main(): Promise<void> {
    const cliArgPath = process.argv[2];
    const analyzedFile = path.resolve(__dirname, "..", "..", "docs", "questionsAnalyzed.json");
    const jsonFile = cliArgPath
        ? path.resolve(process.cwd(), cliArgPath)
        : analyzedFile;

    if (!fs.existsSync(jsonFile)) {
        console.error(`Error: JSON file not found at ${jsonFile}`);
        process.exit(1);
    }

    console.log(`Loading questions from: ${jsonFile}`);
    console.log("============================================================\n");

    await initializeDatabase();

    try {
        await loadQuestionsFromJson(jsonFile);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Fatal error during hydration: ${message}`);
    } finally {
        await AppDataSource.destroy();
    }
}

main().catch((error) => {
    console.error(`Fatal error during hydration: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
});
