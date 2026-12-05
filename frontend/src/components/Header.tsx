"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "./ConnectButton";
import { useRegistry } from "@/lib/useRegistry";

export function Header() {
  const pathname = usePathname();
  const { isIssuer, isAdmin } = useRegistry();

  const links = [
    { href: "/", label: "Verify" },
    { href: "/issue", label: "Issue", badge: isIssuer },
    { href: "/admin", label: "Admin", badge: isAdmin },
    { href: "/activity", label: "Activity" },
  ];

  return (
    <header className="header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">✓</span> CertiChain
        </Link>
        <nav className="nav">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={pathname === l.href ? "active" : ""}>
              {l.label}
              {l.badge && <span className="dot" title="You have this role" />}
            </Link>
          ))}
        </nav>
        <ConnectButton />
      </div>
    </header>
  );
}
