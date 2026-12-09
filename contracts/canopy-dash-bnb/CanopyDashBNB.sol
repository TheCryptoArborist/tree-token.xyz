// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IERC1271} from "@openzeppelin/contracts/interfaces/IERC1271.sol";

/// @notice One native BNB prize per UTC day. The operator attests the off-chain game result.
contract CanopyDashBNB is Ownable2Step, EIP712 {
    enum State { Missing, Funded, Awarded, Linked, Paid, Refunded }
    struct Round {
        uint256 amount;
        bytes32 suiWinner;
        address payable recipient;
        address payable funder;
        State state;
    }

    mapping(uint32 utcDay => Round) public rounds;
    bytes32 private constant RECIPIENT_TYPEHASH = keccak256(
        "PrizeRecipient(uint32 utcDay,bytes32 suiWinner,address recipient,uint256 amountWei)"
    );

    error OperatorRequired();
    error WrongChain();
    error WrongDay();
    error WrongState();
    error InvalidPrize();
    error InvalidRecipient();
    error PaymentFailed();

    event Funded(uint32 indexed utcDay, address indexed funder, uint256 amount);
    event Awarded(uint32 indexed utcDay, bytes32 indexed suiWinner);
    event Linked(uint32 indexed utcDay, bytes32 indexed suiWinner, address indexed recipient);
    event Paid(uint32 indexed utcDay, address indexed recipient, uint256 amount);
    event Refunded(uint32 indexed utcDay, address indexed funder, uint256 amount);

    constructor(address operator) Ownable(operator) EIP712("Canopy Dash BNB Prize", "1") {
        if (block.chainid != 56 && block.chainid != 97) revert WrongChain();
    }

    // Two-step operator transfers remain available while prizes are outstanding.
    function renounceOwnership() public pure override {
        revert OperatorRequired();
    }

    function fund(uint32 utcDay) external payable onlyOwner {
        if (utcDay <= block.timestamp / 1 days) revert WrongDay();
        if (msg.value == 0) revert InvalidPrize();
        if (rounds[utcDay].state != State.Missing) revert WrongState();
        rounds[utcDay] = Round(msg.value, bytes32(0), payable(address(0)), payable(msg.sender), State.Funded);
        emit Funded(utcDay, msg.sender, msg.value);
    }

    function recordWinner(uint32 utcDay, bytes32 suiWinner) external onlyOwner {
        Round storage round = rounds[utcDay];
        if (utcDay >= block.timestamp / 1 days) revert WrongDay();
        if (round.state != State.Funded) revert WrongState();
        if (suiWinner == bytes32(0)) revert InvalidRecipient();
        round.state = State.Awarded;
        round.suiWinner = suiWinner;
        emit Awarded(utcDay, suiWinner);
    }

    /// @dev The operator also checks the winning Sui wallet's authenticated choice of recipient.
    function linkRecipient(uint32 utcDay, address payable recipient, bytes calldata approval) external onlyOwner {
        Round storage round = rounds[utcDay];
        if (round.state != State.Awarded) revert WrongState();
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            RECIPIENT_TYPEHASH, utcDay, round.suiWinner, recipient, round.amount
        )));
        if (recipient.code.length == 0) {
            (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(digest, approval);
            if (err != ECDSA.RecoverError.NoError || signer != recipient) revert InvalidRecipient();
        } else if (IERC1271(recipient).isValidSignature(digest, approval) != IERC1271.isValidSignature.selector) {
            revert InvalidRecipient();
        }
        round.recipient = recipient;
        round.state = State.Linked;
        emit Linked(utcDay, round.suiWinner, recipient);
    }

    /// @notice Anyone can cover gas. The linked recipient always receives the full prize.
    function claim(uint32 utcDay) external {
        Round storage round = rounds[utcDay];
        if (round.state != State.Linked) revert WrongState();
        round.state = State.Paid;
        (bool ok,) = round.recipient.call{value: round.amount}("");
        if (!ok) revert PaymentFailed();
        emit Paid(utcDay, round.recipient, round.amount);
    }

    /// @notice Cancel before opening, or return a closed round with no qualifying winner.
    function refund(uint32 utcDay) external onlyOwner {
        Round storage round = rounds[utcDay];
        if (utcDay == block.timestamp / 1 days) revert WrongDay();
        if (round.state != State.Funded) revert WrongState();
        round.state = State.Refunded;
        (bool ok,) = round.funder.call{value: round.amount}("");
        if (!ok) revert PaymentFailed();
        emit Refunded(utcDay, round.funder, round.amount);
    }
}
