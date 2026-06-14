"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { CompanyMembersPanel } from "@/components/platform/company-members-panel";
import { useTranslation } from "@/lib/i18n/provider";

type Company = {
  id: string;
  name: string;
  sharedCredits: number;
  memberCount: number;
  totalUsage: number;
  createdAt: string;
};

type CompaniesResponse = { companies: Company[] };

const ENDPOINT = "/api/platform/companies";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
};

function money(n: number, locale: string) {
  return `¥${n.toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PlatformPage() {
  const { locale } = useTranslation();
  const isZh = locale === "zh";
  const { data, error, isLoading } = useSWR<CompaniesResponse>(ENDPOINT, fetcher);

  if (isLoading) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {isZh ? "加载中…" : "Loading…"}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {isZh ? "无权限访问，仅平台超管可用。" : "Access denied. Platform admins only."}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{isZh ? "平台管理" : "Platform"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isZh
            ? "创建企业、充值共享池、分配企业负责人与成员。企业管理员无法自行充值。"
            : "Create companies, top up pools, and assign owners and members. Company admins cannot top up themselves."}
        </p>
      </div>

      <CreateCompany isZh={isZh} />

      <div>
        <h2 className="mb-3 text-lg font-semibold">
          {isZh ? "企业列表" : "Companies"}
        </h2>
        {data.companies.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {isZh ? "暂无企业" : "No companies yet"}
          </p>
        ) : (
          <div className="space-y-3">
            {data.companies.map((c) => (
              <CompanyRow key={c.id} company={c} isZh={isZh} locale={locale} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CreateCompany({ isZh }: { isZh: boolean }) {
  const [name, setName] = useState("");
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) {
      setMsg(isZh ? "请输入企业名称" : "Enter a company name");
      return;
    }
    const initialBalance = initial ? Number.parseFloat(initial) : undefined;
    if (initial && (!Number.isFinite(initialBalance) || initialBalance! < 0)) {
      setMsg(isZh ? "初始额度无效" : "Invalid initial balance");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), initialBalance }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setName("");
      setInitial("");
      setMsg(isZh ? "已创建" : "Created");
      await mutate(ENDPOINT);
    } catch {
      setMsg(isZh ? "操作失败" : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border p-4">
      <h2 className="mb-3 text-sm font-semibold">
        {isZh ? "新建企业" : "New Company"}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isZh ? "企业名称" : "Company name"}
          className="flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          value={initial}
          onChange={(e) => setInitial(e.target.value)}
          placeholder={isZh ? "初始额度 (¥, 可选)" : "Initial credits (¥, optional)"}
          className="w-44 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {isZh ? "创建" : "Create"}
        </button>
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}

function CompanyRow({
  company,
  isZh,
  locale,
}: {
  company: Company;
  isZh: boolean;
  locale: string;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);

  async function adjust(sign: 1 | -1) {
    const value = Number.parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setMsg(isZh ? "请输入正数金额" : "Enter a positive amount");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${ENDPOINT}/${company.id}/balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta: sign * value, note: note || undefined }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setAmount("");
      setNote("");
      setMsg(isZh ? "已更新" : "Updated");
      await mutate(ENDPOINT);
    } catch {
      setMsg(isZh ? "操作失败" : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{company.name}</p>
          <p className="text-xs text-muted-foreground">
            {isZh ? "成员" : "Members"}: {company.memberCount} ·{" "}
            {isZh ? "累计消耗" : "Usage"}: {money(company.totalUsage, locale)}
          </p>
        </div>
        <p className="text-sm font-semibold tabular-nums">
          {isZh ? "共享额度" : "Shared"}: {money(company.sharedCredits, locale)}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={isZh ? "金额 (¥)" : "Amount (¥)"}
          className="w-28 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isZh ? "备注（可选）" : "Note (optional)"}
          className="flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => adjust(1)}
          className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          {isZh ? "充值" : "Top up"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => adjust(-1)}
          className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
        >
          {isZh ? "扣减" : "Deduct"}
        </button>
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setMembersOpen((open) => !open)}
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {membersOpen
            ? isZh
              ? "收起成员管理"
              : "Hide members"
            : isZh
              ? "成员管理"
              : "Manage members"}
        </button>
      </div>

      {membersOpen ? (
        <CompanyMembersPanel
          companyId={company.id}
          isZh={isZh}
          locale={locale}
        />
      ) : null}
    </div>
  );
}
