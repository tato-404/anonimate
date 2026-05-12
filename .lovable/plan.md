
# Anonimate v2 — Conversas anônimas temporárias

Transformar o projeto: de "mensagem única que se autodestrói" para "sala de conversa anônima entre 2 pessoas, com timer global, realtime, e convite enviado por email automaticamente".

## 1. Banco de dados (nova migração)

Substituir o modelo `messages` por um modelo de conversa.

```text
conversations
  id, token (único, usado na URL), duration_seconds,
  created_at, started_at (preenchido quando 2º participante entra),
  expires_at (started_at + duration), destroyed_at,
  invite_email (hash opcional), sender_ip_hash, status

participants
  id, conversation_id, anon_label ('a' | 'b'),
  session_token (cookie httpOnly por participante),
  joined_at

messages (efêmera)
  id, conversation_id, sender_label ('a'|'b'),
  ciphertext, iv, created_at

rate_limits  (já existe, manter)
```

- RLS ativo, SEM acesso público; tudo via server functions com `supabaseAdmin`.
- Realtime habilitado em `messages` e `conversations`.
- Cron / função SQL para deletar conversas expiradas (`destroyed_at` ou `expires_at < now()`).

Manter `last_words` para a ticker da landing.

## 2. Email automático (Resend via connector)

- Connector Resend (`standard_connectors--connect resend`) — usa `LOVABLE_API_KEY` + `RESEND_API_KEY` no gateway.
- Server function `sendInviteEmail(token, recipient)` com fallback "modo protótipo" (retorna link p/ copiar) caso connector ausente.
- Template inline minimalista dark (HTML inline-style):
  - Assunto: "alguém escolheu você por alguns minutos."
  - Corpo curto + botão "entrar" → `/c/{token}`
  - Sem branding corporativo.

## 3. Server functions (`src/lib/conversations.functions.ts` + `.server.ts`)

- `createInvite({ channel: 'email', recipient, durationSeconds })` →
  cria conversation + participante "a" (cookie session), envia email, retorna `{ token, sessionToken, deliveryStatus }`.
- `joinConversation({ token })` → se já há 2 participantes recusa; se for o criador retorna sessão "a"; senão cria participante "b" e marca `started_at`+`expires_at`.
- `sendMessage({ token, sessionToken, content })` → valida participante, criptografa, insere.
- `getConversation({ token, sessionToken })` → status, expires_at, partner_present.
- Validação Zod, rate limit por IP (8/h envios, 30/h mensagens).

## 4. Rotas

- `/` landing (manter, ajustar copy "conversa anônima temporária")
- `/enviar` — fluxo 3 passos:
  1. canal (Email ativo, WhatsApp 🔒 "em breve", SMS 🔒 "indisponível no beta")
  2. email + duração (1/5/10/15/30 min)
  3. tela de "transmissão digital" (terminal glitch + frases) → redireciona criador para `/c/{token}`
- `/c/$token` — sala de conversa realtime (substitui `/m/$token`):
  - Timer global discreto no topo (CountdownRing reutilizado, menor)
  - Lista de mensagens (bolhas "você" / "outro", sem nomes)
  - Input minimalista
  - Estados: aguardando outro participante / conectado / expirando (glitch crescente) / destruída → redirect `/expirada`
  - Sem indicadores de digitação/online/visualizado
- `/expirada` — manter, copy "essa conversa não existe mais."
- `/sobre`, `/privacidade`, `/contato` — páginas minimalistas curtas
- Rodapé global no `__root.tsx`

## 5. Componentes novos

- `routes/c.$token.tsx` — sala
- `components/chat/MessageList.tsx`, `MessageBubble.tsx`, `ChatInput.tsx`, `WaitingRoom.tsx`
- `components/send/ChannelStep.tsx` (com locked cards), `TransmissionStep.tsx`
- `components/layout/Footer.tsx`

Reutilizar: ParticleField, GlitchText, TypingText, CountdownRing, GlassCard, NeonButton, CyberInput, AmbientAudio, CustomCursor.

## 6. Realtime

```ts
supabase.channel(`conv:${token}`)
  .on('postgres_changes', { event:'INSERT', schema:'public', table:'messages',
       filter:`conversation_id=eq.${id}` }, ...)
  .on('postgres_changes', { event:'UPDATE', schema:'public', table:'conversations',
       filter:`id=eq.${id}` }, ...)
  .subscribe()
```

Mensagens são lidas no client com sessionToken via server fn `listMessages` (decifra serverside). Ao receber broadcast realtime, refetch incremental.

## 7. Efeitos atmosféricos progressivos

Hook `useExpiryStress(remainingRatio)` aumenta intensidade de glitch / reduz brilho / reduz partículas conforme `remaining/total` cai.

## 8. Áudio

Manter AmbientAudio + adicionar loop ambient sutil sintetizado (oscillator drone -40dB) ativável; mute persistido; muted-by-default em mobile.

## 9. Segurança

- Cookies httpOnly `anonimate_s_{token}` com sessionToken
- Server functions só aceitam mutações com sessionToken válido
- Rate limit por IP hash
- Conversa deletada fisicamente após expiração (cron 1min)

## 10. Ordem de execução

1. Conectar Resend (pedir aprovação) — se recusado, seguir só com fallback "modo protótipo"
2. Migração DB (novas tabelas + realtime + cron)
3. Server functions de conversa + email
4. Atualizar `/enviar` com fluxo novo
5. Criar `/c/$token` + componentes de chat
6. Páginas sobre/privacidade/contato + Footer
7. Ajustar landing copy + ticker
8. QA fluxo completo (criar convite → abrir 2ª aba → trocar mensagens → expirar)
