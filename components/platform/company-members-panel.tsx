"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";

type Member = {
  id: string;
  email: string;
  role: "owner" | "admin" | "member";
  usage: number;
  creditLimit: number | null;
  createdAt: string;
};

type MembersResponse = {
  company: { id: string; name: string };
  members: Member[];
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<MembersResponse>;
};

function money(n: number, locale: string) {
  return `¥${n.toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function roleLabel(role: Member["role"], isZh: boolean) {
  if (isZh) {
    return { owner: "负责人", admin: "管理员", member: "成员" }[role];
  }
  return role;
}

function errorMessage(code: string, isZh: boolean) {
  const map: Record<string, [string, string]> = {
    user_not_found: ["用户不存在，请先注册", "User not found — they must register first"],
    user_in_other_company: ["该用户已属于其他企业", "User already belongs to another company"],
    member_not_found: ["成员不存在", "Member not found"],
    invalid_request: ["请求无效", "Invalid request"],
  };
  const pair = map[code];
  return pair ? pair[isZh ? 0 : 1] : code;
}

export function CompanyMembersPanel({
  companyId,
  isZh,
  locale,
}: {
  companyId: string;
  isZh: boolean;
  locale: string;
}) {
  const endpoint = `/api/platform/companies/${companyId}/members`;
  const { data, error, isLoading } = useSWR<MembersResponse>(
    endpoint,
    fetcher,
  );

  const [email, setEmail] = useState("");
  const [addRole, setAddRole] = useState<"owner" | "admin" | "member">("owner");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function call(method: string, body: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? String(res.status));
      }
      await mutate(endpoint);
      await mutate("/api/platform/companies");
    } catch (e) {
      const code = e instanceof Error ? e.message : "failed";
      setMsg(errorMessage(code, isZh));
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        {isZh ? "加载成员…" : "Loading members…"}
      </p>
    );
  }

  if (error || !data) {
    return (
      <p className="mt-3 text-xs text-red-500">
        {isZh ? "成员加载失败" : "Failed to load members"}
      </p>
    );
  }

  return (
    <div className="mt-4 border-t pt-4">
      <h3 className="mb-2 text-sm font-semibold">
        {isZh ? "成员管理" : "Members"}
      </h3>
      <p className="mb-3 text-xs text-muted-foreground">
        {isZh
          ? "添加已注册用户的邮箱。设为「负责人」会自动接管企业 owner；若已有 owner 会降为管理员。"
          : "Add registered users by email. Assigning owner transfers ownership; the previous owner becomes admin."}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={isZh ? "用户邮箱" : "User email"}
          className="min-w-[200px] flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <select
          value={addRole}
          onChange={(e) =>
            setAddRole(e.target.value as "owner" | "admin" | "member")
          }
          className="rounded-md border bg-background px-2 py-1.5 text-sm"
        >
          <option value="owner">{roleLabel("owner", isZh)}</option>
          <option value="admin">{roleLabel("admin", isZh)}</option>
          <option value="member">{roleLabel("member", isZh)}</option>
        </select>
        <button
          type="button"
          disabled={busy || !email.trim()}
          onClick={async () => {
            await call("POST", { email: email.trim(), role: addRole });
            setEmail("");
          }}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {isZh ? "添加" : "Add"}
        </button>
        {msg ? <span className="text-xs text-red-500">{msg}</span> : null}
      </div>

      {data.members.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {isZh ? "暂无成员，请先指定一位负责人。" : "No members yet — assign an owner first."}
        </p>
      ) : (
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
                <th className="pb-2 font-medium">{isZh ? "操作" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="py-2 pr-4">{m.email}</td>
                  <td className="py-2 pr-4">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                      {roleLabel(m.role, isZh)}
                    </span>
                  </td>
                  <td className="py-2 pr-4 tabular-nums">
                    {money(m.usage, locale)}
                  </td>
                  <td className="py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.role}
                        disabled={busy}
                        onChange={(e) =>
                          void call("PATCH", {
                            userId: m.id,
                            role: e.target.value,
                          })
                        }
                        className="rounded-md border bg-background px-2 py-1 text-xs"
                      >
                        <option value="owner">{roleLabel("owner", isZh)}</option>
                        <option value="admin">{roleLabel("admin", isZh)}</option>
                        <option value="member">{roleLabel("member", isZh)}</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void call("DELETE", { userId: m.id })}
                        className="text-xs text-red-600 hover:underline disabled:opacity-50"
                      >
                        {isZh ? "移除" : "Remove"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
