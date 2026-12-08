-- Only finished server-timed runs contribute to either projection.
create index canopy_dash_wallet_scores on private.canopy_dash_runs(wallet, points desc);
create function public.canopy_dash_scores_v1(player text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  today date := (statement_timestamp() at time zone 'UTC')::date;
  cutoff bigint := floor(extract(epoch from statement_timestamp()) * 1000) - 30000;
begin
  if player is not null then
    return jsonb_build_object('wallet',player,'best',(
      select max(points) from private.canopy_dash_runs where wallet=player and started<=cutoff
    ));
  end if;
  return jsonb_build_object('day',today,'board',coalesce((
    select jsonb_agg(jsonb_build_object('wallet',wallet,'score',points) order by position)
    from (
      select wallet, points, row_number() over (
        order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet
      ) as position from private.canopy_dash_runs
      where day=today and started<=cutoff order by position limit 100
    ) as standings
  ),'[]'::jsonb));
end $$;
revoke all on function public.canopy_dash_scores_v1(text) from public,anon,authenticated;
grant execute on function public.canopy_dash_scores_v1(text) to service_role;
