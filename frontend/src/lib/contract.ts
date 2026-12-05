import abiJson from "@/contracts/CredentialRegistry.abi.json";
import deploymentsJson from "@/contracts/deployments.json";
import type { Abi, Address } from "viem";

export const registryAbi = abiJson as Abi;

type Deployment = { network: string; address: Address; deployBlock: number; deployedAt: string };
const deployments = deploymentsJson as Record<string, Deployment>;

export function getDeployment(chainId: number | undefined): Deployment | undefined {
  if (!chainId) return undefined;
  return deployments[String(chainId)];
}

export const deployedChainIds = Object.keys(deployments).map(Number);

export const DEFAULT_CHAIN_ID = Number(process.env.NEXT_PUBLIC_DEFAULT_CHAIN_ID || 11155111) as 11155111 | 31337;

export enum CredStatus {
  NotFound = 0,
  Valid = 1,
  Revoked = 2,
}

export type VerifyResult = readonly [
  status: number,
  issuer: Address,
  issuerDisplayName: string,
  issuerActive: boolean,
  recipient: Address,
  issuedAt: bigint,
  revokedAt: bigint,
  metadataURI: string,
];

export const ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000" as const;
