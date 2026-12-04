// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IndividualAdapter} from './IndividualAdapter.sol';
import {IndividualPass} from './IndividualPass.sol';
import {IERC20} from '@openzeppelin/contracts/token/ERC20/IERC20.sol';
import {SafeERC20} from '@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol';
/// Undeployed public-sale proposal. Deployment must pin reviewed USDT and treasury.
contract PurchasableIndividualAdapter is IndividualAdapter {
    using SafeERC20 for IERC20;
    struct SaleTerms { address token; address treasury; uint256 price; }
    IERC20 public immutable paymentToken;
    address public immutable treasury;
    uint256 public immutable price;
    bool public purchasesPaused = true;
    event PurchasesPaused(bool paused);
    event Purchased(bytes32 indexed original,uint64 indexed generation,address indexed buyer,uint256 tokenId,uint256 amount);
    constructor(address ep,uint32 source,uint32 destination,uint256 chain,bytes32 sourcePeer,bytes32 registryId,bytes32 typeHash,bytes32 packageId,SaleTerms memory terms)
        IndividualAdapter(ep,source,destination,chain,sourcePeer,registryId,typeHash,packageId) {
        if(terms.token.code.length==0||terms.treasury==address(0)||terms.treasury==address(this)||terms.treasury==terms.token||terms.price==0)revert Invalid();
        paymentToken=IERC20(terms.token);treasury=terms.treasury;price=terms.price;
    }
    function setPurchasesPaused(bool value) external {
        if(msg.sender!=binder)revert Invalid();
        purchasesPaused=value;emit PurchasesPaused(value);
    }
    /// Exact original/generation, no random substitution, gifting, admin mint or native fee.
    /// A failed payment, unsafe receiver or lost race reverts payment and mint together.
    function purchase(bytes32 original,uint64 generation,uint256 deadline) external nonReentrant returns(uint256 token) {
        if(purchasesPaused||block.timestamp>deadline||msg.sender==treasury||address(pass)==address(0)||block.chainid!=destinationChain)revert Invalid();
        IndividualPass.Original memory o=pass.allocation(original);
        if(pass.paused()||o.phase!=IndividualPass.Phase.Ready||o.generation!=generation)revert Invalid();
        uint256 payerBefore=paymentToken.balanceOf(msg.sender);
        uint256 treasuryBefore=paymentToken.balanceOf(treasury);
        paymentToken.safeTransferFrom(msg.sender,treasury,price);
        if(payerBefore<paymentToken.balanceOf(msg.sender)||payerBefore-paymentToken.balanceOf(msg.sender)!=price||paymentToken.balanceOf(treasury)<treasuryBefore||paymentToken.balanceOf(treasury)-treasuryBefore!=price)revert Invalid();
        pass.activate(original,generation,msg.sender);
        token=pass.tokenId(original,generation);
        // Receiver callbacks cannot leave this purchase already transferred or redeemed.
        if(pass.ownerOf(token)!=msg.sender||pass.allocation(original).phase!=IndividualPass.Phase.Active)revert Invalid();
        emit Purchased(original,generation,msg.sender,token,price);
    }
}
