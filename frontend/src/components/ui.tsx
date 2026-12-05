"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Hex } from "viem";
import { explorerUrl, short } from "@/lib/utils";
import { useRegistry } from "@/lib/useRegistry";

export function FileDrop({ onFile, file, hint }: { onFile: (f: File) => void; file?: File | null; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={`drop ${over ? "over" : ""}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
    >
      <input
        ref={input}
        type="file"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      {file ? (
        <>
          <strong>{file.name}</strong>
          <span className="muted">{(file.size / 1024).toFixed(1)} KB · click to choose another</span>
        </>
      ) : (
        <>
          <strong>Drop a credential file here</strong>
          <span className="muted">{hint ?? "PDF, image or any file — it is hashed locally and never uploaded"}</span>
        </>
      )}
    </div>
  );
}

export function HashLine({ hash }: { hash?: Hex | string }) {
  if (!hash) return null;
  return (
    <div className="hashline">
      <span className="muted">Document hash</span>
      <code>{hash}</code>
    </div>
  );
}

export function TxLink({ hash, chainId }: { hash?: Hex; chainId?: number }) {
  if (!hash) return null;
  const url = explorerUrl(chainId, "tx", hash);
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {short(hash, 10)} ↗
    </a>
  ) : (
    <code>{short(hash, 10)}</code>
  );
}

export function Alert({ kind, children }: { kind: "ok" | "warn" | "err" | "info"; children: ReactNode }) {
  return <div className={`alert alert-${kind}`}>{children}</div>;
}

/** Shows a blocking notice when the app can't talk to a contract or the wallet lacks a role. */
export function Gate({
  need,
  children,
}: {
  need: "wallet" | "issuer" | "admin";
  children: ReactNode;
}) {
  const { deployment, isConnected, wrongNetwork, isIssuer, isAdmin, chainId } = useRegistry();
  if (!deployment)
    return (
      <Alert kind="warn">
        No CredentialRegistry is deployed on chain {chainId}. Run the deploy script (see README) so that{" "}
        <code>src/contracts/deployments.json</code> contains this network.
      </Alert>
    );
  if (!isConnected) return <Alert kind="info">Connect your wallet to continue.</Alert>;
  if (wrongNetwork) return <Alert kind="warn">Your wallet is on an unsupported network. Use the switch button above.</Alert>;
  if (need === "issuer" && !isIssuer)
    return (
      <Alert kind="warn">
        This wallet is not an authorised issuer. Ask the registry admin to add it on the Admin page.
      </Alert>
    );
  if (need === "admin" && !isAdmin) return <Alert kind="warn">This wallet is not the registry admin.</Alert>;
  return <>{children}</>;
}
