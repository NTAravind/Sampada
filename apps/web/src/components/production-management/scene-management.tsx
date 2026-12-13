"use client";

import type { SceneDto } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";

interface SceneFormValues {
  sceneNumber: string;
  slugline: string;
  location: string;
  scriptNotes: string;
  sortOrder: string;
}

const emptyValues: SceneFormValues = {
  sceneNumber: "",
  slugline: "",
  location: "",
  scriptNotes: "",
  sortOrder: "0",
};

export function SceneManagement({
  productionId,
  canManage,
}: {
  productionId: string;
  canManage: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const scenesQuery = useQuery({
    queryKey: ["production-scenes", productionId, search],
    queryFn: () =>
      api.scenes.list(productionId, {
        pageSize: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-scenes", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (values: SceneFormValues) =>
      api.scenes.create(productionId, toPayload(values)),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: SceneFormValues }) =>
      api.scenes.update(productionId, id, toPayload(values)),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.scenes.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const scenes = scenesQuery.data?.items ?? [];

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Script breakdown"
        title="Planning scenes"
        description="Build the production’s planning scene list before shooting workflows begin. These records feed call-sheet scheduling without introducing shoot-day capture."
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add scene"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Add planning scene
          </h2>
          <SceneForm
            isPending={createMutation.isPending}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <div className="border-y border-white/15 py-4">
        <Input
          aria-label="Search planning scenes"
          placeholder="Search scene numbers"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {scenesQuery.isPending ? (
        <LoadingRows />
      ) : scenesQuery.isError ? (
        <ResourceError
          error={scenesQuery.error}
          onRetry={() => void scenesQuery.refetch()}
        />
      ) : scenes.length === 0 ? (
        <EmptyState
          title="No planning scenes found"
          description="Adjust the search or add the first planning scene for this production."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {scenes.map((scene) => (
            <SceneRow
              key={scene.id}
              scene={scene}
              canManage={canManage}
              isEditing={editingId === scene.id}
              isMutating={updateMutation.isPending || deleteMutation.isPending}
              onEdit={() =>
                setEditingId((current) =>
                  current === scene.id ? null : scene.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: scene.id, values })
              }
              onDelete={() => {
                if (
                  window.confirm(
                    `Delete scene ${scene.sceneNumber}? Referenced scenes cannot be deleted.`,
                  )
                ) {
                  deleteMutation.mutate(scene.id);
                }
              }}
            />
          ))}
        </div>
      )}
      <FieldError
        message={getApiErrorMessage(
          createMutation.error ?? updateMutation.error ?? deleteMutation.error,
        )}
      />
    </div>
  );
}

function toPayload(values: SceneFormValues) {
  return {
    sceneNumber: values.sceneNumber.trim(),
    slugline: values.slugline.trim(),
    location: values.location.trim() || null,
    scriptNotes: values.scriptNotes.trim() || null,
    sortOrder: Number(values.sortOrder),
  };
}

function SceneRow({
  scene,
  canManage,
  isEditing,
  isMutating,
  onEdit,
  onSave,
  onDelete,
}: {
  scene: SceneDto;
  canManage: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onSave: (values: SceneFormValues) => void;
  onDelete: () => void;
}) {
  return (
    <article className="py-6">
      <div className="grid gap-5 lg:grid-cols-[90px_minmax(0,1fr)_100px_auto] lg:items-center">
        <span className="border border-white/25 px-3 py-2 text-center text-sm font-semibold tabular-nums">
          {scene.sceneNumber}
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            {scene.slugline}
          </h2>
          <p className="mt-1 text-sm text-white/45">
            {scene.location || "Location not set"}
          </p>
        </div>
        <p className="text-xs text-white/40">
          <span className="mr-2 uppercase tracking-[0.12em] text-white/30">
            Order
          </span>
          <span className="tabular-nums">{scene.sortOrder}</span>
        </p>
        {canManage ? (
          <div className="flex gap-2 lg:justify-end">
            <Button variant="secondary" onClick={onEdit}>
              {isEditing ? "Close" : "Edit"}
            </Button>
            <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>
      {isEditing ? (
        <div className="mt-6 border-l border-white/30 pl-5">
          <SceneForm
            key={scene.id}
            initialValues={{
              sceneNumber: scene.sceneNumber,
              slugline: scene.slugline,
              location: scene.location ?? "",
              scriptNotes: scene.scriptNotes ?? "",
              sortOrder: String(scene.sortOrder),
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

function SceneForm({
  initialValues = emptyValues,
  isPending,
  submitLabel = "Add scene",
  onSubmit,
}: {
  initialValues?: SceneFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: SceneFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  function setValue<Key extends keyof SceneFormValues>(
    key: Key,
    value: SceneFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (
          values.sceneNumber.trim().length === 0 ||
          values.slugline.trim().length === 0
        ) {
          setError("Scene number and slugline are required.");
          return;
        }
        setError(undefined);
        onSubmit(values);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="scene-number">Scene number</Label>
        <Input
          id="scene-number"
          value={values.sceneNumber}
          onChange={(event) => setValue("sceneNumber", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="scene-order">Sort order</Label>
        <Input
          id="scene-order"
          type="number"
          min="0"
          value={values.sortOrder}
          onChange={(event) => setValue("sortOrder", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="scene-slugline">Slugline</Label>
        <Input
          id="scene-slugline"
          value={values.slugline}
          onChange={(event) => setValue("slugline", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="scene-location">Location</Label>
        <Input
          id="scene-location"
          value={values.location}
          onChange={(event) => setValue("location", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="scene-notes">Script notes</Label>
        <Textarea
          id="scene-notes"
          value={values.scriptNotes}
          onChange={(event) => setValue("scriptNotes", event.target.value)}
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
