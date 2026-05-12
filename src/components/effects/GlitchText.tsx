import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export function GlitchText({
  children,
  className = "",
  intensity = 0.04,
}: {
  children: string;
  className?: string;
  intensity?: number;
}) {
  const [glitching, setGlitching] = useState(false);
  useEffect(() => {
    const id = setInterval(() => {
      if (Math.random() < intensity * 10) {
        setGlitching(true);
        setTimeout(() => setGlitching(false), 120);
      }
    }, 800);
    return () => clearInterval(id);
  }, [intensity]);

  return (
    <span className={`relative inline-block ${className}`}>
      <span className="relative z-10">{children}</span>
      {glitching && (
        <>
          <span
            aria-hidden
            className="absolute inset-0 z-0 text-[color:var(--neon)] opacity-70"
            style={{ transform: "translate(-2px, 0)", clipPath: "inset(40% 0 35% 0)" }}
          >
            {children}
          </span>
          <span
            aria-hidden
            className="absolute inset-0 z-0 text-[color:var(--neon-soft)] opacity-70"
            style={{ transform: "translate(2px, 0)", clipPath: "inset(55% 0 20% 0)" }}
          >
            {children}
          </span>
        </>
      )}
    </span>
  );
}

export function GlitchBlock({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, filter: "blur(8px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.8 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
