"use client";

import type {
  ProductionMethod,
  SceneDto,
  ShotDto,
  ShootingStatus,
  TakeDto,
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
import {
  toShotPayload,
  toTakePayload,
  type ShotFormValues,
  type TakeFormValues,
} from "@/components/production-management/shot-payloads";

const shootingStatusLabels: Record<ShootingStatus, string> = {
  YET_TO_SHOOT: "Yet to shoot",
  ONGOING: "Ongoing",
  FINAL_OK: "Final OK",
  RETAKE: "Retake",
};

const productionMethodLabels: Record<ProductionMethod, string> = {
  PRACTICAL: "Practical",
  HYBRID: "Hybrid",
  FULL_VFX: "Full VFX",
};

const emptyShotValues: ShotFormValues = {
  sceneId: "",
  shotNumber: "",
  description: "",
  framing: "",
  lensRig: "",
  productionMethod: "PRACTICAL",
  cameraRollCard: "",
  continuityNotes: "",
};

const emptyTakeValues: TakeFormValues = {
  takeNumber: "1",
  clipFilename: "",
  cameraIdentifier: "",
  takeNotes: "",
  isFinal: false,
};

export function ShotManagement({
  productionId,
  canManage,
  canApprove,
}: {
  productionId: string;
  canManage: boolean;
  canApprove: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ShootingStatus | "">("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const scenesQuery = useQuery({
    queryKey: ["production-scenes", productionId],
    queryFn: () => api.scenes.list(productionId, { pageSize: 100 }),
  });

  const shotsQuery = useQuery({
    queryKey: ["production-shots", productionId, search, statusFilter],
    queryFn: () =>
      api.shots.list(productionId, {
        pageSize: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { shootingStatus: statusFilter } : {}),
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-shots", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (values: ShotFormValues) =>
      api.shots.create(productionId, toShotPayload(values)),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ShotFormValues }) =>
      api.shots.update(productionId, id, toShotPayload(values)),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.shots.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      setExpandedId(null);
      await invalidate();
    },
  });
  const approveMutation = useMutation({
    mutationFn: ({ shotId, takeId }: { shotId: string; takeId: string }) =>
      api.shots.approve(productionId, shotId, { takeId }),
    onSuccess: async () => {
      await invalidate();
      await queryClient.invalidateQueries({
        queryKey: ["production-takes", productionId],
      });
    },
  });

  const shots = shotsQuery.data?.items ?? [];
  const scenes = scenesQuery.data?.items ?? [];
  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    approveMutation.isPending;

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Shooting workflow"
        title="Shots and takes"
        description="Track every shot from setup through approval. Takes are captured per shot, one take becomes final, and directors approve the shot against that take."
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add shot"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">Add shot</h2>
          <ShotForm
            scenes={scenes}
            initialValues={{ ...emptyShotValues, sceneId: scenes[0]?.id ?? "" }}
            isPending={createMutation.isPending}
            showStatus={false}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <div className="flex flex-col gap-3 border-y border-white/15 py-4 sm:flex-row">
        <Input
          aria-label="Search shots"
          placeholder="Search shot numbers or descriptions"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          aria-label="Filter shots by shooting status"
          className="sm:max-w-64"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as ShootingStatus | "")
          }
        >
          <option value="">All statuses</option>
          {(Object.keys(shootingStatusLabels) as ShootingStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {shootingStatusLabels[status]}
              </option>
            ),
          )}
        </Select>
      </div>

      {shotsQuery.isPending ? (
        <LoadingRows />
      ) : shotsQuery.isError ? (
        <ResourceError
          error={shotsQuery.error}
          onRetry={() => void shotsQuery.refetch()}
        />
      ) : shots.length === 0 ? (
        <EmptyState
          title="No shots found"
          description="Adjust the filters or add the first shot for this production."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {shots.map((shot) => (
            <ShotRow
              key={shot.id}
              shot={shot}
              scenes={scenes}
              canManage={canManage}
              canApprove={canApprove}
              productionId={productionId}
              isEditing={editingId === shot.id}
              isExpanded={expandedId === shot.id}
              isMutating={isMutating}
              onToggleEdit={() =>
                setEditingId((current) =>
                  current === shot.id ? null : shot.id,
                )
              }
              onToggleExpand={() =>
                setExpandedId((current) =>
                  current === shot.id ? null : shot.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: shot.id, values })
              }
              onDelete={() => {
                if (
                  window.confirm(
                    `Delete shot ${shot.shotNumber}? Its takes are removed with it.`,
                  )
                ) {
                  deleteMutation.mutate(shot.id);
                }
              }}
              onApprove={(takeId) =>
                approveMutation.mutate({ shotId: shot.id, takeId })
              }
            />
          ))}
        </div>
      )}

      <FieldError
        message={getApiErrorMessage(
          createMutation.error ??
            updateMutation.error ??
            deleteMutation.error ??
            approveMutation.error,
        )}
      />
    </div>
  );
}

function ShotRow({
  shot,
  scenes,
  canManage,
  canApprove,
  productionId,
  isEditing,
  isExpanded,
  isMutating,
  onToggleEdit,
  onToggleExpand,
  onSave,
  onDelete,
  onApprove,
}: {
  shot: ShotDto;
  scenes: SceneDto[];
  canManage: boolean;
  canApprove: boolean;
  productionId: string;
  isEditing: boolean;
  isExpanded: boolean;
  isMutating: boolean;
  onToggleEdit: () => void;
  onToggleExpand: () => void;
  onSave: (values: ShotFormValues) => void;
  onDelete: () => void;
  onApprove: (takeId: string) => void;
}) {
  const scene = scenes.find((candidate) => candidate.id === shot.sceneId);

  return (
    <article className="py-6">
      <div className="grid gap-5 lg:grid-cols-[90px_minmax(0,1fr)_auto] lg:items-start">
        <span className="border border-white/25 px-3 py-2 text-center text-sm font-semibold tabular-nums">
          {shot.shotNumber}
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              {shot.description}
            </h2>
            <span className="border border-white/30 px-2 py-1 text-xs font-semibold uppercase tracking-[0.1em]">
              {shootingStatusLabels[shot.shootingStatus]}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/45">
            {scene
              ? `Scene ${scene.sceneNumber} · ${scene.slugline}`
              : "Scene not set"}
            {shot.framing ? ` · ${shot.framing}` : ""}
            {shot.lensRig ? ` · ${shot.lensRig}` : ""}
          </p>
          <p className="mt-1 text-xs text-white/40">
            {productionMethodLabels[shot.productionMethod]}
            {shot.cameraRollCard ? ` · Roll ${shot.cameraRollCard}` : ""}
            {shot.approvedAt
              ? ` · Approved ${new Intl.DateTimeFormat("en", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }).format(new Date(shot.approvedAt))}`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <Button variant="secondary" onClick={onToggleExpand}>
            {isExpanded ? "Hide takes" : "Takes"}
          </Button>
          {canManage ? (
            <>
              <Button variant="secondary" onClick={onToggleEdit}>
                {isEditing ? "Close" : "Edit"}
              </Button>
              <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {isEditing ? (
        <div className="mt-6 border-l border-white/30 pl-5">
          <ShotForm
            key={shot.id}
            scenes={scenes}
            initialValues={{
              sceneId: shot.sceneId,
              shotNumber: shot.shotNumber,
              description: shot.description,
              framing: shot.framing ?? "",
              lensRig: shot.lensRig ?? "",
              productionMethod: shot.productionMethod,
              cameraRollCard: shot.cameraRollCard ?? "",
              continuityNotes: shot.continuityNotes ?? "",
              shootingStatus: shot.shootingStatus,
            }}
            isPending={isMutating}
            showStatus={shot.shootingStatus !== "FINAL_OK"}
            submitLabel="Save changes"
            onSubmit={onSave}
          />
        </div>
      ) : null}

      {isExpanded ? (
        <div className="mt-6 border-l border-white/30 pl-5">
          <TakesPanel
            productionId={productionId}
            shot={shot}
            canManage={canManage}
            canApprove={canApprove}
            isMutating={isMutating}
            onApprove={onApprove}
          />
        </div>
      ) : null}
    </article>
  );
}

function TakesPanel({
  productionId,
  shot,
  canManage,
  canApprove,
  isMutating,
  onApprove,
}: {
  productionId: string;
  shot: ShotDto;
  canManage: boolean;
  canApprove: boolean;
  isMutating: boolean;
  onApprove: (takeId: string) => void;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const takesQuery = useQuery({
    queryKey: ["production-takes", productionId, shot.id],
    queryFn: () =>
      api.takes.list(productionId, { shotId: shot.id, pageSize: 100 }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-takes", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (values: TakeFormValues) =>
      api.takes.create(productionId, toTakePayload(shot.id, values)),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: TakeFormValues }) =>
      api.takes.update(productionId, id, toTakePayload(shot.id, values)),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.takes.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const takes = takesQuery.data?.items ?? [];
  const nextTakeNumber = takes.reduce(
    (highest, take) => Math.max(highest, take.takeNumber),
    0,
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white/55">
          Takes
        </h3>
        {canManage ? (
          <Button
            variant={isCreateOpen ? "quiet" : "secondary"}
            onClick={() => setIsCreateOpen((open) => !open)}
          >
            {isCreateOpen ? "Close" : "Add take"}
          </Button>
        ) : null}
      </div>

      {isCreateOpen ? (
        <Panel>
          <TakeForm
            initialValues={{
              ...emptyTakeValues,
              takeNumber: String(nextTakeNumber + 1),
            }}
            isPending={createMutation.isPending}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      {takesQuery.isPending ? (
        <LoadingRows count={1} />
      ) : takesQuery.isError ? (
        <ResourceError
          error={takesQuery.error}
          onRetry={() => void takesQuery.refetch()}
        />
      ) : takes.length === 0 ? (
        <EmptyState
          title="No takes recorded"
          description="Add the first take for this shot to start the approval workflow."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {takes.map((take) => (
            <TakeRow
              key={take.id}
              take={take}
              canManage={canManage}
              canApprove={canApprove}
              isEditing={editingId === take.id}
              isMutating={isMutating}
              onToggleEdit={() =>
                setEditingId((current) =>
                  current === take.id ? null : take.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: take.id, values })
              }
              onDelete={() => {
                if (
                  window.confirm(
                    `Delete take ${take.takeNumber}? This cannot be undone.`,
                  )
                ) {
                  deleteMutation.mutate(take.id);
                }
              }}
              onApprove={() => onApprove(take.id)}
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

function TakeRow({
  take,
  canManage,
  canApprove,
  isEditing,
  isMutating,
  onToggleEdit,
  onSave,
  onDelete,
  onApprove,
}: {
  take: TakeDto;
  canManage: boolean;
  canApprove: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onToggleEdit: () => void;
  onSave: (values: TakeFormValues) => void;
  onDelete: () => void;
  onApprove: () => void;
}) {
  return (
    <article className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">
            Take {take.takeNumber}
            {take.isFinal ? (
              <span className="ml-3 border border-white/40 px-2 py-1 text-xs uppercase tracking-[0.1em]">
                Final
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-sm text-white/45">
            {take.clipFilename}
            {take.cameraIdentifier ? ` · ${take.cameraIdentifier}` : ""}
          </p>
          {take.takeNotes ? (
            <p className="mt-1 text-xs text-white/40">{take.takeNotes}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {canApprove && !take.isFinal ? (
            <Button
              variant="primary"
              disabled={isMutating}
              onClick={() => {
                if (
                  window.confirm(
                    `Approve shot with take ${take.takeNumber}? The caller becomes the approver of record.`,
                  )
                ) {
                  onApprove();
                }
              }}
            >
              Approve
            </Button>
          ) : null}
          {canManage ? (
            <>
              <Button variant="secondary" onClick={onToggleEdit}>
                {isEditing ? "Close" : "Edit"}
              </Button>
              <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {isEditing ? (
        <div className="mt-4">
          <TakeForm
            key={take.id}
            initialValues={{
              takeNumber: String(take.takeNumber),
              clipFilename: take.clipFilename,
              cameraIdentifier: take.cameraIdentifier ?? "",
              takeNotes: take.takeNotes ?? "",
              isFinal: take.isFinal,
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

function ShotForm({
  scenes,
  initialValues = emptyShotValues,
  isPending,
  showStatus = true,
  submitLabel = "Add shot",
  onSubmit,
}: {
  scenes: SceneDto[];
  initialValues?: ShotFormValues;
  isPending: boolean;
  showStatus?: boolean;
  submitLabel?: string;
  onSubmit: (values: ShotFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  // The scene list can resolve after the form mounts. Fall back to the first
  // scene so the default selection and the submitted payload agree.
  const sceneId = values.sceneId || (scenes[0]?.id ?? "");

  function setValue<Key extends keyof ShotFormValues>(
    key: Key,
    value: ShotFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!sceneId) {
          setError("A planning scene is required before adding a shot.");
          return;
        }
        if (values.shotNumber.trim().length === 0) {
          setError("Shot number is required.");
          return;
        }
        if (values.description.trim().length === 0) {
          setError("Shot description is required.");
          return;
        }
        setError(undefined);
        onSubmit({ ...values, sceneId });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="shot-scene">Scene</Label>
        <Select
          id="shot-scene"
          value={sceneId}
          onChange={(event) => setValue("sceneId", event.target.value)}
        >
          <option value="">Select a scene</option>
          {scenes.map((scene) => (
            <option key={scene.id} value={scene.id}>
              {scene.sceneNumber} · {scene.slugline}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="shot-number">Shot number</Label>
        <Input
          id="shot-number"
          value={values.shotNumber}
          onChange={(event) => setValue("shotNumber", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="shot-description">Description</Label>
        <Input
          id="shot-description"
          value={values.description}
          onChange={(event) => setValue("description", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="shot-framing">Framing</Label>
        <Input
          id="shot-framing"
          value={values.framing}
          onChange={(event) => setValue("framing", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="shot-lens">Lens rig</Label>
        <Input
          id="shot-lens"
          value={values.lensRig}
          onChange={(event) => setValue("lensRig", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="shot-method">Production method</Label>
        <Select
          id="shot-method"
          value={values.productionMethod}
          onChange={(event) =>
            setValue("productionMethod", event.target.value as ProductionMethod)
          }
        >
          {(Object.keys(productionMethodLabels) as ProductionMethod[]).map(
            (method) => (
              <option key={method} value={method}>
                {productionMethodLabels[method]}
              </option>
            ),
          )}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="shot-roll">Camera roll / card</Label>
        <Input
          id="shot-roll"
          value={values.cameraRollCard}
          onChange={(event) => setValue("cameraRollCard", event.target.value)}
        />
      </div>
      {showStatus ? (
        <div className="space-y-2">
          <Label htmlFor="shot-status">Shooting status</Label>
          <Select
            id="shot-status"
            value={values.shootingStatus ?? "YET_TO_SHOOT"}
            onChange={(event) =>
              setValue("shootingStatus", event.target.value as ShootingStatus)
            }
          >
            {(Object.keys(shootingStatusLabels) as ShootingStatus[])
              .filter((status) => status !== "FINAL_OK")
              .map((status) => (
                <option key={status} value={status}>
                  {shootingStatusLabels[status]}
                </option>
              ))}
          </Select>
        </div>
      ) : null}
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="shot-notes">Continuity notes</Label>
        <Textarea
          id="shot-notes"
          value={values.continuityNotes}
          onChange={(event) => setValue("continuityNotes", event.target.value)}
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

function TakeForm({
  initialValues = emptyTakeValues,
  isPending,
  submitLabel = "Add take",
  onSubmit,
}: {
  initialValues?: TakeFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: TakeFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  function setValue<Key extends keyof TakeFormValues>(
    key: Key,
    value: TakeFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (Number(values.takeNumber) < 1) {
          setError("Take number must be a positive integer.");
          return;
        }
        if (values.clipFilename.trim().length === 0) {
          setError("Clip filename is required.");
          return;
        }
        setError(undefined);
        onSubmit(values);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="take-number">Take number</Label>
        <Input
          id="take-number"
          type="number"
          min="1"
          value={values.takeNumber}
          onChange={(event) => setValue("takeNumber", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="take-camera">Camera</Label>
        <Input
          id="take-camera"
          value={values.cameraIdentifier}
          onChange={(event) => setValue("cameraIdentifier", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="take-clip">Clip filename</Label>
        <Input
          id="take-clip"
          value={values.clipFilename}
          onChange={(event) => setValue("clipFilename", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="take-notes">Take notes</Label>
        <Textarea
          id="take-notes"
          value={values.takeNotes}
          onChange={(event) => setValue("takeNotes", event.target.value)}
        />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={values.isFinal}
          onChange={(event) => setValue("isFinal", event.target.checked)}
          className="h-4 w-4 appearance-none border border-white/40 bg-black checked:border-white checked:bg-white"
        />
        Mark as final take
      </label>
      <FieldError message={error} />
      <div>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
