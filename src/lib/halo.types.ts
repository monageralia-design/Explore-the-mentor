import type { Json, Tables } from "@/integrations/supabase/types";

export type ProjectRow = Tables<"projects">;
export type PromptRow = Tables<"prompts">;
export type PairRow = Tables<"pairs">;
export type ArenaVoteRow = Tables<"arena_votes">;

export type ProjectListItem = ProjectRow & { judgedPairs: number };

export type ProjectWorkspaceData = {
  project: ProjectRow;
  prompts: PromptRow[];
  pairs: PairRow[];
  arenaVotes: ArenaVoteRow[];
};

export type ProjectDraft = {
  name: string;
  behaviorDescription: string;
  audience: string;
  language: string;
  rules: string[];
  goalPairs: number;
};

export type TrainingMethod = "smpo" | "dpo" | "kto";

export function projectRules(value: Json): string[] {
  return Array.isArray(value) ? value.filter((rule): rule is string => typeof rule === "string") : [];
}