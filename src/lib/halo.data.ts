import type { ArenaVoteRow, PairRow, PromptRow } from "@/lib/halo.types";
import type { TrainingMethod } from "@/lib/halo.types";

export const DEFAULT_GOAL_PAIRS = 300;
export const PROMPT_BATCH_SIZE = 20;
export const DATASET_WARNING_THRESHOLD = 200;
export const ARENA_TEST_SIZE = 20;
export const JUDGMENT_MILESTONES = [50, 100, 300] as const;
export const DEMO_JUDGMENT_STREAK_GOAL = 3;

export function nextDemoStreakCount(currentStreak: number, hasVote: boolean): number {
  return hasVote ? currentStreak + 1 : 0;
}

export function isDemoStreakMilestone(streak: number): boolean {
  return streak === DEMO_JUDGMENT_STREAK_GOAL;
}

export const SAMPLE_PROJECT = {
  name: "Tutor Socrático",
  behaviorDescription:
    "A math tutor for Angolan 9th grade students that never gives the final answer and guides with questions",
  audience: "Angolan 9th grade students learning mathematics",
  language: "Portuguese",
  rules: [
    "Never give the final answer",
    "Ask one guiding question at a time",
    "Use examples from daily life in Angola",
  ],
  goalPairs: DEFAULT_GOAL_PAIRS,
};

export type DatasetStats = {
  judgedPairs: number;
  skippedPairs: number;
  pendingPairs: number;
  averageAnswerWords: number;
  belowRecommendedCount: boolean;
};

function heldOutPromptIds(prompts: PromptRow[]): Set<string> {
  return new Set(prompts.filter((prompt) => prompt.is_held_out).map((prompt) => prompt.id));
}

function exportablePairs(pairs: PairRow[], prompts: PromptRow[]): PairRow[] {
  const heldOut = heldOutPromptIds(prompts);
  return pairs.filter(
    (pair) =>
      !heldOut.has(pair.prompt_id) &&
      pair.status === "judged" &&
      Boolean(pair.chosen) &&
      Boolean(pair.rejected),
  );
}

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export function datasetStats(pairs: PairRow[], prompts: PromptRow[]): DatasetStats {
  const heldOut = heldOutPromptIds(prompts);
  const trainingPairs = pairs.filter((pair) => !heldOut.has(pair.prompt_id));
  const judged = exportablePairs(trainingPairs, prompts);
  const skippedPairs = trainingPairs.filter((pair) => pair.status === "skipped").length;
  const pendingPairs = trainingPairs.filter((pair) => pair.status === "pending").length;
  const wordTotal = judged.reduce(
    (total, pair) => total + wordCount(pair.chosen ?? "") + wordCount(pair.rejected ?? ""),
    0,
  );

  return {
    judgedPairs: judged.length,
    skippedPairs,
    pendingPairs,
    averageAnswerWords: judged.length === 0 ? 0 : Math.round((wordTotal / (judged.length * 2)) * 10) / 10,
    belowRecommendedCount: judged.length < DATASET_WARNING_THRESHOLD,
  };
}

function chosenContent(pair: PairRow): string {
  return pair.edited_chosen?.trim() || pair.chosen || "";
}

export function buildTrainJsonl(pairs: PairRow[], prompts: PromptRow[]): string {
  return exportablePairs(pairs, prompts)
    .map((pair) =>
      JSON.stringify({
        prompt: [{ role: "user", content: pair.prompt_text }],
        chosen: [{ role: "assistant", content: chosenContent(pair) }],
        rejected: [{ role: "assistant", content: pair.rejected ?? "" }],
      }),
    )
    .join("\n");
}

export function buildKtoJsonl(pairs: PairRow[], prompts: PromptRow[]): string {
  const lines = exportablePairs(pairs, prompts).flatMap((pair) => [
    JSON.stringify({
      prompt: [{ role: "user", content: pair.prompt_text }],
      completion: [{ role: "assistant", content: chosenContent(pair) }],
      label: true,
    }),
    JSON.stringify({
      prompt: [{ role: "user", content: pair.prompt_text }],
      completion: [{ role: "assistant", content: pair.rejected ?? "" }],
      label: false,
    }),
  ]);
  return lines.join("\n");
}

export type HaloConfigOptions = {
  method: TrainingMethod;
  model: string;
  dataset: string;
  epochs: number;
  learningRate: string;
  projectName: string;
};

function yamlString(value: string): string {
  return JSON.stringify(value);
}

function projectSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "mentor-project";
}

export function buildHaloConfig(options: HaloConfigOptions): string {
  const outputDir = `checkpoints/halo-mentor-${projectSlug(options.projectName)}`;
  const modelAndDataset = [
    `model_name_or_path: ${yamlString(options.model.trim())}`,
    "attn_implementation: sdpa",
    `dataset: ${yamlString(options.dataset.trim())}`,
  ];
  const training = [
    "per_device_train_batch_size: 1",
    "per_device_eval_batch_size: 1",
    `num_train_epochs: ${options.epochs}`,
    "gradient_accumulation_steps: 8",
    "gradient_checkpointing_kwargs:",
    "  use_reentrant: false",
    `learning_rate: ${Number(options.learningRate).toExponential(1)}`,
    "lr_scheduler_type: cosine",
    "warmup_steps: 20",
  ];
  const output = [
    `output_dir: ${yamlString(outputDir)}`,
    "save_steps: 200",
    "eval_strategy: steps",
    "eval_steps: 200",
    "save_total_limit: 3",
    "save_only_model: true",
    "logging_steps: 1",
    "logging_first_step: true",
  ];

  if (options.method === "smpo") {
    return [
      ...modelAndDataset,
      "test_size: 0.05",
      "beta: 1.0",
      "target_margin: 0.4",
      "initial_margin: 0.2",
      "chosen_sft_ratio: 0.75",
      "loss_type: smooth_lower_bound",
      ...training,
      "max_length: 4096",
      "max_prompt_length: 2048",
      ...output,
    ].join("\n");
  }

  if (options.method === "dpo") {
    return [
      ...modelAndDataset,
      "test_size: 0.005",
      "beta: 0.1",
      "loss_type: sigmoid",
      ...training,
      "max_length: 4096",
      "generation_max_prompt_length: 2048",
      ...output,
    ].join("\n");
  }

  return [
    ...modelAndDataset,
    "test_size: 0.05",
    "beta: 0.1",
    "desirable_weight: 1.0",
    "undesirable_weight: 1.0",
    "loss_type: kto",
    "per_device_train_batch_size: 2",
    "per_device_eval_batch_size: 2",
    `num_train_epochs: ${options.epochs}`,
    "gradient_accumulation_steps: 4",
    "gradient_checkpointing_kwargs:",
    "  use_reentrant: false",
    `learning_rate: ${Number(options.learningRate).toExponential(1)}`,
    "lr_scheduler_type: cosine",
    "warmup_steps: 20",
    "max_length: 4096",
    ...output,
    "remove_unused_columns: false",
  ].join("\n");
}

export function haloLaunchCommand(method: TrainingMethod): string {
  return `halo launch ${method} halo-mentor-config.yaml`;
}

export type TrainingLogAnalysis = {
  accuracy: number | null;
  margin: number | null;
  chosenLogp: { first: number; last: number } | null;
  rejectedLogp: { first: number; last: number } | null;
  bothLogpsFell: boolean;
};

function valuesForMetric(text: string, key: string): number[] {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`["']?${escaped}["']?\\s*[:=]\\s*(-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)`, "g");
  return Array.from(text.matchAll(pattern), (match) => Number(match[1])).filter(Number.isFinite);
}

function firstAndLast(values: number[]): { first: number; last: number } | null {
  if (values.length < 2) return null;
  const first = values[0];
  const last = values.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
}

export function analyzeTrainingLog(text: string): TrainingLogAnalysis {
  const accuracyValues = valuesForMetric(text, "rewards/accuracies");
  const marginValues = valuesForMetric(text, "rewards/margins");
  const chosenLogp = firstAndLast(valuesForMetric(text, "logps/chosen"));
  const rejectedLogp = firstAndLast(valuesForMetric(text, "logps/rejected"));

  return {
    accuracy: accuracyValues.at(-1) ?? null,
    margin: marginValues.at(-1) ?? null,
    chosenLogp,
    rejectedLogp,
    bothLogpsFell:
      chosenLogp !== null && rejectedLogp !== null &&
      chosenLogp.last < chosenLogp.first && rejectedLogp.last < rejectedLogp.first,
  };
}

export type ArenaRunSummary = {
  runId: string;
  baseModel: string;
  trainedModel: string;
  votes: ArenaVoteRow[];
  baseWins: number;
  trainedWins: number;
  ties: number;
  trainedWinRate: number | null;
};

export function summarizeArenaRun(votes: ArenaVoteRow[], runId: string): ArenaRunSummary | null {
  const runVotes = votes.filter((vote) => vote.run_id === runId);
  if (runVotes.length === 0) return null;

  const baseWins = runVotes.filter((vote) => vote.winner === "base").length;
  const trainedWins = runVotes.filter((vote) => vote.winner === "trained").length;
  const ties = runVotes.filter((vote) => vote.winner === "tie").length;
  const decidedVotes = baseWins + trainedWins;
  const firstVote = runVotes[0];

  if (!firstVote) return null;

  return {
    runId,
    baseModel: firstVote.base_model,
    trainedModel: firstVote.trained_model,
    votes: [...runVotes].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    baseWins,
    trainedWins,
    ties,
    trainedWinRate: decidedVotes === 0 ? null : Math.round((trainedWins / decidedVotes) * 100),
  };
}

export function latestCompletedArenaRun(votes: ArenaVoteRow[]): ArenaRunSummary | null {
  const runIds = [...new Set(votes.map((vote) => vote.run_id))];
  const complete = runIds
    .map((runId) => summarizeArenaRun(votes, runId))
    .filter((run): run is ArenaRunSummary => run !== null && run.votes.length === ARENA_TEST_SIZE)
    .sort((a, b) => {
      const aDate = a.votes.at(-1)?.created_at ?? "";
      const bDate = b.votes.at(-1)?.created_at ?? "";
      return bDate.localeCompare(aDate);
    });
  return complete[0] ?? null;
}