import clsx from "clsx";
import type { LabelHTMLAttributes } from "react";

export function Label({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={clsx(
        "text-xs font-semibold uppercase tracking-[0.14em] text-white/65",
        className,
      )}
      {...props}
    />
  );
}
