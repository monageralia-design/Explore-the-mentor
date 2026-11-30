import { describe, expect, it } from "vitest";

import {
  ARENA_TEST_SIZE,
  DEMO_JUDGMENT_STREAK_GOAL,
  DATASET_WARNING_THRESHOLD,
  DEFAULT_GOAL_PAIRS,
  PROMPT_BATCH_SIZE,
  SAMPLE_PROJECT,
  analyzeTrainingLog,
  buildHaloConfig,
  buildKtoJsonl,
  buildTrainJsonl,
  datasetStats,
  haloLaunchCommand,
  latestCompletedArenaRun,
  isDemoStreakMilestone,
  nextDemoStreakCount,
} from "@/lib/halo.data";
import type { ArenaVoteRow, PairRow, PromptRow } from "@/lib/halo.types";

function makePrompt(id: string, isHeldOut = false): PromptRow {
  return {
    id,
    project_id: "project-1",
    text: `Question for ${id}`,
    is_held_out: isHeldOut,
    position: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

function makePair(id: string, promptId: string, overrides: Partial<PairRow> = {}): PairRow {
  return {
    id,
    project_id: "project-1",
    prompt_id: promptId,
    prompt_text: `Question for ${promptId}`,
    answer_a: "A first answer.",
    answer_b: "A second answer.",
    chosen: "A first answer.",
    rejected: "A second answer.",
    edited_chosen: null,
    status: "judged",
    judged_at: "2026-01-01T00:00:00.000Z",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeVote(id: number, winner: "base" | "trained" | "tie"): ArenaVoteRow {
  return {
    id: `vote-${id}`,
    run_id: "run-1",
    project_id: "project-1",
    prompt_id: `held-out-${id}`,
    base_model: "base-model",
    trained_model: "trained-model",
    base_answer: `Base answer ${id}`,
    trained_answer: `Trained answer ${id}`,
    winner,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, id)).toISOString(),
  };
}

describe("Halo Mentor data rules", () => {
  it("keeps the requested project defaults and generation/test sizes", () => {
    expect(DEFAULT_GOAL_PAIRS).toBe(300);
    expect(PROMPT_BATCH_SIZE).toBe(20);
    expect(ARENA_TEST_SIZE).toBe(20);
    expect(SAMPLE_PROJECT.name).toBe("Tutor Socrático");
    expect(SAMPLE_PROJECT.language).toBe("Portuguese");
    expect(SAMPLE_PROJECT.goalPairs).toBe(300);
    expect(SAMPLE_PROJECT.rules).toEqual([
      "Never give the final answer",
      "Ask one guiding question at a time",
      "Use examples from daily life in Angola",
    ]);
  });

  it("celebrates exactly three consecutive demo judgments and resets on a skip", () => {
    expect(DEMO_JUDGMENT_STREAK_GOAL).toBe(3);
    expect(nextDemoStreakCount(2, true)).toBe(3);
    expect(isDemoStreakMilestone(2)).toBe(false);
    expect(isDemoStreakMilestone(3)).toBe(true);
    expect(nextDemoStreakCount(2, false)).toBe(0);
  });

  it("exports one exact train record and prefers an edited chosen answer", () => {
    const output = buildTrainJsonl(
      [makePair("pair-1", "prompt-1", { edited_chosen: "My improved answer." })],
      [makePrompt("prompt-1")],
    );
    const line = output.split("\n")[0];
    if (!line) throw new Error("Expected a train export line.");
    const record = JSON.parse(line) as {
      prompt: { role: string; content: string }[];
      chosen: { role: string; content: string }[];
      rejected: { role: string; content: string }[];
    };

    expect(Object.keys(record)).toEqual(["prompt", "chosen", "rejected"]);
    expect(record.prompt).toEqual([{ role: "user", content: "Question for prompt-1" }]);
    expect(record.chosen).toEqual([{ role: "assistant", content: "My improved answer." }]);
    expect(record.rejected).toEqual([{ role: "assistant", content: "A second answer." }]);
  });

  it("exports two KTO rows per pair with the chosen answer labeled true", () => {
    const lines = buildKtoJsonl([makePair("pair-1", "prompt-1")], [makePrompt("prompt-1")]).split("\n");
    expect(lines).toHaveLength(2);
    const chosenLine = lines[0];
    const rejectedLine = lines[1];
    if (!chosenLine || !rejectedLine) throw new Error("Expected both KTO rows.");
    const chosen = JSON.parse(chosenLine) as { prompt: { role: string; content: string }[]; completion: { role: string; content: string }[]; label: boolean };
    const rejected = JSON.parse(rejectedLine) as { prompt: { role: string; content: string }[]; completion: { role: string; content: string }[]; label: boolean };
    expect(chosen.label).toBe(true);
    expect(chosen.completion[0]?.content).toBe("A first answer.");
    expect(rejected.label).toBe(false);
    expect(rejected.completion[0]?.content).toBe("A second answer.");
  });

  it("never exports held-out prompts for training", () => {
    const prompts = [makePrompt("train-1"), makePrompt("arena-1", true)];
    const pairs = [makePair("pair-1", "train-1"), makePair("pair-2", "arena-1")];
    const trainRows = buildTrainJsonl(pairs, prompts).split("\n");
    const ktoRows = buildKtoJsonl(pairs, prompts).split("\n");
    expect(trainRows).toHaveLength(1);
    expect(ktoRows).toHaveLength(2);
    expect(trainRows[0]).toContain("train-1");
    expect(trainRows[0]).not.toContain("arena-1");
    expect(ktoRows.join("\n")).not.toContain("arena-1");
  });

  it("warns below 200 judged pairs and stops warning at 200", () => {
    const belowPrompts = Array.from({ length: DATASET_WARNING_THRESHOLD - 1 }, (_, index) => makePrompt(`p-${index}`));
    const belowPairs = belowPrompts.map((prompt, index) => makePair(`pair-${index}`, prompt.id));
    const atPrompts = Array.from({ length: DATASET_WARNING_THRESHOLD }, (_, index) => makePrompt(`q-${index}`));
    const atPairs = atPrompts.map((prompt, index) => makePair(`pair-${index}`, prompt.id));
    expect(datasetStats(belowPairs, belowPrompts).judgedPairs).toBe(199);
    expect(datasetStats(belowPairs, belowPrompts).belowRecommendedCount).toBe(true);
    expect(datasetStats(atPairs, atPrompts).judgedPairs).toBe(200);
    expect(datasetStats(atPairs, atPrompts).belowRecommendedCount).toBe(false);
  });

  it("generates method-specific Halo settings and launch commands", () => {
    const shared = { model: "Qwen/Qwen3.5-9B", dataset: "mentor/examples", epochs: 2, learningRate: "0.000005", projectName: "Tutor Socrático" };
    const smpo = buildHaloConfig({ ...shared, method: "smpo" });
    const dpo = buildHaloConfig({ ...shared, method: "dpo" });
    const kto = buildHaloConfig({ ...shared, method: "kto" });
    expect(smpo).toContain("loss_type: smooth_lower_bound");
    expect(smpo).toContain("num_train_epochs: 2");
    expect(smpo).toContain('output_dir: "checkpoints/halo-mentor-tutor-socratico"');
    expect(dpo).toContain("loss_type: sigmoid");
    expect(dpo).toContain("generation_max_prompt_length: 2048");
    expect(kto).toContain("loss_type: kto");
    expect(kto).toContain("per_device_train_batch_size: 2");
    expect(haloLaunchCommand("kto")).toBe("halo launch kto halo-mentor-config.yaml");
  });

  it("warns when chosen and rejected log probabilities both fall", () => {
    const analysis = analyzeTrainingLog([
      '{"rewards/accuracies": 0.5, "rewards/margins": 0.1, "logps/chosen": -0.5, "logps/rejected": -0.8}',
      '{"rewards/accuracies": 0.75, "rewards/margins": 0.4, "logps/chosen": -0.9, "logps/rejected": -1.2}',
    ].join("\n"));
    expect(analysis.accuracy).toBe(0.75);
    expect(analysis.margin).toBe(0.4);
    expect(analysis.bothLogpsFell).toBe(true);
  });

  it("reveals Arena results only after all 20 real votes are present", () => {
    const incomplete = Array.from({ length: ARENA_TEST_SIZE - 1 }, (_, index) => makeVote(index, "trained"));
    const complete = [
      ...Array.from({ length: 11 }, (_, index) => makeVote(index, "trained")),
      ...Array.from({ length: 5 }, (_, index) => makeVote(index + 11, "base")),
      ...Array.from({ length: 4 }, (_, index) => makeVote(index + 16, "tie")),
    ];
    expect(latestCompletedArenaRun(incomplete)).toBeNull();
    expect(latestCompletedArenaRun(complete)?.trainedWinRate).toBe(69);
  });
});