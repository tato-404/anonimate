# Plano — Anonimate v3 (polimento + correções finais)

A maior parte da arquitetura já existe (banco, Resend, realtime, AES-GCM, rotas `/`, `/enviar`, `/c/$token`, `/expirada`, `/sobre`, `/privacidade`, `/contato`). Na rodada anterior já corrigi o **botão aninhado** no landing e o **hydration mismatch (#418)** causado pelo `Math.random()` na frase aleatória, e adicionei logs em `createInvite` / `joinConversation`.

Este plano cobre o que **ainda falta** para entregar a sensação descrita.

## 1. Camada anti-screenshot atmosférica

Novo componente `src/components/effects/EphemeralShield.tsx`, montado dentro de `/c/$token`:

- **Blur ao trocar de aba**: listener `visibilitychange` aplica `filter: blur(20px)` no container da conversa enquanto a aba estiver oculta.
- **`user-select: none`** + `-webkit-touch-callout: none` no wrapper de mensagens (via classe Tailwind utilitária).
- **Watermark discreta** "this moment is temporary · {token curto}" em diagonal, baixa opacidade, `pointer-events: none`, `position: fixed`.
- **Detecção heurística de DevTools** (diferença `outerWidth - innerWidth > 160` checada em intervalo): aplica overlay escuro + mensagem "presença detectada".
- **Distorção contínua sutil**: animação CSS `text-shadow` cíclica nas bolhas (1–2px de offset, intervalo aleatório).

## 2. Deterioração progressiva durante a conversa

Já existe um cálculo de `stress = 1 - ratio` em `c.$token.tsx`. Vou amplificar:

- Reduzir intensidade de `ParticleField` proporcional ao `stress` (passar prop `intensity={1 - stress}`).
- Aumentar `GlitchText` no header quando `stress > 0.6`.
- Reduzir `--neon` glow gradualmente via CSS variable inline.
- Fade da trilha ambient (Howler `volume(1 - stress * 0.7)`).

## 3. Sequência de expiração cinematográfica

Atualmente o redirect para `/expirada` é imediato quando `expiresAt <= now`. Vou adicionar uma fase de ~3s antes do redirect:

- Estado `phase: "alive" | "dissolving" | "gone"`.
- Em `dissolving`: aplicar `DissolveText` em todas as mensagens, fade-out das partículas, fade do áudio, escurecimento gradual.
- Após 3s → chamar `destroyConversation` server-fn → navegar para `/expirada`.

## 4. Áudio refinado (`AmbientAudio`)

- Verificar que `muted` é o padrão no mobile (detectar via `matchMedia("(pointer: coarse)")`).
- Persistir preferência em `localStorage("anonimate.audio")`.
- Adicionar sons curtos: `open.mp3` ao montar a sala, `dissolve.mp3` na expiração (carregados via Howler com `preload`). Como não tenho assets de áudio disponíveis, gerarei tons sintéticos via WebAudio (drone + pad), evitando dependência externa.

## 5. Cursor custom + reduced-motion

`CustomCursor` já existe — garantir que ele respeita `prefers-reduced-motion` e desativa em viewport `< 768px`. Mesma checagem para `ParticleField`.

## 6. Performance / acessibilidade

Hook único `src/hooks/use-atmosphere.ts` que retorna `{ heavyEffects: boolean }` baseado em:
- `prefers-reduced-motion: reduce`
- `navigator.hardwareConcurrency < 4`
- viewport mobile

Componentes pesados (partículas, cursor neon, glitch contínuo) consultam esse hook.

## 7. Validação final do fluxo

Testes manuais documentados (sem framework de E2E):
- `bun run dev` → `/` carrega sem warnings React no console.
- `/enviar` → email + duração → recebe `link` (modo Resend ou fallback) → redireciona para `/c/$token`.
- Abrir o mesmo link em janela anônima → entra como participante B → realtime troca mensagens.
- Ao expirar → sequência de dissolução → `/expirada`.
- Logs no terminal do server: `[createInvite]`, `[joinConversation]`, `[sendMessage]`, `[listMessages]`.

## 8. Logs server adicionais

Acrescentar `console.log`/`console.error` estruturados em `sendMessage` e `listMessages` (já existem em `createInvite` e `joinConversation`).

---

## Detalhes técnicos

- **Sem novas migrations** — schema atual já cobre tudo.
- **Sem novas dependências** — uso WebAudio nativo para o drone, evitando MP3.
- **Anti-DevTools é heurístico**, não bloqueante; objetivo é estético, conforme briefing.
- **SSR-safe**: todos os listeners (`visibilitychange`, `matchMedia`, WebAudio) ficam dentro de `useEffect`, nunca em render.

## Fora de escopo

- E2E automatizado (Playwright/Cypress) — não pedido.
- Bloqueio técnico real de print (impossível em web).
- Suporte WhatsApp/SMS — permanecem visualmente "em breve".
