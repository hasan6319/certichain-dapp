import { NextResponse } from "next/server";

// Pins non-personal credential metadata to IPFS via Pinata.
// The JWT stays on the server (never exposed to the browser).
export async function POST(req: Request) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) {
    return NextResponse.json(
      { error: "IPFS is not configured (PINATA_JWT missing). Leave the metadata fields empty or set it up." },
      { status: 501 }
    );
  }

  let body: { title?: string; program?: string; date?: string; docHash?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const clip = (s: unknown) => String(s ?? "").slice(0, 200);
  if (!/^0x[0-9a-fA-F]{64}$/.test(String(body.docHash))) {
    return NextResponse.json({ error: "Invalid docHash" }, { status: 400 });
  }

  const metadata = {
    schema: "certichain/credential-metadata/v1",
    title: clip(body.title),
    program: clip(body.program),
    date: clip(body.date),
    docHash: body.docHash,
  };

  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
    body: JSON.stringify({ pinataContent: metadata, pinataMetadata: { name: `certichain-${body.docHash}` } }),
  });
  if (!res.ok) {
    return NextResponse.json({ error: `Pinata error ${res.status}` }, { status: 502 });
  }
  const { IpfsHash } = (await res.json()) as { IpfsHash: string };
  return NextResponse.json({ uri: `ipfs://${IpfsHash}` });
}
