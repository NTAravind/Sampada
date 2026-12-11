"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  productionCreateSchema,
  type ProductionCreateInput,
} from "@sampada/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";

const roleLabels = {
  OWNER: "Owner",
  PRODUCER: "Producer",
  DIRECTOR: "Director",
  FIRST_ASSISTANT_DIRECTOR: "First AD",
  EDITOR: "Editor",
  DOP: "DOP",
  CAMERA: "Camera",
  DIT: "DIT",
  LINE_PRODUCER: "Line producer",
  CREW_MEMBER: "Crew",
} as const;

export function ProductionList() {
  const queryClient = useQueryClient();
  const api = getWebApiClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const productionsQuery = useQuery({
    queryKey: ["productions"],
    queryFn: () => api.productions.list({ pageSize: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (input: ProductionCreateInput) =>
      api.productions.create({
        name: input.name,
        ...(input.slug === undefined ? {} : { slug: input.slug }),
        ...(input.logline === undefined ? {} : { logline: input.logline }),
      }),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["productions"] });
    },
  });

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-6 border-b border-white/15 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
            Production workspaces
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">
            Your productions.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-white/60 sm:text-base">
            Every production has an isolated workspace, explicit roles, and an
            auditable membership trail.
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen((open) => !open)}
          aria-expanded={isCreateOpen}
          variant={isCreateOpen ? "quiet" : "primary"}
        >
          {isCreateOpen ? "Close" : "Create production"}
        </Button>
      </div>

      {isCreateOpen ? (
        <CreateProductionForm
          isPending={createMutation.isPending}
          error={createMutation.error}
          onSubmit={(input) => createMutation.mutate(input)}
        />
      ) : null}

      {productionsQuery.isPending ? (
        <ProductionListSkeleton />
      ) : productionsQuery.isError ? (
        <Panel className="border-white/30" role="alert">
          <p className="text-sm font-semibold">
            Productions could not be loaded.
          </p>
          <p className="mt-2 text-sm text-white/60">
            {getApiErrorMessage(
              productionsQuery.error,
              "Check your connection and try again.",
            )}
          </p>
          <Button
            className="mt-5"
            variant="secondary"
            onClick={() => void productionsQuery.refetch()}
          >
            Try again
          </Button>
        </Panel>
      ) : productionsQuery.data.items.length === 0 ? (
        <Panel className="border-dashed bg-black">
          <p className="text-lg font-semibold">No production workspaces yet.</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/60">
            Create a production to become its owner and invite the rest of the
            team.
          </p>
          <Button className="mt-6" onClick={() => setIsCreateOpen(true)}>
            Create your first production
          </Button>
        </Panel>
      ) : (
        <div className="border-y border-white/15">
          <div className="hidden grid-cols-[minmax(0,1fr)_140px_130px] gap-6 border-b border-white/15 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/45 md:grid">
            <span>Production</span>
            <span>Your role</span>
            <span>Status</span>
          </div>
          <ul className="divide-y divide-white/10">
            {productionsQuery.data.items.map((production) => (
              <li key={production.id}>
                <Link
                  href={`/productions/${production.id}`}
                  className="group grid min-h-28 gap-4 py-6 transition-colors duration-150 hover:bg-panel md:grid-cols-[minmax(0,1fr)_140px_130px] md:items-center md:gap-6 md:px-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="truncate text-xl font-semibold tracking-[-0.02em] text-white group-hover:underline group-hover:decoration-white/35 group-hover:underline-offset-4">
                        {production.name}
                      </span>
                      <span className="border border-white/20 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
                        {production.role}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-6 text-white/55">
                      {production.logline || "No logline has been added."}
                    </p>
                    <p className="mt-3 font-mono text-xs text-white/35">
                      /{production.slug}
                    </p>
                  </div>
                  <p className="text-sm text-white/65 md:text-white/75">
                    <span className="mr-2 text-xs uppercase tracking-[0.12em] text-white/35 md:hidden">
                      Role
                    </span>
                    {roleLabels[production.role]}
                  </p>
                  <p className="text-sm text-white/65">
                    <span className="mr-2 text-xs uppercase tracking-[0.12em] text-white/35 md:hidden">
                      Status
                    </span>
                    {production.status}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CreateProductionForm({
  isPending,
  error,
  onSubmit,
}: {
  isPending: boolean;
  error: unknown;
  onSubmit: (input: ProductionCreateInput) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductionCreateInput>({
    resolver: zodResolver(
      productionCreateSchema.pick({ name: true, logline: true }),
    ),
    defaultValues: { name: "", logline: "" },
  });

  return (
    <Panel>
      <div className="border-b border-white/15 pb-5">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">
          Create a production
        </h2>
        <p className="mt-2 text-sm text-white/55">
          You will become the owner. A unique workspace URL is generated from
          the production name.
        </p>
      </div>
      <form
        className="mt-6 space-y-5"
        onSubmit={handleSubmit((values) => {
          onSubmit({
            name: values.name,
            logline: values.logline?.trim() ? values.logline : null,
          });
          reset({ name: "", logline: "" });
        })}
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="production-name">Production name</Label>
          <Input
            id="production-name"
            placeholder="The Last Light"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="production-logline">Logline</Label>
          <textarea
            id="production-logline"
            rows={3}
            placeholder="A concise description of the production"
            aria-invalid={Boolean(errors.logline)}
            className="w-full resize-y border border-white/25 bg-black px-3 py-2 text-base text-white placeholder:text-white/35 transition-[border-color,background-color] duration-150 hover:border-white/45 focus:border-white focus:outline-none"
            {...register("logline")}
          />
          <FieldError message={errors.logline?.message} />
        </div>
        <FieldError message={getApiErrorMessage(error)} />
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? "Creating…" : "Create production"}
        </Button>
      </form>
    </Panel>
  );
}

function ProductionListSkeleton() {
  return (
    <div
      className="divide-y divide-white/10 border-y border-white/15"
      aria-label="Loading productions"
    >
      {[0, 1, 2].map((item) => (
        <div key={item} className="min-h-28 animate-pulse py-6">
          <div className="h-5 w-56 bg-white/10" />
          <div className="mt-4 h-3 w-full max-w-xl bg-white/5" />
        </div>
      ))}
    </div>
  );
}
