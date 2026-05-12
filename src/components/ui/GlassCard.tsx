import { type HTMLAttributes } from "react";

export function GlassCard({
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`relative glass rounded-lg p-6 shadow-[0_0_60px_-20px_color-mix(in_oklab,var(--neon)_40%,transparent)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
