import "server-only";

export function getAppBaseUrl(): string {
  const u = process.env.NEXTAUTH_URL ?? process.env.VERCEL_URL;
  if (!u) {
    return "http://localhost:3000";
  }
  return u.startsWith("http") ? u : `https://${u}`;
}
