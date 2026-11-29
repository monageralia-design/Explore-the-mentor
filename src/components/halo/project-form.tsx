import { useState, type FormEvent } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_PROJECT } from "@/lib/halo.data";
import type { ProjectDraft } from "@/lib/halo.types";

type ProjectFormProps = {
  initialDraft: ProjectDraft;
  submitLabel: string;
  isSaving: boolean;
  showSampleButton?: boolean;
  onSubmit: (draft: ProjectDraft) => Promise<void>;
};

export function ProjectForm({
  initialDraft,
  submitLabel,
  isSaving,
  showSampleButton = false,
  onSubmit,
}: ProjectFormProps) {
  const [draft, setDraft] = useState<ProjectDraft>(initialDraft);

  function updateField<K extends keyof ProjectDraft>(field: K, value: ProjectDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function updateRule(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      rules: current.rules.map((rule, ruleIndex) => (ruleIndex === index ? value : rule)),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rules = draft.rules.map((rule) => rule.trim()).filter(Boolean);
    if (rules.length < 3 || rules.length > 5) {
      toast.error("Add 3 to 5 clear rules before saving.");
      return;
    }
    if (!Number.isInteger(draft.goalPairs) || draft.goalPairs < 1) {
      toast.error("Enter a pair goal of at least 1.");
      return;
    }
    await onSubmit({ ...draft, rules });
  }

  return (
    <form className="space-y-8" onSubmit={handleSubmit}>
      {showSampleButton ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <p className="text-sm text-muted-foreground">Start from a ready-made example, then make it yours.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDraft(SAMPLE_PROJECT)}
            className="gap-2"
          >
            <Sparkles aria-hidden="true" />
            Load tutor example
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="project-name">Project name</Label>
          <Input
            id="project-name"
            autoComplete="off"
            value={draft.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="For example, Socratic math tutor"
            maxLength={120}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="project-audience">Who is this for?</Label>
          <Input
            id="project-audience"
            value={draft.audience}
            onChange={(event) => updateField("audience", event.target.value)}
            placeholder="The people who will use this model"
            maxLength={600}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="project-behavior">What behavior do you want to teach?</Label>
        <Textarea
          id="project-behavior"
          value={draft.behaviorDescription}
          onChange={(event) => updateField("behaviorDescription", event.target.value)}
          placeholder="Describe the kind of help, tone, or judgment you want the model to learn."
          className="min-h-32 resize-y"
          maxLength={5000}
          required
        />
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div className="space-y-2">
          <Label htmlFor="project-language">Language</Label>
          <Input
            id="project-language"
            value={draft.language}
            onChange={(event) => updateField("language", event.target.value)}
            placeholder="English, Portuguese, ..."
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="project-goal">Pair goal</Label>
          <Input
            id="project-goal"
            type="number"
            min={1}
            step={1}
            value={draft.goalPairs}
            onChange={(event) => updateField("goalPairs", Number(event.target.value))}
            required
          />
        </div>
      </div>

      <section className="space-y-4" aria-labelledby="rules-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="rules-heading" className="font-display text-2xl text-foreground">
              Your rules
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">Write 3 to 5 rules the model should follow.</p>
          </div>
          <span className="text-sm tabular-nums text-muted-foreground">{draft.rules.length} / 5</span>
        </div>
        <div className="space-y-3">
          {draft.rules.map((rule, index) => (
            <div className="flex items-start gap-2" key={`rule-${index}`}>
              <span className="mt-3 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                {index + 1}
              </span>
              <Input
                aria-label={`Rule ${index + 1}`}
                value={rule}
                onChange={(event) => updateRule(index, event.target.value)}
                placeholder={index === 0 ? "Always..." : "Never..."}
                maxLength={500}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove rule ${index + 1}`}
                title={`Remove rule ${index + 1}`}
                disabled={draft.rules.length <= 3}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    rules: current.rules.filter((_, ruleIndex) => ruleIndex !== index),
                  }))
                }
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
        {draft.rules.length < 5 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDraft((current) => ({ ...current, rules: [...current.rules, ""] }))}
          >
            <Plus aria-hidden="true" />
            Add a rule
          </Button>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <p className="text-sm text-muted-foreground">Your judgment is the training signal.</p>
        <Button type="submit" disabled={isSaving} className="gap-2">
          <Check aria-hidden="true" />
          {isSaving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}