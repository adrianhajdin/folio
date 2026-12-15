"use client";

import { useState, type ReactNode } from "react";
import type { PaywallReason } from "@/lib/analytics/events";
import { Paywall } from "./paywall";

/** A button that opens the paywall, for server-rendered screens (the dashboard's locked stats). */
export function PaywallButton({
  reason,
  planId,
  className,
  children,
}: {
  reason: PaywallReason;
  planId: string | null;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Paywall open={open} onClose={() => setOpen(false)} reason={reason} planId={planId} />
    </>
  );
}
