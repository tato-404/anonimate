import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { NeonButton } from "@/components/ui/NeonButton";
import { CyberInput, CyberTextarea } from "@/components/ui/CyberInput";
import { GlassCard } from "@/components/ui/GlassCard";
import { createMessage } from "@/lib/messages.functions";

export const Route = createFileRoute("/enviar")({
  component: SendPage,
  head: () => ({
    meta: [
      { title: "Enviar mensagem anônima — Anonimate" },
      {
        name: "description",
        content: "Componha uma mensagem anônima temporária. Escolha canal, destinatário e tempo de vida.",
      },
    ],
  }),
});

type Channel = "whatsapp" | "sms" | "link";
type Step = "channel" | "recipient" | "message" | "expiry" | "transmit" | "done";

const DURATIONS: { value: number; label: string }[] = [
  { value: 60, label: "1 minuto" },
  { value: 300, label: "5 minutos" },
  { value: 3600, label: "1 hora" },
  { value: 86400, label: "24 horas" },
];

function SendPage() {
  const send = useServerFn(createMessage);
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("channel");
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [duration, setDuration] = useState<number>(300);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    shareUrl: string;
    deliveryStatus: string;
    waFallback: string | null;
  } | null>(null);

  async function handleSubmit() {
    setError(null);
    setStep("transmit");
    try {
      const res = await send({
        data: {
          channel,
          recipient: channel === "link" ? undefined : recipient.trim(),
          message: message.trim(),
          durationSeconds: duration,
        },
      });
      // small delay for cinematic feel
      await new Promise((r) => setTimeout(r, 1600));
      setResult(res);
      setStep("done");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "falha desconhecida";
      setError(msg);
      setStep("expiry");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <Link to="/" className="font-mono text-xs uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]">
          ← anonimate
        </Link>
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
          step {indexFor(step)}/4
        </div>
      </header>

      <section className="relative mt-16 flex-1">
        <AnimatePresence mode="wait">
          {step === "channel" && (
            <Frame key="channel" title="canal de transmissão">
              <div className="grid gap-3 sm:grid-cols-3">
                {(["whatsapp", "sms", "link"] as Channel[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setChannel(c);
                      setStep(c === "link" ? "message" : "recipient");
                    }}
                    className="group relative border border-[color:var(--border)] p-6 text-left transition hover:border-[color:var(--neon)]/60 hover:bg-[color:var(--neon)]/5"
                  >
                    <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
                      via
                    </span>
                    <p className="mt-2 font-display text-xl text-[color:var(--foreground)] group-hover:text-[color:var(--neon)]">
                      {labelFor(c)}
                    </p>
                  </button>
                ))}
              </div>
            </Frame>
          )}

          {step === "recipient" && (
            <Frame key="recipient" title="destinatário">
              <p className="text-xs text-[color:var(--muted-foreground)]">
                número internacional, ex.: +5511999999999
              </p>
              <div className="mt-6">
                <CyberInput
                  autoFocus
                  type="tel"
                  inputMode="tel"
                  placeholder="+55 11 99999 9999"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
              </div>
              <Nav onBack={() => setStep("channel")} onNext={() => setStep("message")} disabled={recipient.trim().length < 8} />
            </Frame>
          )}

          {step === "message" && (
            <Frame key="message" title="a mensagem">
              <p className="text-xs text-[color:var(--muted-foreground)]">
                até 500 caracteres · ela nunca será associada a você
              </p>
              <div className="mt-6">
                <CyberTextarea
                  autoFocus
                  rows={5}
                  maxLength={500}
                  placeholder="o que você nunca diria de cara limpa..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <div className="mt-2 text-right font-mono text-[10px] text-[color:var(--muted-foreground)]">
                  {message.length}/500
                </div>
              </div>
              <Nav
                onBack={() => setStep(channel === "link" ? "channel" : "recipient")}
                onNext={() => setStep("expiry")}
                disabled={message.trim().length === 0}
              />
            </Frame>
          )}

          {step === "expiry" && (
            <Frame key="expiry" title="tempo de vida">
              <p className="text-xs text-[color:var(--muted-foreground)]">
                quando a pessoa abrir, o contador começa. ao zerar, a mensagem se desfaz.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d.value}
                    onClick={() => setDuration(d.value)}
                    className={`border px-4 py-4 text-left font-mono text-sm uppercase tracking-[0.2em] transition ${
                      duration === d.value
                        ? "border-[color:var(--neon)] text-[color:var(--neon)] glow-neon"
                        : "border-[color:var(--border)] text-[color:var(--foreground)] hover:border-[color:var(--neon)]/50"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {error && (
                <p className="mt-4 font-mono text-xs text-[color:var(--danger)]">{error}</p>
              )}
              <div className="mt-8 flex items-center justify-between">
                <NeonButton variant="ghost" onClick={() => setStep("message")}>
                  ← voltar
                </NeonButton>
                <NeonButton onClick={handleSubmit}>transmitir</NeonButton>
              </div>
            </Frame>
          )}

          {step === "transmit" && <TransmissionScreen key="transmit" />}

          {step === "done" && result && (
            <Frame key="done" title="transmissão concluída">
              <DonePanel
                result={result}
                channel={channel}
                onNew={() => {
                  setResult(null);
                  setMessage("");
                  setRecipient("");
                  setStep("channel");
                }}
                onView={() => navigate({ to: result.shareUrl.replace(/^.*?(\/m\/.*)$/, "$1") as never })}
              />
            </Frame>
          )}
        </AnimatePresence>
      </section>
    </main>
  );
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -16, filter: "blur(8px)" }}
      transition={{ duration: 0.45 }}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
        // {title}
      </p>
      <GlassCard className="mt-4">{children}</GlassCard>
    </motion.div>
  );
}

function Nav({
  onBack,
  onNext,
  disabled,
}: {
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-8 flex items-center justify-between">
      <NeonButton variant="ghost" onClick={onBack}>
        ← voltar
      </NeonButton>
      <NeonButton onClick={onNext} disabled={disabled}>
        seguir →
      </NeonButton>
    </div>
  );
}

function TransmissionScreen() {
  return (
    <motion.div
      key="transmit"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative"
    >
      <GlassCard className="scanlines overflow-hidden text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--neon)] flicker">
          transmitindo pacote criptografado
        </p>
        <div className="mt-8 space-y-3 font-mono text-xs text-[color:var(--muted-foreground)]">
          {[
            "▣ derivando chave AES-256-GCM",
            "▣ embaralhando vetores de inicialização",
            "▣ encerrando vínculo com remetente",
            "▣ abrindo canal anônimo",
          ].map((line, i) => (
            <motion.p
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.3 }}
              className="text-left"
            >
              <span className="text-[color:var(--neon)]/70">$</span> {line}
            </motion.p>
          ))}
        </div>
        <div className="mt-8 h-[2px] w-full overflow-hidden bg-[color:var(--border)]">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            className="h-full w-1/3 bg-[color:var(--neon)] shadow-[0_0_12px_var(--neon)]"
          />
        </div>
      </GlassCard>
    </motion.div>
  );
}

function DonePanel({
  result,
  channel,
  onNew,
  onView,
}: {
  result: { shareUrl: string; deliveryStatus: string; waFallback: string | null };
  channel: Channel;
  onNew: () => void;
  onView: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const sent = result.deliveryStatus === "sent";
  const failed = result.deliveryStatus === "failed";

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--neon)]">
          {sent
            ? "▣ entregue silenciosamente"
            : failed
              ? "▣ entrega falhou — use o link"
              : "▣ link gerado · entrega manual"}
        </p>
        <p className="mt-3 text-sm text-[color:var(--muted-foreground)]">
          {sent
            ? "a pessoa já recebeu uma notificação anônima."
            : "compartilhe o link abaixo. ele só pode ser aberto uma vez."}
        </p>
      </div>

      <div className="border border-[color:var(--border)] bg-[color:var(--input)]/40 p-4">
        <p className="break-all font-mono text-xs text-[color:var(--neon)]">{result.shareUrl}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <NeonButton
          onClick={async () => {
            await navigator.clipboard.writeText(result.shareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? "copiado" : "copiar link"}
        </NeonButton>
        {channel === "whatsapp" && result.waFallback && !sent && (
          <a href={result.waFallback} target="_blank" rel="noreferrer">
            <NeonButton variant="soft">abrir whatsapp</NeonButton>
          </a>
        )}
        <NeonButton variant="ghost" onClick={onView}>
          pré-visualizar
        </NeonButton>
      </div>

      <button
        onClick={onNew}
        className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]"
      >
        + nova mensagem
      </button>
    </div>
  );
}

function indexFor(step: Step): number {
  const map: Record<Step, number> = {
    channel: 1,
    recipient: 2,
    message: 2,
    expiry: 3,
    transmit: 4,
    done: 4,
  };
  return map[step];
}

function labelFor(c: Channel) {
  if (c === "whatsapp") return "WhatsApp";
  if (c === "sms") return "SMS";
  return "Link";
}
