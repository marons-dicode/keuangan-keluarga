export const SESSION_COOKIE_NAME = "fr_session";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    `${process.env.APP_PASSWORD ?? ""}:${process.env.GOOGLE_CLIENT_EMAIL ?? "fr-local-salt"}`
  );
}

async function hmacSign(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createSessionToken(): Promise<{
  token: string;
  maxAgeSeconds: number;
}> {
  const exp = Date.now() + SESSION_DURATION_MS;
  const payload = String(exp);
  const sig = await hmacSign(payload, getAuthSecret());
  return {
    token: `${payload}.${sig}`,
    maxAgeSeconds: Math.floor(SESSION_DURATION_MS / 1000),
  };
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, sig] = parts;
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp <= Date.now()) {
    return false;
  }

  const expectedSig = await hmacSign(payload, getAuthSecret());
  if (sig.length !== expectedSig.length) return false;

  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  return diff === 0;
}
