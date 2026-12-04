// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from '@openzeppelin/contracts/token/ERC20/ERC20.sol';
import {PurchasableIndividualAdapter} from './PurchasableIndividualAdapter.sol';
/// TEST ONLY. Failure modes intentionally violate normal ERC20 behavior.
contract SaleTokenFixture is ERC20 {
    uint public mode;
    address public callback;
    bytes public callData;
    bool public callbackSucceeded;
    constructor() ERC20('Fixture','FIX') {}
    function mint(address to,uint amount) external {_mint(to,amount);}
    function setMode(uint m) external {mode=m;}
    function setCallback(address to,bytes calldata data) external {callback=to;callData=data;}
    function transferFrom(address from,address to,uint amount) public override returns(bool){
        if(mode==1)return false;
        require(mode!=2,'token failure');
        if(callback!=address(0))(callbackSucceeded,)=callback.call(callData);
        super.transferFrom(from,to,amount);
        if(mode==3)_burn(to,1);
        if(mode==4)assembly {return(0,0)}
        return true;
    }
}
contract SaleReceiverFixture {
    uint public mode;
    PurchasableIndividualAdapter public sale;
    bytes32 public original;
    uint64 public generation;
    bool public reentered;
    function buy(PurchasableIndividualAdapter s,bytes32 n,uint64 g,uint m) external {
        mode=m;sale=s;original=n;generation=g;
        s.paymentToken().approve(address(s),s.price());s.purchase(n,g,type(uint).max);
    }
    function onERC721Received(address,address,uint token,bytes calldata) external returns(bytes4){
        if(mode==1)revert('reject NFT');
        if(mode==2)sale.pass().requestReturn(token,bytes32(uint(1)));
        (reentered,)=address(sale).call(abi.encodeCall(sale.purchase,(original,generation,type(uint).max)));
        return this.onERC721Received.selector;
    }
}
