-- Read-only organizer check; no grant changes or tournament data writes.
create function public.canopy_crown_organizer_v1(p_token_sha256 text,p_origin text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare s jsonb; begin
 s:=public.arcade_growth_read_session_v1(p_token_sha256,p_origin);
 return exists(select 1 from private.arcade_event_organizers where wallet=s->>'wallet' and enabled);
end $$;
revoke all on function public.canopy_crown_organizer_v1(text,text) from public,anon,authenticated;
grant execute on function public.canopy_crown_organizer_v1(text,text) to service_role;
