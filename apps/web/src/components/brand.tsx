import Link from "next/link";
import clsx from "clsx";

export function Brand({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={clsx(
        "inline-flex min-h-11 items-center gap-3 text-sm font-bold tracking-[0.18em] text-white",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid h-7 w-7 grid-cols-2 border border-white"
      >
        <span className="border-b border-r border-white" />
        <span className="border-b border-white" />
        <span className="border-r border-white" />
        <span />
      </span>
      SAMPADA
    </Link>
  );
}
