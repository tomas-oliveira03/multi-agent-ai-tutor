import { promises as fs } from "fs";
import path from "path";

import ExplanationAgent from "@/agents/ExplanationAgent";
import GraderAgent from "@/agents/GraderAgent";
import HintAgent from "@/agents/HintAgent";
import OrchestratorAgent from "@/agents/OrchestratorAgent";
import QuestionAgent from "@/agents/QuestionAgent";
import QuestionSelectorAgent from "@/agents/QuestionSelectorAgent";
import SocialAgent from "@/agents/SocialAgent";
import { ActionType, QuestionType, RequestedItemsStatus } from "@/helpers/types";
import TaskDispatcher from "@/server/services/TaskDispatcher";

type WorkflowState = "no_active" | "pending" | "answered";
type SelectorResult = "matched" | "unsupported_topic" | "unsupported_type";
type AgentName =
    | "OrchestratorAgent"
    | "ExplanationAgent"
    | "QuestionSelectorAgent"
    | "QuestionAgent"
    | "HintAgent"
    | "GraderAgent"
    | "SocialAgent";

interface WorkflowStep {
    studentMessage: string;
    action: ActionType;
    selectorResult?: SelectorResult;
    expectedAgents: AgentName[];
    expectedState: WorkflowState;
}

interface WorkflowCase {
    id: string;
    description: string;
    initialState: WorkflowState;
    steps: WorkflowStep[];
}

interface StepResult {
    studentMessage: string;
    action: ActionType;
    expectedAgents: AgentName[];
    actualAgents: AgentName[];
    expectedState: WorkflowState;
    actualState: WorkflowState;
    passed: boolean;
}

interface WorkflowResult {
    id: string;
    description: string;
    passed: boolean;
    steps: StepResult[];
}

const DEFAULT_DATASET_PATH = path.resolve(process.cwd(), "src/tests/EndToEndWorkflow/inputs/workflows.json");
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/EndToEndWorkflow/outputs/results.json");
const CHAT_ID = "end-to-end-workflow-chat";
const PROFILE_ID = "end-to-end-workflow-profile";

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    return cliValue ? path.resolve(process.cwd(), cliValue) : fallbackPath;
}

function sameSequence<T>(left: T[], right: T[]): boolean {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}

async function loadDataset(datasetPath: string): Promise<WorkflowCase[]> {
    const parsed: unknown = JSON.parse(await fs.readFile(datasetPath, "utf8"));
    if (!Array.isArray(parsed) || parsed.length !== 20) {
        throw new Error("The end-to-end workflow dataset must contain exactly 20 cases.");
    }

    return parsed as WorkflowCase[];
}

/**
 * Replaces only external agent boundaries. The real TaskDispatcher remains under test;
 * no LLM output or response-quality judgement is involved.
 */
function installAgentSpies(action: ActionType, selectorResult: SelectorResult | undefined, state: { value: WorkflowState }, trace: AgentName[]): void {
    OrchestratorAgent.handleRequest = async () => {
        trace.push("OrchestratorAgent");
        return action;
    };
    ExplanationAgent.handleRequest = async () => {
        trace.push("ExplanationAgent");
        return "explanation";
    };
    SocialAgent.handleRequest = async () => {
        trace.push("SocialAgent");
        return "social";
    };
    QuestionSelectorAgent.handleRequest = async () => {
        trace.push("QuestionSelectorAgent");
        if (selectorResult === "unsupported_topic") {
            return { topicStatus: RequestedItemsStatus.NOT_SUPPORTED, topics: null, typeStatus: RequestedItemsStatus.ANY, types: null };
        }
        if (selectorResult === "unsupported_type") {
            return { topicStatus: RequestedItemsStatus.MATCHED, topics: ["História de Portugal"], typeStatus: RequestedItemsStatus.NOT_SUPPORTED, types: null };
        }
        return { topicStatus: RequestedItemsStatus.MATCHED, topics: ["História de Portugal"], typeStatus: RequestedItemsStatus.MATCHED, types: [QuestionType.SHORT_ANSWER] };
    };
    QuestionAgent.handleRequest = async () => {
        trace.push("QuestionAgent");
        state.value = "pending";
        return "question";
    };
    HintAgent.handleRequest = async () => {
        trace.push("HintAgent");
        return state.value === "pending" ? "hint" : null;
    };
    GraderAgent.handleRequest = async () => {
        trace.push("GraderAgent");
        if (state.value !== "pending") {
            return null;
        }
        state.value = "answered";
        return "grade";
    };
}

async function runWorkflow(workflow: WorkflowCase): Promise<WorkflowResult> {
    const state = { value: workflow.initialState };
    const steps: StepResult[] = [];

    for (const step of workflow.steps) {
        const trace: AgentName[] = [];
        installAgentSpies(step.action, step.selectorResult, state, trace);
        await TaskDispatcher.dispatchOrchestratorTask(CHAT_ID, PROFILE_ID);

        steps.push({
            studentMessage: step.studentMessage,
            action: step.action,
            expectedAgents: step.expectedAgents,
            actualAgents: trace,
            expectedState: step.expectedState,
            actualState: state.value,
            passed: sameSequence(trace, step.expectedAgents)
                && state.value === step.expectedState,
        });
    }

    return {
        id: workflow.id,
        description: workflow.description,
        passed: steps.every((step) => step.passed),
        steps,
    };
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_DATASET_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);
    const workflows = await loadDataset(datasetPath);
    // Agent singletons are instrumented for each case, so cases must not share a
    // mutable spy configuration concurrently.
    const results: WorkflowResult[] = [];
    for (const workflow of workflows) {
        results.push(await runWorkflow(workflow));
    }
    const report = {
        generatedAt: new Date().toISOString(),
        scope: "Routing, agent sequence and workflow state only; response quality is intentionally not evaluated.",
        total: results.length,
        passed: results.filter((result) => result.passed).length,
        failed: results.filter((result) => !result.passed).length,
        workflows: results,
    };

    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    process.stdout.write(`End-to-end routing validation: ${report.passed}/${report.total} workflows passed. Report: ${outputPath}\n`);

    // Importing the dispatcher also initialises queue clients. Explicit termination
    // keeps this routing-only harness independent from Redis availability.
    process.exit(report.failed > 0 ? 1 : 0);
}

run().catch((error: unknown) => {
    process.stderr.write(`End-to-end workflow validation failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
});
