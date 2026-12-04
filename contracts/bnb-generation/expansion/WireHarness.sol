// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ExpansionWire} from './ExpansionWire.sol';
/// Test only. No endpoint authority or custody access.
contract WireHarness {
    function encode(ExpansionWire.Message memory m) external pure returns(bytes memory){return ExpansionWire.encode(m);}
    function decode(bytes calldata b) external pure returns(ExpansionWire.Message memory){return ExpansionWire.decode(b);}
}
