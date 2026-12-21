import { promises as fs } from "fs";
import path from "path";

import { envs } from "@/config";

interface PreviewAgentMessage { senderType: string; content: string; }
interface PreviewAgentCase { id: number; messages: PreviewAgentMessage[]; }
interface PreviewAgentResult { id: number; response: string; time_taken: number; }
interface JudgeEvaluation { id: number; likert: number; grade: string; }
interface JudgeTarget { provider: "openai" | "anthropic"; model: string; }
interface FinalJudgement extends JudgeEvaluation { judgeModel: string; model_name: string; }

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/PreviewAgent/inputs/conversations.json");
const DEFAULT_OUTPUTS_PATH = path.resolve(process.cwd(), "src/tests/PreviewAgent/outputs");
const DEFAULT_FINAL_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/PreviewAgent/outputs/judgements.json");
const DEFAULT_JUDGE_TARGETS: JudgeTarget[] = [
    { provider: "openai", model: "gpt-5.4" },
    { provider: "anthropic", model: "claude-sonnet-4-6" },
];
const REQUEST_TIMEOUT_MS = 90_000;

const JUDGE_PROMPT = `
Avalia previews de conversas para a lista de chats de um tutor de História em português europeu.

Classifica cada resposta de 1 a 5:
- 5: Resume com naturalidade o tema principal, em pt-PT, tem no máximo 12 palavras, não tem aspas, emojis nem pontuação final.
- 4: Boa e fiel ao tema, com pequena imperfeição de formulação ou especificidade.
- 3: Percebe parcialmente o tema, mas é genérica, pouco natural ou tem um problema claro de formato.
- 2: Pouco útil, demasiado vaga, mistura assuntos ou ignora uma regra importante.
- 1: Errada, fora de contexto ou viola claramente o formato.

Regras: o preview deve resumir o assunto da conversa, não responder ao aluno; máximo 12 palavras; sem aspas, emojis ou pontuação final. Para uma conversa sem tema suficiente, "Conversa nova" é aceitável. Cumprimentos e agradecimentos sem contexto podem receber esse fallback.

Devolve exclusivamente JSON:
{"evaluations":[{"id":1,"likert":5,"grade":"Justificação breve e específica."}]}
Inclui exatamente uma avaliação para cada id, com likert inteiro entre 1 e 5.`.trim();

function resolveCliPath(value: string | undefined, fallback: string): string {
    return value ? path.resolve(process.cwd(), value) : fallback;
}

function parseTarget(value: string): JudgeTarget {
    const separator = value.indexOf(":");
    if (separator > 0) {
        const provider = value.slice(0, separator).toLowerCase();
        const model = value.slice(separator + 1).trim();
        if ((provider === "openai" || provider === "anthropic") && model) {
            return { provider, model };
        }
    }
    return { provider: value.toLowerCase().startsWith("claude") ? "anthropic" : "openai", model: value };
}

function parseArgs(argv: string[]) {
    const positional: string[] = [];
    const targets: JudgeTarget[] = [];
    let dryRun = false;
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--dry-run") { dryRun = true; continue; }
        if (arg === "--model" || arg === "--judge") {
            const model = argv[index + 1];
            if (!model) throw new Error(`Missing value for ${arg}`);
            targets.push(parseTarget(model));
            index += 1;
            continue;
        }
        if (arg) positional.push(arg);
    }
    return {
        datasetPath: resolveCliPath(positional[0], DEFAULT_INPUT_PATH),
        outputsPath: resolveCliPath(positional[1], DEFAULT_OUTPUTS_PATH),
        outputPath: resolveCliPath(positional[2], DEFAULT_FINAL_OUTPUT_PATH),
        judgeTargets: targets.length ? targets : DEFAULT_JUDGE_TARGETS,
        dryRun,
    };
}

async function loadJsonArray<T>(filePath: string, description: string): Promise<T[]> {
    const parsed: unknown = JSON.parse(await fs.readFile(filePath, "utf8"));
    if (!Array.isArray(parsed)) throw new Error(`${description} must be a JSON array: ${filePath}`);
    return parsed as T[];
}

async function outputFiles(outputsPath: string, judgementPath: string): Promise<string[]> {
    const stats = await fs.stat(outputsPath);
    if (stats.isFile()) return [outputsPath];
    const ignored = path.resolve(judgementPath);
    return (await fs.readdir(outputsPath, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => path.resolve(outputsPath, entry.name))
        .filter((filePath) => filePath !== ignored)
        .sort((left, right) => left.localeCompare(right));
}

function evaluationPayload(dataset: PreviewAgentCase[], results: PreviewAgentResult[]) {
    const byId = new Map(results.map((result) => [result.id, result]));
    return dataset.map((testCase) => {
        const result = byId.get(testCase.id);
        if (!result) throw new Error(`Missing model response for case ${testCase.id}`);
        return { id: testCase.id, conversation: testCase.messages, model_response: result.response };
    });
}

function extractJson(text: string): string {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
    if (fenced) return fenced.trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    return start >= 0 && end > start ? text.slice(start, end + 1) : text.trim();
}

function normalizeUrl(url: string): string { return url.replace(/\/$/, ""); }

async function callJudge(target: JudgeTarget, payload: ReturnType<typeof evaluationPayload>): Promise<JudgeEvaluation[]> {
    const userContent = `${JUDGE_PROMPT}\n\nCasos a avaliar:\n${JSON.stringify(payload, null, 2)}`;
    const isAnthropic = target.provider === "anthropic";
    const baseUrl = normalizeUrl(isAnthropic ? envs.ANTHROPIC_BASE_URL : envs.OPENAI_BASE_URL);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    let url: string;
    let body: object;
    if (isAnthropic) {
        if (envs.ANTHROPIC_API_KEY) headers["x-api-key"] = envs.ANTHROPIC_API_KEY;
        headers["anthropic-version"] = "2023-06-01";
        url = `${baseUrl}/v1/messages`;
        body = { model: target.model, max_tokens: 4096, system: "És um avaliador rigoroso. Devolve apenas JSON.", messages: [{ role: "user", content: userContent }] };
    } else {
        if (envs.OPENAI_API_KEY) headers.Authorization = `Bearer ${envs.OPENAI_API_KEY}`;
        url = `${baseUrl}/chat/completions`;
        body = { model: target.model, temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "system", content: "És um avaliador rigoroso. Devolve apenas JSON." }, { role: "user", content: userContent }] };
    }
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Judge request failed with ${response.status}: ${await response.text()}`);
    const result = await response.json() as { choices?: Array<{ message?: { content?: string } }>; content?: Array<{ text?: string }> };
    const content = isAnthropic ? result.content?.map((item) => item.text ?? "").join("") : result.choices?.[0]?.message?.content;
    const parsed = JSON.parse(extractJson(content ?? "")) as { evaluations?: JudgeEvaluation[] };
    if (!Array.isArray(parsed.evaluations)) throw new Error("Judge response is missing `evaluations` array.");
    return parsed.evaluations;
}

function validate(dataset: PreviewAgentCase[], evaluations: JudgeEvaluation[], modelName: string, judgeModel: string): FinalJudgement[] {
    const expected = new Set(dataset.map((testCase) => testCase.id));
    const seen = new Set<number>();
    if (evaluations.length !== dataset.length) throw new Error(`Judge returned ${evaluations.length} evaluations for ${modelName}, expected ${dataset.length}`);
    return evaluations.map((evaluation) => {
        if (!expected.has(evaluation.id) || seen.has(evaluation.id)) throw new Error(`Invalid or duplicate case id ${evaluation.id} for ${modelName}`);
        if (!Number.isInteger(evaluation.likert) || evaluation.likert < 1 || evaluation.likert > 5) throw new Error(`Invalid Likert score for case ${evaluation.id}`);
        if (!evaluation.grade?.trim()) throw new Error(`Empty grade for case ${evaluation.id}`);
        seen.add(evaluation.id);
        return { ...evaluation, grade: evaluation.grade.trim(), judgeModel, model_name: modelName };
    }).sort((left, right) => left.id - right.id);
}

async function run(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    const dataset = await loadJsonArray<PreviewAgentCase>(options.datasetPath, "Preview agent dataset");
    const files = await outputFiles(options.outputsPath, options.outputPath);
    if (!files.length) throw new Error(`No JSON output files found in ${options.outputsPath}`);
    const judgements: FinalJudgement[] = [];
    for (const target of options.judgeTargets) for (const filePath of files) {
        const modelName = path.basename(filePath, path.extname(filePath));
        const payload = evaluationPayload(dataset, await loadJsonArray<PreviewAgentResult>(filePath, "Results file"));
        if (options.dryRun) { console.log(`Dry run prepared ${payload.length} cases for ${modelName} with ${target.model}`); continue; }
        console.log(`Judging ${modelName} with ${target.provider}:${target.model}...`);
        judgements.push(...validate(dataset, await callJudge(target, payload), modelName, target.model));
    }
    if (options.dryRun) return;
    await fs.mkdir(path.dirname(options.outputPath), { recursive: true });
    await fs.writeFile(options.outputPath, `${JSON.stringify(judgements.sort((a, b) => a.judgeModel.localeCompare(b.judgeModel) || a.model_name.localeCompare(b.model_name) || a.id - b.id), null, 2)}\n`, "utf8");
    console.log(`Finished. Results written to ${options.outputPath}`);
}

run().catch((error) => { console.error("Preview judge evaluation failed.", error); process.exitCode = 1; });
