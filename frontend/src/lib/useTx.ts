"use client";

import { useEffect } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { friendlyError } from "./utils";

/** writeContract + wait for receipt, with one combined status for the UI. */
export function useTx(onConfirmed?: () => void) {
  const write = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: write.data });

  const ok = receipt.isSuccess && receipt.data?.status === "success";
  const reverted = receipt.isSuccess && receipt.data?.status === "reverted";

  useEffect(() => {
    if (ok) onConfirmed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);

  const status: "idle" | "signing" | "pending" | "success" | "error" = write.isPending
    ? "signing"
    : write.data && receipt.isLoading
      ? "pending"
      : ok
        ? "success"
        : write.error || receipt.error || reverted
          ? "error"
          : "idle";

  return {
    writeContract: write.writeContract,
    reset: write.reset,
    hash: write.data,
    status,
    busy: status === "signing" || status === "pending",
    error: reverted
      ? "The transaction was mined but reverted."
      : write.error || receipt.error
        ? friendlyError(write.error || receipt.error)
        : undefined,
  };
}
