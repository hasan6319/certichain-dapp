"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Hex } from "viem";
import { useReadContract } from "wagmi";
import { Alert, FileDrop, HashLine } from "@/components/ui";
import { CredStatus, registryAbi, type VerifyResult } from "@/lib/contract";
import { useRegistry } from "@/lib/useRegistry";
import { chainName, explorerUrl, formatTs, hashFile, ipfsToHttp, isBytes32, short } from "@/lib/utils";

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}

function Verify() {
  const router = useRouter();
  const params = useSearchParams();
  const { address, chainId, deployment } = useRegistry();

  const [file, setFile] = useState<File | null>(null);
  const [manual, setManual] = useState("");
  const [docHash, setDocHash] = useState<Hex | undefined>();
  const [hashing, setHashing] = useState(false);

  // Support shareable links: /?hash=0x…
  useEffect(() => {
    const q = params.get("hash");
    if (q && isBytes32(q)) {
      setDocHash(q as Hex);
      setManual(q);
    }
  }, [params]);

  const onFile = async (f: File) => {
    setFile(f);
    setHashing(true);
    const h = await hashFile(f);
    setHashing(false);
    setDocHash(h);
    setManual("");
    router.replace(`/?hash=${h}`, { scroll: false });
  };

  const { data, isLoading, error, refetch } = useReadContract({
    address,
    abi: registryAbi,
    functionName: "verify",
    args: docHash ? [docHash] : undefined,
    chainId,
    query: { enabled: !!docHash && !!address },
  });
  const result = data as VerifyResult | undefined;

  return (
    <>
      <section className="hero">
        <h1>Verify a credential in seconds</h1>
        <p>
          Drop the diploma or certificate you received. Your browser computes its fingerprint (keccak-256 hash) and
          checks it against the on-chain registry on <strong>{chainName(chainId)}</strong>. No account, no upload, no
          fees.
        </p>
      </section>

      {!deployment && (
        <Alert kind="warn">
          The registry is not deployed on {chainName(chainId)} yet. See the README to deploy it.
        </Alert>
      )}

      <div className="card">
        <FileDrop file={file} onFile={onFile} />
        <div className="or">or paste a document hash</div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (isBytes32(manual)) {
              setFile(null);
              setDocHash(manual.trim() as Hex);
              router.replace(`/?hash=${manual.trim()}`, { scroll: false });
            }
          }}
        >
          <input
            className="input mono"
            placeholder="0x… (64 hex characters)"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <button className="btn" disabled={!isBytes32(manual)}>
            Check
          </button>
        </form>
        {hashing && <p className="muted">Hashing file…</p>}
        <HashLine hash={docHash} />
      </div>

      {docHash && address && (
        <div className="card">
          {isLoading && <p className="muted">Querying the blockchain…</p>}
          {error && (
            <Alert kind="err">
              Could not reach the network. <button className="link" onClick={() => refetch()}>Retry</button>
            </Alert>
          )}
          {result && <ResultView r={result} chainId={chainId} docHash={docHash} />}
        </div>
      )}

      <section className="how">
        <div>
          <span className="step">1</span>
          <h3>Issuer registers</h3>
          <p>An authorised university office stores only the document hash on Ethereum.</p>
        </div>
        <div>
          <span className="step">2</span>
          <h3>Student shares</h3>
          <p>The graduate sends the original file (or a link with its hash) to an employer.</p>
        </div>
        <div>
          <span className="step">3</span>
          <h3>Anyone verifies</h3>
          <p>Changing even one byte changes the hash, so forgeries show as “not found”.</p>
        </div>
      </section>
    </>
  );
}

function ResultView({ r, chainId, docHash }: { r: VerifyResult; chainId: number; docHash: Hex }) {
  const [status, issuer, issuerName, issuerActive, recipient, issuedAt, revokedAt, metadataURI] = r;
  const [copied, setCopied] = useState(false);

  if (status === CredStatus.NotFound) {
    return (
      <div className="result result-bad">
        <div className="badge">✕</div>
        <div>
          <h2>Not found</h2>
          <p>
            No credential with this fingerprint was registered. The file may have been altered, or it was never issued
            through CertiChain.
          </p>
        </div>
      </div>
    );
  }

  const revoked = status === CredStatus.Revoked;
  const issuerUrl = explorerUrl(chainId, "address", issuer);

  return (
    <div className={`result ${revoked ? "result-bad" : "result-ok"}`}>
      <div className="badge">{revoked ? "!" : "✓"}</div>
      <div className="grow">
        <h2>{revoked ? "Revoked credential" : "Authentic credential"}</h2>
        <dl className="facts">
          <dt>Issued by</dt>
          <dd>
            {issuerName || "Unknown issuer"}{" "}
            {issuerUrl ? (
              <a href={issuerUrl} target="_blank" rel="noreferrer">
                ({short(issuer)})
              </a>
            ) : (
              <code>({short(issuer)})</code>
            )}
            {!issuerActive && <span className="tag tag-warn">issuer no longer active</span>}
          </dd>
          <dt>Recipient wallet</dt>
          <dd>
            <code>{recipient}</code>
          </dd>
          <dt>Issued</dt>
          <dd>{formatTs(issuedAt)}</dd>
          {revoked && (
            <>
              <dt>Revoked</dt>
              <dd>{formatTs(revokedAt)}</dd>
            </>
          )}
          {metadataURI && (
            <>
              <dt>Metadata</dt>
              <dd>
                <a href={ipfsToHttp(metadataURI)} target="_blank" rel="noreferrer">
                  {metadataURI.length > 48 ? metadataURI.slice(0, 48) + "…" : metadataURI}
                </a>
              </dd>
            </>
          )}
        </dl>
        <button
          className="btn btn-ghost"
          onClick={() => {
            navigator.clipboard.writeText(`${window.location.origin}/?hash=${docHash}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Link copied" : "Copy verification link"}
        </button>
      </div>
    </div>
  );
}
