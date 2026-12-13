-- Phase 3: execute grants for the private shooting RPCs
--
-- 20261212092500_phase3_update_delete_rpcs.sql revoked EXECUTE on the new and
-- replaced private functions from PUBLIC/anon (functions receive an EXECUTE
-- grant to PUBLIC by default), but never granted EXECUTE to `authenticated`.
-- The public wrappers are `security invoker`, so they run as the caller and
-- call the private implementation directly: without this grant every
-- update/delete/create_take RPC fails with "permission denied for function".
--
-- Grants are idempotent, so this file is safe on an up-to-date database and
-- on a fresh `pnpm db:reset` alike.

grant execute on function private.create_take(uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function private.update_shot(uuid, uuid, uuid, text, text, text, text, public.production_method, text, text, public.shooting_status, uuid, timestamptz) to authenticated;
grant execute on function private.delete_shot(uuid, uuid) to authenticated;
grant execute on function private.update_take(uuid, uuid, uuid, integer, text, text, jsonb, text, boolean) to authenticated;
grant execute on function private.delete_take(uuid, uuid) to authenticated;
