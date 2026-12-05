"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { getDeployment, DEFAULT_CHAIN_ID } from "@/lib/contract";
import { chainName, short } from "@/lib/utils";

export function ConnectButton() {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  if (!mounted) return <button className="btn btn-primary" disabled>Connect wallet</button>;

  if (isConnected && address) {
    const unsupported = !getDeployment(chainId);
    return (
      <div className="wallet">
        {unsupported ? (
          <button
            className="btn btn-warn"
            disabled={switching}
            onClick={() => switchChain({ chainId: DEFAULT_CHAIN_ID })}
          >
            {switching ? "Switching…" : `Switch to ${chainName(DEFAULT_CHAIN_ID)}`}
          </button>
        ) : (
          <span className="chip">{chainName(chainId)}</span>
        )}
        <button className="btn btn-ghost" onClick={() => disconnect()} title="Disconnect">
          {short(address)} ⏻
        </button>
      </div>
    );
  }

  return (
    <div className="wallet" ref={ref}>
      <button className="btn btn-primary" onClick={() => setOpen((o) => !o)} disabled={isPending}>
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
      {open && (
        <div className="menu">
          {connectors.map((c) => (
            <button
              key={c.uid}
              onClick={() => {
                connect({ connector: c });
                setOpen(false);
              }}
            >
              {c.name === "Injected" ? "Browser wallet (MetaMask)" : c.name}
            </button>
          ))}
        </div>
      )}
      {error && <span className="err-inline">{error.message.split("\n")[0]}</span>}
    </div>
  );
}
