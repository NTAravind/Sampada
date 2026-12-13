"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { ProductionManagementNav } from "@/components/production-management/production-management-nav";

export function ProductionManagementShell({
  productionId,
  children,
}: {
  productionId: string;
  children: ReactNode;
}) {
  const api = getWebApiClient();
  const productionQuery = useQuery({
    queryKey: ["production", productionId],
    queryFn: () => api.productions.get(productionId),
  });

  if (productionQuery.isPending) {
    return (
      <div className="animate-pulse" aria-label="Loading production workspace">
        <div className="h-3 w-28 bg-white/10" />
        <div className="mt-10 h-14 w-2/3 max-w-xl bg-white/10" />
        <div className="mt-8 h-12 border-y border-white/10" />
        <div className="mt-10 h-64 border border-white/10 bg-panel" />
      </div>
    );
  }

  if (productionQuery.isError) {
    return (
      <div className="border border-white/30 bg-panel p-6" role="alert">
        <p className="text-lg font-semibold">Production could not be loaded.</p>
        <p className="mt-2 text-sm text-white/60">
          {getApiErrorMessage(
            productionQuery.error,
            "The production may not exist or may not be shared with your account.",
          )}
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            variant="secondary"
            onClick={() => void productionQuery.refetch()}
          >
            Try again
          </Button>
          <Link href="/productions">
            <Button variant="quiet">Back to productions</Button>
          </Link>
        </div>
      </div>
    );
  }

  const production = productionQuery.data;

  return (
    <div className="space-y-8">
      <header className="border-b border-white/15 pb-7">
        <Link
          href="/productions"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50 transition-colors duration-150 hover:text-white"
        >
          ← All productions
        </Link>
        <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="border border-white/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
                {production.status}
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                {production.role.replaceAll("_", " ")}
              </span>
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.05em] text-balance sm:text-6xl">
              {production.name}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-white/55 sm:text-base sm:text-pretty">
              {production.logline ||
                "No logline has been added to this production."}
            </p>
          </div>
          <p className="font-mono text-xs text-white/35">/{production.slug}</p>
        </div>
      </header>

      <ProductionManagementNav
        productionId={productionId}
        role={production.role}
      />
      {children}
    </div>
  );
}
