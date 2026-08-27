REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "Board can read archives" ON storage.objects;
CREATE POLICY "Board can read archives"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'archives' AND public.is_board_member(auth.uid()));

DROP POLICY IF EXISTS "Board can upload archives" ON storage.objects;
CREATE POLICY "Board can upload archives"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'archives' AND public.is_board_member(auth.uid()));