import { useEffect, useState } from "react";

export function TypingText({
  text,
  speed = 38,
  className = "",
  onDone,
}: {
  text: string;
  speed?: number;
  className?: string;
  onDone?: () => void;
}) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    let i = 0;
    const id = setInterval(() => {
      i++;
      setShown(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(id);
        onDone?.();
      }
    }, speed);
    return () => clearInterval(id);
  }, [text, speed, onDone]);
  return (
    <span className={className}>
      {shown}
      <span className="ml-0.5 inline-block h-[1em] w-[2px] -translate-y-[2px] bg-[color:var(--neon)] align-middle animate-pulse" />
    </span>
  );
}
