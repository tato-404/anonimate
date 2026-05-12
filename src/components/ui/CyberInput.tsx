import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

const baseStyle =
  "w-full bg-transparent border-b border-[color:var(--border)] px-1 py-3 font-mono text-base text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--neon)] focus:shadow-[0_2px_0_-1px_var(--neon)] placeholder:text-[color:var(--muted-foreground)]/60";

export const CyberInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function CyberInput({ className = "", ...rest }, ref) {
    return <input ref={ref} className={`${baseStyle} ${className}`} {...rest} />;
  },
);

export const CyberTextarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function CyberTextarea({ className = "", ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={`${baseStyle} resize-none ${className}`}
      {...rest}
    />
  );
});
