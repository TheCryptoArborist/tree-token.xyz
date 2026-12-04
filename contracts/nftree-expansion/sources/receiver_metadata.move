/// Fixed LayerZero PTB metadata for the original collection receiver.
/// BCS layout matches MoveCall[] v1; enum order is part of the wire format.
module nftree_expansion::receiver_metadata;
use std::{bcs,string::{Self,String}};
use oapp::{oapp_info_v1,ptb_builder_helper};
public enum Argument has copy,drop,store {
 ID(vector<u8>), Object(address), Pure(vector<u8>), NestedResult{call_index:u16,result_index:u16},
}
public struct Function has copy,drop,store {package:address,module_name:String,name:String}
public struct MoveCall has copy,drop,store {
 function:Function,arguments:vector<Argument>,type_arguments:vector<String>,is_builder_call:bool,result_ids:vector<vector<u8>>,
}
const NFT_TYPE: vector<u8> = b"0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT";
public(package) fun encode(package:address,bridge:address,registry:address,oapp:address):vector<u8> {
 let call=MoveCall{function:Function{package,module_name:string::utf8(b"transport"),name:string::utf8(b"receive")},
 arguments:vector[Argument::Object(bridge),Argument::Object(registry),Argument::Object(oapp),Argument::ID(ptb_builder_helper::lz_receive_call_id().to_bytes())],
 type_arguments:vector[string::utf8(NFT_TYPE)],is_builder_call:false,result_ids:vector[]};
 let mut receive=x"0001";receive.append(bcs::to_bytes(&vector[call]));
 oapp_info_v1::create(oapp,vector[],receive,vector[]).encode()
}
