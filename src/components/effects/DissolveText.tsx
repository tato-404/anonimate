import { motion } from "framer-motion";

export function DissolveText({ text, className = "" }: { text: string; className?: string }) {
  const chars = Array.from(text);
  return (
    <span className={className} aria-label={text}>
      {chars.map((c, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          animate={{ opacity: 0, y: -14, filter: "blur(6px)" }}
          transition={{ delay: i * 0.015, duration: 1.2, ease: "easeOut" }}
          className="inline-block"
        >
          {c === " " ? "\u00a0" : c}
        </motion.span>
      ))}
    </span>
  );
}
