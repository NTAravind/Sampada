import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

const foundationCapabilities = [
  "Production-scoped workspaces",
  "Server-enforced roles and capabilities",
  "Shared web and mobile API",
  "Auditable membership changes",
];

export default function Home() {
  return (
    <main className="min-h-screen bg-black text-white">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-white/15 px-5 py-4 sm:px-8">
        <Brand />
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center border border-white/30 px-4 text-sm font-semibold transition-[border-color,background-color,color] duration-150 hover:border-white hover:bg-white hover:text-black"
        >
          Sign in
        </Link>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
        <div>
          <p className="mb-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/55">
            Cinema production management
          </p>
          <h1 className="max-w-4xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-7xl lg:text-[6.5rem]">
            One workspace for every production decision.
          </h1>
          <p className="mt-8 max-w-2xl text-lg leading-8 text-white/65 sm:text-xl">
            Coordinate people, schedules, shooting records, budgets, and
            creative references from pre-production through post.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="inline-flex">
              <Button className="w-full sm:w-auto">Create account</Button>
            </Link>
            <Link href="/login" className="inline-flex">
              <Button variant="secondary" className="w-full sm:w-auto">
                Open workspace
              </Button>
            </Link>
          </div>
        </div>

        <div className="border border-white/15 bg-panel p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
            Phase 01 / Foundation
          </p>
          <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
            {foundationCapabilities.map((capability, index) => (
              <li
                key={capability}
                className="flex min-h-14 items-center gap-4 py-3 text-sm text-white/80"
              >
                <span className="tabular-nums text-white/35">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {capability}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-3 border-t border-white/15 px-5 py-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>SAMPADA PORTAL</span>
        <span className="tabular-nums">API v1 · 2026</span>
      </footer>
    </main>
  );
}
