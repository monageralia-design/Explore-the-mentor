import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: "Your private Halo Mentor workspace" },
      { name: "description", content: "Your private workspace for shaping model behavior with expert judgment." },
      { property: "og:title", content: "Halo Mentor workspace" },
      { property: "og:description", content: "Your saved mentor projects and training data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Outlet />,
});