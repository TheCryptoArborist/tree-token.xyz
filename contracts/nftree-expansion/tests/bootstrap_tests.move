#[test_only]
module nftree_expansion::bootstrap_tests;
use nftree_expansion::{bootstrap::{Self,SetupCap},custody::{Self,Registry,AdminCap},transport::{Self,Bridge}};
use oapp::oapp::OApp;
use endpoint_v2::{endpoint_v2::{Self,EndpointV2,AdminCap as EAdmin},messaging_channel::MessagingChannel};
use sui::test_scenario::{Self,Scenario};
use utils::bytes32;
use std::{unit_test::{destroy,assert_eq},hash};
const DEV: address = @0x485953e2eadf4aa02af950cf8e914fbd2b67523385e73c36118341459d8d45c4;
fun setup():Scenario {
 let mut s=test_scenario::begin(DEV);endpoint_v2::init_for_test(s.ctx());bootstrap::init_for_testing(s.ctx());
 s.next_tx(DEV);let mut e=s.take_shared<EndpointV2>();let a=s.take_from_sender<EAdmin>();e.init_eid(&a,30378);s.return_to_sender(a);test_scenario::return_shared(e);s.next_tx(DEV);s
}
#[test]
fun creates_one_empty_paused_registry_and_owned_caps(){
 let mut s=setup();let r=s.take_shared<Registry>();let b=s.take_shared<Bridge>();let cap=s.take_from_sender<SetupCap>();
 assert!(custody::paused(&r));assert_eq!(custody::admitted_count(&r),0);assert_eq!(transport::registry_id(&b),object::id(&r));
 let expected=hash::sha2_256(b"f6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT");
 assert_eq!(custody::collection_hash(&r).to_bytes(),expected);
 let (registered,bound)=bootstrap::state(&cap);assert!(!registered&&!bound);
 let admin=s.take_from_sender<AdminCap>();s.return_to_sender(admin);s.return_to_sender(cap);test_scenario::return_shared(r);test_scenario::return_shared(b);
 s.next_tx(@0xBAD);assert!(!s.has_most_recent_for_sender<SetupCap>());assert!(!s.has_most_recent_for_sender<AdminCap>());s.end();
}
fun registration(s:&mut Scenario){
 let b=s.take_shared<Bridge>();let mut cap=s.take_from_sender<SetupCap>();let mut e=s.take_shared<EndpointV2>();
 bootstrap::register(&b,&mut cap,&mut e,s.ctx());s.return_to_sender(cap);test_scenario::return_shared(b);test_scenario::return_shared(e);s.next_tx(DEV);
}
#[test]
fun registration_and_binding_do_not_admit_or_unpause(){
 let mut s=setup();registration(&mut s);
 let b=s.take_shared<Bridge>();let mut cap=s.take_from_sender<SetupCap>();let e=s.take_shared<EndpointV2>();let mut o=s.take_shared<OApp>();let mut ch=s.take_shared<MessagingChannel>();
 bootstrap::bind(&b,&mut cap,&mut o,&e,&mut ch,bytes32::from_address(@0xB),s.ctx());
 let (registered,bound)=bootstrap::state(&cap);assert!(registered&&bound);assert_eq!(o.get_peer(30102),bytes32::from_address(@0xB));
 let r=s.take_shared<Registry>();assert!(custody::paused(&r));assert_eq!(custody::admitted_count(&r),0);
 s.return_to_sender(cap);test_scenario::return_shared(r);test_scenario::return_shared(b);test_scenario::return_shared(e);test_scenario::return_shared(o);test_scenario::return_shared(ch);s.end();
}
#[test,expected_failure(abort_code=300,location=bootstrap)]
fun wrong_publisher(){let mut s=test_scenario::begin(@0xBAD);bootstrap::init_for_testing(s.ctx());s.end();}
#[test,expected_failure(abort_code=302,location=bootstrap)]
fun duplicate_registration(){let mut s=setup();registration(&mut s);registration(&mut s);s.end();}
fun bind_bad(mode:u8){
 let mut s=setup();registration(&mut s);
 let b=s.take_shared<Bridge>();let mut cap=s.take_from_sender<SetupCap>();let e=s.take_shared<EndpointV2>();let mut o=s.take_shared<OApp>();let mut ch=s.take_shared<MessagingChannel>();
 let peer=if(mode==0)bytes32::zero_bytes32() else if(mode==1)bytes32::from_bytes(vector::tabulate!(32,|_|1u8)) else bytes32::from_address(@0xB);
 bootstrap::bind(&b,&mut cap,&mut o,&e,&mut ch,peer,s.ctx());
 bootstrap::bind(&b,&mut cap,&mut o,&e,&mut ch,bytes32::from_address(@0xC),s.ctx());abort 999
}
#[test,expected_failure(abort_code=303,location=bootstrap)] fun zero_peer(){bind_bad(0)}
#[test,expected_failure(abort_code=303,location=bootstrap)] fun noncanonical_bnb_peer(){bind_bad(1)}
#[test,expected_failure(abort_code=302,location=bootstrap)] fun peer_cannot_be_rebound(){bind_bad(2)}
#[test,expected_failure(abort_code=301,location=bootstrap)]
fun mismatched_bridge(){
 let mut s=setup();let mut cap=s.take_from_sender<SetupCap>();let mut e=s.take_shared<EndpointV2>();let r=s.take_shared<Registry>();let o=s.take_shared<OApp>();
 let callcap=call::call_cap::new_package_cap_for_test(s.ctx());let b=transport::new(&r,callcap,&o,s.ctx());
 bootstrap::register(&b,&mut cap,&mut e,s.ctx());destroy(b);abort 999
}
