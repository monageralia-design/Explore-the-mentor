import { Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { projectsQueryOptions } from "@/lib/halo.queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Your projects — Halo Mentor" },
      { name: "description", content: "See your mentor projects, target behaviors, and judged-pair progress." },
      { property: "og:title", content: "Your projects — Halo Mentor" },
      { property: "og:description", content: "Continue shaping your expert-led training projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data: projects } = useSuspenseQuery(projectsQueryOptions());

  return (
    <main className="page-wrap dashboard-page">
      <header className="dashboard-heading">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1 className="font-display text-5xl text-foreground md:text-6xl">Mentor projects</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Your judgment, organized into training sets you can take to Halo.</p>
        </div>
        <Button asChild className="gap-2">
          <Link to="/new-project"><Plus aria-hidden="true" /> New project</Link>
        </Button>
      </header>

      {projects.length === 0 ? (
        <section className="empty-state empty-state-large dashboard-empty">
          <Sparkles className="size-6 text-primary" aria-hidden="true" />
          <h2 className="font-display text-3xl text-foreground">Your first project starts with a behavior.</h2>
          <p>Describe what a model should do, then teach it through your choices.</p>
          <Button asChild className="mt-2 gap-2"><Link to="/new-project">Create your first project <ArrowRight aria-hidden="true" /></Link></Button>
        </section>
      ) : (
        <section className="project-list" aria-label="Your mentor projects">
          {projects.map((project) => {
            const progress = Math.min(100, Math.round((project.judgedPairs / Math.max(1, project.goal_pairs)) * 100));
            return (
              <Link
                className="project-card"
                key={project.id}
                to="/projects/$projectId"
                params={{ projectId: project.id }}
              >
                <div className="project-card-top">
                  <div className="min-w-0">
                    <span className="project-language">{project.language}</span>
                    <h2 className="mt-3 truncate font-display text-3xl text-foreground">{project.name}</h2>
                  </div>
                  <ArrowRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
                </div>
                <p className="project-behavior">{project.behavior_description}</p>
                <div className="project-progress-label"><span>Judged pairs</span><strong>{project.judgedPairs} <span>/ {project.goal_pairs}</span></strong></div>
                <Progress value={progress} aria-label={`${project.judgedPairs} of ${project.goal_pairs} pairs judged`} />
                <p className="project-progress-foot">{progress}% of your goal</p>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}