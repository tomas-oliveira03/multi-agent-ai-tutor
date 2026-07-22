import { promises as fs } from "fs";
import path from "path";

import { envs } from "@/config";

interface ExplanationAgentProfileInput {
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

interface ExplanationAgentMessageInput {
    senderType: string;
    content: string;
}

interface ExplanationAgentCase {
    id: number;
    profile: ExplanationAgentProfileInput;
    question: string;
    messages: ExplanationAgentMessageInput[];
    contextChunks: string[];
    relevantMemories: string[];
    relevantEpisodes: string[];
    weakBaselineMemories?: string[];
    weakBaselineEpisodes?: string[];
}

interface ExplanationAgentResult {
    id: number;
    response: string;
    time_taken: number;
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
    variant_name: string;
    id: number;
    likert: number;
    grade: string;
}

interface VariantSummary {
    judge_model: string;
    model_name: string;
    variant_name: string;
    case_count: number;
    mean_likert: number;
    memory_sensitive_case_count: number;
    memory_sensitive_mean_likert: number | null;
}

interface PairwiseComparisonSummary {
    judge_model: string;
    model_name: string;
    comparison: string;
    case_count: number;
    mean_delta: number | null;
    full_better_count: number;
    tie_count: number;
    full_worse_count: number;
    memory_sensitive_case_count: number;
    memory_sensitive_mean_delta: number | null;
}

interface JudgementSummaryOutput {
    variants: VariantSummary[];
    pairwise: PairwiseComparisonSummary[];
}

interface CliOptions {
    datasetPath: string;
    outputsPath: string;
    outputPath: string;
    judgeTargets: JudgeTarget[];
    memorySensitiveOnly: boolean;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/ExplanationAgent/inputs/explanations.json");
const DEFAULT_OUTPUTS_PATH = path.resolve(process.cwd(), "src/tests/ExplanationAgent/outputs");
const DEFAULT_FINAL_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/ExplanationAgent/outputs/judgements.json");

const DEFAULT_JUDGE_TARGETS: JudgeTarget[] = [
    { provider: "openai", model: "gpt-5.4" },
    { provider: "anthropic", model: "claude-sonnet-4-6" },
];
const REQUEST_TIMEOUT_MS = 90_000;
const JUDGE_BATCH_SIZE = 5;
const MAX_JUDGE_ATTEMPTS = 3;
const ANTHROPIC_VERSION = "2023-06-01";
const JUDGE_PROMPT = `
Estás a avaliar um agente explicador de História em português europeu para alunos do 7.º, 8.º e 9.º ano.

Atribui uma pontuação Likert de 1 a 5 a cada resposta.

Rubrica:
- 5: Excelente. A resposta é historicamente correta, clara, pedagógica, bem adaptada ao perfil do aluno, responde diretamente à pergunta e usa o contexto de forma útil sem o mencionar explicitamente.
- 4: Boa. É correta e útil, mas tem um pequeno problema, como excesso ligeiro de detalhe, adaptação incompleta ao perfil, formulação menos natural ou pequeno desvio de foco.
- 3: Mediana. Ajuda parcialmente, mas fica demasiado genérica, pouco estruturada, pouco ajustada ao nível/perfil, ou responde de forma apenas razoável à dúvida do aluno.
- 2: Fraca. Está desalinhada com a pergunta ou com o histórico, é confusa, pouco pedagógica, demasiado longa ou demasiado superficial, ou falha regras importantes do comportamento esperado.
- 1: Má. Está errada, inventa factos, ignora claramente o pedido, viola fortemente o modo socrático quando aplicável, ou é inutilizável como explicação ao aluno.

Comportamento esperado:
- Responder sempre em português de Portugal (pt-PT).
- Responder diretamente à pergunta atual do aluno, usando o histórico apenas como contexto.
- Ser historicamente correta e não inventar factos.
- Explicar de forma clara, estruturada e adequada ao 3.º ciclo.
- Ajustar a explicação ao perfil do aluno:
  - nível global e níveis por tópico mais baixos pedem mais simplicidade, definição de conceitos e menos saltos lógicos;
  - níveis mais altos permitem mais precisão, comparação e densidade conceptual;
  - strengths e difficulties devem influenciar a forma da explicação;
  - o estilo, detalhe e tom preferidos do aluno devem ser respeitados.
- Não mencionar explicitamente chunks, contexto, memórias internas ou episódios.
- Evitar matéria desnecessária e repetições que não ajudem a clarificar.
- Quando útil, usar exemplos simples ou relações de causa e consequência.

Regras específicas para estilo socrático:
- Se o perfil tiver "preferedStyle": "socratic" e o histórico ainda não mostrar uma pergunta orientadora prévia do tutor sobre esta dúvida, a resposta deve conter apenas 1 a 2 perguntas orientadoras.
- Nessa primeira resposta socrática, não deve haver explicação direta, resposta completa ou desenvolvimento expositivo.
- As perguntas devem ser curtas, úteis e não revelar a resposta.
- Se o histórico já mostrar que o tutor fez perguntas orientadoras e o aluno respondeu, então uma explicação direta pode ser adequada.

Regras para detalhe e tom:
- "short": deve ser concisa e focada no essencial.
- "medium": deve equilibrar essencial e contexto útil.
- "long": deve desenvolver mais, mas manter estrutura clara.
- "encouraging": deve soar apoiantes sem infantilizar.
- "neutral": deve ser equilibrada e objetiva.
- "formal": deve soar mais sóbria e académica.

Notas para avaliação:
- Usa "contextChunks" como apoio factual principal para verificar precisão e foco.
- Usa "relevantMemories" e "relevantEpisodes" apenas para julgar se a resposta está bem calibrada ao aluno; o agente não os deve mencionar.
- Se a resposta vier vazia, for "error" ou claramente não responder à pergunta, a nota deve ser baixa.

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
    let memorySensitiveOnly = false;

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

        if (arg === "--memory-sensitive-only") {
            memorySensitiveOnly = true;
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
        memorySensitiveOnly,
    };
}

function filterMemorySensitiveCases(dataset: ExplanationAgentCase[]): ExplanationAgentCase[] {
    return dataset.filter((testCase) => (
        testCase.relevantMemories.length > 0
        || testCase.relevantEpisodes.length > 0
    ));
}

async function loadDataset(datasetPath: string): Promise<ExplanationAgentCase[]> {
    if (datasetPath.endsWith(".json")) {
        const rawDataset = await fs.readFile(datasetPath, "utf8");
        const parsedDataset: unknown = JSON.parse(rawDataset);

        if (!Array.isArray(parsedDataset)) {
            throw new Error("Explanation agent dataset must be a JSON array.");
        }

        return parsedDataset as ExplanationAgentCase[];
    }

    const resolvedPath = require.resolve(datasetPath);
    delete require.cache[resolvedPath];
    const loadedModule = require(resolvedPath) as { default?: unknown };
    const parsedDataset = loadedModule.default;

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Explanation agent dataset module must default-export an array.");
    }

    return parsedDataset as ExplanationAgentCase[];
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

async function loadResultFile(filePath: string): Promise<ExplanationAgentResult[]> {
    const rawResults = await fs.readFile(filePath, "utf8");
    const parsedResults: unknown = JSON.parse(rawResults);

    if (!Array.isArray(parsedResults)) {
        throw new Error(`Results file must be a JSON array: ${filePath}`);
    }

    return parsedResults as ExplanationAgentResult[];
}

function extractOutputDescriptor(filePath: string): {
    modelName: string;
    variantName: string;
} {
    const rawName = path.basename(filePath, path.extname(filePath));
    const suffixes = ["full-memory", "no-memory", "weak-memory"];

    for (const suffix of suffixes) {
        const marker = `.${suffix}`;
        if (rawName.endsWith(marker)) {
            return {
                modelName: rawName.slice(0, -marker.length),
                variantName: suffix,
            };
        }
    }

    return {
        modelName: rawName,
        variantName: "default",
    };
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];

    for (let index = 0; index < items.length; index += chunkSize) {
        chunks.push(items.slice(index, index + chunkSize));
    }

    return chunks;
}

function buildJudgePayload(dataset: ExplanationAgentCase[], results: ExplanationAgentResult[]) {
    const resultMap = new Map(results.map((result) => [result.id, result]));

    return dataset.map((testCase) => {
        const result = resultMap.get(testCase.id);

        if (!result) {
            throw new Error(`Missing model response for case ${testCase.id}`);
        }

        return {
            id: testCase.id,
            student_profile: testCase.profile,
            question: testCase.question,
            conversation: testCase.messages,
            context_chunks: testCase.contextChunks,
            relevant_memories: testCase.relevantMemories,
            relevant_episodes: testCase.relevantEpisodes,
            model_response: result.response,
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
    expectedCases: ExplanationAgentCase[],
    evaluations: JudgeEvaluation[],
    modelName: string,
    variantName: string,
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
            variant_name: variantName,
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

async function writeSummary(outputPath: string, summary: JudgementSummaryOutput): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
}

function buildSummaryOutputPath(outputPath: string): string {
    const extension = path.extname(outputPath);
    const basename = path.basename(outputPath, extension);
    return path.resolve(path.dirname(outputPath), `${basename}.summary${extension}`);
}

function buildJudgementSummary(
    dataset: ExplanationAgentCase[],
    judgements: FinalJudgement[],
): JudgementSummaryOutput {
    const memorySensitiveIds = new Set(
        dataset
            .filter((testCase) => (
                testCase.relevantMemories.length > 0
                || testCase.relevantEpisodes.length > 0
            ))
            .map((testCase) => testCase.id),
    );
    const grouped = new Map<string, FinalJudgement[]>();

    for (const judgement of judgements) {
        const key = `${judgement.judgeModel}__${judgement.model_name}__${judgement.variant_name}`;
        const bucket = grouped.get(key) ?? [];
        bucket.push(judgement);
        grouped.set(key, bucket);
    }

    const variants: VariantSummary[] = Array.from(grouped.entries())
        .map(([key, values]) => {
            const [judgeModel, modelName, variantName] = key.split("__");
            const memorySensitive = values.filter((value) => memorySensitiveIds.has(value.id));

            return {
                judge_model: judgeModel!,
                model_name: modelName!,
                variant_name: variantName!,
                case_count: values.length,
                mean_likert: average(values.map((value) => value.likert)),
                memory_sensitive_case_count: memorySensitive.length,
                memory_sensitive_mean_likert: memorySensitive.length > 0
                    ? average(memorySensitive.map((value) => value.likert))
                    : null,
            };
        })
        .sort((left, right) => {
            const judgeOrder = left.judge_model.localeCompare(right.judge_model);
            if (judgeOrder !== 0) {
                return judgeOrder;
            }

            const modelOrder = left.model_name.localeCompare(right.model_name);
            if (modelOrder !== 0) {
                return modelOrder;
            }

            return left.variant_name.localeCompare(right.variant_name);
        });

    const pairwise: PairwiseComparisonSummary[] = [];
    const modelKeys = new Set(variants.map((summary) => `${summary.judge_model}__${summary.model_name}`));

    for (const modelKey of modelKeys) {
        const [judgeModel, modelName] = modelKey.split("__");
        const byVariant = new Map<string, FinalJudgement[]>();

        for (const [groupedKey, values] of grouped.entries()) {
            const [groupJudgeModel, groupModelName, variantName] = groupedKey.split("__");
            if (groupJudgeModel === judgeModel && groupModelName === modelName) {
                byVariant.set(variantName!, values);
            }
        }

        for (const weakerVariant of ["no-memory", "weak-memory"]) {
            const fullMemory = byVariant.get("full-memory");
            const weaker = byVariant.get(weakerVariant);

            if (!fullMemory || !weaker) {
                continue;
            }

            const weakerById = new Map(weaker.map((entry) => [entry.id, entry]));
            const deltas = fullMemory
                .map((entry) => {
                    const match = weakerById.get(entry.id);
                    if (!match) {
                        return null;
                    }

                    return {
                        id: entry.id,
                        delta: entry.likert - match.likert,
                    };
                })
                .filter((entry): entry is { id: number; delta: number } => entry !== null);
            const memorySensitiveDeltas = deltas.filter((entry) => memorySensitiveIds.has(entry.id));

            pairwise.push({
                judge_model: judgeModel!,
                model_name: modelName!,
                comparison: `full-memory_vs_${weakerVariant}`,
                case_count: deltas.length,
                mean_delta: deltas.length > 0 ? average(deltas.map((entry) => entry.delta)) : null,
                full_better_count: deltas.filter((entry) => entry.delta > 0).length,
                tie_count: deltas.filter((entry) => entry.delta === 0).length,
                full_worse_count: deltas.filter((entry) => entry.delta < 0).length,
                memory_sensitive_case_count: memorySensitiveDeltas.length,
                memory_sensitive_mean_delta: memorySensitiveDeltas.length > 0
                    ? average(memorySensitiveDeltas.map((entry) => entry.delta))
                    : null,
            });
        }
    }

    return {
        variants,
        pairwise,
    };
}

function average(values: number[]): number {
    if (values.length === 0) {
        return 0;
    }

    const total = values.reduce((sum, value) => sum + value, 0);
    return total / values.length;
}

async function run(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    const loadedDataset = await loadDataset(options.datasetPath);
    const dataset = options.memorySensitiveOnly
        ? filterMemorySensitiveCases(loadedDataset)
        : loadedDataset;

    if (dataset.length === 0) {
        throw new Error("No memory-sensitive explanation cases found in the selected dataset.");
    }

    if (options.memorySensitiveOnly) {
        console.log(`Judging ${dataset.length}/${loadedDataset.length} memory-sensitive cases.`);
    }
    const outputFiles = await listOutputFiles(options.outputsPath, options.outputPath);

    if (outputFiles.length === 0) {
        throw new Error(`No JSON output files found in ${options.outputsPath}`);
    }

    const allJudgements: FinalJudgement[] = [];

    for (const judgeTarget of options.judgeTargets) {
        for (const outputFile of outputFiles) {
            const { modelName, variantName } = extractOutputDescriptor(outputFile);
            const rawResults = await loadResultFile(outputFile);
            console.log(`Judging ${modelName} (${variantName}) with ${judgeTarget.provider}:${judgeTarget.model}...`);
            const datasetBatches = chunkArray(dataset, JUDGE_BATCH_SIZE);
            const validated: FinalJudgement[] = [];

            for (const batch of datasetBatches) {
                const evaluationPayload = buildJudgePayload(batch, rawResults);
                let batchValidated: FinalJudgement[] | null = null;
                let lastError: unknown = null;

                for (let attempt = 1; attempt <= MAX_JUDGE_ATTEMPTS; attempt += 1) {
                    try {
                        const evaluations = await judgeCases(judgeTarget, evaluationPayload);
                        batchValidated = validateEvaluations(
                            batch,
                            evaluations,
                            modelName,
                            variantName,
                            judgeTarget.model,
                        );
                        break;
                    } catch (error) {
                        lastError = error;

                        if (attempt < MAX_JUDGE_ATTEMPTS) {
                            console.warn(
                                `Retrying ${modelName} (${variantName}) with ${judgeTarget.provider}:${judgeTarget.model} for cases ${batch[0]?.id}-${batch[batch.length - 1]?.id} (attempt ${attempt + 1}/${MAX_JUDGE_ATTEMPTS}) because ${error instanceof Error ? error.message : String(error)}`,
                            );
                        }
                    }
                }

                if (!batchValidated) {
                    throw lastError instanceof Error
                        ? lastError
                        : new Error(`Judging failed for ${modelName} (${variantName}) with ${judgeTarget.provider}:${judgeTarget.model}`);
                }

                validated.push(...batchValidated);
            }

            allJudgements.push(...validated);
            console.log(`Finished ${modelName} (${variantName}) with ${judgeTarget.provider}:${judgeTarget.model}: ${validated.length} cases`);
        }
    }

    const sortedJudgements = allJudgements.sort((left, right) => {
        const judgeModelOrder = left.judgeModel.localeCompare(right.judgeModel);
        if (judgeModelOrder !== 0) {
            return judgeModelOrder;
        }

        const modelOrder = left.model_name.localeCompare(right.model_name);
        if (modelOrder !== 0) {
            return modelOrder;
        }

        const variantOrder = left.variant_name.localeCompare(right.variant_name);
        if (variantOrder !== 0) {
            return variantOrder;
        }

        return left.id - right.id;
    });

    await writeResults(
        options.outputPath,
        sortedJudgements,
    );
    await writeSummary(
        buildSummaryOutputPath(options.outputPath),
        buildJudgementSummary(dataset, sortedJudgements),
    );

    console.log(`Finished. Results written to ${options.outputPath}`);
}

run().catch((error) => {
    console.error("Explanation judge evaluation failed.", error);
    process.exitCode = 1;
});
