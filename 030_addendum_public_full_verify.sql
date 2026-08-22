-- ==========================================================================
-- FBA Enterprise ERP — Public "full bio data" verification RPC
-- --------------------------------------------------------------------------
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste
-- this whole file -> Run.
--
-- What this does:
--   Creates verify_student_full(p_student_code), a SECURITY DEFINER function
--   that returns the COMPLETE students row (including profile_extra, which
--   holds every field from the Registrar's Student Profile intake form) for
--   a given Student ID#, and grants EXECUTE to anon + authenticated.
--
--   This intentionally bypasses your normal students_read_scoped RLS policy
--   so that ANYONE who scans a printed student's QR code — signed in or not
--   — sees their full bio data (date of birth, address, national ID#,
--   parent/guardian and emergency contacts, etc.), matching the school's
--   decision to treat the printed, QR-carrying document itself as the
--   access control (only someone holding that physical card/PDF can look
--   the student up).
--
--   IMPORTANT TRADE-OFF: once this is deployed, anyone who knows or guesses
--   a Student ID# — not just people who scanned an actual printed card —
--   can pull that student's full private record from verify.html with no
--   login. If Student ID#s are ever sequential/guessable, this effectively
--   makes every student's full bio data public. If you want to keep this
--   safer while still meeting the "anyone can scan and see everything"
--   requirement, ask about adding a random, unguessable token to the QR
--   link instead of the human-readable Student ID#.
-- ==========================================================================

create or replace function public.verify_student_full(p_student_code text)
returns setof public.students
language sql
security definer
set search_path = public
stable
as $$
  select *
  from public.students
  where student_id = p_student_code
  limit 1;
$$;

-- Lock down who's allowed to call it, then explicitly open it to everyone
-- (including anonymous, not-signed-in visitors) since that's the point.
revoke all on function public.verify_student_full(text) from public;
grant execute on function public.verify_student_full(text) to anon, authenticated;
