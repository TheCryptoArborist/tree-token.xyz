#[test_only]
module nftree_expansion::custody_tests;
use nftree_expansion::custody::{Self, Registry, AdminCap};
use sui::test_scenario;
use std::unit_test::{destroy, assert_eq};
public struct NFT has key, store { id: UID }
public struct Other has key, store { id: UID }
fun fixture(ctx: &mut TxContext): (Registry, AdminCap, NFT, NFT) {
    let (mut r, cap) = custody::new<NFT>(ctx);
    let a = NFT { id: object::new(ctx) }; let b = NFT { id: object::new(ctx) };
    custody::admit(&mut r, &cap, object::id(&a), @0x11, 30102, @0x22, vector[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], @0x55);
    custody::admit(&mut r, &cap, object::id(&b), @0x12, 30102, @0x22, vector[2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], @0x55);
    custody::set_paused(&mut r, &cap, false);
    (r, cap, a, b)
}
#[test]
fun two_originals_release_retry_burn_and_next_generation() {
    let mut s = test_scenario::begin(@0xA);
    let (mut r, cap, a, b) = fixture(s.ctx());
    let aid = object::id(&a); let bid = object::id(&b);
    custody::fund(&mut r, a); custody::fund(&mut r, b);
    custody::announced(&mut r, aid, 1);
    custody::set_paused(&mut r, &cap, true);
    custody::release<NFT>(&mut r, aid, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    custody::release<NFT>(&mut r, aid, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    check(&r, aid, 1, 2, false);
    check(&r, bid, 1, 1, true);
    custody::acknowledged(&mut r, aid, 1);
    custody::complete(&mut r, aid, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    custody::complete(&mut r, aid, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    s.next_tx(@0xA);
    let returned = s.take_from_sender<NFT>();
    assert_eq!(object::id(&returned), aid);
    custody::set_paused(&mut r, &cap, false);
    custody::fund(&mut r, returned);
    check(&r, aid, 2, 1, true);
    check(&r, bid, 1, 1, true);
    destroy(r); destroy(cap); s.end();
}
#[test, expected_failure(abort_code = 2, location = custody)]
fun duplicate_original_on_another_chain() {
    let (mut r, cap, a, b) = fixture(&mut tx_context::dummy());
    custody::admit(&mut r, &cap, object::id(&a), @0x99, 30101, @0x88, vector[3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], @0x55);
    destroy(r); destroy(cap); destroy(a); destroy(b);
}
#[test, expected_failure(abort_code = 1, location = custody)]
fun foreign_admin_cannot_admit() {
    let ctx = &mut tx_context::dummy();
    let (mut r, cap, a, b) = fixture(ctx);
    let (other, foreign) = custody::new<NFT>(ctx);
    custody::admit(&mut r, &foreign, object::id(&a), @0x11, 30102, @0x22, vector[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], @0x55);
    destroy(r); destroy(cap); destroy(a); destroy(b); destroy(other); destroy(foreign);
}
#[test, expected_failure(abort_code = 3, location = custody)]
fun different_collection_cannot_fund() {
    let ctx = &mut tx_context::dummy(); let (mut r, cap, a, b) = fixture(ctx);
    custody::fund(&mut r, Other { id: object::new(ctx) });
    destroy(r); destroy(cap); destroy(a); destroy(b);
}
#[test, expected_failure(abort_code = 6, location = custody)]
fun pause_blocks_new_custody() {
    let (mut r, cap, a, b) = fixture(&mut tx_context::dummy());
    custody::set_paused(&mut r, &cap, true); custody::fund(&mut r, a);
    destroy(r); destroy(cap); destroy(b);
}
// Shared setup exercises each invalid message against a real held original.
fun invalid_message(mode: u8) {
    let (mut r, cap, a, b) = fixture(&mut tx_context::dummy()); let id = object::id(&a);
    custody::fund(&mut r, a);
    if (mode != 0) custody::announced(&mut r, id, 1);
    if (mode == 5) {
        custody::complete(&mut r, id, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    } else {
        custody::release<NFT>(&mut r, id, if (mode == 1) @0x12 else @0x11,
            if (mode == 2) 30101 else 30102, if (mode == 3) @0x99 else @0x22,
            if (mode == 4) 2 else 1, @0x33, @0xA);
    };
    destroy(r); destroy(cap); destroy(b);
}
#[test, expected_failure(abort_code = 4, location = custody)] fun unannounced_return() { invalid_message(0) }
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_original_route() { invalid_message(1) }
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_chain() { invalid_message(2) }
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_peer() { invalid_message(3) }
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_generation() { invalid_message(4) }
#[test, expected_failure(abort_code = 4, location = custody)] fun completion_before_release() { invalid_message(5) }
fun after_release(mode: u8) {
    let mut s = test_scenario::begin(@0xA);
    let (mut r, cap, a, b) = fixture(s.ctx()); let id = object::id(&a);
    custody::fund(&mut r, a); custody::announced(&mut r, id, 1);
    custody::release<NFT>(&mut r, id, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    if (mode == 0) {
        s.next_tx(@0xA); custody::fund(&mut r, s.take_from_sender<NFT>());
    } else if (mode == 1) {
        custody::complete(&mut r, id, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    } else if (mode == 2) {
        custody::release<NFT>(&mut r, id, @0x11, 30102, @0x22, 1, @0x34, @0xB);
    } else {
        custody::acknowledged(&mut r, id, 1);
        custody::complete(&mut r, id, @0x11, 30102, @0x22, 1, @0x33, @0xA);
        s.next_tx(@0xA); custody::fund(&mut r, s.take_from_sender<NFT>());
        custody::announced(&mut r, id, 2);
        custody::release<NFT>(&mut r, id, @0x11, 30102, @0x22, 1, @0x33, @0xA);
    };
    destroy(r); destroy(cap); destroy(b); s.end();
}
#[test, expected_failure(abort_code = 4, location = custody)] fun returned_nft_still_allocated() { after_release(0) }
#[test, expected_failure(abort_code = 4, location = custody)] fun completion_without_ack() { after_release(1) }
#[test, expected_failure(abort_code = 5, location = custody)] fun conflicting_return_retry() { after_release(2) }
#[test, expected_failure(abort_code = 5, location = custody)] fun old_message_after_redeposit() { after_release(3) }

fun check(r: &Registry, id: ID, generation: u64, phase: u8, held: bool) {
 let (g, p, h) = custody::state(r, id); assert_eq!(g, generation); assert_eq!(p, phase); assert_eq!(h, held);
}

#[test, expected_failure(abort_code = 7, location = custody)]
fun unapproved_original_cannot_fund() {
    let ctx = &mut tx_context::dummy(); let (mut r, cap, a, b) = fixture(ctx);
    custody::fund(&mut r, NFT { id: object::new(ctx) });
    destroy(r); destroy(cap); destroy(a); destroy(b);
}
#[test, expected_failure(abort_code = 1, location = custody)]
fun foreign_admin_cannot_unpause() {
    let ctx = &mut tx_context::dummy(); let (mut r, cap, a, b) = fixture(ctx);
    let (other, foreign) = custody::new<NFT>(ctx);
    custody::set_paused(&mut r, &foreign, false);
    destroy(r); destroy(cap); destroy(a); destroy(b); destroy(other); destroy(foreign);
}
