import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Check, LoaderCircle, LockKeyhole, RotateCcw, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ARENA_TEST_SIZE,
  analyzeTrainingLog,
  latestCompletedArenaRun,
  summarizeArenaRun,
} from "@/lib/halo.data";
import type { ArenaVoteRow, ProjectRow, PromptRow } from "@/lib/halo.types";

type EndpointConfig = { url: string; model: string; key: string };
type AnswerOrder = "base" | "trained";
type ArenaAnswerPair = {
  baseAnswer: string;
  trainedAnswer: string;
  modelA: AnswerOrder;
};
type ActiveRun = {
  runId: string;
  prompts: PromptRow[];
  index: number;
  status: "loading" | "ready" | "error" | "complete";
  pair: ArenaAnswerPair | null;
  votes: ArenaVoteRow[];
  error: string | null;
};
type Winner = "base" | "trained" | "tie";
export type ArenaVoteInput = {
  runId: string;
  projectId: string;
  promptId: string;
  baseModel: string;
  trainedModel: string;
  baseAnswer: string;
  trainedAnswer: string;
  winner: Winner;
};

type ArenaTabProps = {
  project: ProjectRow;
  prompts: PromptRow[];
  arenaVotes: ArenaVoteRow[];
  onSaveVote: (input: ArenaVoteInput) => Promise<ArenaVoteRow>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readAssistantText(value: unknown): string | null {
  if (!isRecord(value) || !Array.isArray(value["choices"])) return null;
  const first = value["choices"][0];
  if (!isRecord(first) || !isRecord(first["message"])) return null;
  const content = first["message"]["content"];
  return typeof content === "string" ? content.trim() : null;
}

function chatCompletionsUrl(endpoint: string): URL {
  const url = new URL(endpoint.trim());
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Use an http or https endpoint URL.");
  if (!url.pathname.endsWith("/chat/completions")) {
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/chat/completions`;
  }
  return url;
}

async function askEndpoint(endpoint: EndpointConfig, prompt: string): Promise<string> {
  const response = await fetch(chatCompletionsUrl(endpoint.url), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${endpoint.key}`,
    },
    body: JSON.stringify({
      model: endpoint.model,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) throw new Error(`Endpoint returned HTTP ${response.status}.`);
  const body: unknown = await response.json();
  const text = readAssistantText(body);
  if (!text) throw new Error("The endpoint response did not contain an assistant answer.");
  return text;
}

function endpointMessage(error: unknown): string {
  if (error instanceof Error && error.message.startsWith("Endpoint returned HTTP ")) return error.message;
  if (error instanceof Error && error.message.startsWith("Use an http")) return error.message;
  return "Could not reach an endpoint. Check the URL, model, key, and browser access, then try again.";
}

function metricText(value: number): string {
  return Number.isFinite(value) ? value.toFixed(3) : "—";
}

function endpointFields(title: string, value: EndpointConfig, onChange: (value: EndpointConfig) => void) {
  const id = title === "Base model" ? "base" : "trained";
  return (
    <fieldset className="endpoint-set">
      <legend>{title}</legend>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-url`}>Endpoint URL</Label>
          <Input id={`${id}-url`} type="url" value={value.url} onChange={(event) => onChange({ ...value, url: event.target.value })} placeholder="https://your-endpoint.example/v1" autoComplete="url" />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-model`}>Model name</Label>
          <Input id={`${id}-model`} value={value.model} onChange={(event) => onChange({ ...value, model: event.target.value })} placeholder="Model identifier" autoComplete="off" />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-key`}>API key</Label>
          <Input id={`${id}-key`} type="password" value={value.key} onChange={(event) => onChange({ ...value, key: event.target.value })} placeholder="Entered for this browser session only" autoComplete="new-password" />
        </div>
      </div>
    </fieldset>
  );
}

function RunResults({ summary, prompts }: { summary: NonNullable<ReturnType<typeof latestCompletedArenaRun>>; prompts: PromptRow[] }) {
  const decided = summary.baseWins + summary.trainedWins;
  const trainedBar = decided === 0 ? 0 : (summary.trainedWins / decided) * 100;
  const baseBar = decided === 0 ? 0 : (summary.baseWins / decided) * 100;
  const promptById = new Map(prompts.map((prompt) => [prompt.id, prompt.text]));

  return (
    <section className="workspace-section" aria-labelledby="arena-results-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Completed blind test</p>
          <h3 id="arena-results-heading" className="font-display text-3xl text-foreground">The results are in</h3>
          <p className="mt-2 text-sm text-muted-foreground">{summary.trainedModel} compared with {summary.baseModel}</p>
        </div>
        <Trophy className="size-6 text-primary" aria-hidden="true" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="data-chip"><span>Trained wins</span><strong>{summary.trainedWins}</strong></div>
        <div className="data-chip"><span>Base wins</span><strong>{summary.baseWins}</strong></div>
        <div className="data-chip"><span>Ties</span><strong>{summary.ties}</strong></div>
      </div>
      <div className="arena-result-bar" aria-label={summary.trainedWinRate === null ? "All votes were ties" : `Trained model won ${summary.trainedWinRate} percent of decisive votes`}>
        <div className="arena-result-bar-trained" style={{ width: `${trainedBar}%` }} />
        <div className="arena-result-bar-base" style={{ width: `${baseBar}%` }} />
      </div>
      <p className="text-sm text-muted-foreground">
        {summary.trainedWinRate === null
          ? "All comparisons were tied; there were no decisive votes."
          : `The trained model won ${summary.trainedWinRate}% of decisive votes (${decided} comparisons, ties excluded).`}
      </p>
      <div className="space-y-3">
        <h4 className="font-display text-2xl text-foreground">Three answers from this test</h4>
        {summary.votes.slice(0, 3).map((vote, index) => (
          <article className="before-after-row" key={vote.id}>
            <div className="before-after-prompt"><span>{String(index + 1).padStart(2, "0")}</span>{promptById.get(vote.prompt_id) ?? "Prompt unavailable"}</div>
            <div className="before-after-grid">
              <div><p className="eyebrow">{summary.baseModel}</p><p>{vote.base_answer}</p></div>
              <div><p className="eyebrow">{summary.trainedModel}</p><p>{vote.trained_answer}</p></div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ArenaTab({ project, prompts, arenaVotes, onSaveVote }: ArenaTabProps) {
  const [base, setBase] = useState<EndpointConfig>({ url: "", model: "", key: "" });
  const [trained, setTrained] = useState<EndpointConfig>({ url: "", model: "", key: "" });
  const [run, setRun] = useState<ActiveRun | null>(null);
  const [savingVote, setSavingVote] = useState(false);
  const [logText, setLogText] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);
  const heldOutPrompts = useMemo(
    () => prompts.filter((prompt) => prompt.is_held_out).sort((a, b) => a.position - b.position),
    [prompts],
  );
  const latestSavedRun = latestCompletedArenaRun(arenaVotes);
  const currentSummary = run?.status === "complete" ? summarizeArenaRun(run.votes, run.runId) : null;
  const resultSummary = currentSummary && currentSummary.votes.length === ARENA_TEST_SIZE ? currentSummary : latestSavedRun;
  const analysis = logText.trim() ? analyzeTrainingLog(logText) : null;
  const testIsActive = run !== null && run.status !== "complete";

  async function loadPair(activeRun: ActiveRun, index: number) {
    const prompt = activeRun.prompts[index];
    if (!prompt) return;
    try {
      const [baseAnswer, trainedAnswer] = await Promise.all([
        askEndpoint(base, prompt.text),
        askEndpoint(trained, prompt.text),
      ]);
      const nextPair: ArenaAnswerPair = {
        baseAnswer,
        trainedAnswer,
        modelA: Math.random() < 0.5 ? "base" : "trained",
      };
      setRun((current) => current?.runId === activeRun.runId ? { ...current, status: "ready", pair: nextPair, error: null } : current);
    } catch (error) {
      setRun((current) => current?.runId === activeRun.runId
        ? { ...current, status: "error", pair: null, error: endpointMessage(error) }
        : current);
    }
  }

  async function startTest() {
    setSetupError(null);
    if (!base.url.trim() || !base.model.trim() || !base.key.trim() || !trained.url.trim() || !trained.model.trim() || !trained.key.trim()) {
      setSetupError("Add both endpoint URLs, model names, and API keys before starting.");
      return;
    }
    if (heldOutPrompts.length < ARENA_TEST_SIZE) {
      setSetupError(`Mark at least ${ARENA_TEST_SIZE} prompts as held out before starting a blind test.`);
      return;
    }
    const activeRun: ActiveRun = {
      runId: crypto.randomUUID(),
      prompts: heldOutPrompts.slice(0, ARENA_TEST_SIZE),
      index: 0,
      status: "loading",
      pair: null,
      votes: [],
      error: null,
    };
    setRun(activeRun);
    await loadPair(activeRun, 0);
  }

  async function castVote(choice: "a" | "b" | "tie") {
    if (!run || run.status !== "ready" || !run.pair || savingVote) return;
    const prompt = run.prompts[run.index];
    if (!prompt) return;
    const winner: Winner = choice === "tie"
      ? "tie"
      : (choice === "a" ? run.pair.modelA : run.pair.modelA === "base" ? "trained" : "base");
    setSavingVote(true);
    try {
      const vote = await onSaveVote({
        runId: run.runId,
        projectId: project.id,
        promptId: prompt.id,
        baseModel: base.model.trim(),
        trainedModel: trained.model.trim(),
        baseAnswer: run.pair.baseAnswer,
        trainedAnswer: run.pair.trainedAnswer,
        winner,
      });
      const savedVotes = [...run.votes, vote];
      const nextIndex = run.index + 1;
      if (nextIndex >= run.prompts.length) {
        setRun({ ...run, index: nextIndex, status: "complete", pair: null, votes: savedVotes, error: null });
      } else {
        const nextRun: ActiveRun = { ...run, index: nextIndex, status: "loading", pair: null, votes: savedVotes, error: null };
        setRun(nextRun);
        await loadPair(nextRun, nextIndex);
      }
    } catch (error) {
      setSetupError(error instanceof Error ? error.message : "Your vote could not be saved.");
    } finally {
      setSavingVote(false);
    }
  }

  return (
    <div className="space-y-12">
      <section className="workspace-section" aria-labelledby="arena-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">04 / Arena</p>
            <h2 id="arena-heading" className="font-display text-3xl text-foreground">Test what changed</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Compare the base and trained models on prompts kept out of training. Model identities stay hidden until all votes are in.
            </p>
          </div>
          <div className="privacy-mark"><LockKeyhole className="size-4" aria-hidden="true" /> Keys stay in this browser tab</div>
        </div>

        {testIsActive ? (
          <div className="blind-test">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Blind comparison</p>
                <p className="font-display text-2xl">Prompt {Math.min(run.index + 1, ARENA_TEST_SIZE)} of {ARENA_TEST_SIZE}</p>
              </div>
              <Button type="button" variant="ghost" onClick={() => setRun(null)}>Stop test</Button>
            </div>
            <div className="flex items-center gap-3">
              <div className="arena-progress-track"><span style={{ width: `${(run.index / ARENA_TEST_SIZE) * 100}%` }} /></div>
              <span className="font-mono text-xs text-muted-foreground">{run.index}/{ARENA_TEST_SIZE}</span>
            </div>
            {run.status === "loading" ? (
              <div className="empty-state" role="status" aria-live="polite"><LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" /><p>Getting both answers…</p></div>
            ) : null}
            {run.status === "error" ? (
              <div className="notice notice-warning" role="alert"><AlertTriangle className="size-4" aria-hidden="true" /><p>{run.error}</p><Button type="button" variant="outline" size="sm" onClick={() => void loadPair(run, run.index)}>Try this prompt again</Button></div>
            ) : null}
            {run.status === "ready" && run.pair ? (
              <>
                <div className="prompt-focus"><p className="eyebrow">User prompt</p><p className="font-display text-2xl leading-relaxed">{run.prompts[run.index]?.text}</p></div>
                <div className="answer-grid">
                  <article className="answer-panel"><div className="answer-label"><span>Model A</span></div><p className="answer-copy">{run.pair.modelA === "base" ? run.pair.baseAnswer : run.pair.trainedAnswer}</p></article>
                  <article className="answer-panel"><div className="answer-label"><span>Model B</span></div><p className="answer-copy">{run.pair.modelA === "trained" ? run.pair.baseAnswer : run.pair.trainedAnswer}</p></article>
                </div>
                <div className="flex flex-wrap justify-end gap-3">
                  <Button type="button" variant="outline" disabled={savingVote} onClick={() => void castVote("tie")}>Tie</Button>
                  <Button type="button" variant="outline" disabled={savingVote} onClick={() => void castVote("b")}>Model B is better</Button>
                  <Button type="button" disabled={savingVote} onClick={() => void castVote("a")} className="gap-2">Model A is better <ArrowRight aria-hidden="true" /></Button>
                </div>
              </>
            ) : null}
          </div>
        ) : run?.status === "complete" && currentSummary ? (
          <div className="notice notice-success" role="status"><Check className="size-4" aria-hidden="true" /><p>All {ARENA_TEST_SIZE} votes are saved. The model identities are now revealed below.</p></div>
        ) : null}

        {!testIsActive ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="data-chip"><span>Held-out prompts</span><strong>{heldOutPrompts.length}</strong></div>
              <div className="data-chip"><span>Needed per test</span><strong>{ARENA_TEST_SIZE}</strong></div>
            </div>
            {setupError ? <div className="notice notice-warning" role="alert">{setupError}</div> : null}
            <div className="grid gap-6 lg:grid-cols-2">
              {endpointFields("Base model", base, setBase)}
              {endpointFields("Trained model", trained, setTrained)}
            </div>
            <p className="text-sm leading-6 text-muted-foreground">API keys are used only for direct requests to the URLs you enter. They are never saved with your project.</p>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">The test uses the first {ARENA_TEST_SIZE} held-out prompts in your list.</p>
              <Button type="button" onClick={() => void startTest()} className="gap-2">
                <RotateCcw aria-hidden="true" /> Start blind test
              </Button>
            </div>
          </>
        ) : null}
      </section>

      {!testIsActive && resultSummary ? <RunResults summary={resultSummary} prompts={prompts} /> : null}

      <section className="workspace-section" aria-labelledby="log-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Training log</p>
            <h3 id="log-heading" className="font-display text-3xl text-foreground">Read the signals</h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Paste Halo metrics to get a plain-language reading of the values that are actually present.</p>
          </div>
        </div>
        <Textarea
          aria-label="Paste training metrics"
          value={logText}
          onChange={(event) => setLogText(event.target.value)}
          placeholder={'Paste training log lines containing rewards/accuracies, rewards/margins, logps/chosen, or logps/rejected.'}
          className="min-h-36 resize-y font-mono text-sm"
        />
        {!analysis ? (
          <div className="empty-state"><p>Paste a Halo training log to see an explanation here.</p></div>
        ) : (
          <div className="space-y-4" aria-live="polite">
            {analysis.accuracy !== null ? (
              <article className="metric-explanation">
                <div><p className="eyebrow">rewards/accuracies</p><strong>{metricText(analysis.accuracy)}</strong></div>
                <p>{analysis.accuracy > 0.5 ? "The model ranks the preferred answer above the rejected one more often than chance." : analysis.accuracy === 0.5 ? "This is chance-level ranking; the model has not yet separated the preferred answers from the rejected ones." : "This is below chance; review the training data and run settings before continuing."}</p>
              </article>
            ) : null}
            {analysis.margin !== null ? (
              <article className="metric-explanation"><div><p className="eyebrow">rewards/margins</p><strong>{metricText(analysis.margin)}</strong></div><p>{analysis.margin > 0 ? "The preferred answers currently score higher on average." : analysis.margin < 0 ? "The rejected answers currently score higher on average." : "The model gives both sides the same average score."}</p></article>
            ) : null}
            {analysis.chosenLogp ? <article className="metric-explanation"><div><p className="eyebrow">logps/chosen</p><strong>{metricText(analysis.chosenLogp.first)} → {metricText(analysis.chosenLogp.last)}</strong></div><p>Likelihood assigned to the answers experts chose.</p></article> : null}
            {analysis.rejectedLogp ? <article className="metric-explanation"><div><p className="eyebrow">logps/rejected</p><strong>{metricText(analysis.rejectedLogp.first)} → {metricText(analysis.rejectedLogp.last)}</strong></div><p>Likelihood assigned to the answers experts rejected.</p></article> : null}
            {analysis.bothLogpsFell ? (
              <div className="notice notice-warning" role="alert"><AlertTriangle className="size-4 shrink-0" aria-hidden="true" /><p>Both chosen and rejected log probabilities fell. The model may be getting worse at generating; consider lowering the learning rate.</p></div>
            ) : null}
            {analysis.accuracy === null && analysis.margin === null && analysis.chosenLogp === null && analysis.rejectedLogp === null ? (
              <div className="notice" role="status">No supported metrics were found in the pasted text.</div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}