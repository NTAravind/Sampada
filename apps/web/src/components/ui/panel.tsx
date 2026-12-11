import clsx from "clsx";
import type { HTMLAttributes } from "react";

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx(
        "border border-white/15 bg-panel p-5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] sm:p-6",
        className,
      )}
      {...props}
    />
  );
}
