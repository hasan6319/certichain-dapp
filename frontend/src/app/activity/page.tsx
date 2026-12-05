"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Address, Hex } from "viem";
import { Alert, TxLink } from "@/components/ui";
import { useRegistry } from "@/lib/useRegistry";
import { useRegistryEvents, type RegistryEvent } from "@/lib/useRegistryEvents";
import { chainName, formatTs, short } from "@/lib/utils";

type Filter = "all" | "mine" | "issued" | "revoked" | "issuers";

export default function ActivityPage() {
  const { account, chainId, deployment } = useRegistry();
  const { events, loading, error, reload } = useRegistryEvents();
  const [filter, setFilter] = useState<Filter>("all");

  const shown = useMemo(() => {
    const me = account?.toLowerCase();
    return events.filter((e) => {
      if (filter === "issued") return e.name === "CredentialIssued";
      if (filter === "revoked") return e.name === "CredentialRevoked";
      if (filter === "issuers") return e.name === "IssuerAdded" || e.name === "IssuerRemoved";
      if (filter === "mine")
        return (
          !!me &&
          ((e.args.recipient as string | undefined)?.toLowerCase() === me ||
            (e.args.issuer as string | undefined)?.toLowerCase() === me ||
            (e.args.revokedBy as string | undefined)?.toLowerCase() === me)
        );
      return true;
    });
  }, [events, filter, account]);

  return (
    <>
      <section className="hero small">
        <h1>On-chain activity</h1>
        <p>
          Every issue, revocation and issuer change on {chainName(chainId)}, read directly from contract events. Updates
          live as new blocks arrive.
        </p>
      </section>

      {!deployment && <Alert kind="warn">Registry not deployed on this network.</Alert>}

      <div className="card">
        <div className="tabs">
          {(["all", "mine", "issued", "revoked", "issuers"] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)} disabled={f === "mine" && !account}>
              {f === "mine" ? "My credentials" : f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
          <button className="link" onClick={reload} disabled={loading}>
            {loading ? "Indexing…" : "Refresh"}
          </button>
        </div>
        {error && <Alert kind="err">Could not load events: {error}</Alert>}
        {!loading && shown.length === 0 && <p className="muted">No events yet.</p>}
        <ul className="feed">
          {shown.map((e) => (
            <EventRow key={`${e.txHash}-${e.logIndex}`} e={e} chainId={chainId} />
          ))}
        </ul>
      </div>
    </>
  );
}

function EventRow({ e, chainId }: { e: RegistryEvent; chainId: number }) {
  const when = e.timestamp ? formatTs(e.timestamp) : `block ${e.blockNumber}`;
  let icon = "•";
  let body: React.ReactNode = null;
  switch (e.name) {
    case "CredentialIssued":
      icon = "✓";
      body = (
        <>
          <b>Issued</b> <HashLink h={e.args.docHash as Hex} /> to <code>{short(e.args.recipient as Address)}</code> by{" "}
          <code>{short(e.args.issuer as Address)}</code>
        </>
      );
      break;
    case "CredentialRevoked":
      icon = "✕";
      body = (
        <>
          <b>Revoked</b> <HashLink h={e.args.docHash as Hex} /> — “{String(e.args.reason)}”
        </>
      );
      break;
    case "IssuerAdded":
      icon = "+";
      body = (
        <>
          <b>Issuer added</b> {String(e.args.name)} (<code>{short(e.args.issuer as Address)}</code>)
        </>
      );
      break;
    case "IssuerRemoved":
      icon = "−";
      body = (
        <>
          <b>Issuer removed</b> <code>{short(e.args.issuer as Address)}</code>
        </>
      );
      break;
  }
  return (
    <li className={`ev ev-${e.name}`}>
      <span className="ev-icon">{icon}</span>
      <span className="grow">{body}</span>
      <span className="muted small">
        {when} · <TxLink hash={e.txHash} chainId={chainId} />
      </span>
    </li>
  );
}

const HashLink = ({ h }: { h: Hex }) => (
  <Link href={`/?hash=${h}`} title={h}>
    <code>{short(h, 10)}</code>
  </Link>
);
