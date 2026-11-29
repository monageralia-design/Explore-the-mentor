CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  behavior_description text NOT NULL,
  audience text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'English',
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  goal_pairs integer NOT NULL DEFAULT 300 CHECK (goal_pairs > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY projects_select_own ON public.projects FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY projects_insert_own ON public.projects FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY projects_update_own ON public.projects FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY projects_delete_own ON public.projects FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  text text NOT NULL CHECK (length(btrim(text)) > 0),
  is_held_out boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prompts TO authenticated;
GRANT ALL ON public.prompts TO service_role;
ALTER TABLE public.prompts ENABLE ROW LEVEL SECURITY;
CREATE POLICY prompts_select_project_owner ON public.prompts FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = prompts.project_id AND p.user_id = auth.uid()));
CREATE POLICY prompts_insert_project_owner ON public.prompts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = prompts.project_id AND p.user_id = auth.uid()));
CREATE POLICY prompts_update_project_owner ON public.prompts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = prompts.project_id AND p.user_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = prompts.project_id AND p.user_id = auth.uid()));
CREATE POLICY prompts_delete_project_owner ON public.prompts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = prompts.project_id AND p.user_id = auth.uid()));

CREATE TABLE public.pairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  prompt_id uuid NOT NULL UNIQUE REFERENCES public.prompts(id) ON DELETE CASCADE,
  answer_a text NOT NULL,
  answer_b text NOT NULL,
  chosen text,
  rejected text,
  edited_chosen text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'judged', 'skipped')),
  judged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pairs TO authenticated;
GRANT ALL ON public.pairs TO service_role;
ALTER TABLE public.pairs ENABLE ROW LEVEL SECURITY;
CREATE POLICY pairs_select_project_owner ON public.pairs FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid()));
CREATE POLICY pairs_insert_project_owner ON public.pairs FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid()));
CREATE POLICY pairs_update_project_owner ON public.pairs FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid()));
CREATE POLICY pairs_delete_project_owner ON public.pairs FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid()));

CREATE TABLE public.arena_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  prompt_id uuid NOT NULL REFERENCES public.prompts(id) ON DELETE CASCADE,
  base_model text NOT NULL,
  trained_model text NOT NULL,
  base_answer text NOT NULL,
  trained_answer text NOT NULL,
  winner text NOT NULL CHECK (winner IN ('base', 'trained', 'tie')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.arena_votes TO authenticated;
GRANT ALL ON public.arena_votes TO service_role;
ALTER TABLE public.arena_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY arena_votes_select_project_owner ON public.arena_votes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = arena_votes.project_id AND p.user_id = auth.uid()));
CREATE POLICY arena_votes_insert_project_owner ON public.arena_votes FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = arena_votes.project_id AND p.user_id = auth.uid()) AND EXISTS (SELECT 1 FROM public.prompts q WHERE q.id = arena_votes.prompt_id AND q.project_id = arena_votes.project_id AND q.is_held_out = true));
CREATE POLICY arena_votes_update_project_owner ON public.arena_votes FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = arena_votes.project_id AND p.user_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = arena_votes.project_id AND p.user_id = auth.uid()) AND EXISTS (SELECT 1 FROM public.prompts q WHERE q.id = arena_votes.prompt_id AND q.project_id = arena_votes.project_id AND q.is_held_out = true));
CREATE POLICY arena_votes_delete_project_owner ON public.arena_votes FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = arena_votes.project_id AND p.user_id = auth.uid()));