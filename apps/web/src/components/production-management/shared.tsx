"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";

export function useProduction(productionId: string) {
  return useQuery({
    queryKey: ["production", productionId],
    queryFn: () => getWebApiClient().productions.get(productionId),
  });
}

export function ManagementHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 border-b border-white/15 pb-7 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 text-sm leading-6 text-white/55 sm:text-base">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function ResourceError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="border border-white/25 bg-panel p-5" role="alert">
      <p className="text-sm font-semibold">This view could not be loaded.</p>
      <p className="mt-2 text-sm text-white/60">
        {getApiErrorMessage(error)}
      </p>
      <Button
        className="mt-5"
        variant="secondary"
        onClick={onRetry}
      >
        Try again
      </Button>
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="border border-dashed border-white/20 px-5 py-12 text-center">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/50">
        {description}
      </p>
    </div>
  );
}

export function LoadingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="divide-y divide-white/10" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="min-h-24 animate-pulse py-6">
          <div className="h-4 w-48 bg-white/10" />
          <div className="mt-3 h-3 w-64 bg-white/5" />
        </div>
      ))}
    </div>
  );
}

export function formatDate(value: string | null): string {
  if (!value) {
    return "No date";
  }
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

export function formatCurrency(
  amount: number | null,
  currency = "INR",
): string {
  if (amount === null) {
    return "Not set";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
