"use client";

import { useState } from "react";

export function PurchasePlanButton({
  planCode,
  label,
  loadingLabel,
  provider = "stripe",
}: {
  planCode: "basic" | "pro" | "credit_500";
  label: string;
  loadingLabel: string;
  provider?: "stripe";
}) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/gw/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, provider }),
      });
      const data = (await res.json()) as { error?: string; url?: string };
      if (!res.ok) {
        setErr(data.error ?? "Checkout failed");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setErr("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <button
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        disabled={loading}
        onClick={onClick}
        type="button"
      >
        {loading ? loadingLabel : label}
      </button>
      {err ? (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{err}</p>
      ) : null}
    </div>
  );
}