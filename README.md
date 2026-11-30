# Halo Mentor — Teach an AI your judgment. No code.

> **Halo Competition 2026 · Track: Best use of Lovable**
> A Lovable-built companion workspace that turns domain experts' everyday judgment into preference data that [Halo](https://github.com/whitecircle/halo) can train on.

**▶ Live demo (no login):** https://pixel-perfect-replay-13042.lovable.app/demo
**🌐 App:** https://pixel-perfect-replay-13042.lovable.app
**👤 Author:** Mona (Discord `mona1ia`) · Luanda, Angola

---

## The problem

The scarce input in post-training isn't GPUs — it's **expert judgment**.

Teachers, nurses, lawyers and other domain experts can instantly tell a careful answer from a careless one. But today's post-training pipelines expect them to write code, wrangle JSONL files and configure training runs before their expertise can count. Most of that knowledge never reaches the model.

## The solution

**Halo Mentor** gives experts a clear, four-step workflow and hands engineers a ready-to-run Halo job:

| Step | What the expert does | What Halo Mentor produces |
|---|---|---|
| **01 · Describe** | Writes, in plain words, who the model serves and 2–3 rules it must follow | A project spec that drives prompt generation |
| **02 · Judge** | Compares two answers side by side, picks the better one, optionally improves it | `chosen` / `rejected` preference pairs |
| **03 · Export** | Downloads the dataset and config | Halo-ready **JSONL** + **YAML** (SMPO / DPO / KTO) and the exact `halo launch` command |
| **04 · Arena** | Votes blind on held-out prompts | A human check that the trained model actually learned the rules |

### Example included in the demo — *Tutor Socrático* 🇦🇴

A Portuguese-language math tutor for Angolan 9th-grade students, guided by three rules:

1. Never give the final answer.
2. Ask one guiding question at a time.
3. Use examples from daily life in Angola.

Prompt: *"Como posso resolver 3x + 5 = 20?"*

| Before expert judgment | After expert judgment |
|---|---|
| "x = 5. Subtract 5, then divide by 3." — correct, but gives the solution away | "Que operação desfaz o +5? Depois, como podes deixar o x sozinho?" — guides the learner without revealing the answer |

## Screenshots

![Halo Mentor landing page](docs/screenshots/landing.png)

| 02 · Judge | 03 · Export |
|---|---|
| ![Judge step: the expert picks the better answer](docs/screenshots/demo-judge.png) | ![Export step: Halo-ready JSONL and SMPO config](docs/screenshots/demo-export.png) |

All four demo steps (Describe → Judge → Export → Arena) are fully interactive with no login at **https://pixel-perfect-replay-13042.lovable.app/demo**.

## Why alignment with Halo beats ordinary fine-tuning

Ordinary supervised fine-tuning (SFT) shows the model *one* "correct" answer and asks it to imitate the text. That works for format and facts, but it can't teach **judgment** — the difference between an answer that is technically right and one that is actually *good* for the user (e.g. a tutor that explains vs. one that just gives away the result).

Halo Mentor captures **preferences** instead, and Halo trains on them directly:

- **Learns the *why*, not just the *what*.** Every pair contrasts a better and a worse answer, so preference methods (DPO, SMPO, KTO) push probability *toward* the expert's choice and *away* from the failure mode. SFT only ever sees the positive example.
- **Fewer examples, more signal.** A single expert judgment carries the contrast that SFT would need many curated examples to imply — ideal for niche domains and low-resource languages like Angolan Portuguese.
- **Same pipeline from SFT to RL.** Halo runs SFT, DPO, SMPO, KTO, GRPO and reward modeling on the same parallelism and checkpointing, so a project can start with preferences and grow into online RL without changing tools.
- **Up to ~4× faster training.** Halo's published benchmarks show 3.82× the speed of TRL and 3.57× Megatron Bridge, which makes it realistic to iterate on expert feedback in hours instead of days.
- **Verifiable improvement.** The Arena step closes the loop: experts vote blind on held-out prompts, and the training-log explainer flags common problems (e.g. both chosen and rejected log-probs falling).

> In short: fine-tuning teaches a model to *sound like* an expert; preference alignment with Halo teaches it to *choose like* one.

## How the export plugs into Halo

The demo's Export tab generates a dataset and config you can run as-is:

```bash
# 1. Upload the exported JSONL to your Hugging Face account
#    (e.g. your-account/tutor-socratico-demo) and set it as `dataset` in the YAML.

# 2. Pull Halo
docker pull public.ecr.aws/whitecircle/halo:blackwell   # or the H100/H200 image

# 3. Train
halo launch smpo halo-mentor-config.yaml               # or: dpo / kto
```

Each JSONL line is a preference pair in chat format (KTO exports use `completion` + `label` instead):

```json
{"prompt": [{"role": "user", "content": "Como posso resolver 3x + 5 = 20?"}],
 "chosen": [{"role": "assistant", "content": "Que operação desfaz o +5? ..."}],
 "rejected": [{"role": "assistant", "content": "x = 5. Subtract 5, then divide by 3."}]}
```

## Built with Lovable

The whole product — landing, About page, no-login evaluator demo, email sign-in, owner-scoped storage, Judge/Export/Arena flows — was built in [Lovable](https://lovable.dev) with Lovable Cloud (auth + database) and the Lovable AI gateway for answer generation.

- Lovable project: https://lovable.dev/projects/fd9900bd-d452-4493-a728-7e013bf1252c
- Stack: TanStack Start · React · TypeScript · Tailwind · shadcn/ui · Lovable Cloud (Supabase) · Vitest

## Run it locally

Requires Node.js 20+ (or Bun).

```sh
git clone https://github.com/monageralia-design/Explore-the-mentor.git
cd Explore-the-mentor
npm install
npm run dev        # open the local URL Vite prints; the /demo route needs no login
```

Other scripts:

```sh
npm run build      # production build
npm run test       # unit tests (Vitest)
npm run lint
```

Saving personal projects uses Lovable Cloud; the `/demo` route works fully without any keys or sign-in.

## Roadmap

- Multi-expert agreement scores per pair
- One-click upload of the JSONL to Hugging Face
- Live link from Arena results back to Halo training runs

## License

Open source for the Halo Competition: code and configs are public so White Circle and partners can rerun the submission.
