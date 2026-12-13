"use client";

import {
  CASTING_STATUSES,
  type CastingActorDto,
  type CastingStatus,
} from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";

const statusLabels: Record<CastingStatus, string> = {
  NOT_REACHED_OUT: "Not reached out",
  REACHED_OUT: "Reached out",
  AVAILABLE: "Available",
  IN_CONSIDERATION: "In consideration",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

interface CastingFormValues {
  name: string;
  age: string;
  characterRole: string;
  languages: string;
  email: string;
  phone: string;
  instagramUrl: string;
  auditionNotes: string;
  status: CastingStatus;
}

const emptyValues: CastingFormValues = {
  name: "",
  age: "",
  characterRole: "",
  languages: "",
  email: "",
  phone: "",
  instagramUrl: "",
  auditionNotes: "",
  status: "NOT_REACHED_OUT",
};

export function CastingManagement({
  productionId,
  canManage,
}: {
  productionId: string;
  canManage: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CastingStatus | "">("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const castingQuery = useQuery({
    queryKey: ["production-casting", productionId, search, status],
    queryFn: () =>
      api.casting.list(productionId, {
        pageSize: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(status ? { status } : {}),
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-casting", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (values: CastingFormValues) =>
      api.casting.create(productionId, toCreatePayload(values)),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: CastingFormValues }) =>
      api.casting.update(productionId, id, toUpdatePayload(values)),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.casting.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const photoMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      api.casting.uploadPhoto(productionId, id, file, file.name),
    onSuccess: invalidate,
  });

  const actors = castingQuery.data?.items ?? [];

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Talent"
        title="Casting"
        description="Maintain production-specific casting profiles and audition context. Photos remain in private storage and are exposed only through short-lived signed links."
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add casting profile"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Add casting profile
          </h2>
          <CastingForm
            isPending={createMutation.isPending}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <div className="grid gap-3 border-y border-white/15 py-4 md:grid-cols-[minmax(220px,1fr)_220px]">
        <Input
          aria-label="Search casting profiles"
          placeholder="Search by name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          aria-label="Filter casting profiles by status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as CastingStatus | "")
          }
        >
          <option value="">All statuses</option>
          {CASTING_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
      </div>

      {castingQuery.isPending ? (
        <LoadingRows />
      ) : castingQuery.isError ? (
        <ResourceError
          error={castingQuery.error}
          onRetry={() => void castingQuery.refetch()}
        />
      ) : actors.length === 0 ? (
        <EmptyState
          title="No casting profiles found"
          description="Adjust the filters or add the first casting profile for this production."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {actors.map((actor) => (
            <CastingCard
              key={actor.id}
              actor={actor}
              canManage={canManage}
              isEditing={editingId === actor.id}
              isMutating={
                updateMutation.isPending ||
                deleteMutation.isPending ||
                photoMutation.isPending
              }
              onEdit={() =>
                setEditingId((current) =>
                  current === actor.id ? null : actor.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: actor.id, values })
              }
              onPhoto={(file) => photoMutation.mutate({ id: actor.id, file })}
              onDelete={() => {
                if (window.confirm(`Delete ${actor.name} from casting?`)) {
                  deleteMutation.mutate(actor.id);
                }
              }}
            />
          ))}
        </div>
      )}
      <FieldError
        message={getApiErrorMessage(
          createMutation.error ??
            updateMutation.error ??
            deleteMutation.error ??
            photoMutation.error,
        )}
      />
    </div>
  );
}

function toCreatePayload(values: CastingFormValues) {
  return {
    name: values.name.trim(),
    age: values.age.trim() ? Number(values.age) : null,
    characterRole: values.characterRole.trim() || null,
    languages: parseLanguages(values.languages),
    email: values.email.trim() || null,
    phone: values.phone.trim() || null,
    instagramUrl: values.instagramUrl.trim() || null,
    auditionNotes: values.auditionNotes.trim() || null,
    status: values.status,
  };
}

function toUpdatePayload(values: CastingFormValues) {
  return toCreatePayload(values);
}

function parseLanguages(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function CastingCard({
  actor,
  canManage,
  isEditing,
  isMutating,
  onEdit,
  onSave,
  onPhoto,
  onDelete,
}: {
  actor: CastingActorDto;
  canManage: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onSave: (values: CastingFormValues) => void;
  onPhoto: (file: File) => void;
  onDelete: () => void;
}) {
  return (
    <article className="border border-white/15 bg-panel p-5">
      <div className="flex gap-4">
        <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden border border-white/15 bg-black text-xs font-semibold uppercase tracking-[0.1em] text-white/35">
          {actor.photo ? (
            // The signed URL is short-lived and points to private storage.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={`${actor.name} casting headshot`}
              className="h-full w-full object-cover outline outline-1 outline-white/10"
              src={actor.photo.signedUrl}
            />
          ) : (
            "No photo"
          )}
        </div>
        <div className="min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
            {statusLabels[actor.status]}
          </span>
          <h2 className="mt-2 text-lg font-semibold tracking-[-0.02em]">
            {actor.name}
          </h2>
          <p className="mt-1 text-sm text-white/55">
            {actor.characterRole || "Role not assigned"}
          </p>
        </div>
      </div>
      <dl className="mt-5 grid gap-3 border-t border-white/10 pt-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/35">
            Languages
          </dt>
          <dd className="mt-1 text-white/60">
            {actor.languages.length > 0 ? actor.languages.join(", ") : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/35">
            Age
          </dt>
          <dd className="mt-1 tabular-nums text-white/60">
            {actor.age ?? "—"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/35">
            Contact
          </dt>
          <dd className="mt-1 text-white/60">
            {actor.email ?? "No email"} · {actor.phone ?? "No phone"}
          </dd>
        </div>
      </dl>
      {canManage ? (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <Button variant="secondary" onClick={onEdit}>
            {isEditing ? "Close" : "Edit"}
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center border border-white/30 bg-black px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition-colors duration-150 hover:border-white">
            {actor.photo ? "Replace photo" : "Upload photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={isMutating}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onPhoto(file);
                event.target.value = "";
              }}
            />
          </label>
          <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
            Delete
          </Button>
        </div>
      ) : null}
      {isEditing ? (
        <div className="mt-6 border-l border-white/30 pl-5">
          <CastingForm
            key={actor.id}
            initialValues={{
              name: actor.name,
              age: actor.age === null ? "" : String(actor.age),
              characterRole: actor.characterRole ?? "",
              languages: actor.languages.join(", "),
              email: actor.email ?? "",
              phone: actor.phone ?? "",
              instagramUrl: actor.instagramUrl ?? "",
              auditionNotes: actor.auditionNotes ?? "",
              status: actor.status,
            }}
            isPending={isMutating}
            submitLabel="Save changes"
            onSubmit={onSave}
          />
        </div>
      ) : null}
    </article>
  );
}

function CastingForm({
  initialValues = emptyValues,
  isPending,
  submitLabel = "Add casting profile",
  onSubmit,
}: {
  initialValues?: CastingFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: CastingFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  function setValue<Key extends keyof CastingFormValues>(
    key: Key,
    value: CastingFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (values.name.trim().length < 2) {
          setError("A casting profile name is required.");
          return;
        }
        setError(undefined);
        onSubmit(values);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="casting-name">Name</Label>
        <Input
          id="casting-name"
          value={values.name}
          onChange={(event) => setValue("name", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-role">Character role</Label>
        <Input
          id="casting-role"
          value={values.characterRole}
          onChange={(event) => setValue("characterRole", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-age">Age</Label>
        <Input
          id="casting-age"
          type="number"
          min="0"
          max="120"
          value={values.age}
          onChange={(event) => setValue("age", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-status">Status</Label>
        <Select
          id="casting-status"
          value={values.status}
          onChange={(event) =>
            setValue("status", event.target.value as CastingStatus)
          }
        >
          {CASTING_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-languages">Languages</Label>
        <Input
          id="casting-languages"
          placeholder="English, Tamil"
          value={values.languages}
          onChange={(event) => setValue("languages", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-email">Email</Label>
        <Input
          id="casting-email"
          type="email"
          value={values.email}
          onChange={(event) => setValue("email", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-phone">Phone</Label>
        <Input
          id="casting-phone"
          type="tel"
          value={values.phone}
          onChange={(event) => setValue("phone", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="casting-instagram">Instagram URL</Label>
        <Input
          id="casting-instagram"
          type="url"
          value={values.instagramUrl}
          onChange={(event) => setValue("instagramUrl", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="casting-notes">Audition notes</Label>
        <Textarea
          id="casting-notes"
          value={values.auditionNotes}
          onChange={(event) => setValue("auditionNotes", event.target.value)}
        />
      </div>
      <FieldError message={error} />
      <div>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
