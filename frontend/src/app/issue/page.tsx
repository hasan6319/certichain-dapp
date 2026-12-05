"use client";

import { useState } from "react";
import { isAddress, type Address, type Hex } from "viem";
import { useReadContract } from "wagmi";
import { Alert, FileDrop, Gate, HashLine, TxLink } from "@/components/ui";
import { CredStatus, registryAbi, type VerifyResult } from "@/lib/contract";
import { useRegistry } from "@/lib/useRegistry";
import { useTx } from "@/lib/useTx";
import { hashFile, isBytes32 } from "@/lib/utils";

export default function IssuePage() {
  return (
    <>
      <section className="hero small">
        <h1>Issuer console</h1>
        <p>Register a new credential or revoke one you issued. Only the document hash goes on-chain.</p>
      </section>
      <Gate need="issuer">
        <IssueForm />
        <RevokeForm />
      </Gate>
    </>
  );
}

function useStatusOf(docHash?: Hex) {
  const { address, chainId } = useRegistry();
  const q = useReadContract({
    address,
    abi: registryAbi,
    functionName: "verify",
    args: docHash ? [docHash] : undefined,
    chainId,
    query: { enabled: !!docHash && !!address },
  });
  return { ...q, result: q.data as VerifyResult | undefined };
}

function IssueForm() {
  const { address, chainId } = useRegistry();
  const [file, setFile] = useState<File | null>(null);
  const [docHash, setDocHash] = useState<Hex>();
  const [recipient, setRecipient] = useState("");
  const [title, setTitle] = useState("");
  const [program, setProgram] = useState("");
  const [date, setDate] = useState("");
  const [pinning, setPinning] = useState(false);
  const [pinError, setPinError] = useState<string>();

  const existing = useStatusOf(docHash);
  const tx = useTx(() => existing.refetch());

  const alreadyIssued = existing.result && existing.result[0] !== CredStatus.NotFound;
  const recipientOk = isAddress(recipient.trim());
  const wantsMetadata = !!(title || program || date);

  const submit = async () => {
    if (!docHash || !recipientOk || !address) return;
    setPinError(undefined);
    let uri = "";
    if (wantsMetadata) {
      setPinning(true);
      try {
        const res = await fetch("/api/ipfs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title, program, date, docHash }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "IPFS upload failed");
        uri = body.uri;
      } catch (e) {
        setPinning(false);
        setPinError(e instanceof Error ? e.message : String(e));
        return;
      }
      setPinning(false);
    }
    tx.writeContract({
      address,
      abi: registryAbi,
      functionName: "issue",
      args: [docHash, recipient.trim() as Address, uri],
      chainId,
    });
  };

  return (
    <div className="card">
      <h2>Issue a credential</h2>
      <FileDrop
        file={file}
        onFile={async (f) => {
          setFile(f);
          tx.reset();
          setDocHash(await hashFile(f));
        }}
        hint="The final PDF you will send to the student. Hashed locally."
      />
      <HashLine hash={docHash} />
      {alreadyIssued && tx.status !== "success" && (
        <Alert kind="warn">This exact file is already registered — each document can only be issued once.</Alert>
      )}

      <label className="label">Recipient wallet address</label>
      <input
        className="input mono"
        placeholder="0x…"
        value={recipient}
        onChange={(e) => setRecipient(e.target.value)}
      />
      {recipient && !recipientOk && <span className="err-inline">Not a valid address</span>}

      <details className="details">
        <summary>Optional public metadata (stored on IPFS)</summary>
        <p className="muted">
          Do not enter personal data here — IPFS is public. Use course/program info only.
        </p>
        <div className="grid3">
          <input className="input" placeholder="Credential title, e.g. B.Eng." value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" placeholder="Program / department" value={program} onChange={(e) => setProgram(e.target.value)} />
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </details>

      <button
        className="btn btn-primary"
        disabled={!docHash || !recipientOk || !!alreadyIssued || tx.busy || pinning}
        onClick={submit}
      >
        {pinning ? "Uploading metadata…" : tx.status === "signing" ? "Confirm in wallet…" : tx.status === "pending" ? "Waiting for block…" : "Issue credential"}
      </button>

      {pinError && <Alert kind="err">{pinError}</Alert>}
      {tx.error && <Alert kind="err">{tx.error}</Alert>}
      {tx.status === "pending" && (
        <Alert kind="info">
          Transaction sent: <TxLink hash={tx.hash} chainId={chainId} />
        </Alert>
      )}
      {tx.status === "success" && docHash && (
        <Alert kind="ok">
          Credential issued (<TxLink hash={tx.hash} chainId={chainId} />). Share this verification link with the
          student: <code>{typeof window !== "undefined" ? window.location.origin : ""}/?hash={docHash}</code>
        </Alert>
      )}
    </div>
  );
}

function RevokeForm() {
  const { address, chainId, account, isAdmin } = useRegistry();
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [docHash, setDocHash] = useState<Hex>();
  const [reason, setReason] = useState("");
  const existing = useStatusOf(docHash);
  const tx = useTx(() => existing.refetch());

  const r = existing.result;
  const canRevoke =
    r && r[0] === CredStatus.Valid && (isAdmin || r[1].toLowerCase() === account?.toLowerCase());

  return (
    <div className="card">
      <h2>Revoke a credential</h2>
      <p className="muted">Revocation is permanent and publicly visible. Only the original issuer or an admin can revoke.</p>
      <FileDrop
        file={file}
        onFile={async (f) => {
          setFile(f);
          tx.reset();
          const h = await hashFile(f);
          setDocHash(h);
          setInput(h);
        }}
        hint="Drop the credential file, or paste its hash below"
      />
      <input
        className="input mono"
        placeholder="0x… document hash"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setFile(null);
          tx.reset();
          setDocHash(isBytes32(e.target.value) ? (e.target.value.trim() as Hex) : undefined);
        }}
      />
      {r && r[0] === CredStatus.NotFound && <Alert kind="warn">No credential found for this hash.</Alert>}
      {r && r[0] === CredStatus.Revoked && <Alert kind="info">Already revoked.</Alert>}
      {r && r[0] === CredStatus.Valid && !canRevoke && (
        <Alert kind="warn">This credential was issued by another issuer — you cannot revoke it.</Alert>
      )}
      <input
        className="input"
        placeholder="Reason (e.g. issued in error)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <button
        className="btn btn-danger"
        disabled={!canRevoke || !reason.trim() || tx.busy}
        onClick={() =>
          address &&
          docHash &&
          tx.writeContract({ address, abi: registryAbi, functionName: "revoke", args: [docHash, reason.trim()], chainId })
        }
      >
        {tx.status === "signing" ? "Confirm in wallet…" : tx.status === "pending" ? "Waiting for block…" : "Revoke"}
      </button>
      {tx.error && <Alert kind="err">{tx.error}</Alert>}
      {tx.status === "success" && (
        <Alert kind="ok">
          Revoked (<TxLink hash={tx.hash} chainId={chainId} />).
        </Alert>
      )}
    </div>
  );
}
