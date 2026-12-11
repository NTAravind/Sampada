import type { ReactNode } from "react";
import { Brand } from "@/components/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen bg-black text-white lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.72fr)]">
      <section className="hidden border-r border-white/15 p-10 lg:flex lg:flex-col lg:justify-between">
        <Brand />
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
            Production operations / Phase 01
          </p>
          <h1 className="mt-6 text-6xl font-semibold leading-[0.98] tracking-[-0.05em]">
            A clear frame for every production decision.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-white/60">
            Secure workspaces, explicit roles, and one API shared by every
            production team.
          </p>
        </div>
        <p className="text-xs tracking-[0.14em] text-white/40">
          SAMPADA PORTAL · API V1
        </p>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 items-center py-16">
          {children}
        </div>
      </section>
    </main>
  );
}
