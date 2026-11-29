import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="not-found-page">
      <div className="max-w-md text-center">
        <p className="eyebrow">Page not found</p>
        <h1 className="font-display text-7xl text-foreground">404</h1>
        <p className="mt-4 text-sm text-muted-foreground">The page you're looking for doesn't exist or has been moved.</p>
        <Button asChild className="mt-6"><Link to="/">Go home</Link></Button>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="not-found-page">
      <div className="max-w-md text-center">
        <p className="eyebrow">A temporary pause</p>
        <h1 className="font-display text-4xl text-foreground">This page didn't load.</h1>
        <p className="mt-3 text-sm text-muted-foreground">Try refreshing this view or head back to your projects.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>
          <Button asChild variant="outline"><Link to="/">Go home</Link></Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Halo Mentor — Teach an AI your judgment" },
      { name: "description", content: "Turn expert judgment into training data for open models, without writing code." },
      { property: "og:title", content: "Halo Mentor — Teach an AI your judgment" },
      { property: "og:description", content: "A no-code workspace for experts to shape model behavior." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function AppHeader() {
  const [hasSession, setHasSession] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setHasSession(Boolean(session?.user));
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    void supabase.auth.getUser().then(({ data, error }) => {
      setHasSession(!error && Boolean(data.user));
    });
    return () => subscription.unsubscribe();
  }, [queryClient, router]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("You couldn't be signed out. Please try again.");
      return;
    }
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="site-header">
      <div className="header-inner page-wrap">
        <Link to="/" className="brand-link" aria-label="Halo Mentor home">
          <span className="brand-glyph" aria-hidden="true"><i /><i /><i /></span>
          <span>Halo <strong>Mentor</strong></span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <Button asChild variant="ghost" size="sm"><Link to="/about">About</Link></Button>
          {!hasSession ? <Button asChild variant="ghost" size="sm"><Link to="/demo">Demo</Link></Button> : null}
          {hasSession ? (
            <>
              <Button asChild variant="outline" size="sm"><Link to="/dashboard">Workspace</Link></Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => void signOut()}>Sign out</Button>
            </>
          ) : (
            <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>
          )}
        </nav>
      </div>
    </header>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <AppHeader />
        <Outlet />
        <Toaster theme="dark" position="bottom-right" />
      </div>
    </QueryClientProvider>
  );
}