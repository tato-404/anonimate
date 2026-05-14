import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  ALLOWED_DURATIONS,
  decrypt,
  encrypt,
  generateSessionToken,
  generateToken,
  hashIp,
  hashSession,
} from "./conversations.server";
import { sendInviteEmail } from "./email.server";

function clientIp(): string {
  const fwd = getRequestHeader("x-forwarded-for") ?? getRequestHeader("cf-connecting-ip") ?? "0.0.0.0";
  return fwd.split(",")[0].trim();
}

function originUrl(): string {
  const proto = getRequestHeader("x-forwarded-proto") ?? "https";
  const host = getRequestHeader("host") ?? "anonimate.app";
  return `${proto}://${host}`;
}

function durationLabel(s: number): string {
  if (s < 60) return `${s} segundos`;
  if (s < 3600) return `${Math.round(s / 60)} minutos`;
  return `${Math.round(s / 3600)} horas`;
}

async function checkRateLimit(ipHash: string, max: number, windowMin = 60): Promise<boolean> {
  const since = new Date(Date.now() - windowMin * 60_000).toISOString();
  const { data } = await supabaseAdmin
    .from("rate_limits")
    .select("id, count, window_start")
    .eq("ip_hash", ipHash)
    .gte("window_start", since)
    .order("window_start", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) {
    await supabaseAdmin.from("rate_limits").insert({ ip_hash: ipHash, count: 1 });
    return true;
  }
  if (data.count >= max) return false;
  await supabaseAdmin
    .from("rate_limits")
    .update({ count: data.count + 1 })
    .eq("id", data.id);
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// createInvite
// ─────────────────────────────────────────────────────────────────────────────
export const createInvite = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        channel: z.literal("email"),
        recipient: z.string().trim().email().max(255),
        durationSeconds: z.number().refine((v) => (ALLOWED_DURATIONS as readonly number[]).includes(v)),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const ip = clientIp();
    const ipHash = hashIp(ip);
    const ok = await checkRateLimit(ipHash, 8, 60);
    if (!ok) {
      throw new Error("Muitos convites enviados. Aguarde alguns minutos.");
    }

    const token = generateToken();
    const sessionToken = generateSessionToken();
    const sessionHash = hashSession(sessionToken);
    const recipientHash = hashIp(data.recipient.toLowerCase());

    const { data: conv, error: convErr } = await supabaseAdmin
      .from("conversations")
      .insert({
        token,
        duration_seconds: data.durationSeconds,
        channel: data.channel,
        invite_recipient_hash: recipientHash,
        sender_ip_hash: ipHash,
        status: "pending",
        delivery_status: "queued",
        participant_count: 1,
      })
      .select("id")
      .single();
    if (convErr || !conv) {
      console.error("[createInvite] insert conversation failed", convErr);
      throw new Error(`Não foi possível abrir a sala: ${convErr?.message ?? "erro desconhecido"}`);
    }
    console.log("[createInvite] created", { id: conv.id, token, duration: data.durationSeconds });

    await supabaseAdmin.from("participants").insert({
      conversation_id: conv.id,
      anon_label: "a",
      session_token_hash: sessionHash,
      ip_hash: ipHash,
    });

    const link = `${originUrl()}/c/${token}`;
    const delivery = await sendInviteEmail({
      to: data.recipient,
      link,
      durationLabel: durationLabel(data.durationSeconds),
    });

    await supabaseAdmin
      .from("conversations")
      .update({ delivery_status: delivery.status === "sent" ? "sent" : "fallback_link" })
      .eq("id", conv.id);

    return {
      token,
      sessionToken,
      link,
      delivery: { status: delivery.status, provider: delivery.provider },
    };
  });

// ─────────────────────────────────────────────────────────────────────────────
// joinConversation — second participant enters via the link
// ─────────────────────────────────────────────────────────────────────────────
export const joinConversation = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        token: z.string().min(8).max(80),
        existingSession: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    console.log("[joinConversation] token=", data.token, "hasSession=", !!data.existingSession);
    const { data: conv, error: convQueryErr } = await supabaseAdmin
      .from("conversations")
      .select("*")
      .eq("token", data.token)
      .maybeSingle();
    if (convQueryErr) console.error("[joinConversation] query error", convQueryErr);
    if (!conv) {
      console.warn("[joinConversation] not found token=", data.token);
      throw new Error("essa conversa não existe.");
    }
    if (conv.destroyed_at || (conv.expires_at && new Date(conv.expires_at) < new Date())) {
      throw new Error("essa conversa não existe mais.");
    }

    // Check if existing session matches participant a
    if (data.existingSession) {
      const sessHash = hashSession(data.existingSession);
      const { data: p } = await supabaseAdmin
        .from("participants")
        .select("anon_label")
        .eq("conversation_id", conv.id)
        .eq("session_token_hash", sessHash)
        .maybeSingle();
      if (p) {
        return {
          conversationId: conv.id,
          token: conv.token,
          sessionToken: data.existingSession,
          label: p.anon_label as "a" | "b",
          status: conv.status,
          startedAt: conv.started_at,
          expiresAt: conv.expires_at,
          durationSeconds: conv.duration_seconds,
          partnerPresent: conv.participant_count >= 2,
        };
      }
    }

    // If 2 participants exist already and session unknown, reject
    if (conv.participant_count >= 2) {
      throw new Error("essa sala já está cheia.");
    }

    const ipHash = hashIp(clientIp());
    const sessionToken = generateSessionToken();
    const sessHash = hashSession(sessionToken);

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + conv.duration_seconds * 1000);

    await supabaseAdmin.from("participants").insert({
      conversation_id: conv.id,
      anon_label: "b",
      session_token_hash: sessHash,
      ip_hash: ipHash,
    });

    await supabaseAdmin
      .from("conversations")
      .update({
        participant_count: 2,
        status: "active",
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .eq("id", conv.id);

    return {
      conversationId: conv.id,
      token: conv.token,
      sessionToken,
      label: "b" as const,
      status: "active",
      startedAt: startedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      durationSeconds: conv.duration_seconds,
      partnerPresent: true,
    };
  });

// ─────────────────────────────────────────────────────────────────────────────
// getConversationState
// ─────────────────────────────────────────────────────────────────────────────
export const getConversationState = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ token: z.string(), sessionToken: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("*")
      .eq("token", data.token)
      .maybeSingle();
    if (!conv) return { exists: false as const };

    const sessHash = hashSession(data.sessionToken);
    const { data: p } = await supabaseAdmin
      .from("participants")
      .select("anon_label")
      .eq("conversation_id", conv.id)
      .eq("session_token_hash", sessHash)
      .maybeSingle();
    if (!p) throw new Error("acesso negado.");

    const expired = !!conv.expires_at && new Date(conv.expires_at) < new Date();
    if (expired && !conv.destroyed_at) {
      await supabaseAdmin.from("conversations").update({ destroyed_at: new Date().toISOString() }).eq("id", conv.id);
      // delete messages
      await supabaseAdmin.from("chat_messages").delete().eq("conversation_id", conv.id);
    }

    return {
      exists: true as const,
      conversationId: conv.id,
      label: p.anon_label as "a" | "b",
      status: expired ? "expired" : conv.status,
      startedAt: conv.started_at,
      expiresAt: conv.expires_at,
      durationSeconds: conv.duration_seconds,
      partnerPresent: conv.participant_count >= 2,
      destroyed: !!conv.destroyed_at || expired,
    };
  });

// ─────────────────────────────────────────────────────────────────────────────
// sendMessage
// ─────────────────────────────────────────────────────────────────────────────
export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        token: z.string(),
        sessionToken: z.string(),
        content: z.string().trim().min(1).max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, expires_at, destroyed_at")
      .eq("token", data.token)
      .maybeSingle();
    if (!conv) throw new Error("conversa inexistente.");
    if (conv.destroyed_at || (conv.expires_at && new Date(conv.expires_at) < new Date())) {
      throw new Error("conversa expirada.");
    }

    const sessHash = hashSession(data.sessionToken);
    const { data: p } = await supabaseAdmin
      .from("participants")
      .select("anon_label")
      .eq("conversation_id", conv.id)
      .eq("session_token_hash", sessHash)
      .maybeSingle();
    if (!p) throw new Error("acesso negado.");

    const { ciphertext, iv } = encrypt(data.content, data.token);
    const { error: insErr } = await supabaseAdmin.from("chat_messages").insert({
      conversation_id: conv.id,
      sender_label: p.anon_label,
      ciphertext,
      iv,
    });
    if (insErr) {
      console.error("[sendMessage] insert failed", insErr);
      throw new Error(`Falha ao enviar: ${insErr.message}`);
    }
    console.log("[sendMessage] ok", { conv: conv.id, label: p.anon_label, len: data.content.length });
    return { ok: true };
  });

// ─────────────────────────────────────────────────────────────────────────────
// listMessages — decrypt server-side
// ─────────────────────────────────────────────────────────────────────────────
export const listMessages = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ token: z.string(), sessionToken: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("token", data.token)
      .maybeSingle();
    if (!conv) return { messages: [] };

    const sessHash = hashSession(data.sessionToken);
    const { data: p } = await supabaseAdmin
      .from("participants")
      .select("anon_label")
      .eq("conversation_id", conv.id)
      .eq("session_token_hash", sessHash)
      .maybeSingle();
    if (!p) throw new Error("acesso negado.");

    const { data: rows, error: listErr } = await supabaseAdmin
      .from("chat_messages")
      .select("id, sender_label, ciphertext, iv, created_at")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: true });
    if (listErr) console.error("[listMessages] query failed", listErr);

    const messages = (rows ?? []).map((r) => ({
      id: r.id,
      mine: r.sender_label === p.anon_label,
      content: safeDecrypt(r.ciphertext, r.iv, data.token),
      createdAt: r.created_at,
    }));
    return { messages };
  });

function safeDecrypt(c: string, iv: string, token: string): string {
  try {
    return decrypt(c, iv, token);
  } catch {
    return "···";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// destroyConversation — early manual destroy
// ─────────────────────────────────────────────────────────────────────────────
export const destroyConversation = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ token: z.string(), sessionToken: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, duration_seconds")
      .eq("token", data.token)
      .maybeSingle();
    if (!conv) return { ok: true };
    const sessHash = hashSession(data.sessionToken);
    const { data: p } = await supabaseAdmin
      .from("participants")
      .select("id")
      .eq("conversation_id", conv.id)
      .eq("session_token_hash", sessHash)
      .maybeSingle();
    if (!p) throw new Error("acesso negado.");

    await supabaseAdmin.from("chat_messages").delete().eq("conversation_id", conv.id);
    await supabaseAdmin
      .from("conversations")
      .update({ destroyed_at: new Date().toISOString(), status: "expired" })
      .eq("id", conv.id);
    await supabaseAdmin.from("last_words").insert({ duration_seconds: conv.duration_seconds });
    return { ok: true };
  });

// ─────────────────────────────────────────────────────────────────────────────
// last words for landing ticker
// ─────────────────────────────────────────────────────────────────────────────
export const getLastWords = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await supabaseAdmin
    .from("last_words")
    .select("duration_seconds, destroyed_at")
    .order("destroyed_at", { ascending: false })
    .limit(8);
  return { items: data ?? [] };
});
