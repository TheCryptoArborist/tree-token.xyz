// Bundle with vendor/arcade-monthly's existing pinned Sui 2.26.1 dependency.
// No auto-connect, auto-sign or automatic payment retry.
import { getWallets } from "@wallet-standard/app";
import { Transaction } from "@mysten/sui/transactions";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { TERMS } from "../arcade-events/core.mjs";
import { RECIPIENT } from "./domain.mjs";
export function buildEntryTransaction(intent, identity, now = Date.now()) {
  if (
    intent.wallet !== identity.wallet ||
    intent.eventId !== "canopy-crown-89-2026-12" ||
    intent.memo !== `TREE:CANOPY-CROWN:v3:${intent.eventId}:${intent.id}` ||
    !Number.isFinite(Date.parse(intent.expiresAt)) ||
    Date.parse(intent.expiresAt) <= now
  )
    throw Error("Checkout expired or wallet changed. Refresh before payment.");
  const tx = new Transaction();
  tx.setSender(identity.wallet);
  const coin = tx.coin({ type: TERMS.coinType, balance: 5000000n });
  tx.transferObjects([coin], tx.pure.address(RECIPIENT));
  tx.moveCall({
    target: "0x1::string::utf8",
    arguments: [
      tx.pure.vector("u8", Array.from(new TextEncoder().encode(intent.memo))),
    ],
  });
  return tx;
}
export async function approveEntryPayment(intent, identity) {
  const matches = getWallets()
    .get()
    .filter((w) => w.name === identity.walletId);
  if (matches.length !== 1) throw Error("Reconnect the same Sui wallet.");
  const wallet = matches[0],
    account = wallet.accounts.find(
      (a) =>
        a.address.toLowerCase() === identity.wallet &&
        a.chains.includes("sui:mainnet"),
    );
  if (!account) throw Error("Wallet account changed.");
  const feature = wallet.features["sui:signAndExecuteTransaction"];
  if (!feature?.signAndExecuteTransaction)
    throw Error("Wallet does not support this transaction path.");
  const tx = buildEntryTransaction(intent, identity),
    client = new SuiGrpcClient({
      network: "mainnet",
      baseUrl: "https://fullnode.mainnet.sui.io:443",
    });
  const result = await feature.signAndExecuteTransaction({
    transaction: {
      toJSON: () => tx.toJSON({ client }),
      serialize: () => tx.serialize(),
    },
    account,
    chain: "sui:mainnet",
    options: { showEffects: true },
  });
  if (
    typeof result?.digest !== "string" ||
    !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(result.digest)
  )
    throw Error(
      "No digest returned. Check wallet history before attempting another payment.",
    );
  // The caller MUST reconcile this digest on the server. It is not an entry receipt.
  return result.digest;
}
