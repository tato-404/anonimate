
# Anonimate

Experiência digital de mensagens anônimas temporárias. Visual dark/cyberpunk emocional, mensagens autodestrutivas via link único, envio opcional por WhatsApp/SMS (Twilio) com fallback automático para `wa.me` / cópia manual.

## Stack
- TanStack Start (React 19 + Vite) — já configurado no projeto
- TailwindCSS v4 com tokens semânticos em `src/styles.css`
- Framer Motion (animações) + Howler (áudio leve, com mute)
- Lovable Cloud (Postgres + server functions) — ativar
- Twilio via connector gateway (opcional, fallback automático)

## Estrutura de rotas (`src/routes/`)
- `index.tsx` — Landing cinematográfica (hero, partículas, typing, CTA neon).
- `enviar.tsx` — Fluxo de envio em etapas (canal → destino → mensagem → expiração → transmissão).
- `m.$token.tsx` — Visualização da mensagem (countdown, glitch, autodestrói).
- `expirada.tsx` — Tela "a mensagem desapareceu."
- `__root.tsx` — Shell global: cursor custom, partículas, áudio toggle, modo madrugada, frases filosóficas aleatórias.

## Componentes (`src/components/`)
- `effects/ParticleField.tsx` — partículas leves em canvas.
- `effects/GlitchText.tsx` — texto com glitch sutil.
- `effects/TypingText.tsx` — efeito de digitação.
- `effects/DissolveText.tsx` — letras dissolvendo na expiração.
- `effects/CustomCursor.tsx` — cursor futurista (desativa em touch).
- `effects/NightModeProvider.tsx` — detecta meia-noite, ajusta paleta.
- `ui/NeonButton.tsx`, `ui/GlassCard.tsx`, `ui/CyberInput.tsx`, `ui/CountdownRing.tsx`.
- `send/ChannelStep.tsx`, `send/RecipientStep.tsx`, `send/MessageStep.tsx`, `send/ExpiryStep.tsx`, `send/TransmissionStep.tsx` (animação "transmissão digital").
- `audio/AmbientAudio.tsx` — som ambiente + SFX abrir/expirar com mute persistente.

## Backend (Lovable Cloud)

### Tabela `messages`
| coluna | tipo |
|---|---|
| `id` | uuid PK default `gen_random_uuid()` |
| `token` | text unique (slug curto seguro, gerado server-side) |
| `ciphertext` | text (mensagem cifrada AES-GCM com chave derivada do token — token nunca é salvo em claro) |
| `iv` | text |
| `channel` | text check in (`whatsapp`,`sms`,`link`) |
| `recipient` | text nullable (E.164) |
| `expires_at` | timestamptz |
| `opened_at` | timestamptz nullable |
| `destroy_at` | timestamptz (definido = `opened_at + duration` quando aberto) |
| `duration_seconds` | int |
| `sender_ip_hash` | text (hash + salt server-side) |
| `delivery_status` | text (`pending`,`sent`,`fallback_link`,`failed`) |
| `created_at` | timestamptz default now() |

### Tabela `rate_limits`
- `ip_hash` text, `window_start` timestamptz, `count` int — para limitar envios por IP (ex.: 5 / hora).

### RLS
- Ambas as tabelas com RLS habilitado e **sem** políticas para anon — todo acesso passa por server functions com `supabaseAdmin`. Nada é público.

### Server functions (`src/lib/`)
- `messages.functions.ts`
  - `createMessage` — valida (Zod: número E.164 quando canal != link, mensagem ≤ 500 chars, duração permitida), cifra, gera token, aplica rate limit por IP, dispara envio, retorna `{ token, shareUrl, deliveryStatus }`.
  - `revealMessage` — recebe token, busca, marca `opened_at` + `destroy_at` se primeira abertura, retorna texto decifrado e `destroy_at`. Se já expirou, deleta e retorna `expired`.
  - `destroyMessage` — chamada quando o countdown zera no client; deleta o registro.
- `messages.server.ts` — helpers cripto, hashing IP, geração de token.
- `delivery.server.ts` — provider modular:
  - `interface DeliveryProvider { sendSMS, sendWhatsApp }`
  - `TwilioProvider` (usa gateway `https://connector-gateway.lovable.dev/twilio` quando `TWILIO_API_KEY` + `LOVABLE_API_KEY` presentes).
  - `FallbackProvider` (retorna `fallback_link` — frontend mostra `wa.me` / copy).
  - Seleção automática conforme env disponível.
- Cron (pg_cron) opcional: job a cada minuto que apaga mensagens com `expires_at < now()` ou `destroy_at < now()`.

### Connector
- Chamar `standard_connectors--connect` com `twilio` durante a implementação. Se o usuário pular, o sistema entra em "modo protótipo" automaticamente.

## Fluxo de envio (UX)
1. CTA na landing → `/enviar`.
2. Steps animados (Framer Motion AnimatePresence): canal (WhatsApp/SMS) → destino → mensagem → expiração (1m / 5m / 1h / 24h).
3. Tela de "transmissão digital" (~2s, barras glitch, terminal cyberpunk).
4. Resultado: link único + status (`enviado`, `link manual`). Botões copiar / abrir WhatsApp.

## Fluxo de visualização (`/m/:token`)
1. Loading futurista.
2. `revealMessage` → mensagem aparece com typing + glitch leve.
3. `CountdownRing` elegante (anel SVG + dígitos mono).
4. Som sutil ao abrir (se não mutado).
5. Ao zerar: `DissolveText` desfaz as letras → tela escurece → redirect para `/expirada` ("a mensagem desapareceu.") + chama `destroyMessage`.
6. Se token inválido/expirado de cara → `/expirada`.

## Design tokens (`src/styles.css`)
- `--background`: oklch(0.08 0.01 270) (preto profundo levemente roxo)
- `--foreground`: oklch(0.92 0.02 250)
- `--muted`: oklch(0.18 0.01 270)
- `--neon`: oklch(0.85 0.18 180) (ciano suave)
- `--neon-soft`: oklch(0.75 0.14 320) (magenta melancólico)
- `--danger`: oklch(0.7 0.22 20)
- Tipografia: `Space Grotesk` (display) + `JetBrains Mono` (números/terminal).
- Modo madrugada (00:00–05:00): troca neon ciano por magenta + reduz brilho.

## Extras incluídos
- Frases filosóficas randomizadas no rodapé/loading.
- Cursor custom (crosshair neon) desativado em mobile.
- Microinterações em todos os botões (hover scale, glitch).
- Toggle mute persistente em localStorage.
- Sistema de "últimas palavras" — última mensagem destruída (apenas hora + duração, sem conteúdo) exibida na landing como ticker.

## Detalhes técnicos
- Criptografia AES-GCM com chave derivada do `token` via PBKDF2 — banco nunca contém texto claro.
- Token = 16 bytes base64url, suficiente contra brute-force.
- Validação Zod tanto no server quanto no client.
- Rate limit por IP hasheado dentro do `createMessage`.
- Mensagens nunca listadas, sem endpoint público de busca.
- Mobile-first; partículas e cursor desativados sob `prefers-reduced-motion` ou touch.

## Entregáveis nesta iteração
- Ativar Lovable Cloud + migration das tabelas.
- Conectar Twilio (opcional, com fallback).
- Todas as 4 telas + componentes de efeito + áudio.
- Server functions completas com cripto, rate limit e provider modular.
- README curto explicando modo protótipo vs produção.
