"use client";

import { useState } from "react";
import { isAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { Alert, Gate, TxLink } from "@/components/ui";
import { registryAbi } from "@/lib/contract";
import { deriveIssuers, useRegistryEvents } from "@/lib/useRegistryEvents";
import { useRegistry } from "@/lib/useRegistry";
import { useTx } from "@/lib/useTx";
import { explorerUrl, short } from "@/lib/utils";

export default function AdminPage() {
  return (
    <>
      <section className="hero small">
        <h1>Registry administration</h1>
        <p>Manage which university offices may issue credentials.</p>
      </section>
      <Stats />
      <Gate need="admin">
        <Admin />
      </Gate>
    </>
  );
}

function Stats() {
  const { address, chainId } = useRegistry();
  const { data } = useReadContracts({
    contracts: [
      { address, abi: registryAbi, functionName: "totalIssued", chainId },
      { address, abi: registryAbi, functionName: "totalRevoked", chainId },
    ],
    query: { enabled: !!address, refetchInterval: 15_000 },
  });
  if (!address) return null;
  const issued = data?.[0]?.result as bigint | undefined;
  const revoked = data?.[1]?.result as bigint | undefined;
  const url = explorerUrl(chainId, "address", address);
  return (
    <div className="stats">
      <div>
        <span className="big">{issued?.toString() ?? "–"}</span>
        <span className="muted">credentials issued</span>
      </div>
      <div>
        <span className="big">{revoked?.toString() ?? "–"}</span>
        <span className="muted">revoked</span>
      </div>
      <div>
        <span className="muted">Contract</span>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer">
            {short(address, 10)} ↗
          </a>
        ) : (
          <code>{short(address, 10)}</code>
        )}
      </div>
    </div>
  );
}

function Admin() {
  const { address, chainId } = useRegistry();
  const { events, loading, reload } = useRegistryEvents();
  const issuers = deriveIssuers(events);

  const [newAddr, setNewAddr] = useState("");
  const [newName, setNewName] = useState("");
  const add = useTx(() => {
    setNewAddr("");
    setNewName("");
    reload();
  });
  const remove = useTx(() => reload());

  const valid = isAddress(newAddr.trim()) && newName.trim().length > 0;

  return (
    <>
      <div className="card">
        <h2>Add issuer</h2>
        <div className="grid2">
          <input className="input mono" placeholder="Issuer wallet 0x…" value={newAddr} onChange={(e) => setNewAddr(e.target.value)} />
          <input className="input" placeholder="Display name, e.g. Dept. of Computer Engineering" value={newName} onChange={(e) => setNewName(e.target.value)} />
        </div>
        <button
          className="btn btn-primary"
          disabled={!valid || add.busy}
          onClick={() =>
            address &&
            add.writeContract({
              address,
              abi: registryAbi,
              functionName: "addIssuer",
              args: [newAddr.trim() as Address, newName.trim()],
              chainId,
            })
          }
        >
          {add.status === "signing" ? "Confirm in wallet…" : add.status === "pending" ? "Waiting for block…" : "Add issuer"}
        </button>
        {add.error && <Alert kind="err">{add.error}</Alert>}
        {add.status === "success" && (
          <Alert kind="ok">
            Issuer added (<TxLink hash={add.hash} chainId={chainId} />)
          </Alert>
        )}
      </div>

      <div className="card">
        <h2>Issuers {loading && <span className="muted">· indexing…</span>}</h2>
        {remove.error && <Alert kind="err">{remove.error}</Alert>}
        {issuers.length === 0 && !loading && <p className="muted">No issuers yet.</p>}
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Address</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {issuers.map((i) => (
              <tr key={i.address}>
                <td>{i.name}</td>
                <td>
                  <code>{short(i.address)}</code>
                </td>
                <td>{i.active ? <span className="tag tag-ok">active</span> : <span className="tag">removed</span>}</td>
                <td>
                  {i.active && (
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={remove.busy}
                      onClick={() =>
                        address &&
                        remove.writeContract({
                          address,
                          abi: registryAbi,
                          functionName: "removeIssuer",
                          args: [i.address],
                          chainId,
                        })
                      }
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
