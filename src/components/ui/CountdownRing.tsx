import { useEffect, useState } from "react";

export function CountdownRing({
  destroyAt,
  total,
  onComplete,
}: {
  destroyAt: string;
  total: number;
  onComplete: () => void;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, (new Date(destroyAt).getTime() - Date.now()) / 1000),
  );

  useEffect(() => {
    const id = setInterval(() => {
      const r = Math.max(0, (new Date(destroyAt).getTime() - Date.now()) / 1000);
      setRemaining(r);
      if (r <= 0) {
        clearInterval(id);
        onComplete();
      }
    }, 100);
    return () => clearInterval(id);
  }, [destroyAt, onComplete]);

  const pct = Math.max(0, Math.min(1, remaining / total));
  const circumference = 2 * Math.PI * 54;
  const dash = circumference * pct;

  const mins = Math.floor(remaining / 60);
  const secs = Math.floor(remaining % 60);
  const display = remaining > 60
    ? `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
    : `${remaining.toFixed(1)}s`;

  return (
    <div className="relative h-32 w-32">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r="54" stroke="var(--border)" strokeWidth="2" fill="none" />
        <circle
          cx="60"
          cy="60"
          r="54"
          stroke="var(--neon)"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          style={{
            filter: "drop-shadow(0 0 8px var(--neon))",
            transition: "stroke-dasharray 100ms linear",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-xl text-[color:var(--neon)]">{display}</span>
      </div>
    </div>
  );
}
