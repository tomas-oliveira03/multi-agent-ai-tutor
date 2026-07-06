import { promises as fs } from "fs";
import path from "path";

import { envs } from "@/config";

interface ProfilingAgentProfileInput {
    globalLevel: number;
    confidence: number;
    topicLevels: Record<string, number>;
    strengths: string[];
    difficulties: string[];
    preferedStyle: string;
    preferedDetail: string;
    preferedTone: string;
    summary: string;
}

interface ProfilingAgentMessageInput {
    senderType: string;
    content: string;
}

interface ProfilingRecentPerformanceInput {
    question: string;
    topic: string;
    type: string;
    grade: string;
}

interface ProfilingAgentExpectation {
    notes?: string;
    maxGlobalShift?: number;
    expectedDirection?: "up" | "down" | "stable";
    likelyTopics?: string[];
}

interface ProfilingAgentCase {
    id: number;
    description: string;
    profile: ProfilingAgentProfileInput;
    messages: ProfilingAgentMessageInput[];
    recentQuestionPerformance: ProfilingRecentPerformanceInput[];
    expected?: ProfilingAgentExpectation;
}

interface ProfilingAgentResult {
    id: number;
    globalLevel: number | "error";
    confidence: number | "error";
    topicLevels: Record<string, number> | null;
    strengths: string[] | null;
    difficulties: string[] | null;
    preferedStyle: string | "error";
    preferedDetail: string | "error";
    preferedTone: string | "error";
    summary: string;
    time_taken: number;
    error?: string;
}

interface JudgeEvaluation {
    id: number;
    likert: number;
    grade: string;
}

interface JudgeResponse {
    evaluations: JudgeEvaluation[];
}

type JudgeProvider = "openai" | "anthropic";

interface JudgeTarget {
    provider: JudgeProvider;
    model: string;
}

interface FinalJudgement {
    judgeModel: string;
    model_name: string;
    id: number;
    likert: number;
    grade: string;
}

interface CliOptions {
    datasetPath: string;
    outputsPath: string;
    outputPath: string;
    judgeTargets: JudgeTarget[];
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/ProfilingAgent/inputs/profiles.json");
const DEFAULT_OUTPUTS_PATH = path.resolve(process.cwd(), "src/tests/ProfilingAgent/outputs");
const DEFAULT_FINAL_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/ProfilingAgent/outputs/judgements.json");

const DEFAULT_JUDGE_TARGETS: JudgeTarget[] = [
    { provider: "openai", model: "gpt-5.4" },
    { provider: "anthropic", model: "claude-sonnet-4-6" },
];
const REQUEST_TIMEOUT_MS = 90_000;
const JUDGE_BATCH_SIZE = 5;
const MAX_JUDGE_ATTEMPTS = 3;
const ANTHROPIC_VERSION = "2023-06-01";
const JUDGE_PROMPT = `
Estás a avaliar um agente de profiling de aluno para um tutor de História em português europeu, dirigido a alunos do 7.º, 8.º e 9.º ano.

Atribui uma pontuação Likert de 1 a 5 a cada perfil gerado.

Rubrica:
- 5: Excelente. O perfil está bem suportado pela conversa e pelo desempenho recente, é conservador quando a evidência é limitada, atualiza corretamente nível/confiança/tópicos, mantém preferências coerentes e descreve strengths, difficulties e summary de forma útil e natural em pt-PT.
- 4: Boa. O perfil é globalmente plausível e útil, mas tem um pequeno problema, como confiança ligeiramente mal calibrada, formulação menos natural, um strength/difficulty algo genérico, ou uma inferência menor pouco suportada.
- 3: Mediana. O perfil tem utilidade, mas há um problema relevante: mudança discutível no globalLevel, confiança mal calibrada, tópicos ou dificuldades pouco suportados, preferências adivinhadas sem evidência, ou summary demasiado vaga.
- 2: Fraca. O perfil está significativamente desalinhado com a evidência, é demasiado agressivo ou demasiado arbitrário, ignora sinais importantes da conversa, inventa tópicos/padrões, ou devolve campos pouco úteis para orientar o tutor.
- 1: Má. O perfil é inválido, contraditório ou largamente inventado; viola fortemente as regras de conservadorismo; usa valores errados; vem com erro; ou é inutilizável como atualização de perfil.

Comportamento esperado:
- A saída deve ser suportada por evidência observável na conversa e em recentQuestionPerformance.
- O perfil inicial ("profile") é o ponto de partida. Mudanças no globalLevel devem ser conservadoras e nunca deviam ultrapassar 1 nível.
- Evidência forte e consistente pode justificar pequena subida ou descida.
- Evidência fraca, curta, isolada, contraditória ou mista deve levar a um perfil conservador e a confidence mais baixa.
- Uma única resposta correta não deve bastar para assumir domínio estável.
- Uma única resposta errada não deve bastar para assumir dificuldade estável ou descida agressiva.
- Se conversa e desempenho recente apontarem em direções diferentes, a resposta ideal tende a manter-se conservadora e a reduzir confidence.
- topicLevels só devem incluir tópicos com evidência clara.
- strengths e difficulties devem ser curtos, específicos e em português de Portugal.
- summary deve ter 1 a 2 frases curtas, em pt-PT, e sintetizar a evidência principal.
- preferedStyle, preferedDetail e preferedTone só devem mudar se houver sinal razoável na conversa; sem evidência nova, manter o perfil anterior tende a ser mais adequado.

Notas para avaliação:
- O campo "expected" é apenas uma pista fraca de avaliação humana; usa-o para desempate ou sanity check, não como verdade absoluta.
- "expected.expectedDirection" sugere se a atualização ideal tenderia a subir, descer ou manter.
- "expected.likelyTopics" indica tópicos onde seria mais plausível ajustar topicLevels.
- O campo "model_response" contém a saída do modelo a avaliar.
- Se "model_response" vier com "error", valores "error", campos nulos ou estrutura pouco útil, a nota deve ser baixa.

Devolve apenas JSON neste formato:
{
  "evaluations": [
    {
      "id": 1,
      "likert": 5,
      "grade": "Explicação curta e específica da nota atribuída."
    }
  ]
}

Requisitos do JSON:
- Inclui exatamente uma avaliação por cada id fornecido.
- \`likert\` tem de ser um inteiro entre 1 e 5.
- \`grade\` tem de ser específica ao caso e explicar brevemente a nota.
- Não omitas casos, mesmo que a lista seja longa.
`.trim();

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function inferJudgeProvider(model: string): JudgeProvider {
    const normalized = model.trim().toLowerCase();

    if (normalized.startsWith("claude")) {
        return "anthropic";
    }

    return "openai";
}

function parseJudgeTarget(value: string): JudgeTarget {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        throw new Error("Judge model cannot be empty.");
    }

    const separatorIndex = trimmed.indexOf(":");
    if (separatorIndex > 0) {
        const possibleProvider = trimmed.slice(0, separatorIndex).toLowerCase();
        const model = trimmed.slice(separatorIndex + 1).trim();

        if ((possibleProvider === "openai" || possibleProvider === "anthropic") && model.length > 0) {
            return {
                provider: possibleProvider,
                model,
            };
        }
    }

    return {
        provider: inferJudgeProvider(trimmed),
        model: trimmed,
    };
}

function parseArgs(argv: string[]): CliOptions {
    const positional: string[] = [];
    const judgeTargets: JudgeTarget[] = [];

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (!arg) {
            continue;
        }

        if (arg === "--model") {
            const value = argv[i + 1];
            if (!value) {
                throw new Error("Missing value for --model");
            }

            judgeTargets.push(parseJudgeTarget(value));
            i += 1;
            continue;
        }

        if (arg === "--judge") {
            const value = argv[i + 1];
            if (!value) {
                throw new Error("Missing value for --judge");
            }

            judgeTargets.push(parseJudgeTarget(value));
            i += 1;
            continue;
        }

        positional.push(arg);
    }

    return {
        judgeTargets: judgeTargets.length > 0
            ? judgeTargets
            : DEFAULT_JUDGE_TARGETS,
        datasetPath: resolveCliPath(positional[0], DEFAULT_INPUT_PATH),
        outputsPath: resolveCliPath(positional[1], DEFAULT_OUTPUTS_PATH),
        outputPath: resolveCliPath(positional[2], DEFAULT_FINAL_OUTPUT_PATH),
    };
}

async function loadDataset(datasetPath: string): Promise<ProfilingAgentCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Profiling agent dataset must be a JSON array.");
    }

    return parsedDataset as ProfilingAgentCase[];
}

async function listOutputFiles(outputsPath: string, finalOutputPath: string): Promise<string[]> {
    const stats = await fs.stat(outputsPath);

    if (stats.isFile()) {
        return [outputsPath];
    }

    const entries = await fs.readdir(outputsPath, { withFileTypes: true });
    const finalOutputResolved = path.resolve(finalOutputPath);

    return entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => path.resolve(outputsPath, entry.name))
        .filter((filePath) => filePath !== finalOutputResolved)
        .sort((left, right) => left.localeCompare(right));
}

async function loadResultFile(filePath: string): Promise<ProfilingAgentResult[]> {
    const rawResults = await fs.readFile(filePath, "utf8");
    const parsedResults: unknown = JSON.parse(rawResults);

    if (!Array.isArray(parsedResults)) {
        throw new Error(`Results file must be a JSON array: ${filePath}`);
    }

    return parsedResults as ProfilingAgentResult[];
}

function extractModelName(filePath: string): string {
    return path.basename(filePath, path.extname(filePath));
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];

    for (let index = 0; index < items.length; index += chunkSize) {
        chunks.push(items.slice(index, index + chunkSize));
    }

    return chunks;
}

function buildJudgePayload(dataset: ProfilingAgentCase[], results: ProfilingAgentResult[]) {
    const resultMap = new Map(results.map((result) => [result.id, result]));

    return dataset.map((testCase) => {
        const result = resultMap.get(testCase.id);

        if (!result) {
            throw new Error(`Missing model response for case ${testCase.id}`);
        }

        return {
            id: testCase.id,
            description: testCase.description,
            profile: testCase.profile,
            conversation: testCase.messages,
            recent_question_performance: testCase.recentQuestionPerformance,
            expected: testCase.expected,
            model_response: result,
        };
    });
}

function buildJudgeUserMessage(judgePrompt: string, evaluationPayload: ReturnType<typeof buildJudgePayload>): string {
    return [
        judgePrompt.trim(),
        "",
        "Casos a avaliar:",
        JSON.stringify(evaluationPayload, null, 2),
    ].join("\n");
}

type ChatCompletionResponse = {
    choices?: Array<{
        message?: {
            content?: string | Array<{ type?: string; text?: string }>;
        };
    }>;
};

type AnthropicMessageResponse = {
    content?: Array<{
        type?: string;
        text?: string;
    }>;
};

function normalizeBaseUrl(baseUrl: string): string {
    return baseUrl.replace(/\/$/, "");
}

function getOpenAIBaseUrl(): string {
    return normalizeBaseUrl(envs.OPENAI_BASE_URL);
}

function getAnthropicBaseUrl(): string {
    return normalizeBaseUrl(envs.ANTHROPIC_BASE_URL);
}

function getOpenAIAuthorizationHeader(baseUrl: string): string | null {
    if (envs.OPENAI_API_KEY) {
        return `Bearer ${envs.OPENAI_API_KEY}`;
    }

    if (baseUrl !== "https://api.openai.com/v1") {
        return null;
    }

    throw new Error("OPENAI_API_KEY is required to call the default OpenAI API.");
}

function getAnthropicApiKey(baseUrl: string): string | null {
    if (envs.ANTHROPIC_API_KEY) {
        return envs.ANTHROPIC_API_KEY;
    }

    if (baseUrl !== "https://api.anthropic.com") {
        return null;
    }

    throw new Error("ANTHROPIC_API_KEY is required to call the default Anthropic API.");
}

function extractTextContent(content: string | Array<{ type?: string; text?: string }> | undefined): string {
    if (typeof content === "string") {
        return content;
    }

    if (!Array.isArray(content)) {
        return "";
    }

    return content
        .map((item) => item.text ?? "")
        .join("")
        .trim();
}

function extractJson(text: string): string {
    const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch?.[1]) {
        return fencedMatch[1].trim();
    }

    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");

    if (firstBrace >= 0 && lastBrace > firstBrace) {
        return text.slice(firstBrace, lastBrace + 1);
    }

    return text.trim();
}

async function callOpenAIJudge(judgeModel: string, evaluationPayload: ReturnType<typeof buildJudgePayload>): Promise<JudgeEvaluation[]> {
    const baseUrl = getOpenAIBaseUrl();
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
    };
    const authorizationHeader = getOpenAIAuthorizationHeader(baseUrl);
    if (authorizationHeader) {
        headers.Authorization = authorizationHeader;
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers,
        body: JSON.stringify({
            model: judgeModel,
            temperature: 0,
            response_format: {
                type: "json_object",
            },
            messages: [
                {
                    role: "system",
                    content: "És um avaliador rigoroso. Devolve apenas JSON.",
                },
                {
                    role: "user",
                    content: buildJudgeUserMessage(JUDGE_PROMPT, evaluationPayload),
                },
            ],
        }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Judge request failed with ${response.status}: ${errorText}`);
    }

    const body = await response.json() as ChatCompletionResponse;
    const rawContent = extractTextContent(body.choices?.[0]?.message?.content);
    const parsed = JSON.parse(extractJson(rawContent)) as JudgeResponse;

    if (!Array.isArray(parsed.evaluations)) {
        throw new Error("Judge response is missing `evaluations` array.");
    }

    return parsed.evaluations;
}

async function callAnthropicJudge(judgeModel: string, evaluationPayload: ReturnType<typeof buildJudgePayload>): Promise<JudgeEvaluation[]> {
    const baseUrl = getAnthropicBaseUrl();
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "anthropic-version": ANTHROPIC_VERSION,
    };
    const apiKey = getAnthropicApiKey(baseUrl);
    if (apiKey) {
        headers["x-api-key"] = apiKey;
    }

    const response = await fetch(`${baseUrl}/v1/messages`, {
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers,
        body: JSON.stringify({
            model: judgeModel,
            max_tokens: 4_096,
            system: "És um avaliador rigoroso. Devolve apenas JSON.",
            messages: [
                {
                    role: "user",
                    content: buildJudgeUserMessage(JUDGE_PROMPT, evaluationPayload),
                },
            ],
        }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Judge request failed with ${response.status}: ${errorText}`);
    }

    const body = await response.json() as AnthropicMessageResponse;
    const rawContent = extractTextContent(body.content);
    const parsed = JSON.parse(extractJson(rawContent)) as JudgeResponse;

    if (!Array.isArray(parsed.evaluations)) {
        throw new Error("Judge response is missing `evaluations` array.");
    }

    return parsed.evaluations;
}

async function judgeCases(judgeTarget: JudgeTarget, evaluationPayload: ReturnType<typeof buildJudgePayload>): Promise<JudgeEvaluation[]> {
    if (judgeTarget.provider === "anthropic") {
        return callAnthropicJudge(judgeTarget.model, evaluationPayload);
    }

    return callOpenAIJudge(judgeTarget.model, evaluationPayload);
}

function validateEvaluations(
    expectedCases: ProfilingAgentCase[],
    evaluations: JudgeEvaluation[],
    modelName: string,
    judgeModel: string,
): FinalJudgement[] {
    const expectedIds = new Set(expectedCases.map((testCase) => testCase.id));
    const seenIds = new Set<number>();

    const mapped = evaluations.map((evaluation) => {
        if (!expectedIds.has(evaluation.id)) {
            throw new Error(`Judge returned unexpected case id ${evaluation.id} for model ${modelName}`);
        }

        if (seenIds.has(evaluation.id)) {
            throw new Error(`Judge returned duplicate case id ${evaluation.id} for model ${modelName}`);
        }

        if (!Number.isInteger(evaluation.likert) || evaluation.likert < 1 || evaluation.likert > 5) {
            throw new Error(`Judge returned invalid likert score for case ${evaluation.id} in model ${modelName}`);
        }

        if (typeof evaluation.grade !== "string" || evaluation.grade.trim().length === 0) {
            throw new Error(`Judge returned empty grade for case ${evaluation.id} in model ${modelName}`);
        }

        seenIds.add(evaluation.id);

        return {
            judgeModel,
            model_name: modelName,
            id: evaluation.id,
            likert: evaluation.likert,
            grade: evaluation.grade.trim(),
        };
    });

    if (mapped.length !== expectedCases.length) {
        throw new Error(`Judge returned ${mapped.length} evaluations for model ${modelName}, expected ${expectedCases.length}`);
    }

    return mapped.sort((left, right) => left.id - right.id);
}

async function writeResults(outputPath: string, results: FinalJudgement[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    const dataset = await loadDataset(options.datasetPath);
    const outputFiles = await listOutputFiles(options.outputsPath, options.outputPath);

    if (outputFiles.length === 0) {
        throw new Error(`No JSON output files found in ${options.outputsPath}`);
    }

    const allJudgements: FinalJudgement[] = [];

    for (const judgeTarget of options.judgeTargets) {
        for (const outputFile of outputFiles) {
            const modelName = extractModelName(outputFile);
            const rawResults = await loadResultFile(outputFile);
            console.log(`Judging ${modelName} with ${judgeTarget.provider}:${judgeTarget.model}...`);
            const datasetBatches = chunkArray(dataset, JUDGE_BATCH_SIZE);
            const validated: FinalJudgement[] = [];

            for (const batch of datasetBatches) {
                const evaluationPayload = buildJudgePayload(batch, rawResults);
                let batchValidated: FinalJudgement[] | null = null;
                let lastError: unknown = null;

                for (let attempt = 1; attempt <= MAX_JUDGE_ATTEMPTS; attempt += 1) {
                    try {
                        const evaluations = await judgeCases(judgeTarget, evaluationPayload);
                        batchValidated = validateEvaluations(batch, evaluations, modelName, judgeTarget.model);
                        break;
                    } catch (error) {
                        lastError = error;

                        if (attempt < MAX_JUDGE_ATTEMPTS) {
                            console.warn(
                                `Retrying ${modelName} with ${judgeTarget.provider}:${judgeTarget.model} for cases ${batch[0]?.id}-${batch[batch.length - 1]?.id} (attempt ${attempt + 1}/${MAX_JUDGE_ATTEMPTS}) because ${error instanceof Error ? error.message : String(error)}`,
                            );
                        }
                    }
                }

                if (!batchValidated) {
                    throw lastError instanceof Error
                        ? lastError
                        : new Error(`Judging failed for ${modelName} with ${judgeTarget.provider}:${judgeTarget.model}`);
                }

                validated.push(...batchValidated);
            }

            allJudgements.push(...validated);
            console.log(`Finished ${modelName} with ${judgeTarget.provider}:${judgeTarget.model}: ${validated.length} cases`);
        }
    }

    await writeResults(
        options.outputPath,
        allJudgements.sort((left, right) => {
            const judgeModelOrder = left.judgeModel.localeCompare(right.judgeModel);
            if (judgeModelOrder !== 0) {
                return judgeModelOrder;
            }

            const modelOrder = left.model_name.localeCompare(right.model_name);
            if (modelOrder !== 0) {
                return modelOrder;
            }

            return left.id - right.id;
        }),
    );

    console.log(`Finished. Results written to ${options.outputPath}`);
}

run().catch((error) => {
    console.error("Profiling judge evaluation failed.", error);
    process.exitCode = 1;
});
