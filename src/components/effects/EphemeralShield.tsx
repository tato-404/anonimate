import { useEffect, useState } from "react";

/**
 * Atmospheric privacy layer:
 * - Blurs the page when the tab is hidden
 * - Disables text selection on protected zones (apply class `ephemeral-protected`)
 * - Renders a diagonal watermark
 * - Heuristically detects DevTools and dims the page
 *
 * Purely psychological — never bypasses real screenshot tools.
 */
export function EphemeralShield({ token }: { token: string }) {
  const [hidden, setHidden] = useState(false);
  const [devtools, setDevtools] = useState(false);

  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);

    const id = window.setInterval(() => {
      const wDiff = window.outerWidth - window.innerWidth;
      const hDiff = window.outerHeight - window.innerHeight;
      setDevtools(wDiff > 200 || hDiff > 200);
    }, 1500);

    document.documentElement.style.setProperty("transition", "filter 600ms ease");
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.filter = hidden ? "blur(20px) brightness(0.4)" : "";
    return () => {
      document.documentElement.style.filter = "";
    };
  }, [hidden]);

  const short = token.slice(0, 8);

  return (
    <>
      {/* watermark */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[40] select-none overflow-hidden"
        style={{ mixBlendMode: "overlay" }}
      >
        <div
          className="absolute inset-0 grid place-items-center"
          style={{
            transform: "rotate(-22deg) scale(1.2)",
          }}
        >
          <div className="grid grid-cols-3 gap-x-24 gap-y-20 font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--neon)]/15">
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i}>this moment is temporary · {short}</span>
            ))}
          </div>
        </div>
      </div>

      {devtools && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.5em] text-[color:var(--danger)]">
            // presença detectada
          </p>
        </div>
      )}
    </>
  );
}
