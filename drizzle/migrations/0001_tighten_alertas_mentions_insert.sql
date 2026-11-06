DROP POLICY IF EXISTS "Authenticated can insert alertas" ON public.alertas;
CREATE POLICY "Authenticated can insert alertas" ON public.alertas FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS "insert mentions authenticated" ON public.checklist_mentions;
CREATE POLICY "insert mentions authenticated" ON public.checklist_mentions FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());