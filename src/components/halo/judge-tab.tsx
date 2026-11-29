import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Keyboard, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { JUDGMENT_MILESTONES } from "@/lib/halo.data";
import type { PairRow, PromptRow } from "@/lib/halo.types";

type Choice = "a" | "b";

type JudgeTabProps = {
  pairs: PairRow[];
  prompts: PromptRow[];
  goalPairs: number;
  isActive: boolean;
  onSaveJudgment: (pairId: string, choice: "a" | "b" | "skip", editedChosen?: string) => Promise<void>;
};

function Keycap({ children }: { children: string }) {
  return <span aria-hidden="true" className="keycap">{children}</span>;
}

export function JudgeTab({ pairs, prompts, goalPairs, isActive, onSaveJudgment }: JudgeTabProps) {
  const heldOutIds = useMemo(() => new Set(prompts.filter((prompt) => prompt.is_held_out).map((prompt) => prompt.id)), [prompts]);
  const promptById = useMemo(() => new Map(prompts.map((prompt) => [prompt.id, prompt])), [prompts]);
  const pendingPairs = pairs.filter((pair) => pair.status === "pending" && !heldOutIds.has(pair.prompt_id));
  const judgedPairs = pairs.filter((pair) => pair.status === "judged" && !heldOutIds.has(pair.prompt_id));
  const currentPair = pendingPairs[0];
  const [choice, setChoice] = useState<Choice | null>(null);
  const [editedAnswer, setEditedAnswer] = useState("");
  const [saving, setSaving] = useState(false);
  const [streak, setStreak] = useState(0);
  const [milestone, setMilestone] = useState<number | null>(null);
  const goalProgress = Math.min(100, Math.round((judgedPairs.length / Math.max(1, goalPairs)) * 100));

  useEffect(() => {
    setChoice(null);
    setEditedAnswer("");
  }, [currentPair?.id]);

  async function save(choiceToSave: Choice | "skip") {
    if (!currentPair || saving) return;
    setSaving(true);
    try {
      await onSaveJudgment(
        currentPair.id,
        choiceToSave,
        choiceToSave === "skip" ? undefined : editedAnswer,
      );
      if (choiceToSave === "skip") {
        setStreak(0);
        setMilestone(null);
      } else {
        const nextCount = judgedPairs.length + 1;
        setStreak((value) => value + 1);
        setMilestone(JUDGMENT_MILESTONES.some((value) => value === nextCount) ? nextCount : null);
      }
      setChoice(null);
      setEditedAnswer("");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!isActive || !currentPair || choice || saving) return;
    const pair = currentPair;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "1") {
        event.preventDefault();
        setChoice("a");
        setEditedAnswer(pair.answer_a);
      } else if (key === "2") {
        event.preventDefault();
        setChoice("b");
        setEditedAnswer(pair.answer_b);
      } else if (key === "s") {
        event.preventDefault();
        void save("skip");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, currentPair, choice, saving]);

  function choose(answer: Choice) {
    if (!currentPair) return;
    setChoice(answer);
    setEditedAnswer(answer === "a" ? currentPair.answer_a : currentPair.answer_b);
  }

  const promptText = currentPair ? currentPair.prompt_text || promptById.get(currentPair.prompt_id)?.text : "";

  return (
    <div className="space-y-8">
      <section className="workspace-section" aria-labelledby="judge-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">02 / Judge</p>
            <h2 id="judge-heading" className="font-display text-3xl text-foreground">Make the call</h2>
          </div>
          <div className="judge-stat-row">
            <div><span>Judged</span><strong>{judgedPairs.length} / {goalPairs}</strong></div>
            <div><span>Streak</span><strong>{streak}</strong></div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Progress value={goalProgress} aria-label={`${judgedPairs.length} of ${goalPairs} pairs judged`} />
          <span className="min-w-11 text-right font-mono text-xs text-muted-foreground">{goalProgress}%</span>
        </div>
      </section>

      {milestone ? (
        <div className="milestone-banner" role="status" aria-live="polite">
          <Sparkles className="size-5 text-primary" aria-hidden="true" />
          <p><strong>{milestone} judgments.</strong> Your expertise is becoming training data.</p>
          <Button type="button" variant="ghost" size="icon" aria-label="Dismiss milestone" title="Dismiss milestone" onClick={() => setMilestone(null)}>
            <Check aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {currentPair ? (
        <>
          <div className="prompt-focus">
            <p className="eyebrow">The user asked</p>
            <p className="font-display text-2xl leading-relaxed text-foreground">{promptText}</p>
          </div>
          <div className="answer-grid">
            <article className={`answer-panel ${choice === "a" ? "answer-panel-selected" : ""}`}>
              <div className="answer-label"><span>Answer 1</span><span className="answer-index">01</span></div>
              <p className="answer-copy">{currentPair.answer_a}</p>
              <Button type="button" variant={choice === "a" ? "default" : "outline"} className="w-full justify-between" disabled={saving} onClick={() => choose("a")}>
                Answer 1 is better <Keycap>1</Keycap>
              </Button>
            </article>
            <article className={`answer-panel ${choice === "b" ? "answer-panel-selected" : ""}`}>
              <div className="answer-label"><span>Answer 2</span><span className="answer-index">02</span></div>
              <p className="answer-copy">{currentPair.answer_b}</p>
              <Button type="button" variant={choice === "b" ? "default" : "outline"} className="w-full justify-between" disabled={saving} onClick={() => choose("b")}>
                Answer 2 is better <Keycap>2</Keycap>
              </Button>
            </article>
          </div>

          {choice ? (
            <section className="edit-choice" aria-labelledby="edit-choice-heading">
              <div>
                <p className="eyebrow">Optional</p>
                <h3 id="edit-choice-heading" className="font-display text-2xl text-foreground">Improve the better answer</h3>
              </div>
              <Textarea
                aria-label="Improve the better answer"
                value={editedAnswer}
                onChange={(event) => setEditedAnswer(event.target.value)}
                className="min-h-28 resize-y"
                maxLength={10000}
              />
              <div className="flex flex-wrap justify-end gap-3">
                <Button type="button" variant="outline" disabled={saving} onClick={() => void save("skip")} className="gap-2">
                  Both bad / skip <Keycap>S</Keycap>
                </Button>
                <Button type="button" disabled={saving || !editedAnswer.trim()} onClick={() => void save(choice)} className="gap-2">
                  {saving ? "Saving…" : "Save judgment"}
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </section>
          ) : (
            <div className="flex justify-end">
              <Button type="button" variant="ghost" disabled={saving} onClick={() => void save("skip")} className="gap-2">
                Both bad / skip <Keycap>S</Keycap>
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state empty-state-large">
          <Check className="size-6 text-primary" aria-hidden="true" />
          <h3 className="font-display text-2xl text-foreground">No pairs waiting</h3>
          <p>Your next set of answer pairs will appear here.</p>
        </div>
      )}

      <aside className="judgment-tip">
        <Keyboard className="size-4 text-primary" aria-hidden="true" />
        <p>You're not labeling data. You're passing your judgment to the model.</p>
      </aside>
    </div>
  );
}