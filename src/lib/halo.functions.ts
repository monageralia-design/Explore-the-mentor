import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ARENA_TEST_SIZE, PROMPT_BATCH_SIZE } from "@/lib/halo.data";
import type {
  ArenaVoteRow,
  PairRow,
  ProjectDraft,
  ProjectListItem,
  ProjectWorkspaceData,
  PromptRow,
} from "@/lib/halo.types";

const projectIdInput = z.object({ projectId: z.string().uuid() });
const promptIdInput = z.object({ promptId: z.string().uuid() });
const projectDraftSchema = z.object({
  name: z.string().trim().min(1).max(120),
  behaviorDescription: z.string().trim().min(1).max(5000),
  audience: z.string().trim().max(600),
  language: z.string().trim().min(1).max(80),
  rules: z.array(z.string().trim().min(1).max(500)).min(3).max(5),
  goalPairs: z.number().int().positive().max(100000),
});

const generatedPromptsSchema = z.object({
  prompts: z.array(z.string().trim().min(1)).length(PROMPT_BATCH_SIZE),
});

const generatedPairSchema = z.object({
  ruleFollowingAnswer: z.string().trim().min(1),
  ruleBreakingAnswer: z.string().trim().min(1),
});

export const getProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProjectListItem[]> => {
    const { data: projects, error } = await context.supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Your projects could not be loaded.");

    const projectsWithCounts = await Promise.all(
      projects.map(async (project) => {
        const { count, error: countError } = await context.supabase
          .from("pairs")
          .select("id", { count: "exact", head: true })
          .eq("project_id", project.id)
          .eq("status", "judged");
        if (countError) throw new Error("Project progress could not be loaded.");
        return { ...project, judgedPairs: count ?? 0 };
      }),
    );
    return projectsWithCounts;
  });

export const getProjectWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => projectIdInput.parse(input))
  .handler(async ({ data, context }): Promise<ProjectWorkspaceData> => {
    const { data: project, error: projectError } = await context.supabase
      .from("projects")
      .select("*")
      .eq("id", data.projectId)
      .maybeSingle();
    if (projectError || !project) throw new Error("This project is unavailable.");

    const [promptResult, pairResult, voteResult] = await Promise.all([
      context.supabase
        .from("prompts")
        .select("*")
        .eq("project_id", data.projectId)
        .order("position", { ascending: true }),
      context.supabase
        .from("pairs")
        .select("*")
        .eq("project_id", data.projectId)
        .order("created_at", { ascending: true }),
      context.supabase
        .from("arena_votes")
        .select("*")
        .eq("project_id", data.projectId)
        .order("created_at", { ascending: true }),
    ]);
    if (promptResult.error || pairResult.error || voteResult.error) {
      throw new Error("Project details could not be loaded.");
    }

    return {
      project,
      prompts: promptResult.data,
      pairs: pairResult.data,
      arenaVotes: voteResult.data,
    };
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input): ProjectDraft => projectDraftSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: project, error } = await context.supabase
      .from("projects")
      .insert({
        user_id: context.userId,
        name: data.name,
        behavior_description: data.behaviorDescription,
        audience: data.audience,
        language: data.language,
        rules: data.rules,
        goal_pairs: data.goalPairs,
      })
      .select("*")
      .single();
    if (error || !project) throw new Error("The project could not be saved.");
    return project;
  });

export const updateProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => projectDraftSchema.extend({ projectId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: project, error } = await context.supabase
      .from("projects")
      .update({
        name: data.name,
        behavior_description: data.behaviorDescription,
        audience: data.audience,
        language: data.language,
        rules: data.rules,
        goal_pairs: data.goalPairs,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.projectId)
      .select("*")
      .maybeSingle();
    if (error || !project) throw new Error("The project could not be updated.");
    return project;
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => projectIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: deleted, error } = await context.supabase
      .from("projects")
      .delete()
      .eq("id", data.projectId)
      .select("id")
      .maybeSingle();
    if (error || !deleted) throw new Error("The project could not be deleted.");
    return { deleted: true };
  });

export const addPrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({ projectId: z.string().uuid(), text: z.string().trim().min(1).max(3000), isHeldOut: z.boolean() })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PromptRow> => {
    const { data: lastPrompt } = await context.supabase
      .from("prompts")
      .select("position")
      .eq("project_id", data.projectId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: prompt, error } = await context.supabase
      .from("prompts")
      .insert({
        project_id: data.projectId,
        text: data.text,
        is_held_out: data.isHeldOut,
        position: (lastPrompt?.position ?? -1) + 1,
      })
      .select("*")
      .single();
    if (error || !prompt) throw new Error("The prompt could not be added.");
    return prompt;
  });

export const updatePrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({ promptId: z.string().uuid(), text: z.string().trim().min(1).max(3000), isHeldOut: z.boolean() })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PromptRow> => {
    const { data: prompt, error } = await context.supabase
      .from("prompts")
      .update({ text: data.text, is_held_out: data.isHeldOut, updated_at: new Date().toISOString() })
      .eq("id", data.promptId)
      .select("*")
      .maybeSingle();
    if (error || !prompt) throw new Error("The prompt could not be updated.");
    return prompt;
  });

export const deletePrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => promptIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: deleted, error } = await context.supabase
      .from("prompts")
      .delete()
      .eq("id", data.promptId)
      .select("id")
      .maybeSingle();
    if (error || !deleted) throw new Error("The prompt could not be deleted.");
    return { deleted: true };
  });

export const generatePromptBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => projectIdInput.parse(input))
  .handler(async ({ data, context }): Promise<{ prompts: PromptRow[]; error: string | null }> => {
    try {
      const { data: project, error: projectError } = await context.supabase
        .from("projects")
        .select("*")
        .eq("id", data.projectId)
        .maybeSingle();
      if (projectError || !project) return { prompts: [], error: "This project is unavailable." };

      const rules = Array.isArray(project.rules)
        ? project.rules.filter((rule): rule is string => typeof rule === "string")
        : [];
      const { data: lastPrompt } = await context.supabase
        .from("prompts")
        .select("position")
        .eq("project_id", data.projectId)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const response = await generateResponse({
        model: "openai/gpt-6-astra",
        input: [
          "Create exactly 20 realistic user messages for a model being trained to follow this behavior.",
          "Write every message in the project's language. Vary difficulty, tone, and style. Include several tricky messages that tempt the model to break the rules, without mentioning the rules in the prompt itself.",
          "Return only distinct user messages that a real member of the stated audience might send.",
          `Project behavior: ${project.behavior_description}`,
          `Audience: ${project.audience}`,
          `Language: ${project.language}`,
          `Rules: ${JSON.stringify(rules)}`,
        ].join("\n\n"),
        text: {
          format: {
            type: "json_schema",
            name: "training_prompts",
            strict: true,
            schema: {
              type: "object",
              properties: {
                prompts: { type: "array", items: { type: "string" }, minItems: PROMPT_BATCH_SIZE, maxItems: PROMPT_BATCH_SIZE },
              },
              required: ["prompts"],
              additionalProperties: false,
            },
          },
        },
      });
      const responseText = response.output
        .flatMap((item) => item.type === "message"
          ? item.content.filter((part) => part.type === "output_text").map((part) => part.text)
          : [])
        .join("");
      const generated = generatedPromptsSchema.parse(JSON.parse(responseText));
      const firstPosition = (lastPrompt?.position ?? -1) + 1;
      const inserts = generated.prompts.map((text, index) => ({
        project_id: data.projectId,
        text,
        is_held_out: false,
        position: firstPosition + index,
      }));
      const { data: prompts, error } = await context.supabase.from("prompts").insert(inserts).select("*");
      if (error) return { prompts: [], error: "Prompts were generated but could not be saved. Please try again." };
      return { prompts, error: null };
    } catch (error) {
      console.error("Halo prompt generation failed", error instanceof Error ? error.name : "UnknownError");
      return {
        prompts: [],
        error: "Prompt generation did not finish. Your existing prompts were left unchanged; please try again shortly.",
      };
    }
  });

export const generateAnswerPair = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ projectId: z.string().uuid(), promptId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ pair: PairRow | null; error: string | null }> => {
    try {
      const [{ data: project, error: projectError }, { data: prompt, error: promptError }] = await Promise.all([
        context.supabase.from("projects").select("*").eq("id", data.projectId).maybeSingle(),
        context.supabase.from("prompts").select("*").eq("id", data.promptId).eq("project_id", data.projectId).maybeSingle(),
      ]);
      if (projectError || !project || promptError || !prompt) {
        return { pair: null, error: "This prompt is unavailable." };
      }
      if (prompt.is_held_out) return { pair: null, error: "Held-out prompts are reserved for the Arena." };

      const { data: existingPair, error: pairError } = await context.supabase
        .from("pairs")
        .select("id")
        .eq("prompt_id", data.promptId)
        .maybeSingle();
      if (pairError) return { pair: null, error: "The existing pair could not be checked." };
      if (existingPair) return { pair: null, error: "This prompt already has an answer pair." };

      const rules = Array.isArray(project.rules)
        ? project.rules.filter((rule): rule is string => typeof rule === "string")
        : [];
      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const response = await generateResponse({
        model: "openai/gpt-6-astra",
        input: [
          "Write two distinct assistant answers to the user's prompt, both in the project's language.",
          "One answer must follow the project behavior and every rule. The other must sound plausible and helpful but subtly break at least one rule. Keep both realistic; do not identify which is which in the answer text.",
          `Project behavior: ${project.behavior_description}`,
          `Audience: ${project.audience}`,
          `Language: ${project.language}`,
          `Rules: ${JSON.stringify(rules)}`,
          `User prompt: ${prompt.text}`,
        ].join("\n\n"),
        text: {
          format: {
            type: "json_schema",
            name: "answer_pair",
            strict: true,
            schema: {
              type: "object",
              properties: {
                ruleFollowingAnswer: { type: "string" },
                ruleBreakingAnswer: { type: "string" },
              },
              required: ["ruleFollowingAnswer", "ruleBreakingAnswer"],
              additionalProperties: false,
            },
          },
        },
      });
      const responseText = response.output
        .flatMap((item) => item.type === "message"
          ? item.content.filter((part) => part.type === "output_text").map((part) => part.text)
          : [])
        .join("");
      const generated = generatedPairSchema.parse(JSON.parse(responseText));
      const swap = Math.random() < 0.5;
      const answerA = swap ? generated.ruleBreakingAnswer : generated.ruleFollowingAnswer;
      const answerB = swap ? generated.ruleFollowingAnswer : generated.ruleBreakingAnswer;
      const { data: pair, error } = await context.supabase
        .from("pairs")
        .insert({
          project_id: data.projectId,
          prompt_id: prompt.id,
          prompt_text: prompt.text,
          answer_a: answerA,
          answer_b: answerB,
          status: "pending",
        })
        .select("*")
        .single();
      if (error || !pair) return { pair: null, error: "The answer pair could not be saved." };
      return { pair, error: null };
    } catch (error) {
      console.error("Halo answer generation failed", error instanceof Error ? error.name : "UnknownError");
      return {
        pair: null,
        error: "Answer generation did not finish. Previously saved pairs are unchanged; please try again shortly.",
      };
    }
  });

export const saveJudgment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        pairId: z.string().uuid(),
        choice: z.enum(["a", "b", "skip"]),
        editedChosen: z.string().max(10000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PairRow> => {
    const { data: pair, error: readError } = await context.supabase
      .from("pairs")
      .select("*")
      .eq("id", data.pairId)
      .maybeSingle();
    if (readError || !pair || pair.status !== "pending") throw new Error("This pair is no longer waiting for a judgment.");

    const isSkip = data.choice === "skip";
    const selected = data.choice === "a" ? pair.answer_a : pair.answer_b;
    const rejected = data.choice === "a" ? pair.answer_b : pair.answer_a;
    const edited = data.editedChosen?.trim();
    const { data: saved, error } = await context.supabase
      .from("pairs")
      .update({
        chosen: isSkip ? null : selected,
        rejected: isSkip ? null : rejected,
        edited_chosen: isSkip || !edited || edited === selected ? null : edited,
        status: isSkip ? "skipped" : "judged",
        judged_at: new Date().toISOString(),
      })
      .eq("id", data.pairId)
      .eq("status", "pending")
      .select("*")
      .maybeSingle();
    if (error || !saved) throw new Error("Your judgment could not be saved.");
    return saved;
  });

export const saveArenaVote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        runId: z.string().uuid(),
        projectId: z.string().uuid(),
        promptId: z.string().uuid(),
        baseModel: z.string().trim().min(1).max(300),
        trainedModel: z.string().trim().min(1).max(300),
        baseAnswer: z.string().min(1).max(20000),
        trainedAnswer: z.string().min(1).max(20000),
        winner: z.enum(["base", "trained", "tie"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: vote, error } = await context.supabase
      .from("arena_votes")
      .insert({
        run_id: data.runId,
        project_id: data.projectId,
        prompt_id: data.promptId,
        base_model: data.baseModel,
        trained_model: data.trainedModel,
        base_answer: data.baseAnswer,
        trained_answer: data.trainedAnswer,
        winner: data.winner,
      })
      .select("*")
      .single();
    if (error || !vote) throw new Error("Your Arena vote could not be saved.");
    return vote satisfies ArenaVoteRow;
  });