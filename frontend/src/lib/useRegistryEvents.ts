"use client";

import { useCallback, useEffect, useState } from "react";
import { parseEventLogs, type Address, type Hex } from "viem";
import { usePublicClient, useWatchContractEvent } from "wagmi";
import { registryAbi } from "./contract";
import { useRegistry } from "./useRegistry";

export type RegistryEvent = {
  name: "CredentialIssued" | "CredentialRevoked" | "IssuerAdded" | "IssuerRemoved";
  args: Record<string, unknown>;
  blockNumber: bigint;
  txHash: Hex;
  logIndex: number;
  timestamp?: number;
};

const CHUNK = 9_000n; // most public RPCs cap eth_getLogs at ~10k blocks

/**
 * Indexes registry events straight from the chain (no backend):
 * a chunked historical scan from the deployment block, then live updates via a watcher.
 */
export function useRegistryEvents() {
  const { address, chainId, deployment } = useRegistry();
  const client = usePublicClient({ chainId });
  const [events, setEvents] = useState<RegistryEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const toEvents = useCallback(
    (logs: Parameters<typeof parseEventLogs>[0]["logs"]) =>
      parseEventLogs({ abi: registryAbi, logs })
        .filter((l) =>
          ["CredentialIssued", "CredentialRevoked", "IssuerAdded", "IssuerRemoved"].includes(l.eventName)
        )
        .map(
          (l) =>
            ({
              name: l.eventName,
              args: l.args as Record<string, unknown>,
              blockNumber: l.blockNumber!,
              txHash: l.transactionHash!,
              logIndex: l.logIndex!,
            }) as RegistryEvent
        ),
    []
  );

  const merge = useCallback((incoming: RegistryEvent[]) => {
    setEvents((prev) => {
      const seen = new Map(prev.map((e) => [`${e.txHash}-${e.logIndex}`, e]));
      for (const e of incoming) seen.set(`${e.txHash}-${e.logIndex}`, e);
      return [...seen.values()].sort((a, b) =>
        a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : Number(b.blockNumber - a.blockNumber)
      );
    });
  }, []);

  const load = useCallback(async () => {
    if (!client || !address || !deployment) return;
    setLoading(true);
    setError(undefined);
    setEvents([]);
    try {
      const latest = await client.getBlockNumber();
      for (let from = BigInt(deployment.deployBlock); from <= latest; from += CHUNK) {
        const to = from + CHUNK - 1n > latest ? latest : from + CHUNK - 1n;
        const logs = await client.getLogs({ address, fromBlock: from, toBlock: to });
        if (logs.length) merge(toEvents(logs));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message.split("\n")[0] : String(e));
    } finally {
      setLoading(false);
    }
  }, [client, address, deployment, merge, toEvents]);

  useEffect(() => {
    load();
  }, [load]);

  useWatchContractEvent({
    address,
    abi: registryAbi,
    chainId,
    enabled: !!address,
    onLogs: (logs) => merge(toEvents(logs as never)),
  });

  // Fetch block timestamps lazily (one call per distinct block, cached in state).
  useEffect(() => {
    if (!client) return;
    const missing = [...new Set(events.filter((e) => e.timestamp === undefined).map((e) => e.blockNumber))];
    if (!missing.length) return;
    let cancelled = false;
    Promise.all(missing.slice(0, 40).map((n) => client.getBlock({ blockNumber: n }).then((b) => [n, b.timestamp] as const)))
      .then((pairs) => {
        if (cancelled) return;
        const map = new Map(pairs);
        setEvents((prev) =>
          prev.map((e) => (map.has(e.blockNumber) ? { ...e, timestamp: Number(map.get(e.blockNumber)) } : e))
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [client, events]);

  return { events, loading, error, reload: load };
}

/** Current issuer set derived from IssuerAdded / IssuerRemoved history. */
export function deriveIssuers(events: RegistryEvent[]) {
  const map = new Map<string, { address: Address; name: string; active: boolean }>();
  // events are newest-first; replay oldest-first
  for (const e of [...events].reverse()) {
    if (e.name === "IssuerAdded") {
      const a = e.args.issuer as Address;
      map.set(a.toLowerCase(), { address: a, name: String(e.args.name), active: true });
    } else if (e.name === "IssuerRemoved") {
      const a = e.args.issuer as Address;
      const cur = map.get(a.toLowerCase());
      if (cur) cur.active = false;
    }
  }
  return [...map.values()];
}
