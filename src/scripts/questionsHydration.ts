import fs from "fs";
import path from "path";
import z from "zod";
import { AppDataSource, initializeDatabase } from "@/db";
import { Question } from "@/db/entities/Question";
import { QuestionType } from "@/helpers/types";

const baseQuestionSchema = z.object({
    topic: z.string().min(1),
    difficulty_level: z.number().int().min(1).max(5),
    type: z.nativeEnum(QuestionType),
    question: z.string().min(1),
    payload: z.unknown(),
    source: z.string().min(1),
});

const trueFalsePayloadSchema = z.object({
    correct_option: z.boolean(),
});

const multipleChoicePayloadSchema = z.object({
    options: z.array(
        z.object({
            id: z.string().min(1),
            text: z.string().min(1),
        }),
    ).min(2),
    correct_option_id: z.string().min(1),
});

const exampleAnswerPayloadSchema = z.object({
    example_of_correct_answer: z.string().min(1),
});

type TrueFalsePayload = z.infer<typeof trueFalsePayloadSchema>;
type MultipleChoicePayload = z.infer<typeof multipleChoicePayloadSchema>;
type ExampleAnswerPayload = z.infer<typeof exampleAnswerPayloadSchema>;
type QuestionPayload = TrueFalsePayload | MultipleChoicePayload | ExampleAnswerPayload;

function validateQuestionPayload(type: QuestionType, payload: unknown): QuestionPayload {
    switch (type) {
        case QuestionType.TRUE_FALSE:
            return trueFalsePayloadSchema.parse(payload);
        case QuestionType.MULTIPLE_CHOICE: {
            const validated = multipleChoicePayloadSchema.parse(payload);
            const ids = new Set(validated.options.map((option) => option.id));
            if (ids.size !== validated.options.length) {
                throw new Error("Duplicate option ids in payload.");
            }
            if (!ids.has(validated.correct_option_id)) {
                throw new Error("correct_option_id does not match any option id.");
            }
            return validated;
        }
        case QuestionType.SHORT_ANSWER:
        case QuestionType.OPEN_ENDED:
            return exampleAnswerPayloadSchema.parse(payload);
        default:
            throw new Error(`Unsupported question type: ${type}`);
    }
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
            const base = baseQuestionSchema.parse(qData);
            const validatedPayload = validateQuestionPayload(base.type, base.payload);

            const question = new Question();
            question.topic = base.topic;
            question.difficultyLevel = base.difficulty_level;
            question.type = base.type;
            question.content = base.question;
            question.answer = validatedPayload;
            question.source = base.source;

            validQuestions.push(question);
        } catch (error) {
            const preview = typeof qData?.question === "string"
                ? `${qData.question.slice(0, 50)}...`
                : "Unknown question";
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
    const jsonFile = path.resolve(__dirname, "..", "..", "docs", "questions.json");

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
