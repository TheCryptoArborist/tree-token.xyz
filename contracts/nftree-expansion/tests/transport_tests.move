#[test_only]
module nftree_expansion::transport_tests;
use nftree_expansion::{transport::{Self, Bridge},custody::{Self,Registry,AdminCap},wire};
use oapp::oapp::{Self,OApp,AdminCap as OAdmin};
use endpoint_v2::{endpoint_v2::{Self,EndpointV2,AdminCap as EAdmin},messaging_channel::MessagingChannel,lz_receive,endpoint_send,message_lib_type,message_lib_send,messaging_fee};
use call::{call,call_cap};
use endpoint_v2::{endpoint_send::SendParam,messaging_receipt::MessagingReceipt};
use utils::{bytes32,package};
use sui::{test_scenario::{Self,Scenario},coin,sui::SUI};
use std::unit_test::{destroy,assert_eq};
public struct NFT has key,store {id:UID}
fun setup(): (Scenario,ID) {
 let mut s=test_scenario::begin(@0xA);endpoint_v2::init_for_test(s.ctx());s.next_tx(@0xA);
 let (mut r,admin)=custody::new<NFT>(s.ctx());let nft=NFT{id:object::new(s.ctx())};let id=object::id(&nft);
 custody::admit(&mut r,&admin,id,@0x11,30102,@0xB,@0x44.to_bytes(),@0x55);custody::set_paused(&mut r,&admin,false);
 let cap=call_cap::new_package_cap_for_test(s.ctx());let oa=oapp::create_admin_cap_for_test(s.ctx());let o=oapp::create_oapp_for_test(&cap,&oa,s.ctx());
 let b=transport::new(&r,cap,&o,s.ctx());transport::share_for_testing(b);custody::share_for_testing(r,admin,s.ctx());
 oapp::share_oapp_for_test(o);transfer::public_transfer(oa,@0xA);transfer::public_transfer(nft,@0xA);
 s.next_tx(@0xA);let mut e=s.take_shared<EndpointV2>();let ea=s.take_from_sender<EAdmin>();let b=s.take_shared<Bridge>();
 e.init_eid(&ea,30378);e.register_library(&ea,@0xF00,message_lib_type::send());e.set_default_send_library(&ea,30102,@0xF00);
 transport::register_for_testing(&b,&mut e,s.ctx());s.return_to_sender(ea);test_scenario::return_shared(b);test_scenario::return_shared(e);
 s.next_tx(@0xA);let e=s.take_shared<EndpointV2>();let mut ch=s.take_shared<MessagingChannel>();let mut o=s.take_shared<OApp>();let oa=s.take_from_sender<OAdmin>();
 o.set_peer(&oa,&e,&mut ch,30102,bytes32::from_address(@0xB),s.ctx());
 s.return_to_sender(oa);test_scenario::return_shared(e);test_scenario::return_shared(ch);test_scenario::return_shared(o);s.next_tx(@0xA);(s,id)
}
fun finish(b:&Bridge,r:&mut Registry,o:&mut OApp,c:call::Call<SendParam,MessagingReceipt>,pending:transport::Pending,s:&mut Scenario) {
 let e=s.take_shared<EndpointV2>();let mut ch=s.take_shared<MessagingChannel>();let lib=call_cap::new_package_cap_with_address_for_test(s.ctx(),@0xF00);
 let mut c=c;let mut child=e.send(&mut ch,&mut c,s.ctx());child.complete(&lib,message_lib_send::create_result(vector[],messaging_fee::create(1,0)));
 let (fee,zro)=e.confirm_send(&lib,&mut ch,&mut c,child,s.ctx());destroy(fee);destroy(zro);destroy(lib);
 let (param,receipt)=transport::confirm_send(b,r,o,c,pending);destroy(param);assert!(receipt.nonce()>0);
 test_scenario::return_shared(e);test_scenario::return_shared(ch);
}
fun incoming(r:&Registry,id:ID):vector<u8>{
 let m=wire::decode(&custody::outbound(r,id,1));wire::encode(&wire::new(2,30378,30102,wire::registry(&m),wire::collection(&m),wire::original(&m),wire::route(&m),wire::peer(&m),wire::media_hash(&m),wire::image_hash(&m),1,@0x66,@0xA))
}
fun deliver(b:&mut Bridge,r:&mut Registry,o:&OApp,bytes:vector<u8>,caller:address,sender:address,guid:address,nonce:u64,s:&mut Scenario){
 let cap=call_cap::new_package_cap_with_address_for_test(s.ctx(),caller);
 let p=lz_receive::create_param_for_test(30102,bytes32::from_address(sender),nonce,bytes32::from_address(guid),bytes,@0xA,vector[],option::none());
 let c=call::create(&cap,o.oapp_cap_id(),true,p,s.ctx());destroy(cap);transport::receive<NFT>(b,r,o,c);
}
fun endpoint():address{package::original_package_of_type<EndpointV2>()}
#[test]
fun atomic_deposit_real_endpoint_confirmation_and_return_retries(){
 let (mut s,id)=setup();let mut b=s.take_shared<Bridge>();let mut r=s.take_shared<Registry>();let mut o=s.take_shared<OApp>();let nft=s.take_from_sender<NFT>();
 let (c,pending)=transport::deposit_and_send(&b,&mut r,&mut o,nft,coin::mint_for_testing<SUI>(10,s.ctx()),s.ctx());
 let payload=*endpoint_send::message(call::param(&c));assert_eq!(wire::original(&wire::decode(&payload)),id.to_address());
 finish(&b,&mut r,&mut o,c,pending,&mut s);
 let bytes=incoming(&r,id);deliver(&mut b,&mut r,&o,bytes,endpoint(),@0xB,@0x88,1,&mut s);deliver(&mut b,&mut r,&o,bytes,endpoint(),@0xB,@0x88,1,&mut s);
 s.next_tx(@0xA);
 let (c,pending)=transport::send(&b,&r,&mut o,id,3,coin::mint_for_testing<SUI>(10,s.ctx()),s.ctx());finish(&b,&mut r,&mut o,c,pending,&mut s);
 let mut done=custody::outbound(&r,id,3);*vector::borrow_mut(&mut done,1)=4;
 deliver(&mut b,&mut r,&o,done,endpoint(),@0xB,@0x89,2,&mut s);
 let (_,phase,held)=custody::state(&r,id);assert_eq!(phase,3);assert!(!held);
 test_scenario::return_shared(b);test_scenario::return_shared(r);test_scenario::return_shared(o);
 s.next_tx(@0xA);let nft=s.take_from_sender<NFT>();assert_eq!(object::id(&nft),id);s.return_to_sender(nft);s.end();
}
fun bad_delivery(mode:u8){
 let (mut s,id)=setup();let mut b=s.take_shared<Bridge>();let mut r=s.take_shared<Registry>();let mut o=s.take_shared<OApp>();let nft=s.take_from_sender<NFT>();
 let (c,p)=transport::deposit_and_send(&b,&mut r,&mut o,nft,coin::mint_for_testing<SUI>(10,s.ctx()),s.ctx());finish(&b,&mut r,&mut o,c,p,&mut s);
 let bytes=incoming(&r,id);
 if(mode==4){deliver(&mut b,&mut r,&o,bytes,endpoint(),@0xB,@0x88,1,&mut s);};
 let mut bad=bytes;if(mode==4){*vector::borrow_mut(&mut bad,273)=0x67;};
 deliver(&mut b,&mut r,&o,bad,if(mode==0)@0xDEAD else endpoint(),if(mode==1)@0xC else @0xB,if(mode==2)@0x0 else @0x88,if(mode==3)0 else 1,&mut s);
 abort 999
}
#[test,expected_failure(abort_code=201,location=transport)] fun zero_guid(){bad_delivery(2)}
#[test,expected_failure(abort_code=201,location=transport)] fun zero_nonce(){bad_delivery(3)}
#[test,expected_failure(abort_code=202,location=transport)] fun conflicting_guid(){bad_delivery(4)}
#[test,expected_failure(abort_code=5,location=oapp)] fun forged_endpoint(){bad_delivery(0)}
#[test,expected_failure(abort_code=6,location=oapp)] fun wrong_peer(){bad_delivery(1)}
#[test,expected_failure(abort_code=203,location=transport)]
fun zero_budget_rejects_deposit_send(){
 let (mut s,_)=setup();let b=s.take_shared<Bridge>();let mut r=s.take_shared<Registry>();let mut o=s.take_shared<OApp>();let nft=s.take_from_sender<NFT>();
 let (c,p)=transport::deposit_and_send(&b,&mut r,&mut o,nft,coin::zero<SUI>(s.ctx()),s.ctx());destroy(c);destroy(p);abort 999
}

#[test,expected_failure(abort_code=2,location=call)]
fun incomplete_endpoint_call_cannot_confirm_deposit(){
 let (mut s,_)=setup();let b=s.take_shared<Bridge>();let mut r=s.take_shared<Registry>();let mut o=s.take_shared<OApp>();let nft=s.take_from_sender<NFT>();
 let (c,p)=transport::deposit_and_send(&b,&mut r,&mut o,nft,coin::mint_for_testing<SUI>(10,s.ctx()),s.ctx());
 let (param,receipt)=transport::confirm_send(&b,&mut r,&mut o,c,p);destroy(param);destroy(receipt);abort 999
}
