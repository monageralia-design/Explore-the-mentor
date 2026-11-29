import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Halo Mentor — Expert judgment for open models" },
      { name: "description", content: "How Halo Mentor helps teachers, nurses, lawyers, and other experts contribute judgment to open-model post-training." },
      { property: "og:title", content: "About Halo Mentor" },
      { property: "og:description", content: "A simpler path for domain experts to shape open models with their judgment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="page-wrap about-page">
      <section className="about-opening">
        <p className="eyebrow">Why Halo Mentor exists</p>
        <h1 className="font-display text-5xl leading-tight text-foreground md:text-6xl">The people who know best should help shape the model.</h1>
        <p className="about-lede">Post-training often asks experts to work through tools built for engineers. The scarce input is not another interface or another GPU. It is the judgment people have earned in their field.</p>
      </section>

      <section className="about-story-grid">
        <article>
          <span className="about-index">01</span>
          <h2 className="font-display text-3xl text-foreground">The gap</h2>
          <p>Teachers, nurses, lawyers, and other domain experts can recognize a careful answer from a careless one. But training pipelines usually expect people to write code, manage data files, and configure model runs before their expertise can count.</p>
        </article>
        <article>
          <span className="about-index">02</span>
          <h2 className="font-display text-3xl text-foreground">The bridge</h2>
          <p>Halo Mentor turns that judgment into a clear workflow: describe the behavior, compare two answers, improve the better one when needed, then export preference data in formats Halo can train on.</p>
        </article>
        <article>
          <span className="about-index">03</span>
          <h2 className="font-display text-3xl text-foreground">The foundation</h2>
          <p>Halo is White Circle’s open-source post-training framework. Halo Mentor is a companion workspace that helps more people contribute useful preference examples to open models.</p>
        </article>
      </section>

      <section className="about-source">
        <div>
          <p className="eyebrow">Open source, expert led</p>
          <h2 className="font-display text-4xl text-foreground">Judgment is the part only you can bring.</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="gap-2">
            <a href="https://github.com/whitecircle/halo" target="_blank" rel="noreferrer">Explore Halo <ExternalLink aria-hidden="true" /></a>
          </Button>
          <Button asChild className="gap-2">
            <Link to="/auth">Start a mentor project <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </section>
    </main>
  );
}