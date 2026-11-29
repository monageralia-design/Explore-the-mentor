import { useMemo, useState } from "react";
import { Check, Clipboard, Download, FileCode2, FileJson2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ARENA_TEST_SIZE, buildHaloConfig, buildKtoJsonl, buildTrainJsonl, datasetStats, haloLaunchCommand } from "@/lib/halo.data";
import type { ProjectRow, PairRow, PromptRow, TrainingMethod } from "@/lib/halo.types";

type ExportTabProps = {
  project: ProjectRow;
  pairs: PairRow[];
  prompts: PromptRow[];
};

function downloadText(filename: string, text: string, contentType: string) {
  const blob = new Blob([text], { type: contentType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(href);
}

export function ExportTab({ project, pairs, prompts }: ExportTabProps) {
  const [method, setMethod] = useState<TrainingMethod>("smpo");
  const [baseModel, setBaseModel] = useState("Qwen/Qwen3.5-9B");
  const [datasetId, setDatasetId] = useState("");
  const [epochs, setEpochs] = useState(2);
  const [learningRate, setLearningRate] = useState("0.000005");
  const [copied, setCopied] = useState(false);
  const stats = useMemo(() => datasetStats(pairs, prompts), [pairs, prompts]);
  const trainJsonl = useMemo(() => buildTrainJsonl(pairs, prompts), [pairs, prompts]);
  const ktoJsonl = useMemo(() => buildKtoJsonl(pairs, prompts), [pairs, prompts]);
  const config = datasetId.trim()
    ? buildHaloConfig({ method, model: baseModel, dataset: datasetId, epochs, learningRate, projectName: project.name })
    : "";
  const command = haloLaunchCommand(method);

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      toast.success("Launch command copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Clipboard access is unavailable in this browser.");
    }
  }

  async function copyConfig() {
    if (!config) return;
    try {
      await navigator.clipboard.writeText(config);
      toast.success("Configuration copied.");
    } catch {
      toast.error("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <div className="space-y-12">
      <section className="workspace-section" aria-labelledby="export-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">03 / Export</p>
            <h2 id="export-heading" className="font-display text-3xl text-foreground">Take your judgment to Halo</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Only judged training prompts are included. Held-out prompts stay reserved for your Arena test.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="data-chip"><span>Judged pairs</span><strong>{stats.judgedPairs}</strong></div>
          <div className="data-chip"><span>Skipped</span><strong>{stats.skippedPairs}</strong></div>
          <div className="data-chip"><span>Waiting</span><strong>{stats.pendingPairs}</strong></div>
          <div className="data-chip"><span>Average answer</span><strong>{stats.judgedPairs ? `${stats.averageAnswerWords} words` : "—"}</strong></div>
        </div>

        {stats.belowRecommendedCount ? (
          <div className="notice notice-warning" role="status">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            <p>You have fewer than 200 judged training pairs. The exports work now, but more expert examples can strengthen the dataset.</p>
          </div>
        ) : null}

        <div className="export-grid">
          <article className="export-option">
            <div className="export-icon"><FileJson2 aria-hidden="true" /></div>
            <p className="eyebrow">SMPO / DPO</p>
            <h3 className="font-display text-2xl">train.jsonl</h3>
            <p className="text-sm leading-6 text-muted-foreground">One judged pair per line, with your edited answer used when saved.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-auto w-full justify-between"
              disabled={!trainJsonl}
              onClick={() => downloadText("train.jsonl", trainJsonl, "application/x-ndjson")}
            >
              Download train.jsonl <Download aria-hidden="true" />
            </Button>
          </article>
          <article className="export-option">
            <div className="export-icon"><FileJson2 aria-hidden="true" /></div>
            <p className="eyebrow">KTO</p>
            <h3 className="font-display text-2xl">kto.jsonl</h3>
            <p className="text-sm leading-6 text-muted-foreground">Two labeled completions for every judged pair.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-auto w-full justify-between"
              disabled={!ktoJsonl}
              onClick={() => downloadText("kto.jsonl", ktoJsonl, "application/x-ndjson")}
            >
              Download kto.jsonl <Download aria-hidden="true" />
            </Button>
          </article>
        </div>
      </section>

      <section className="workspace-section" aria-labelledby="config-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Halo config</p>
            <h2 id="config-heading" className="font-display text-3xl text-foreground">Prepare a training run</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Choose a method, then download a matching YAML configuration.</p>
          </div>
        </div>

        <div className="config-fields">
          <div className="space-y-2">
            <Label htmlFor="training-method">Method</Label>
            <Select value={method} onValueChange={(value) => setMethod(value as TrainingMethod)}>
              <SelectTrigger id="training-method"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="smpo">SMPO · recommended</SelectItem>
                <SelectItem value="dpo">DPO</SelectItem>
                <SelectItem value="kto">KTO</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="base-model">Base model</Label>
            <Input id="base-model" value={baseModel} onChange={(event) => setBaseModel(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hf-dataset">Hugging Face dataset id</Label>
            <Input id="hf-dataset" value={datasetId} onChange={(event) => setDatasetId(event.target.value)} placeholder="username/dataset-name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="training-epochs">Epochs</Label>
              <Input id="training-epochs" type="number" min={1} max={100} step={1} value={epochs} onChange={(event) => setEpochs(Number(event.target.value))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="learning-rate">Learning rate</Label>
              <Input id="learning-rate" type="number" min="0.00000001" max="1" step="any" value={learningRate} onChange={(event) => setLearningRate(event.target.value)} />
            </div>
          </div>
        </div>

        {config ? (
          <div className="config-preview">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground"><FileCode2 className="size-4 text-primary" aria-hidden="true" /> halo-mentor-config.yaml</div>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="icon" aria-label="Copy YAML" title="Copy YAML" onClick={() => void copyConfig()}><Clipboard aria-hidden="true" /></Button>
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => downloadText("halo-mentor-config.yaml", config, "text/yaml")}>
                  <Download aria-hidden="true" /> Download YAML
                </Button>
              </div>
            </div>
            <pre className="config-code"><code>{config}</code></pre>
          </div>
        ) : (
          <div className="empty-state">
            <FileCode2 className="size-5 text-primary" aria-hidden="true" />
            <p>Add the dataset id from your Hugging Face Hub upload to generate the YAML file.</p>
          </div>
        )}

        <div className="launch-panel">
          <div className="min-w-0">
            <p className="eyebrow">Run on your GPU machine</p>
            <code className="launch-command">{command}</code>
          </div>
          <Button type="button" variant="outline" size="icon" aria-label="Copy launch command" title="Copy launch command" onClick={() => void copyCommand()}>
            {copied ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
          </Button>
        </div>

        <ol className="launch-checklist">
          <li><span>01</span> Upload the selected JSONL file to the Hugging Face Hub and paste its dataset id above.</li>
          <li><span>02</span> Open a GPU machine, for example on Modal.</li>
          <li><span>03</span> Install Halo from <a href="https://github.com/whitecircle/halo" target="_blank" rel="noreferrer">github.com/whitecircle/halo</a>, then run the command.</li>
        </ol>
        <p className="sr-only">The recommended Arena test size is {ARENA_TEST_SIZE} held-out prompts.</p>
      </section>
    </div>
  );
}