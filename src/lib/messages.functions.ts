import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  ALLOWED_DURATIONS,
  decryptMessage,
  encryptMessage,
  generateToken,
  hashIp,
} from "./messages.server";
import { getDeliveryProvider } from "./delivery.server";

const channelSchema = z.enum(["whatsapp", "sms", "link"]);
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{6,14}$/, "Número inválido (use formato internacional, ex: +5511999999999)");

const createSchema = z.object({
  channel: channelSchema,
  recipient: z.string().trim().optional(),
  message: z.string().trim().min(1, "mensagem vazia").max(500, "máximo 500 caracteres"),
  durationSeconds: z
    .number()
    .int()
    .refine((v) => (ALLOWED_DURATIONS as readonly number[]).includes(v), "duração inválida"),
});

const RATE_WINDOW_MINUTES = 60;
const RATE_MAX = 8;

export const createMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data }) => {
    // Rate limit per IP
    let ipHash = "anon";
    try {
      const ip =
        getRequestHeader("cf-connecting-ip") ||
        getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ||
        getRequestIP({ xForwardedFor: true }) ||
        "unknown";
      ipHash = hashIp(ip);
    } catch {
      // ignore
    }

    const windowStart = new Date(Date.now() - RATE_WINDOW_MINUTES * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("rate_limits")
      .select("*", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("window_start", windowStart);

    if ((count ?? 0) >= RATE_MAX) {
      throw new Error("Muitas mensagens enviadas. Aguarde alguns minutos.");
    }

    await supabaseAdmin.from("rate_limits").insert({ ip_hash: ipHash });

    // Validate recipient when channel needs one
    let recipient: string | null = null;
    if (data.channel !== "link") {
      const phone = phoneSchema.parse(data.recipient ?? "");
      recipient = phone.startsWith("+") ? phone : `+${phone}`;
    }

    const token = generateToken();
    const { ciphertext, iv } = encryptMessage(data.message, token);

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // hard ceiling 24h to deliver

    const { error: insertError } = await supabaseAdmin.from("messages").insert({
      token,
      ciphertext,
      iv,
      channel: data.channel,
      recipient,
      duration_seconds: data.durationSeconds,
      expires_at: expiresAt.toISOString(),
      sender_ip_hash: ipHash,
      delivery_status: "pending",
    });
    if (insertError) {
      console.error("insert message error", insertError);
      throw new Error("Falha ao guardar mensagem.");
    }

    // Build share URL using request origin
    let origin = "";
    try {
      const proto = getRequestHeader("x-forwarded-proto") || "https";
      const host = getRequestHeader("host") || "";
      origin = host ? `${proto}://${host}` : "";
    } catch {}
    const shareUrl = `${origin}/m/${token}`;

    // Try delivery (silent: status is reflected in response)
    let deliveryStatus: "sent" | "fallback_link" | "failed" = "fallback_link";
    if (data.channel !== "link" && recipient) {
      const provider = getDeliveryProvider();
      const body = `você recebeu uma mensagem anônima\n\n${shareUrl}`;
      const result =
        data.channel === "whatsapp"
          ? await provider.sendWhatsApp(recipient, body)
          : await provider.sendSMS(recipient, body);
      deliveryStatus = result.status;
      await supabaseAdmin
        .from("messages")
        .update({ delivery_status: deliveryStatus })
        .eq("token", token);
    }

    // Build a wa.me fallback link when applicable
    let waFallback: string | null = null;
    if (data.channel === "whatsapp" && recipient && deliveryStatus !== "sent") {
      const text = encodeURIComponent(`você recebeu uma mensagem anônima\n${shareUrl}`);
      waFallback = `https://wa.me/${recipient.replace(/\D/g, "")}?text=${text}`;
    }

    return {
      token,
      shareUrl,
      deliveryStatus,
      waFallback,
    };
  });

export const revealMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(8).max(64) }).parse(input))
  .handler(async ({ data }) => {
    const { data: row, error } = await supabaseAdmin
      .from("messages")
      .select("*")
      .eq("token", data.token)
      .maybeSingle();

    if (error || !row) {
      return { status: "expired" as const };
    }

    const now = Date.now();
    if (row.destroy_at && new Date(row.destroy_at).getTime() < now) {
      await supabaseAdmin.from("messages").delete().eq("token", data.token);
      await supabaseAdmin
        .from("last_words")
        .insert({ duration_seconds: row.duration_seconds });
      return { status: "expired" as const };
    }
    if (new Date(row.expires_at).getTime() < now && !row.opened_at) {
      await supabaseAdmin.from("messages").delete().eq("token", data.token);
      return { status: "expired" as const };
    }

    let destroyAt = row.destroy_at as string | null;
    if (!row.opened_at) {
      const openedAt = new Date();
      const newDestroy = new Date(openedAt.getTime() + row.duration_seconds * 1000);
      destroyAt = newDestroy.toISOString();
      await supabaseAdmin
        .from("messages")
        .update({ opened_at: openedAt.toISOString(), destroy_at: destroyAt })
        .eq("token", data.token);
    }

    let plaintext: string;
    try {
      plaintext = decryptMessage(row.ciphertext, row.iv, data.token);
    } catch (err) {
      console.error("decrypt failed", err);
      return { status: "expired" as const };
    }

    return {
      status: "ok" as const,
      message: plaintext,
      destroyAt,
      durationSeconds: row.duration_seconds,
    };
  });

export const destroyMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(8).max(64) }).parse(input))
  .handler(async ({ data }) => {
    const { data: row } = await supabaseAdmin
      .from("messages")
      .select("duration_seconds")
      .eq("token", data.token)
      .maybeSingle();
    await supabaseAdmin.from("messages").delete().eq("token", data.token);
    if (row) {
      await supabaseAdmin
        .from("last_words")
        .insert({ duration_seconds: row.duration_seconds });
    }
    return { ok: true };
  });

export const getLastWords = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await supabaseAdmin
    .from("last_words")
    .select("destroyed_at,duration_seconds")
    .order("destroyed_at", { ascending: false })
    .limit(8);
  return { items: data ?? [] };
});
