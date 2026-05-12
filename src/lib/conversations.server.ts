// Server-only helpers for conversations.
import { createHash, pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "crypto";

const SALT = "anonimate.v2.conversation";
const IP_SALT = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 32) ?? "anonimate-ip-salt";

export const ALLOWED_DURATIONS = [60, 300, 600, 900, 1800] as const;
export type AllowedDuration = (typeof ALLOWED_DURATIONS)[number];

export function generateToken(): string {
  return randomBytes(18).toString("base64url");
}

export function generateSessionToken(): string {
  return randomBytes(24).toString("base64url");
}

function deriveKey(token: string): Buffer {
  return pbkdf2Sync(token, SALT, 50_000, 32, "sha256");
}

export function encrypt(plaintext: string, token: string) {
  const key = deriveKey(token);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: Buffer.concat([enc, tag]).toString("base64"),
    iv: iv.toString("base64"),
  };
}

export function decrypt(ciphertextB64: string, ivB64: string, token: string): string {
  const key = deriveKey(token);
  const iv = Buffer.from(ivB64, "base64");
  const data = Buffer.from(ciphertextB64, "base64");
  const tag = data.subarray(data.length - 16);
  const enc = data.subarray(0, data.length - 16);
  const dec = createDecipheriv("aes-256-gcm", key, iv);
  dec.setAuthTag(tag);
  return Buffer.concat([dec.update(enc), dec.final()]).toString("utf8");
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(IP_SALT + ip).digest("hex");
}

export function hashSession(s: string): string {
  return createHash("sha256").update("sess:" + s).digest("hex");
}
