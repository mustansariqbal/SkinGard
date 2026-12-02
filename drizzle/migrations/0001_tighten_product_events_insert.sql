DROP POLICY IF EXISTS "Anyone logs events" ON public.product_events;
CREATE POLICY "Anyone logs valid events" ON public.product_events
FOR INSERT TO anon, authenticated
WITH CHECK (
  event IN ('view','save','compare','click')
  AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id)
);