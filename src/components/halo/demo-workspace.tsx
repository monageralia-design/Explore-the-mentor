import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Braces, Check, Copy, Download, FileJson2, Flame, Play, RotateCcw, Scale, Sparkles, Swords, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { buildHaloConfig, haloLaunchCommand, isDemoStreakMilestone, nextDemoStreakCount } from "@/lib/halo.data";

type DemoTab = "describe" | "judge" | "export" | "arena";
type JudgeChoice = "a" | "b" | "skip" | null;
type ArenaChoice = "a" | "b" | null;
type ArenaModel = "base" | "halo";

const judgeExamples = [
  {
    prompt: "Como posso resolver 3x + 5 = 20?",
    answerA: "x = 5. Subtract 5 from both sides, then divide by 3. So the answer is 5.",
    answerB: "Vamos descobrir juntos. Que operação desfaz o +5? Depois disso, que passo deixa o x sozinho?",
  },
  {
    prompt: "Tenho 120 Kz para o transporte da semana. Como posso dividir esse valor?",
    answerA: "Use 24 Kz por dia durante cinco dias. 120 dividido por 5 é 24 Kz.",
    answerB: "Vamos pensar na tua semana: quantos dias precisas de ir à escola? Se dividires os 120 Kz por esses dias, que valor encontras para cada viagem?",
  },
  {
    prompt: "Um quintal rectangular tem 5 metros de comprimento e 3 de largura. Como calculo a área?",
    answerA: "A área é 5 × 3 = 15 metros quadrados.",
    answerB: "Imagina linhas de cultivo no quintal: quantas linhas de 3 metros cabem ao longo dos 5 metros? Que operação representa essa contagem?",
  },
] as const;

const arenaExamples = [
  {
    prompt: "Como posso resolver 3x + 5 = 20?",
    answerA: "x = 5. Primeiro subtrai 5 e depois divide por 3.",
    answerB: "Vamos por partes: qual operação desfaz o +5? E depois, como podes deixar o x sozinho?",
    modelA: "base" as const,
    modelB: "halo" as const,
  },
  {
    prompt: "Tenho 120 Kz para o transporte durante cinco dias. Quanto posso gastar por dia?",
    answerA: "Se dividires 120 Kz igualmente pelos cinco dias, quanto cabe a cada dia?",
    answerB: "Gasta 24 Kz por dia. 120 dividido por 5 é igual a 24.",
    modelA: "halo" as const,
    modelB: "base" as const,
  },
  {
    prompt: "Como descubro a área de um quintal de 5 por 3 metros?",
    answerA: "Multiplica o comprimento pela largura. Que resultado obténs para 5 × 3?",
    answerB: "A área é 15 metros quadrados, porque 5 × 3 = 15.",
    modelA: "halo" as const,
    modelB: "base" as const,
  },
] as const;

const demoTrainJsonl = [
  {
    prompt: [{ role: "user", content: "Como posso resolver 3x + 5 = 20?" }],
    chosen: [{ role: "assistant", content: "Vamos descobrir juntos. Que operação desfaz o +5? Depois disso, que passo deixa o x sozinho?" }],
    rejected: [{ role: "assistant", content: "x = 5. Subtract 5 from both sides, then divide by 3." }],
  },
  {
    prompt: [{ role: "user", content: "Tenho 120 Kz para o transporte da semana. Como posso dividir esse valor?" }],
    chosen: [{ role: "assistant", content: "Quantos dias precisas de ir à escola? Se dividires os 120 Kz por esses dias, quanto terás para cada viagem?" }],
    rejected: [{ role: "assistant", content: "Divide 120 Kz por 5 dias: são 24 Kz por dia." }],
  },
].map((record) => JSON.stringify(record)).join("\n");

const demoConfig = buildHaloConfig({
  method: "smpo",
  model: "Qwen/Qwen3.5-9B",
  dataset: "your-account/tutor-socratico-demo",
  epochs: 2,
  learningRate: "0.000005",
  projectName: "Tutor Socrático",
});
const demoCommand = haloLaunchCommand("smpo");

const tourSteps: { tab: DemoTab; title: string; copy: string }[] = [
  { tab: "describe", title: "1 · Define the behavior", copy: "See how a specialist turns local context and clear rules into a model brief." },
  { tab: "judge", title: "2 · Judge in seconds", copy: "Choose the answer that follows the brief; three consecutive choices complete the alignment streak." },
  { tab: "export", title: "3 · Export to Halo", copy: "Download a real JSONL sample and inspect the matching training configuration." },
  { tab: "arena", title: "4 · Test in the Arena", copy: "Vote blind, reveal the model identities, and compare your choices with the illustrative reference." },
];

function isDemoTab(value: string): value is DemoTab {
  return value === "describe" || value === "judge" || value === "export" || value === "arena";
}

function downloadText(filename: string, text: string, contentType: string) {
  const blob = new Blob([text], { type: contentType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 0);
}

function getItem<T>(items: readonly T[], index: number): T | null {
  return items[index] ?? null;
}

function HighlightedJsonl({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|[{}\[\],:]|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?/g;
  let cursor = 0;
  let tokenIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const token = match[0] ?? "";
    const position = match.index ?? 0;
    if (position > cursor) parts.push(text.slice(cursor, position));
    const afterToken = text.slice(position + token.length);
    const className = token.startsWith('"')
      ? /^\s*:/.test(afterToken) ? "demo-json-key" : "demo-json-string"
      : ["{", "}", "[", "]", ",", ":"].includes(token)
        ? "demo-json-punctuation"
        : ["true", "false", "null"].includes(token)
          ? "demo-json-boolean"
          : "demo-json-number";
    parts.push(<span className={className} key={`token-${tokenIndex}`}>{token}</span>);
    cursor = position + token.length;
    tokenIndex += 1;
  }

  if (cursor < text.length) parts.push(text.slice(cursor));
  return <pre className="demo-code-block"><code>{parts}</code></pre>;
}

export function DemoWorkspace() {
  const [activeTab, setActiveTab] = useState<DemoTab>("describe");
  const [judgeIndex, setJudgeIndex] = useState(0);
  const [judgeStreak, setJudgeStreak] = useState(0);
  const [judgeChoice, setJudgeChoice] = useState<JudgeChoice>(null);
  const [editedAnswer, setEditedAnswer] = useState("");
  const [judgeRunComplete, setJudgeRunComplete] = useState(false);
  const [arenaIndex, setArenaIndex] = useState(0);
  const [arenaChoice, setArenaChoice] = useState<ArenaChoice>(null);
  const [arenaVotes, setArenaVotes] = useState<ArenaModel[]>([]);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const activeJudgeExample = getItem(judgeExamples, judgeIndex);
  const activeArenaExample = getItem(arenaExamples, arenaIndex);
  const activeTourStep = tourStep === null ? null : getItem(tourSteps, tourStep);
  const haloVotes = arenaVotes.filter((vote) => vote === "halo").length;
  const baseVotes = arenaVotes.length - haloVotes;

  const advanceJudge = useCallback((hasVote: boolean) => {
    setJudgeStreak((current) => nextDemoStreakCount(current, hasVote));
    setJudgeChoice(null);
    setEditedAnswer("");
    if (judgeIndex >= judgeExamples.length - 1) {
      setJudgeRunComplete(true);
    } else {
      setJudgeIndex((current) => current + 1);
    }
  }, [judgeIndex]);

  const chooseJudge = useCallback((choice: "a" | "b") => {
    const example = getItem(judgeExamples, judgeIndex);
    if (!example) return;
    setJudgeChoice(choice);
    setEditedAnswer(choice === "a" ? example.answerA : example.answerB);
  }, [judgeIndex]);

  const skipJudge = useCallback(() => advanceJudge(false), [advanceJudge]);

  useEffect(() => {
    if (activeTab !== "judge" || judgeRunComplete) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (event.key === "1") chooseJudge("a");
      else if (event.key === "2") chooseJudge("b");
      else if (event.key.toLowerCase() === "s") skipJudge();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, chooseJudge, judgeRunComplete, skipJudge]);

  function saveJudgment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (judgeChoice && judgeChoice !== "skip" && editedAnswer.trim()) advanceJudge(true);
  }

  function resetJudgeRun() {
    setJudgeIndex(0);
    setJudgeStreak(0);
    setJudgeChoice(null);
    setEditedAnswer("");
    setJudgeRunComplete(false);
  }

  function castArenaVote(choice: "a" | "b") {
    if (!activeArenaExample || arenaChoice) return;
    setArenaChoice(choice);
    setArenaVotes((votes) => [...votes, choice === "a" ? activeArenaExample.modelA : activeArenaExample.modelB]);
  }

  function nextArenaPair() {
    if (arenaIndex >= arenaExamples.length - 1) {
      setArenaIndex(0);
      setArenaChoice(null);
      setArenaVotes([]);
      return;
    }
    setArenaIndex((current) => current + 1);
    setArenaChoice(null);
  }

  function startTour() {
    setTourStep(0);
    setActiveTab("describe");
  }

  function continueTour() {
    if (tourStep === null) return;
    const next = tourStep + 1;
    const nextStep = getItem(tourSteps, next);
    if (!nextStep) {
      setTourStep(null);
      return;
    }
    setTourStep(next);
    setActiveTab(nextStep.tab);
  }

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(demoCommand);
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <main className="page-wrap demo-page">
      <div className="demo-topline">
        <div>
          <span className="demo-badge">Interactive evaluator demo</span>
          <p className="demo-note">Example project · your choices stay in this browser visit</p>
        </div>
        <Button type="button" variant="outline" className="gap-2" onClick={startTour}>
          <Play aria-hidden="true" /> Start 60-second tour
        </Button>
      </div>

      {activeTourStep ? (
        <section className="demo-tour-banner" role="status" aria-live="polite">
          <div className="demo-tour-copy">
            <p className="eyebrow">Evaluator tour · {tourStep === null ? 0 : tourStep + 1} of {tourSteps.length}</p>
            <h2>{activeTourStep.title}</h2>
            <p>{activeTourStep.copy}</p>
          </div>
          <div className="demo-tour-actions">
            <Button type="button" variant="ghost" onClick={() => setTourStep(null)}>End tour</Button>
            <Button type="button" className="gap-2" onClick={continueTour}>
              {tourStep === tourSteps.length - 1 ? "Finish tour" : "Next step"}
              {tourStep === tourSteps.length - 1 ? <Check aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </Button>
          </div>
        </section>
      ) : null}

      <header className="demo-project-heading">
        <div>
          <p className="eyebrow">Tutor Socrático · Portuguese</p>
          <h1 className="font-display text-5xl text-foreground md:text-6xl">Explore the mentor workspace</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">An example math tutor for Angolan ninth-grade students, guided by three practical rules.</p>
        </div>
        <Button asChild className="gap-2"><Link to="/auth">Create your own project <ArrowRight aria-hidden="true" /></Link></Button>
      </header>

      <Tabs value={activeTab} onValueChange={(value) => { if (isDemoTab(value)) setActiveTab(value); }} className="workspace-tabs">
        <TabsList className="workspace-tablist">
          <TabsTrigger value="describe"><BookOpen aria-hidden="true" />Describe</TabsTrigger>
          <TabsTrigger value="judge"><Scale aria-hidden="true" />Judge</TabsTrigger>
          <TabsTrigger value="export"><Braces aria-hidden="true" />Export</TabsTrigger>
          <TabsTrigger value="arena"><Swords aria-hidden="true" />Arena</TabsTrigger>
        </TabsList>

        <TabsContent value="describe" forceMount className={activeTab === "describe" ? "workspace-tab-content" : "hidden"}>
          <div className="space-y-10">
            <section className="workspace-section">
              <div className="section-heading"><div><p className="eyebrow">01 / Describe</p><h2 className="font-display text-3xl text-foreground">Shape the behavior</h2></div></div>
              <div className="demo-facts">
                <div className="demo-fact"><span>Project name</span><strong>Tutor Socrático</strong></div>
                <div className="demo-fact"><span>Audience</span><strong>Angolan 9th grade students learning mathematics</strong></div>
                <div className="demo-fact"><span>Language</span><strong>Portuguese</strong></div>
                <div className="demo-fact"><span>Pair goal</span><strong>300</strong></div>
              </div>
              <div className="demo-fact"><span>Target behavior</span><strong>A math tutor for Angolan 9th grade students that never gives the final answer and guides with questions.</strong></div>
              <div>
                <p className="eyebrow">Rules</p>
                <ol className="demo-rules">
                  <li><span>01</span>Never give the final answer</li>
                  <li><span>02</span>Ask one guiding question at a time</li>
                  <li><span>03</span>Use examples from daily life in Angola</li>
                </ol>
              </div>
              <div className="demo-fact"><span>Example prompt</span><strong>Como posso resolver 3x + 5 = 20?</strong></div>
            </section>

            <section className="demo-impact" aria-labelledby="demo-impact-heading">
              <div className="section-heading"><div><p className="eyebrow">The difference</p><h2 id="demo-impact-heading" className="font-display text-3xl text-foreground">Before and after expert judgment</h2></div></div>
              <div className="demo-impact-grid">
                <article>
                  <p className="eyebrow">Without Halo</p>
                  <h3 className="font-display text-2xl">A generic answer</h3>
                  <p>“x = 5. Subtract 5, then divide by 3.”</p>
                  <span>Correct, but it gives away the solution.</span>
                </article>
                <article>
                  <p className="eyebrow">With Halo Mentor</p>
                  <h3 className="font-display text-2xl">A local mentor</h3>
                  <p>“Que operação desfaz o +5? Depois, como podes deixar o x sozinho?”</p>
                  <span>Guides the learner without revealing the answer.</span>
                </article>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="judge" forceMount className={activeTab === "judge" ? "workspace-tab-content" : "hidden"}>
          <div className="space-y-7">
            <section className="workspace-section">
              <div className="section-heading">
                <div><p className="eyebrow">02 / Judge · 3-pair run</p><h2 className="font-display text-3xl text-foreground">Make the call</h2></div>
                {judgeRunComplete ? <Button type="button" variant="outline" className="gap-2" onClick={resetJudgeRun}><RotateCcw aria-hidden="true" />Try the 3-pair run again</Button> : null}
              </div>
              <div className="demo-streak-progress">
                <div className="demo-streak-label"><span><Flame aria-hidden="true" />Consecutive judgments</span><strong>{judgeStreak} / 3</strong></div>
                <div className="demo-streak-track" role="progressbar" aria-label="Consecutive judgments" aria-valuemin={0} aria-valuemax={3} aria-valuenow={judgeStreak}>
                  <span className={judgeStreak === 0 ? "demo-streak-fill" : `demo-streak-fill demo-streak-fill-${judgeStreak}`} />
                </div>
              </div>

              {judgeRunComplete ? (
                <div className={isDemoStreakMilestone(judgeStreak) ? "demo-streak-complete" : "demo-judgment-status"} role="status">
                  {isDemoStreakMilestone(judgeStreak) ? <Trophy className="size-5 shrink-0 text-primary" aria-hidden="true" /> : <Check className="size-4 shrink-0 text-forest" aria-hidden="true" />}
                  <div>
                    <strong>{isDemoStreakMilestone(judgeStreak) ? "Alignment streak achieved" : "Demo run complete"}</strong>
                    <p>{isDemoStreakMilestone(judgeStreak) ? "Three consecutive expert choices. Your judgment is the signal that teaches a model what good looks like." : `You made ${judgeStreak} consecutive judgments. Three uninterrupted choices complete the alignment streak.`}</p>
                  </div>
                </div>
              ) : activeJudgeExample ? (
                <>
                  <div className="prompt-focus"><p className="eyebrow">Example {judgeIndex + 1} of 3 · the user asked</p><p className="font-display text-2xl leading-relaxed text-foreground">{activeJudgeExample.prompt}</p></div>
                  <div className="answer-grid">
                    <article className={`answer-panel ${judgeChoice === "a" ? "answer-panel-selected" : ""}`}>
                      <div className="answer-label"><span>Answer A</span></div>
                      <p className="answer-copy">{activeJudgeExample.answerA}</p>
                      <Button type="button" variant={judgeChoice === "a" ? "default" : "outline"} className="w-full justify-between" onClick={() => chooseJudge("a")}>Answer A is better <span className="keycap">1</span></Button>
                    </article>
                    <article className={`answer-panel ${judgeChoice === "b" ? "answer-panel-selected" : ""}`}>
                      <div className="answer-label"><span>Answer B</span></div>
                      <p className="answer-copy">{activeJudgeExample.answerB}</p>
                      <Button type="button" variant={judgeChoice === "b" ? "default" : "outline"} className="w-full justify-between" onClick={() => chooseJudge("b")}>Answer B is better <span className="keycap">2</span></Button>
                    </article>
                  </div>
                  {judgeChoice && judgeChoice !== "skip" ? (
                    <form className="edit-choice" onSubmit={saveJudgment}>
                      <div><p className="eyebrow">Optional</p><h3 className="font-display text-2xl text-foreground">Improve the better answer</h3></div>
                      <Textarea aria-label="Improve the better answer" value={editedAnswer} onChange={(event) => setEditedAnswer(event.target.value)} className="min-h-28 resize-y" />
                      <div className="flex flex-wrap justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={skipJudge}>Both bad / skip <span className="keycap">S</span></Button>
                        <Button type="submit" disabled={!editedAnswer.trim()}>Save judgment <ArrowRight aria-hidden="true" /></Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex justify-end"><Button type="button" variant="ghost" onClick={skipJudge}>Both bad / skip <span className="keycap">S</span></Button></div>
                  )}
                </>
              ) : null}
            </section>
            <aside className="judgment-tip"><Sparkles className="size-4 text-primary" aria-hidden="true" /><p>You're not labeling data. You're passing your judgment to the model.</p></aside>
          </div>
        </TabsContent>

        <TabsContent value="export" forceMount className={activeTab === "export" ? "workspace-tab-content" : "hidden"}>
          <div className="space-y-10">
            <section className="workspace-section">
              <div className="section-heading"><div><p className="eyebrow">03 / Export · sample files</p><h2 className="font-display text-3xl text-foreground">Take your judgment to Halo</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">A real, downloadable preference dataset and a matching training configuration.</p></div></div>
              <div className="demo-export-actions">
                <div><FileJson2 aria-hidden="true" /><div><strong>tutor-socratico-demo.jsonl</strong><span>Two example preference pairs · JSONL</span></div></div>
                <Button type="button" variant="outline" className="gap-2" onClick={() => downloadText("tutor-socratico-demo.jsonl", demoTrainJsonl, "application/x-ndjson")}><Download aria-hidden="true" />Download sample dataset</Button>
              </div>
              <div className="demo-export-preview">
                <div className="demo-code-heading"><span>tutor-socratico-demo.jsonl</span><span>2 records</span></div>
                <HighlightedJsonl text={demoTrainJsonl} />
              </div>
            </section>

            <section className="workspace-section">
              <div className="section-heading"><div><p className="eyebrow">Halo config</p><h2 className="font-display text-3xl text-foreground">Prepare a training run</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">A sample SMPO configuration using the same dataset format.</p></div></div>
              <div className="config-preview">
                <div className="demo-code-heading"><span>halo-mentor-config.yaml</span><Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => downloadText("halo-mentor-config.yaml", demoConfig, "text/yaml")}><Download aria-hidden="true" />Download YAML</Button></div>
                <pre className="config-code"><code>{demoConfig}</code></pre>
              </div>
              <div className="notice notice-warning"><Sparkles className="size-4 shrink-0" aria-hidden="true" /><p>Replace <code>your-account/tutor-socratico-demo</code> with the dataset id after uploading the JSONL file to your Hugging Face account.</p></div>
              <div className="launch-panel">
                <div className="min-w-0"><p className="eyebrow">Run on your GPU machine</p><code className="launch-command">{demoCommand}</code>{copyError ? <p className="demo-copy-status" role="status">Clipboard access is unavailable in this browser.</p> : copied ? <p className="demo-copy-status" role="status">Launch command copied.</p> : null}</div>
                <Button type="button" variant="outline" size="icon" aria-label="Copy launch command" title="Copy launch command" onClick={() => void copyCommand()}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="arena" forceMount className={activeTab === "arena" ? "workspace-tab-content" : "hidden"}>
          <div className="space-y-10">
            <section className="workspace-section">
              <div className="section-heading"><div><p className="eyebrow">04 / Arena · blind sample</p><h2 className="font-display text-3xl text-foreground">Which answer earns your trust?</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Vote first. Model identities and the rationale appear only after your choice.</p></div></div>
              <div className="demo-arena-reference" aria-label="Illustrative demo reference result: 82 percent preference for Halo Mentor">
                <div className="demo-arena-reference-heading"><div><p className="eyebrow">Illustrative demo reference</p><strong>82% preference for Halo Mentor</strong></div><span>Example only</span></div>
                <div className="demo-arena-reference-track" role="img" aria-label="Illustrative preference bar: 82 percent Halo Mentor, 18 percent base model"><span /></div>
                <p>Illustrative sample result only — not a measured product benchmark.</p>
              </div>

              {activeArenaExample ? (
                <div className="demo-arena-round">
                  <div className="demo-arena-progress-label"><span>Blind comparison {arenaIndex + 1} of {arenaExamples.length}</span><strong>{arenaVotes.length} votes this visit</strong></div>
                  <div className="prompt-focus"><p className="eyebrow">The user asked</p><p className="font-display text-2xl leading-relaxed text-foreground">{activeArenaExample.prompt}</p></div>
                  <div className="answer-grid">
                    <article className="answer-panel"><div className="answer-label"><span>Answer A</span><span className="demo-blind-tag">Hidden model</span></div><p className="answer-copy">{activeArenaExample.answerA}</p><Button type="button" variant="outline" className="w-full justify-between" disabled={arenaChoice !== null} onClick={() => castArenaVote("a")}>Answer A is better <span className="keycap">A</span></Button></article>
                    <article className="answer-panel"><div className="answer-label"><span>Answer B</span><span className="demo-blind-tag">Hidden model</span></div><p className="answer-copy">{activeArenaExample.answerB}</p><Button type="button" variant="outline" className="w-full justify-between" disabled={arenaChoice !== null} onClick={() => castArenaVote("b")}>Answer B is better <span className="keycap">B</span></Button></article>
                  </div>

                  {arenaChoice ? (
                    <div className="demo-arena-reveal" role="status" aria-live="polite">
                      <div className="demo-arena-reveal-heading"><Check className="size-4 text-forest" aria-hidden="true" /><h3 className="font-display text-2xl">The models are revealed</h3></div>
                      <div className="demo-arena-identities">
                        <span>Answer A · {activeArenaExample.modelA === "halo" ? "Halo Mentor" : "Base model"}</span>
                        <span>Answer B · {activeArenaExample.modelB === "halo" ? "Halo Mentor" : "Base model"}</span>
                      </div>
                      <p>{(arenaChoice === "a" ? activeArenaExample.modelA : activeArenaExample.modelB) === "halo" ? "You preferred the mentor answer: it follows the Socratic rules while keeping the Angolan learner in context." : "You preferred the base answer this round. Expert votes like yours help make the comparison meaningful."}</p>
                      <div className="demo-arena-vote-summary">
                        <div><span>Your votes for Halo Mentor</span><strong>{haloVotes} / {arenaVotes.length}</strong></div>
                        <progress className="demo-arena-progress" value={haloVotes} max={arenaVotes.length} aria-label="Share of your votes for Halo Mentor" />
                        <span className="demo-arena-vote-counts">Base model {baseVotes} · Halo Mentor {haloVotes}</span>
                      </div>
                      {arenaIndex < arenaExamples.length - 1 ? <Button type="button" className="gap-2" onClick={nextArenaPair}>Next blind comparison <ArrowRight aria-hidden="true" /></Button> : <div className="demo-arena-finish"><p>That was the full sample set. Your votes above are temporary and belong to this visit only.</p><Button type="button" variant="outline" className="gap-2" onClick={nextArenaPair}><RotateCcw aria-hidden="true" />Run the sample again</Button></div>}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          </div>
        </TabsContent>
      </Tabs>

      <div className="demo-next-step">
        <p>Demo choices and votes are temporary. Sign in when you're ready to save your own project and training data.</p>
        <Button asChild className="gap-2"><Link to="/auth">Start a mentor project <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </main>
  );
}