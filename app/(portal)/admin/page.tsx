"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { useTranslation } from "@/lib/i18n/provider";

type Member = {
  id: string;
  email: string;
  role: "owner" | "admin" | "member";
  usage: number;
  creditLimit: number | null;
  createdAt: string;
};

type Overview = {
  id: string;
  name: string;
  sharedCredits: number;
  memberCount: number;
  totalUsage: number;
  viewerRole: "owner" | "admin";
  members: Member[];
};

const ENDPOINT = "/api/admin/company";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(String(res.status));
  }
  return res.json();
};

function money(n: number, locale: string) {
  return `¥${n.toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminPage() {
  const { locale } = useTranslation();
  const isZh = locale === "zh";
  const { data, error, isLoading } = useSWR<Overview>(ENDPOINT, fetcher);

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
        {isZh
          ? "无权限访问，仅企业管理员可用。"
          : "Access denied. Company managers only."}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{data.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isZh ? "企业管理后台" : "Enterprise Admin"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card label={isZh ? "共享额度剩余" : "Shared Credits"}>
          {money(data.sharedCredits, locale)}
        </Card>
        <Card label={isZh ? "成员数" : "Members"}>{data.memberCount}</Card>
        <Card label={isZh ? "累计消耗" : "Total Usage"}>
          {money(data.totalUsage, locale)}
        </Card>
      </div>

      <p className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
        {isZh
          ? "共享额度由平台超管充值。企业管理员可在下方为成员分配/限制额度，但不能增加企业池总量。"
          : "The shared pool is topped up by platform admins. Company admins can allocate or cap per-member spend below, but cannot increase the pool total."}
      </p>

      <MemberSection data={data} isZh={isZh} locale={locale} />
    </div>
  );
}

function Card({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 text-card-foreground">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold">{children}</p>
    </div>
  );
}

function LimitEditor({
  member,
  isZh,
  locale,
  busy,
  onSave,
}: {
  member: Member;
  isZh: boolean;
  locale: string;
  busy: boolean;
  onSave: (limit: number | null) => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(
    member.creditLimit != null ? String(member.creditLimit) : "",
  );

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(member.creditLimit != null ? String(member.creditLimit) : "");
          setEditing(true);
        }}
        className="text-xs text-blue-600 hover:underline dark:text-blue-400"
      >
        {member.creditLimit != null
          ? money(member.creditLimit, locale)
          : isZh
            ? "不限 · 设置"
            : "None · set"}
      </button>
    );
  }

  async function commit(clear: boolean) {
    let limit: number | null = null;
    if (!clear) {
      const v = Number.parseFloat(value);
      if (!Number.isFinite(v) || v < 0) return;
      limit = v;
    }
    await onSave(limit);
    setEditing(false);
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="¥"
        className="w-20 rounded-md border bg-background px-2 py-1 text-xs"
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => commit(false)}
        className="text-xs text-green-600 hover:underline disabled:opacity-50"
      >
        {isZh ? "保存" : "Save"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => commit(true)}
        className="text-xs text-muted-foreground hover:underline disabled:opacity-50"
      >
        {isZh ? "清除" : "Clear"}
      </button>
    </div>
  );
}

function MemberSection({
  data,
  isZh,
  locale,
}: {
  data: Overview;
  isZh: boolean;
  locale: string;
}) {
  const isOwner = data.viewerRole === "owner";
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function call(method: string, body: unknown, path = "/members") {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${ENDPOINT}${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? String(res.status));
      }
      await mutate(ENDPOINT);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">
        {isZh ? "成员" : "Members"}
      </h2>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={isZh ? "成员邮箱" : "Member email"}
          className="flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <button
          type="button"
          disabled={busy || !email}
          onClick={async () => {
            await call("POST", { email, role: "member" });
            setEmail("");
          }}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {isZh ? "添加成员" : "Add member"}
        </button>
        {msg && <span className="text-xs text-red-500">{msg}</span>}
      </div>

      <p className="mb-3 text-xs text-muted-foreground">
        {isZh
          ? "「额度上限」是该成员可从共享池累计消耗的上限（¥）；留空表示不限（只受池总量约束）。"
          : "“Limit” caps a member’s cumulative spend (¥) from the shared pool; empty = no cap (bounded only by the pool)."}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="pb-2 pr-4 font-medium">
                {isZh ? "邮箱" : "Email"}
              </th>
              <th className="pb-2 pr-4 font-medium">
                {isZh ? "角色" : "Role"}
              </th>
              <th className="pb-2 pr-4 font-medium">
                {isZh ? "使用量" : "Usage"}
              </th>
              <th className="pb-2 pr-4 font-medium">
                {isZh ? "额度上限" : "Limit"}
              </th>
              <th className="pb-2 font-medium">{isZh ? "操作" : "Actions"}</th>
            </tr>
          </thead>
          <tbody>
            {data.members.map((m) => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="py-2 pr-4">{m.email}</td>
                <td className="py-2 pr-4">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                    {m.role}
                  </span>
                </td>
                <td className="py-2 pr-4 tabular-nums">
                  {money(m.usage, locale)}
                </td>
                <td className="py-2 pr-4">
                  {m.role === "owner" ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : (
                    <LimitEditor
                      member={m}
                      isZh={isZh}
                      locale={locale}
                      busy={busy}
                      onSave={(limit) =>
                        call(
                          "POST",
                          { userId: m.id, creditLimit: limit },
                          "/members/limit",
                        )
                      }
                    />
                  )}
                </td>
                <td className="py-2">
                  {m.role === "owner" ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {isOwner && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            call("PATCH", {
                              userId: m.id,
                              role: m.role === "admin" ? "member" : "admin",
                            })
                          }
                          className="text-xs text-blue-600 hover:underline dark:text-blue-400 disabled:opacity-50"
                        >
                          {m.role === "admin"
                            ? isZh
                              ? "降为成员"
                              : "Demote"
                            : isZh
                              ? "设为管理员"
                              : "Make admin"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => call("DELETE", { userId: m.id })}
                        className="text-xs text-red-600 hover:underline disabled:opacity-50"
                      >
                        {isZh ? "移除" : "Remove"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
