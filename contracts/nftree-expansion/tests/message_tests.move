#[test_only]
module nftree_expansion::message_tests;
use nftree_expansion::{custody::{Self, Registry, AdminCap}, wire};
use std::unit_test::{destroy, assert_eq};
use sui::test_scenario;
public struct NFT has key, store { id: UID }
fun fixture(ctx: &mut TxContext): (Registry, AdminCap, ID) {
 let (mut r, cap) = custody::new<NFT>(ctx);
 let nft = NFT { id: object::new(ctx) }; let id = object::id(&nft);
 custody::admit(&mut r, &cap, id, @0x11, 30102, @0x22, @0x44.to_bytes(), @0x55);
 custody::set_paused(&mut r, &cap, false); custody::fund(&mut r, nft);
 custody::announced(&mut r, id, 1); (r, cap, id)
}
fun returning(r: &Registry, id: ID): vector<u8> {
 let m = wire::decode(&custody::outbound(r, id, 1));
 wire::encode(&wire::new(2, wire::sui_eid(&m), wire::destination_eid(&m), wire::registry(&m), wire::collection(&m), wire::original(&m), wire::route(&m), wire::peer(&m), wire::media_hash(&m), wire::image_hash(&m), wire::generation(&m), @0x66, @0xA))
}
#[test]
fun state_derived_reserve_return_ack_completion() {
 let mut s = test_scenario::begin(@0xA); let (mut r, cap, id) = fixture(s.ctx());
 let reserve = wire::decode(&custody::outbound(&r, id, 1));
 assert_eq!(wire::image_hash(&reserve), @0x55); assert_eq!(wire::media_hash(&reserve), @0x44);
 assert_eq!(wire::registry(&reserve), object::id_address(&r));
 let bytes = returning(&r, id);
 custody::receive_message<NFT>(&mut r, 30102, @0x22, &bytes);
 custody::receive_message<NFT>(&mut r, 30102, @0x22, &bytes);
 let mut ack = custody::outbound(&r, id, 3);
 let m = wire::decode(&ack);assert_eq!(wire::recipient(&m), @0xA);assert_eq!(wire::request(&m), @0x66);
 custody::acknowledged(&mut r, id, 1); *vector::borrow_mut(&mut ack, 1) = 4;
 custody::receive_message<NFT>(&mut r, 30102, @0x22, &ack);
 let (g,p,h) = custody::state(&r,id);assert_eq!(g,1);assert_eq!(p,3);assert!(!h);
 s.next_tx(@0xA);let nft = s.take_from_sender<NFT>();assert_eq!(object::id(&nft),id);
 destroy(nft);destroy(r);destroy(cap);s.end();
}
fun tamper(offset: u64) {
 let (mut r,cap,id) = fixture(&mut tx_context::dummy()); let mut bytes = returning(&r,id);
 let value = bytes[offset] ^ 1; *vector::borrow_mut(&mut bytes, offset) = value;
 custody::receive_message<NFT>(&mut r,30102,@0x22,&bytes);destroy(r);destroy(cap);
}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_sui_domain() {tamper(2)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_destination() {tamper(6)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_registry() {tamper(10)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_collection() {tamper(42)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_route() {tamper(106)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_adapter() {tamper(138)}
#[test, expected_failure(abort_code = 5, location = custody)] fun substituted_artwork() {tamper(170)}
#[test, expected_failure(abort_code = 5, location = custody)] fun substituted_image_uri() {tamper(202)}
#[test, expected_failure(abort_code = 5, location = custody)] fun stale_generation() {tamper(234)}
#[test, expected_failure(abort_code = 5, location = custody)] fun wrong_direction() {tamper(1)}
#[test, expected_failure(abort_code = 5, location = custody)]
fun wrong_authenticated_sender() {
 let (mut r,cap,id) = fixture(&mut tx_context::dummy());let bytes=returning(&r,id);
 custody::receive_message<NFT>(&mut r,30102,@0x23,&bytes);destroy(r);destroy(cap);
}
#[test, expected_failure(abort_code = 5, location = custody)]
fun wrong_authenticated_source() {
 let (mut r,cap,id) = fixture(&mut tx_context::dummy());let bytes=returning(&r,id);
 custody::receive_message<NFT>(&mut r,30103,@0x22,&bytes);destroy(r);destroy(cap);
}
#[test, expected_failure(abort_code = 4, location = custody)]
fun cannot_acknowledge_held_nft() {
 let (r,cap,id)=fixture(&mut tx_context::dummy());custody::outbound(&r,id,3);destroy(r);destroy(cap);
}
#[test, expected_failure(abort_code = 7, location = custody)]
fun zero_image_commitment_is_rejected() {
 let ctx=&mut tx_context::dummy();let (mut r,cap)=custody::new<NFT>(ctx);
 custody::admit(&mut r,&cap,object::id_from_address(@0x1),@0x11,30102,@0x22,@0x44.to_bytes(),@0x0);destroy(r);destroy(cap);
}
#[test, expected_failure(abort_code = 7, location = custody)]
fun zero_media_commitment_is_rejected() {
 let ctx=&mut tx_context::dummy();let (mut r,cap)=custody::new<NFT>(ctx);
 custody::admit(&mut r,&cap,object::id_from_address(@0x1),@0x11,30102,@0x22,@0x0.to_bytes(),@0x55);destroy(r);destroy(cap);
}
