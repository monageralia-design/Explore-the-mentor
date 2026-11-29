import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Braces, Check, Scale, Sparkles, Swords } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type DemoTab = "describe" | "judge" | "export" | "arena";
type DemoChoice = "a" | "b" | "skip" | null;

const demoAnswerOne = "x = 5. Subtract 5 from both sides, then divide by 3. So the answer is 5.";
const demoAnswerTwo = "Vamos descobrir juntos. Na equação 3x + 5 = 20, que operação desfaz o +5? E depois, como isolarias o x?";

function isDemoTab(value: string): value is DemoTab {
  return value === "describe" || value === "judge" || value === "export" || value === "arena";
}

export function DemoWorkspace() {
  const [activeTab, setActiveTab] = useState<DemoTab>("describe");
  const [choice, setChoice] = useState<DemoChoice>(null);
  const [editedAnswer, setEditedAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (activeTab !== "judge" || submitted) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (event.key === "1") {
        setChoice("a");
        setEditedAnswer(demoAnswerOne);
      } else if (event.key === "2") {
        setChoice("b");
        setEditedAnswer(demoAnswerTwo);
      } else if (event.key.toLowerCase() === "s") {
        setChoice("skip");
        setSubmitted(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, submitted]);

  function choose(answer: "a" | "b") {
    setChoice(answer);
    setEditedAnswer(answer === "a" ? demoAnswerOne : demoAnswerTwo);
  }

  function saveJudgment(event: globalThis.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice && choice !== "skip" && editedAnswer.trim()) setSubmitted(true);
  }

  function resetDemo() {
    setChoice(null);
    setEditedAnswer("");
    setSubmitted(false);
  }

  return (
    <main className="page-wrap demo-page">
      <div className="demo-topline">
        <span className="demo-badge">Interactive demo</span>
        <p className="demo-note">Example project · changes stay in this browser visit</p>
      </div>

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
          </div>
        </TabsContent>

        <TabsContent value="judge" forceMount className={activeTab === "judge" ? "workspace-tab-content" : "hidden"}>
          <div className="space-y-7">
            <section className="workspace-section">
              <div className="section-heading">
                <div><p className="eyebrow">02 / Judge · example pair</p><h2 className="font-display text-3xl text-foreground">Make the call</h2></div>
                {submitted ? <Button type="button" variant="outline" onClick={resetDemo}>Try this pair again</Button> : null}
              </div>
              <div className="prompt-focus"><p className="eyebrow">The user asked</p><p className="font-display text-2xl leading-relaxed text-foreground">Como posso resolver 3x + 5 = 20?</p></div>
              <div className="answer-grid">
                <article className={`answer-panel ${choice === "a" ? "answer-panel-selected" : ""}`}>
                  <div className="answer-label"><span>Answer 1</span></div>
                  <p className="answer-copy">{demoAnswerOne}</p>
                  <Button type="button" variant={choice === "a" ? "default" : "outline"} className="w-full justify-between" disabled={submitted} onClick={() => choose("a")}>Answer 1 is better <span className="keycap">1</span></Button>
                </article>
                <article className={`answer-panel ${choice === "b" ? "answer-panel-selected" : ""}`}>
                  <div className="answer-label"><span>Answer 2</span></div>
                  <p className="answer-copy">{demoAnswerTwo}</p>
                  <Button type="button" variant={choice === "b" ? "default" : "outline"} className="w-full justify-between" disabled={submitted} onClick={() => choose("b")}>Answer 2 is better <span className="keycap">2</span></Button>
                </article>
              </div>
              {submitted ? (
                <div className="demo-judgment-status" role="status"><Check className="size-4 shrink-0 text-forest" aria-hidden="true" /><p>{choice === "skip" ? "This example was skipped." : "Your demo judgment is ready. It was not saved to an account."}</p></div>
              ) : choice === "skip" ? (
                <div className="demo-judgment-status" role="status"><Check className="size-4 shrink-0 text-forest" aria-hidden="true" /><p>This example was skipped in this demo only.</p></div>
              ) : choice ? (
                <form className="edit-choice" onSubmit={saveJudgment}>
                  <div><p className="eyebrow">Optional</p><h3 className="font-display text-2xl text-foreground">Improve the better answer</h3></div>
                  <Textarea aria-label="Improve the better answer" value={editedAnswer} onChange={(event) => setEditedAnswer(event.target.value)} className="min-h-28 resize-y" />
                  <div className="flex flex-wrap justify-end gap-3">
                    <Button type="button" variant="outline" onClick={() => { setChoice("skip"); setSubmitted(true); }}>Both bad / skip <span className="keycap">S</span></Button>
                    <Button type="submit" disabled={!editedAnswer.trim()}>Save demo judgment <ArrowRight aria-hidden="true" /></Button>
                  </div>
                </form>
              ) : (
                <div className="flex justify-end"><Button type="button" variant="ghost" onClick={() => { setChoice("skip"); setSubmitted(true); }}>Both bad / skip <span className="keycap">S</span></Button></div>
              )}
            </section>
            <aside className="judgment-tip"><Sparkles className="size-4 text-primary" aria-hidden="true" /><p>You're not labeling data. You're passing your judgment to the model.</p></aside>
          </div>
        </TabsContent>

        <TabsContent value="export" forceMount className={activeTab === "export" ? "workspace-tab-content" : "hidden"}>
          <section className="workspace-section">
            <div className="section-heading"><div><p className="eyebrow">03 / Export</p><h2 className="font-display text-3xl text-foreground">Take your judgment to Halo</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Personal exports are built from the judgments saved in your own project.</p></div></div>
            <div className="empty-state empty-state-large"><Braces className="size-6 text-primary" aria-hidden="true" /><h3 className="font-display text-2xl text-foreground">Your data stays yours.</h3><p>Create a personal project to download real JSONL datasets and a matching Halo configuration.</p><Button asChild className="mt-2"><Link to="/auth">Create a project</Link></Button></div>
          </section>
        </TabsContent>

        <TabsContent value="arena" forceMount className={activeTab === "arena" ? "workspace-tab-content" : "hidden"}>
          <section className="workspace-section">
            <div className="section-heading"><div><p className="eyebrow">04 / Arena</p><h2 className="font-display text-3xl text-foreground">Test what changed</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Real comparison results appear only after you connect your own endpoints and cast votes.</p></div></div>
            <div className="empty-state empty-state-large"><Swords className="size-6 text-primary" aria-hidden="true" /><h3 className="font-display text-2xl text-foreground">No test results in this demo.</h3><p>Create a project and mark prompts as held out to run a real blind comparison.</p><Button asChild className="mt-2"><Link to="/auth">Create a project</Link></Button></div>
          </section>
        </TabsContent>
      </Tabs>

      <div className="demo-next-step">
        <p>Demo choices are temporary. Sign in when you're ready to save your own project and training data.</p>
        <Button asChild className="gap-2"><Link to="/auth">Start a mentor project <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </main>
  );
}