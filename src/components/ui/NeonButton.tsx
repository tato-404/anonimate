import { motion } from "framer-motion";
import { forwardRef, type ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "neon" | "ghost" | "soft";
};

export const NeonButton = forwardRef<HTMLButtonElement, Props>(function NeonButton(
  { className = "", variant = "neon", children, ...rest },
  ref,
) {
  const base =
    "relative inline-flex items-center justify-center gap-2 px-6 py-3 font-mono text-sm uppercase tracking-[0.2em] transition disabled:opacity-40 disabled:cursor-not-allowed select-none";
  const variants = {
    neon:
      "border border-[color:var(--neon)]/70 text-[color:var(--neon)] glow-neon hover:bg-[color:var(--neon)]/10 hover:pulse-neon",
    ghost:
      "border border-[color:var(--border)] text-[color:var(--foreground)] hover:border-[color:var(--neon)]/60 hover:text-[color:var(--neon)]",
    soft:
      "border border-[color:var(--neon-soft)]/60 text-[color:var(--neon-soft)] hover:bg-[color:var(--neon-soft)]/10",
  };
  return (
    <motion.button
      ref={ref as never}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      className={`${base} ${variants[variant]} ${className}`}
      {...(rest as object)}
    >
      <span className="relative z-10">{children}</span>
    </motion.button>
  );
});
