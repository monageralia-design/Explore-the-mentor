import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpen, Braces, Scale, Swords } from "lucide-react";
import { toast } from "sonner";

import { ArenaTab, type ArenaVoteInput } from "@/components/halo/arena-tab";
import { DescribeTab, type PairGenerationProgress } from "@/components/halo/describe-tab";
import { ExportTab } from "@/components/halo/export-tab";
import { JudgeTab } from "@/components/halo/judge-tab";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  addPrompt,
  deletePrompt,
  generateAnswerPair,
  generatePromptBatch,
  saveArenaVote,
  saveJudgment,
  updateProject,
  updatePrompt,
} from "@/lib/halo.functions";
import { projectQueryOptions } from "@/lib/halo.queries";
import type { ProjectDraft } from "@/lib/halo.types";

const workspaceTabs = ["describe", "judge", "export", "arena"] as const;
type WorkspaceTab = (typeof workspaceTabs)[number];

function isWorkspaceTab(value: string): value is WorkspaceTab {
  return workspaceTabs.some((tab) => tab === value);
}

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(projectQueryOptions(projectId));
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("describe");
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [isGeneratingPrompts, setIsGeneratingPrompts] = useState(false);
  const [pairProgress, setPairProgress] = useState<PairGenerationProgress>({
    complete: 0,
    total: 0,
    error: null,
    isGenerating: false,
  });

  const updateProjectFn = useServerFn(updateProject);
  const generatePromptsFn = useServerFn(generatePromptBatch);
  const generatePairFn = useServerFn(generateAnswerPair);
  const addPromptFn = useServerFn(addPrompt);
  const updatePromptFn = useServerFn(updatePrompt);
  const deletePromptFn = useServerFn(deletePrompt);
  const saveJudgmentFn = useServerFn(saveJudgment);
  const saveArenaVoteFn = useServerFn(saveArenaVote);

  async function refreshProject() {
    await queryClient.invalidateQueries({ queryKey: ["halo", "project", projectId] });
    await queryClient.invalidateQueries({ queryKey: ["halo", "projects"] });
  }

  async function saveProject(draft: ProjectDraft) {
    setIsSavingProject(true);
    try {
      await updateProjectFn({ data: { ...draft, projectId } });
      await refreshProject();
      toast.success("Project saved.");
    } catch (error) {
      toast.error(messageFrom(error, "The project could not be saved."));
    } finally {
      setIsSavingProject(false);
    }
  }

  async function handleGeneratePrompts() {
    setIsGeneratingPrompts(true);
    try {
      const result = await generatePromptsFn({ data: { projectId } });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refreshProject();
      toast.success(`${result.prompts.length} prompts added.`);
    } catch (error) {
      toast.error(messageFrom(error, "Prompt generation could not finish."));
    } finally {
      setIsGeneratingPrompts(false);
    }
  }

  async function handleGeneratePairs() {
    const pairByPrompt = new Set(data.pairs.map((pair) => pair.prompt_id));
    const pendingPrompts = data.prompts.filter((prompt) => !prompt.is_held_out && !pairByPrompt.has(prompt.id));
    if (pendingPrompts.length === 0) {
      toast.error("Add training prompts without answer pairs first.");
      return;
    }
    setPairProgress({ complete: 0, total: pendingPrompts.length, error: null, isGenerating: true });
    for (let index = 0; index < pendingPrompts.length; index += 1) {
      const prompt = pendingPrompts[index];
      if (!prompt) continue;
      try {
        const result = await generatePairFn({ data: { projectId, promptId: prompt.id } });
        if (result.error) {
          setPairProgress({ complete: index, total: pendingPrompts.length, error: result.error, isGenerating: false });
          await refreshProject();
          return;
        }
        setPairProgress({ complete: index + 1, total: pendingPrompts.length, error: null, isGenerating: true });
      } catch (error) {
        setPairProgress({
          complete: index,
          total: pendingPrompts.length,
          error: messageFrom(error, "Answer generation did not finish. You can try the remaining prompts again."),
          isGenerating: false,
        });
        await refreshProject();
        return;
      }
    }
    await refreshProject();
    setPairProgress((current) => ({ ...current, isGenerating: false }));
    toast.success("Answer pairs are ready to judge.");
  }

  async function handleAddPrompt(text: string, isHeldOut: boolean) {
    try {
      await addPromptFn({ data: { projectId, text, isHeldOut } });
      await refreshProject();
      toast.success(isHeldOut ? "Held-out prompt added." : "Training prompt added.");
    } catch (error) {
      toast.error(messageFrom(error, "The prompt could not be added."));
      throw error;
    }
  }

  async function handleUpdatePrompt(promptId: string, text: string, isHeldOut: boolean) {
    try {
      await updatePromptFn({ data: { promptId, text, isHeldOut } });
      await refreshProject();
      toast.success("Prompt saved.");
    } catch (error) {
      toast.error(messageFrom(error, "The prompt could not be saved."));
      throw error;
    }
  }

  async function handleDeletePrompt(promptId: string) {
    try {
      await deletePromptFn({ data: { promptId } });
      await refreshProject();
      toast.success("Prompt deleted.");
    } catch (error) {
      toast.error(messageFrom(error, "The prompt could not be deleted."));
      throw error;
    }
  }

  async function handleSaveJudgment(pairId: string, choice: "a" | "b" | "skip", editedChosen?: string) {
    try {
      await saveJudgmentFn({ data: editedChosen === undefined ? { pairId, choice } : { pairId, choice, editedChosen } });
      await refreshProject();
    } catch (error) {
      toast.error(messageFrom(error, "Your judgment could not be saved."));
      throw error;
    }
  }

  async function handleSaveArenaVote(input: ArenaVoteInput) {
    try {
      const vote = await saveArenaVoteFn({ data: input });
      await refreshProject();
      return vote;
    } catch (error) {
      toast.error(messageFrom(error, "Your Arena vote could not be saved."));
      throw error;
    }
  }

  const judgedCount = data.pairs.filter((pair) => pair.status === "judged").length;

  return (
    <main className="page-wrap workspace-page">
      <div className="workspace-breadcrumb">
        <Button type="button" variant="ghost" size="sm" asChild className="gap-2">
          <Link to="/dashboard"><ArrowLeft aria-hidden="true" /> Your projects</Link>
        </Button>
        <span className="breadcrumb-divider" aria-hidden="true">/</span>
        <span className="truncate text-sm text-muted-foreground">{data.project.name}</span>
      </div>

      <header className="project-heading">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl text-foreground md:text-5xl">{data.project.name}</h1>
            <span className="project-language">{data.project.language}</span>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{data.project.behavior_description}</p>
        </div>
        <div className="project-count"><strong>{judgedCount}</strong><span>judged / {data.project.goal_pairs}</span></div>
      </header>

      <Tabs value={activeTab} onValueChange={(value) => { if (isWorkspaceTab(value)) setActiveTab(value); }} className="workspace-tabs">
        <TabsList className="workspace-tablist">
          <TabsTrigger value="describe"><BookOpen aria-hidden="true" />Describe</TabsTrigger>
          <TabsTrigger value="judge"><Scale aria-hidden="true" />Judge</TabsTrigger>
          <TabsTrigger value="export"><Braces aria-hidden="true" />Export</TabsTrigger>
          <TabsTrigger value="arena"><Swords aria-hidden="true" />Arena</TabsTrigger>
        </TabsList>

        <TabsContent value="describe" forceMount className={activeTab === "describe" ? "workspace-tab-content" : "hidden"}>
          <DescribeTab
            project={data.project}
            prompts={data.prompts}
            pairs={data.pairs}
            pairProgress={pairProgress}
            isSavingProject={isSavingProject}
            isGeneratingPrompts={isGeneratingPrompts}
            onSaveProject={saveProject}
            onGeneratePrompts={handleGeneratePrompts}
            onGeneratePairs={handleGeneratePairs}
            onAddPrompt={handleAddPrompt}
            onUpdatePrompt={handleUpdatePrompt}
            onDeletePrompt={handleDeletePrompt}
          />
        </TabsContent>
        <TabsContent value="judge" forceMount className={activeTab === "judge" ? "workspace-tab-content" : "hidden"}>
          <JudgeTab pairs={data.pairs} prompts={data.prompts} goalPairs={data.project.goal_pairs} isActive={activeTab === "judge"} onSaveJudgment={handleSaveJudgment} />
        </TabsContent>
        <TabsContent value="export" forceMount className={activeTab === "export" ? "workspace-tab-content" : "hidden"}>
          <ExportTab project={data.project} pairs={data.pairs} prompts={data.prompts} />
        </TabsContent>
        <TabsContent value="arena" forceMount className={activeTab === "arena" ? "workspace-tab-content" : "hidden"}>
          <ArenaTab project={data.project} prompts={data.prompts} arenaVotes={data.arenaVotes} onSaveVote={handleSaveArenaVote} />
        </TabsContent>
      </Tabs>
    </main>
  );
}