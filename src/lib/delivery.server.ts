// Modular delivery providers. Twilio when configured, fallback link otherwise.
// The frontend never sees this complexity — it just receives a delivery_status.

export type DeliveryStatus = "sent" | "fallback_link" | "failed";

export interface DeliveryResult {
  status: DeliveryStatus;
  detail?: string;
}

export interface DeliveryProvider {
  sendWhatsApp(to: string, body: string): Promise<DeliveryResult>;
  sendSMS(to: string, body: string): Promise<DeliveryResult>;
}

class FallbackProvider implements DeliveryProvider {
  async sendWhatsApp(): Promise<DeliveryResult> {
    return { status: "fallback_link", detail: "twilio_not_configured" };
  }
  async sendSMS(): Promise<DeliveryResult> {
    return { status: "fallback_link", detail: "twilio_not_configured" };
  }
}

class TwilioProvider implements DeliveryProvider {
  private gateway = "https://connector-gateway.lovable.dev/twilio";

  private async post(path: string, params: Record<string, string>): Promise<DeliveryResult> {
    const lovableKey = process.env.LOVABLE_API_KEY;
    const twilioKey = process.env.TWILIO_API_KEY;
    if (!lovableKey || !twilioKey) {
      return { status: "fallback_link", detail: "twilio_keys_missing" };
    }
    try {
      const res = await fetch(`${this.gateway}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": twilioKey,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(params),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("Twilio error", res.status, text);
        return { status: "failed", detail: `twilio_${res.status}` };
      }
      return { status: "sent" };
    } catch (err) {
      console.error("Twilio request failed", err);
      return { status: "failed", detail: "twilio_network" };
    }
  }

  async sendWhatsApp(to: string, body: string): Promise<DeliveryResult> {
    const from = process.env.TWILIO_WHATSAPP_FROM;
    if (!from) return { status: "fallback_link", detail: "no_whatsapp_from" };
    return this.post("/Messages.json", {
      To: `whatsapp:${to}`,
      From: `whatsapp:${from}`,
      Body: body,
    });
  }

  async sendSMS(to: string, body: string): Promise<DeliveryResult> {
    const from = process.env.TWILIO_SMS_FROM;
    if (!from) return { status: "fallback_link", detail: "no_sms_from" };
    return this.post("/Messages.json", {
      To: to,
      From: from,
      Body: body,
    });
  }
}

export function getDeliveryProvider(): DeliveryProvider {
  if (process.env.TWILIO_API_KEY && process.env.LOVABLE_API_KEY) {
    return new TwilioProvider();
  }
  return new FallbackProvider();
}
