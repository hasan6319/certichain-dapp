"use client";

import { useAccount, useReadContract } from "wagmi";
import { supportedChains } from "./wagmi";
import { ADMIN_ROLE, DEFAULT_CHAIN_ID, getDeployment, registryAbi } from "./contract";

/** Resolves which chain/contract the UI talks to and what the connected wallet can do. */
export function useRegistry() {
  const { address: account, chainId: walletChainId, isConnected } = useAccount();

  const walletDeployment = getDeployment(walletChainId);
  const chainId = (isConnected && walletDeployment ? walletChainId! : DEFAULT_CHAIN_ID) as SupportedChainId;
  const deployment = getDeployment(chainId);
  const wrongNetwork = isConnected && !walletDeployment;

  const enabled = !!deployment && !!account && !wrongNetwork;

  const { data: isIssuer, refetch: refetchIssuer } = useReadContract({
    address: deployment?.address,
    abi: registryAbi,
    functionName: "isIssuer",
    args: account ? [account] : undefined,
    chainId,
    query: { enabled },
  });

  const { data: isAdmin } = useReadContract({
    address: deployment?.address,
    abi: registryAbi,
    functionName: "hasRole",
    args: account ? [ADMIN_ROLE, account] : undefined,
    chainId,
    query: { enabled },
  });

  return {
    account,
    isConnected,
    chainId,
    walletChainId,
    deployment,
    address: deployment?.address,
    wrongNetwork,
    isIssuer: Boolean(isIssuer),
    isAdmin: Boolean(isAdmin),
    refetchIssuer,
  };
}

export type SupportedChainId = (typeof supportedChains)[number]["id"];
