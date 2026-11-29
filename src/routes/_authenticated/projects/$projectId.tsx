import { createFileRoute } from "@tanstack/react-router";

import { ProjectWorkspace } from "@/components/halo/project-workspace";
import { projectQueryOptions } from "@/lib/halo.queries";

export const Route = createFileRoute("/_authenticated/projects/$projectId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectQueryOptions(params.projectId)),
  head: () => ({
    meta: [
      { title: "Project workspace — Halo Mentor" },
      { name: "description", content: "Describe, judge, export, and compare expert-led preference data for an open model." },
      { property: "og:title", content: "Project workspace — Halo Mentor" },
      { property: "og:description", content: "Your four-step Halo Mentor project workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectPage,
});

function ProjectPage() {
  const { projectId } = Route.useParams();
  return <ProjectWorkspace projectId={projectId} />;
}