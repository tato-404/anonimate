// Server-only helpers for the Anonimate message pipeline.
// AES-GCM encryption with key derived from the message token (PBKDF2).
// Token is never stored in the database — it lives only in the share URL.

import { createHash, pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "crypto";

const SALT = "anonimate.v1.salt"; // static app salt; per-message security comes from the token entropy
const IP_SALT = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 32) ?? "anonimate-ip-salt";

export function generateToken(): string {
  return randomBytes(16).toString("base64url");
}

function deriveKey(token: string): Buffer {
  return pbkdf2Sync(token, SALT, 50_000, 32, "sha256");
}

export function encryptMessage(plaintext: string, token: string) {
  const key = deriveKey(token);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // store ciphertext + tag concatenated, base64
  return {
    ciphertext: Buffer.concat([encrypted, authTag]).toString("base64"),
    iv: iv.toString("base64"),
  };
}

export function decryptMessage(ciphertextB64: string, ivB64: string, token: string): string {
  const key = deriveKey(token);
  const iv = Buffer.from(ivB64, "base64");
  const data = Buffer.from(ciphertextB64, "base64");
  const authTag = data.subarray(data.length - 16);
  const encrypted = data.subarray(0, data.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(IP_SALT + ip).digest("hex");
}

export const ALLOWED_DURATIONS = [60, 300, 3600, 86400] as const;
export type AllowedDuration = (typeof ALLOWED_DURATIONS)[number];
