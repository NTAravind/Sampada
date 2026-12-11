import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "quiet";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-white bg-white text-black hover:bg-black hover:text-white",
  secondary:
    "border border-white/30 bg-panel text-white hover:border-white hover:bg-black",
  quiet:
    "border border-transparent bg-transparent text-white hover:border-white/30 hover:bg-panel",
};

export function Button({
  className,
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        "inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold tracking-[-0.01em] transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
