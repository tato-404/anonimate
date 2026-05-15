// Email delivery via Resend through the Lovable connector gateway.
// Falls back to "prototype mode" (returns a copyable link) if the connector is not configured.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

export type DeliveryResult =
  | { status: "sent"; provider: "resend"; id?: string }
  | { status: "fallback"; provider: "manual"; reason: string };

export async function sendInviteEmail(opts: {
  to: string;
  link: string;
  durationLabel: string;
}): Promise<DeliveryResult> {
  const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
  const RESEND_API_KEY = process.env.RESEND_API_KEY;

  if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
    return { status: "fallback", provider: "manual", reason: "no_provider" };
  }

  const html = renderInviteHtml(opts.link, opts.durationLabel);

  try {
    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": RESEND_API_KEY,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "anonimate <onboarding@resend.dev>",
        to: [opts.to],
        subject: "alguém escolheu você por alguns minutos.",
        html,
        text: `essa conversa desaparecerá em breve.\n\nentrar: ${opts.link}`,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error("[email] resend gateway error", res.status, body);
      return { status: "fallback", provider: "manual", reason: `gateway_${res.status}` };
    }
    const data = (await res.json()) as { id?: string };
    return { status: "sent", provider: "resend", id: data.id };
  } catch (err) {
    console.error("[email] gateway exception", err);
    return { status: "fallback", provider: "manual", reason: "exception" };
  }
}

function renderInviteHtml(link: string, durationLabel: string): string {
  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#0a0a10;font-family:'JetBrains Mono',ui-monospace,monospace;color:#d8e6ee;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a10;padding:48px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" style="max-width:480px;background:#0d0e16;border:1px solid #1d2030;border-radius:8px;padding:40px 32px;">
          <tr><td>
            <p style="margin:0;font-size:11px;letter-spacing:0.4em;text-transform:uppercase;color:#5a6172;">// anonimate</p>
            <h1 style="margin:24px 0 0;font-family:'Space Grotesk',Arial,sans-serif;font-size:22px;font-weight:500;line-height:1.3;color:#e8f4f8;">
              alguém escolheu você por alguns minutos.
            </h1>
            <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#9aa3b2;">
              uma conversa anônima e temporária está esperando. nenhum nome. nenhum perfil.<br/>
              dura ${durationLabel} e desaparece para sempre.
            </p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:36px 0 0;">
              <tr><td>
                <a href="${link}" style="display:inline-block;padding:14px 28px;background:transparent;border:1px solid #6dd5ed;color:#6dd5ed;text-decoration:none;font-size:12px;letter-spacing:0.3em;text-transform:uppercase;border-radius:2px;">
                  entrar
                </a>
              </td></tr>
            </table>
            <p style="margin:36px 0 0;font-size:11px;line-height:1.6;color:#5a6172;">
              ou cole no navegador:<br/>
              <span style="color:#7a8395;word-break:break-all;">${link}</span>
            </p>
            <hr style="margin:36px 0 0;border:none;border-top:1px solid #1d2030;"/>
            <p style="margin:24px 0 0;font-size:10px;letter-spacing:0.3em;text-transform:uppercase;color:#3f4554;">
              essa conversa não existirá depois.
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}
