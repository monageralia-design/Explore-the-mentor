import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Download, Scale } from "lucide-react";

import { Button } from "@/components/ui/button";
import heroImage from "@/assets/halo-mentor-judgment.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Halo Mentor — Teach an AI your judgment" },
      { name: "description", content: "A no-code workspace for experts to shape model behavior through answer comparisons and Halo-ready exports." },
      { property: "og:title", content: "Halo Mentor — Teach an AI your judgment" },
      { property: "og:description", content: "Turn expert judgment into training data for open models, without writing code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const steps = [
  { number: "01", title: "Describe the behavior", copy: "Set the audience, language, and rules that matter in your field.", icon: BookOpen },
  { number: "02", title: "Judge answer pairs", copy: "Choose the response you would trust. Refine it when it needs your touch.", icon: Scale },
  { number: "03", title: "Export to Halo", copy: "Download clean preference data and a ready-to-adjust training config.", icon: Download },
];

function LandingPage() {
  return (
    <main>
      <section className="landing-hero">
        <img
          className="landing-hero-image"
          src={heroImage}
          alt="A mentor weighing two possible answers on paper"
          width={1600}
          height={1008}
          fetchPriority="high"
        />
        <div className="landing-hero-shade" aria-hidden="true" />
        <div className="landing-hero-content page-wrap">
          <p className="eyebrow hero-eyebrow">A human signal for open models</p>
          <h1 className="font-display text-6xl leading-none text-foreground md:text-7xl">Halo Mentor</h1>
          <p className="hero-tagline">Teach an AI your judgment. No code.</p>
          <p className="hero-copy">Turn the choices you make every day into examples a model can learn from.</p>
          <Button asChild size="lg" className="mt-8 gap-3">
            <Link to="/auth">Start a mentor project <ArrowRight aria-hidden="true" /></Link>
          </Button>
          <p className="hero-caption">Built for people who know the work, not the code.</p>
        </div>
      </section>

      <section className="steps-section page-wrap" aria-labelledby="steps-heading">
        <div className="steps-intro">
          <p className="eyebrow">From expertise to training data</p>
          <h2 id="steps-heading" className="font-display text-4xl text-foreground md:text-5xl">Three simple moves.</h2>
        </div>
        <div className="step-grid">
          {steps.map(({ number, title, copy, icon: Icon }) => (
            <article className="step-item" key={number}>
              <div className="step-meta"><span>{number}</span><Icon className="size-5 text-primary" aria-hidden="true" /></div>
              <h3 className="font-display text-2xl text-foreground">{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="judgment-quote" aria-label="Why expert judgment matters">
        <div className="page-wrap quote-inner">
          <span className="quote-mark" aria-hidden="true">“</span>
          <p>The scarce input in post-training isn't GPUs, it's expert judgment.</p>
          <span className="quote-rule" aria-hidden="true" />
        </div>
      </section>

      <section className="closing-cta page-wrap">
        <div>
          <p className="eyebrow">Your expertise belongs in the model</p>
          <h2 className="font-display text-4xl text-foreground md:text-5xl">Make the next answer better.</h2>
        </div>
        <Button asChild size="lg" className="gap-3">
          <Link to="/auth">Start a mentor project <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </section>

      <footer className="site-footer page-wrap">
        <span>Halo Mentor</span>
        <Link to="/about">About the project</Link>
        <a href="https://github.com/whitecircle/halo" target="_blank" rel="noreferrer">White Circle · Halo</a>
      </footer>
    </main>
  );
}