
REVOKE ALL ON FUNCTION public.current_member_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_board_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_board_role(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_member_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_board_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_board_role(uuid, text) TO authenticated, service_role;
