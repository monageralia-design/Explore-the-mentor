import { useState, type FormEvent } from "react";
import { Check, LoaderCircle, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProjectForm } from "@/components/halo/project-form";
import type { PairRow, ProjectDraft, ProjectRow, PromptRow } from "@/lib/halo.types";

export type PairGenerationProgress = {
  complete: number;
  total: number;
  error: string | null;
  isGenerating: boolean;
};

type DescribeTabProps = {
  project: ProjectRow;
  prompts: PromptRow[];
  pairs: PairRow[];
  pairProgress: PairGenerationProgress;
  isSavingProject: boolean;
  isGeneratingPrompts: boolean;
  onSaveProject: (draft: ProjectDraft) => Promise<void>;
  onGeneratePrompts: () => Promise<void>;
  onGeneratePairs: () => Promise<void>;
  onAddPrompt: (text: string, isHeldOut: boolean) => Promise<void>;
  onUpdatePrompt: (promptId: string, text: string, isHeldOut: boolean) => Promise<void>;
  onDeletePrompt: (promptId: string) => Promise<void>;
};

function PromptRowEditor({
  prompt,
  pair,
  onSave,
  onDelete,
}: {
  prompt: PromptRow;
  pair: PairRow | undefined;
  onSave: (promptId: string, text: string, isHeldOut: boolean) => Promise<void>;
  onDelete: (promptId: string) => Promise<void>;
}) {
  const [text, setText] = useState(prompt.text);
  const [isHeldOut, setIsHeldOut] = useState(prompt.is_held_out);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!text.trim()) {
      toast.error("A prompt cannot be empty.");
      return;
    }
    setBusy(true);
    try {
      await onSave(prompt.id, text.trim(), isHeldOut);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const message = pair?.status === "judged"
      ? "Delete this prompt and its saved judgment? This cannot be undone."
      : "Delete this prompt and any answer pair attached to it?";
    if (!window.confirm(message)) return;
    setBusy(true);
    try {
      await onDelete(prompt.id);
    } finally {
      setBusy(false);
    }
  }

  const hasChanges = text !== prompt.text || isHeldOut !== prompt.is_held_out;

  return (
    <article className="prompt-row">
      <div className="flex items-start gap-3">
        <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full border border-border font-mono text-xs text-muted-foreground">
          {prompt.position + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <Textarea
            aria-label={`Prompt ${prompt.position + 1}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="min-h-20 resize-y"
            maxLength={3000}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox checked={isHeldOut} onCheckedChange={(checked) => setIsHeldOut(checked === true)} />
              Reserve for Arena
            </label>
            <div className="flex items-center gap-2">
              {pair ? (
                <span className="rounded-full border border-border px-2.5 py-1 text-xs capitalize text-muted-foreground">
                  {pair.status}
                </span>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Delete prompt"
                title="Delete prompt"
                disabled={busy}
                onClick={() => void remove()}
              >
                <Trash2 aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant={hasChanges ? "default" : "outline"}
                size="sm"
                disabled={!hasChanges || busy}
                onClick={() => void save()}
                className="gap-2"
              >
                {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
                Save
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function DescribeTab({
  project,
  prompts,
  pairs,
  pairProgress,
  isSavingProject,
  isGeneratingPrompts,
  onSaveProject,
  onGeneratePrompts,
  onGeneratePairs,
  onAddPrompt,
  onUpdatePrompt,
  onDeletePrompt,
}: DescribeTabProps) {
  const [newPrompt, setNewPrompt] = useState("");
  const [newPromptHeldOut, setNewPromptHeldOut] = useState(false);
  const [isAddingPrompt, setIsAddingPrompt] = useState(false);
  const pairByPrompt = new Map(pairs.map((pair) => [pair.prompt_id, pair]));
  const trainPrompts = prompts.filter((prompt) => !prompt.is_held_out);
  const unpairedTrainPrompts = trainPrompts.filter((prompt) => !pairByPrompt.has(prompt.id));

  async function addPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newPrompt.trim()) return;
    setIsAddingPrompt(true);
    try {
      await onAddPrompt(newPrompt.trim(), newPromptHeldOut);
      setNewPrompt("");
      setNewPromptHeldOut(false);
    } finally {
      setIsAddingPrompt(false);
    }
  }

  return (
    <div className="space-y-12">
      <section className="workspace-section" aria-labelledby="describe-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">01 / Describe</p>
            <h2 id="describe-heading" className="font-display text-3xl text-foreground">Shape the behavior</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Give the model a clear purpose, a real audience, and rules you would use yourself.
            </p>
          </div>
        </div>
        <ProjectForm
          initialDraft={{
            name: project.name,
            behaviorDescription: project.behavior_description,
            audience: project.audience,
            language: project.language,
            rules: Array.isArray(project.rules)
              ? project.rules.filter((rule): rule is string => typeof rule === "string")
              : [],
            goalPairs: project.goal_pairs,
          }}
          submitLabel="Save project"
          isSaving={isSavingProject}
          onSubmit={onSaveProject}
        />
      </section>

      <section className="workspace-section" aria-labelledby="prompts-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Training prompts</p>
            <h2 id="prompts-heading" className="font-display text-3xl text-foreground">Build the situations</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Keep practice prompts in the training set; reserve separate prompts for the blind Arena test.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => void onGeneratePrompts()}
              disabled={isGeneratingPrompts}
            >
              {isGeneratingPrompts ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              {isGeneratingPrompts ? "Creating prompts…" : "Generate 20 prompts"}
            </Button>
            <Button
              type="button"
              className="gap-2"
              onClick={() => void onGeneratePairs()}
              disabled={pairProgress.isGenerating || unpairedTrainPrompts.length === 0}
            >
              {pairProgress.isGenerating ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              {pairProgress.isGenerating ? "Generating pairs…" : "Generate answer pairs"}
            </Button>
          </div>
        </div>

        {pairProgress.isGenerating ? (
          <div className="generation-status" role="status" aria-live="polite">
            <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden="true" />
            <span>Pair {pairProgress.complete + 1} of {pairProgress.total}</span>
          </div>
        ) : null}
        {pairProgress.error ? (
          <div className="notice notice-warning" role="alert">{pairProgress.error}</div>
        ) : null}
        {isGeneratingPrompts ? (
          <div className="generation-status" role="status" aria-live="polite">
            <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden="true" />
            <span>Writing 20 prompts in {project.language}…</span>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="data-chip"><span>Training prompts</span><strong>{trainPrompts.length}</strong></div>
          <div className="data-chip"><span>Held out</span><strong>{prompts.length - trainPrompts.length}</strong></div>
          <div className="data-chip"><span>Pairs still needed</span><strong>{unpairedTrainPrompts.length}</strong></div>
        </div>

        <form className="add-prompt-form" onSubmit={addPrompt}>
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor="new-prompt">Add your own prompt</Label>
            <Textarea
              id="new-prompt"
              value={newPrompt}
              onChange={(event) => setNewPrompt(event.target.value)}
              placeholder={`Write a message in ${project.language}…`}
              className="min-h-20 resize-y"
              maxLength={3000}
            />
            <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox checked={newPromptHeldOut} onCheckedChange={(checked) => setNewPromptHeldOut(checked === true)} />
              Reserve this prompt for the Arena
            </label>
          </div>
          <Button type="submit" disabled={!newPrompt.trim() || isAddingPrompt} className="gap-2">
            <Plus aria-hidden="true" />
            Add prompt
          </Button>
        </form>

        {prompts.length === 0 ? (
          <div className="empty-state">
            <Sparkles className="size-5 text-primary" aria-hidden="true" />
            <p>No prompts yet. Generate a first set of 20, or add your own.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {prompts.map((prompt) => (
              <PromptRowEditor
                key={prompt.id}
                prompt={prompt}
                pair={pairByPrompt.get(prompt.id)}
                onSave={onUpdatePrompt}
                onDelete={onDeletePrompt}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}