import clsx from "clsx";
import { forwardRef, type SelectHTMLAttributes } from "react";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={clsx(
        "min-h-11 w-full appearance-none border border-white/25 bg-black px-3 py-2 text-base text-white transition-[border-color,background-color] duration-150 hover:border-white/45 focus:border-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
});
