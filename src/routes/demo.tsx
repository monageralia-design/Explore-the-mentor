import { createFileRoute } from "@tanstack/react-router";

import { DemoWorkspace } from "@/components/halo/demo-workspace";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Explore the live demo — Halo Mentor" },
      { name: "description", content: "Explore a no-login example of describing a behavior and judging a pair of AI answers." },
      { property: "og:title", content: "Halo Mentor live demo" },
      { property: "og:description", content: "Try the example tutor workflow without creating an account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  return <DemoWorkspace />;
}