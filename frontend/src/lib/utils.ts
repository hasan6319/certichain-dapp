import { BaseError, ContractFunctionRevertedError, keccak256, type Hex } from "viem";
import { hardhat, sepolia } from "wagmi/chains";

/** keccak256 of the raw file bytes — must match what issuers registered on-chain. */
export async function hashFile(file: File): Promise<Hex> {
  const buf = new Uint8Array(await file.arrayBuffer());
  return keccak256(buf);
}

export const isBytes32 = (s: string): s is Hex => /^0x[0-9a-fA-F]{64}$/.test(s.trim());

export const short = (s?: string, n = 6) => (s ? `${s.slice(0, n)}…${s.slice(-4)}` : "");

export function formatTs(ts: bigint | number) {
  const n = Number(ts);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function explorerUrl(chainId: number | undefined, kind: "tx" | "address", value: string) {
  if (chainId === sepolia.id) return `https://sepolia.etherscan.io/${kind}/${value}`;
  return undefined;
}

export function chainName(chainId?: number) {
  if (chainId === sepolia.id) return "Sepolia";
  if (chainId === hardhat.id) return "Hardhat (local)";
  return chainId ? `Chain ${chainId}` : "—";
}

export function ipfsToHttp(uri: string) {
  if (!uri) return "";
  if (uri.startsWith("ipfs://")) return `https://ipfs.io/ipfs/${uri.slice(7)}`;
  return uri;
}

const ERROR_TEXT: Record<string, string> = {
  AlreadyIssued: "This exact document has already been registered.",
  NotIssued: "No credential exists for this document.",
  AlreadyRevoked: "This credential is already revoked.",
  NotAuthorizedToRevoke: "Only the original issuer or an admin can revoke this credential.",
  AccessControlUnauthorizedAccount: "Your wallet does not have permission for this action.",
  ZeroAddress: "Please enter a valid, non-zero address.",
  ZeroHash: "Invalid document hash.",
  EmptyName: "Issuer name cannot be empty.",
  BatchLengthMismatch: "Batch lists must be the same length.",
  BatchTooLarge: "Batch must contain between 1 and 50 credentials.",
};

/** Turns wallet / contract errors into a sentence a user can act on. */
export function friendlyError(err: unknown): string {
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName;
      if (name && ERROR_TEXT[name]) return ERROR_TEXT[name];
      if (name) return `Contract rejected the transaction: ${name}`;
    }
    if (/User (rejected|denied)/i.test(err.message)) return "You rejected the request in your wallet.";
    if (/insufficient funds/i.test(err.message)) return "Not enough ETH for gas. Get Sepolia ETH from a faucet.";
    return err.shortMessage;
  }
  return err instanceof Error ? err.message : String(err);
}
