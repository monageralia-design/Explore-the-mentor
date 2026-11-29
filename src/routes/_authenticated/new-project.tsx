import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { ProjectForm } from "@/components/halo/project-form";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { createProject } from "@/lib/halo.functions";
import { DEFAULT_GOAL_PAIRS } from "@/lib/halo.data";
import type { ProjectDraft } from "@/lib/halo.types";

export const Route = createFileRoute("/_authenticated/new-project")({
  head: () => ({
    meta: [
      { title: "New mentor project — Halo Mentor" },
      { name: "description", content: "Describe the audience, behavior, language, and rules for a new Halo Mentor project." },
      { property: "og:title", content: "New mentor project — Halo Mentor" },
      { property: "og:description", content: "Start a new expert-led training project." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewProjectPage,
});

const blankDraft: ProjectDraft = {
  name: "",
  behaviorDescription: "",
  audience: "",
  language: "English",
  rules: ["", "", ""],
  goalPairs: DEFAULT_GOAL_PAIRS,
};

function NewProjectPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createProjectFn = useServerFn(createProject);
  const [saving, setSaving] = useState(false);

  async function save(draft: ProjectDraft) {
    setSaving(true);
    try {
      const project = await createProjectFn({ data: draft });
      await queryClient.invalidateQueries({ queryKey: ["halo", "projects"] });
      toast.success("Your project is ready.");
      await navigate({ to: "/projects/$projectId", params: { projectId: project.id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The project could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page-wrap form-page">
      <Button type="button" variant="ghost" size="sm" asChild className="mb-8 gap-2">
        <Link to="/dashboard"><ArrowLeft aria-hidden="true" /> Your projects</Link>
      </Button>
      <div className="form-page-heading">
        <p className="eyebrow">A new body of work</p>
        <h1 className="font-display text-5xl text-foreground md:text-6xl">Start with your judgment.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Choose a behavior that matters, name the people it should serve, and write the rules you trust.</p>
      </div>
      <section className="form-section">
        <ProjectForm initialDraft={blankDraft} submitLabel="Create project" isSaving={saving} showSampleButton onSubmit={save} />
      </section>
    </main>
  );
}