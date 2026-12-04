-- DISPOSABLE REHEARSAL ONLY. Not part of the shared migration proposal.
-- This changes native triggers; never apply to a hosted database as-is.
create table private.native_financial_fence_prototype (
 singleton boolean primary key check(singleton),
 closed boolean not null default false
);
insert into private.native_financial_fence_prototype values(true,false);
revoke all on private.native_financial_fence_prototype from public;
create function private.require_native_financial_open_prototype() returns trigger
language plpgsql set search_path='' as $$
declare is_closed boolean;
begin
 -- SHARE is held through transaction completion and conflicts with closure UPDATE.
 select closed into is_closed from private.native_financial_fence_prototype
 where singleton=true for share;
 if is_closed is distinct from false then raise exception 'native-financial-fenced'; end if;
 return null;
end $$;
revoke all on function private.require_native_financial_open_prototype() from public;
create trigger native_redemption_fence_prototype
 before insert or update or delete or truncate on public.tree_continue_redemptions
 for each statement execute function private.require_native_financial_open_prototype();
create trigger native_offer_counter_fence_prototype
 before update of continuation_number,continue_pending,continue_offer_id,
 continue_offer_created_at,continue_offer_expires_at,continue_offer_checkpoint,continue_snapshot
 on public.tree_game_sessions for each statement
 execute function private.require_native_financial_open_prototype();
