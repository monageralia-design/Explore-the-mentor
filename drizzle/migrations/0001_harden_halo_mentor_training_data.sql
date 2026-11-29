ALTER TABLE public.pairs ADD COLUMN prompt_text text NOT NULL DEFAULT '';
UPDATE public.pairs p SET prompt_text = q.text FROM public.prompts q WHERE q.id = p.prompt_id AND length(btrim(p.prompt_text)) = 0;
ALTER TABLE public.pairs ALTER COLUMN prompt_text DROP DEFAULT;
ALTER TABLE public.pairs ADD CONSTRAINT pairs_prompt_text_nonblank CHECK (length(btrim(prompt_text)) > 0);
DROP POLICY pairs_insert_project_owner ON public.pairs;
CREATE POLICY pairs_insert_project_owner ON public.pairs FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.prompts q WHERE q.id = pairs.prompt_id AND q.project_id = pairs.project_id AND q.is_held_out = false)
);
DROP POLICY pairs_update_project_owner ON public.pairs;
CREATE POLICY pairs_update_project_owner ON public.pairs FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.projects p WHERE p.id = pairs.project_id AND p.user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.prompts q WHERE q.id = pairs.prompt_id AND q.project_id = pairs.project_id AND q.is_held_out = false)
);
ALTER TABLE public.arena_votes ADD CONSTRAINT arena_votes_run_prompt_unique UNIQUE (run_id, prompt_id);