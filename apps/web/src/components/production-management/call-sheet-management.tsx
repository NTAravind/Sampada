"use client";

import {
  CALL_SHEET_SCENE_COMPLETION_STATUSES,
  CALL_SHEET_STATUSES,
  CONFIRMATION_STATUSES,
  type CallSheetDto,
  type CallSheetStatus,
  type CastingActorDto,
  type ConfirmationStatus,
  type CrewMemberDto,
  type SceneDto,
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
  formatDate,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";

const statusLabels: Record<CallSheetStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const completionLabels = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
} as const;

const confirmationLabels: Record<ConfirmationStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  DECLINED: "Declined",
};

interface CallSheetFormValues {
  status: CallSheetStatus;
  dayLabel: string;
  shootingDate: string;
  crewCall: string;
  firstShot: string;
  estimatedWrap: string;
  basecampLocation: string;
  weather: string;
  sunset: string;
  nearestHospital: string;
  firstAdNotes: string;
  scenes: Array<{
    sceneId: string;
    description: string;
    scheduledTime: string;
    castRequirements: string;
    crewRequirements: string;
    completionStatus: keyof typeof completionLabels;
  }>;
  crew: Array<{
    crewMemberId: string;
    callTime: string;
    hairMakeupWardrobeTime: string;
    onSetTime: string;
    confirmationStatus: ConfirmationStatus;
  }>;
  cast: Array<{
    castingActorId: string;
    callTime: string;
    hairMakeupWardrobeTime: string;
    onSetTime: string;
    confirmationStatus: ConfirmationStatus;
  }>;
}

export function CallSheetManagement({
  productionId,
  canManage,
  canReadCrewDirectory,
  canReadCasting,
  canReadScenes,
}: {
  productionId: string;
  canManage: boolean;
  canReadCrewDirectory: boolean;
  canReadCasting: boolean;
  canReadScenes: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<CallSheetStatus | "">("");
  const [shootingDate, setShootingDate] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const callSheetsQuery = useQuery({
    queryKey: ["production-call-sheets", productionId, status, shootingDate],
    queryFn: () =>
      api.callSheets.list(productionId, {
        pageSize: 100,
        ...(status ? { status } : {}),
        ...(shootingDate ? { shootingDate } : {}),
      }),
  });
  const scenesQuery = useQuery({
    queryKey: ["production-scenes", productionId],
    queryFn: () => api.scenes.list(productionId, { pageSize: 100 }),
    enabled: canManage && canReadScenes,
  });
  const crewQuery = useQuery({
    queryKey: ["production-crew", productionId],
    queryFn: () => api.crew.list(productionId, { pageSize: 100 }),
    enabled: canManage && canReadCrewDirectory,
  });
  const castingQuery = useQuery({
    queryKey: ["production-casting", productionId],
    queryFn: () => api.casting.list(productionId, { pageSize: 100 }),
    enabled: canManage && canReadCasting,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-call-sheets", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (values: CallSheetFormValues) =>
      api.callSheets.create(productionId, toPayload(values)),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: CallSheetFormValues }) =>
      api.callSheets.update(productionId, id, toPayload(values)),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.callSheets.duplicate(productionId, id),
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.callSheets.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const callSheets = callSheetsQuery.data?.items ?? [];
  const scenes = scenesQuery.data?.items ?? [];
  const crew = crewQuery.data?.items ?? [];
  const casting = castingQuery.data?.items ?? [];

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Production schedule"
        title="Call sheets"
        description="Plan daily calls with production-local times, scheduled scenes, crew calls, and cast calls. Duplicate a completed day to carry its participants forward."
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add call sheet"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Add call sheet
          </h2>
          <CallSheetForm
            scenes={scenes}
            crew={crew}
            casting={casting}
            isPending={createMutation.isPending}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <div className="grid gap-3 border-y border-white/15 py-4 md:grid-cols-[220px_200px]">
        <Select
          aria-label="Filter call sheets by status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as CallSheetStatus | "")
          }
        >
          <option value="">All statuses</option>
          {CALL_SHEET_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
        <Input
          aria-label="Filter call sheets by shooting date"
          type="date"
          value={shootingDate}
          onChange={(event) => setShootingDate(event.target.value)}
        />
      </div>

      {callSheetsQuery.isPending ? (
        <LoadingRows />
      ) : callSheetsQuery.isError ? (
        <ResourceError
          error={callSheetsQuery.error}
          onRetry={() => void callSheetsQuery.refetch()}
        />
      ) : callSheets.length === 0 ? (
        <EmptyState
          title="No call sheets found"
          description="Adjust the filters or add the first production call sheet."
        />
      ) : (
        <div className="space-y-5">
          {callSheets.map((callSheet) => (
            <CallSheetCard
              key={callSheet.id}
              callSheet={callSheet}
              scenes={scenes}
              crew={crew}
              casting={casting}
              canManage={canManage}
              isEditing={editingId === callSheet.id}
              isMutating={
                updateMutation.isPending ||
                duplicateMutation.isPending ||
                deleteMutation.isPending
              }
              onEdit={() =>
                setEditingId((current) =>
                  current === callSheet.id ? null : callSheet.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: callSheet.id, values })
              }
              onDuplicate={() => duplicateMutation.mutate(callSheet.id)}
              onDelete={() => {
                if (
                  window.confirm(`Delete ${callSheet.dayLabel} call sheet?`)
                ) {
                  deleteMutation.mutate(callSheet.id);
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
            duplicateMutation.error ??
            deleteMutation.error,
        )}
      />
    </div>
  );
}

function toPayload(values: CallSheetFormValues) {
  return {
    status: values.status,
    dayLabel: values.dayLabel.trim(),
    shootingDate: values.shootingDate,
    crewCall: values.crewCall,
    firstShot: values.firstShot || null,
    estimatedWrap: values.estimatedWrap || null,
    basecampLocation: values.basecampLocation.trim() || null,
    weather: values.weather.trim() || null,
    sunset: values.sunset || null,
    nearestHospital: values.nearestHospital.trim() || null,
    firstAdNotes: values.firstAdNotes.trim() || null,
    scenes: values.scenes.map((scene, position) => ({
      sceneId: scene.sceneId,
      description: scene.description.trim() || null,
      scheduledTime: scene.scheduledTime || null,
      castRequirements: splitRequirements(scene.castRequirements),
      crewRequirements: splitRequirements(scene.crewRequirements),
      completionStatus: scene.completionStatus,
      position,
    })),
    crew: values.crew.map((entry) => ({
      crewMemberId: entry.crewMemberId,
      callTime: entry.callTime,
      hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime || null,
      onSetTime: entry.onSetTime || null,
      confirmationStatus: entry.confirmationStatus,
    })),
    cast: values.cast.map((entry) => ({
      castingActorId: entry.castingActorId,
      callTime: entry.callTime,
      hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime || null,
      onSetTime: entry.onSetTime || null,
      confirmationStatus: entry.confirmationStatus,
    })),
  };
}

function splitRequirements(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function CallSheetCard({
  callSheet,
  scenes,
  crew,
  casting,
  canManage,
  isEditing,
  isMutating,
  onEdit,
  onSave,
  onDuplicate,
  onDelete,
}: {
  callSheet: CallSheetDto;
  scenes: SceneDto[];
  crew: CrewMemberDto[];
  casting: CastingActorDto[];
  canManage: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onSave: (values: CallSheetFormValues) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const sceneById = new Map(scenes.map((scene) => [scene.id, scene] as const));
  return (
    <article className="border border-white/15 bg-panel">
      <div className="grid gap-5 border-b border-white/10 p-5 lg:grid-cols-[minmax(0,1fr)_180px_auto] lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-white/25 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">
              {statusLabels[callSheet.status]}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
              {callSheet.dayLabel}
            </span>
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">
            {formatDate(callSheet.shootingDate)}
          </h2>
          <p className="mt-2 text-sm text-white/50">
            Crew call {callSheet.crewCall}
            {callSheet.firstShot ? ` · First shot ${callSheet.firstShot}` : ""}
            {callSheet.estimatedWrap
              ? ` · Estimated wrap ${callSheet.estimatedWrap}`
              : ""}
          </p>
        </div>
        <dl className="grid gap-2 text-xs">
          <div>
            <dt className="uppercase tracking-[0.12em] text-white/35">
              Basecamp
            </dt>
            <dd className="mt-1 text-white/60">
              {callSheet.basecampLocation || "Not set"}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-[0.12em] text-white/35">
              Weather
            </dt>
            <dd className="mt-1 text-white/60">
              {callSheet.weather || "Not set"}
            </dd>
          </div>
        </dl>
        {canManage ? (
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Button variant="secondary" onClick={onEdit}>
              {isEditing ? "Close" : "Edit"}
            </Button>
            <Button variant="quiet" disabled={isMutating} onClick={onDuplicate}>
              Duplicate
            </Button>
            <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>
      <div className="grid gap-6 p-5 lg:grid-cols-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            Scheduled scenes
          </p>
          {callSheet.scenes.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">No scenes scheduled.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {callSheet.scenes.map((scene) => (
                <li key={scene.id} className="border-l border-white/20 pl-3">
                  <p className="text-sm font-semibold">
                    {sceneById.get(scene.sceneId)?.sceneNumber ?? "Scene"}{" "}
                    {scene.scheduledTime ?? "—"}
                  </p>
                  {scene.description ? (
                    <p className="mt-1 text-xs text-white/45">
                      {scene.description}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            Crew calls
          </p>
          {callSheet.crew.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">No crew assigned.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {callSheet.crew.map((entry) => (
                <li key={entry.id}>
                  <p className="text-sm font-semibold">
                    {entry.name} · {entry.callTime}
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    {entry.title} ·{" "}
                    {confirmationLabels[entry.confirmationStatus]}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            Cast calls
          </p>
          {callSheet.cast.length === 0 ? (
            <p className="mt-3 text-sm text-white/45">No cast assigned.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {callSheet.cast.map((entry) => (
                <li key={entry.id}>
                  <p className="text-sm font-semibold">
                    {entry.name} · {entry.callTime}
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    {entry.characterRole || "Cast"} ·{" "}
                    {confirmationLabels[entry.confirmationStatus]}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {isEditing ? (
        <div className="border-t border-white/10 p-5">
          <CallSheetForm
            key={callSheet.id}
            scenes={scenes}
            crew={crew}
            casting={casting}
            initialValues={fromCallSheet(callSheet)}
            isPending={isMutating}
            submitLabel="Save changes"
            onSubmit={onSave}
          />
        </div>
      ) : null}
    </article>
  );
}

function fromCallSheet(callSheet: CallSheetDto): CallSheetFormValues {
  return {
    status: callSheet.status,
    dayLabel: callSheet.dayLabel,
    shootingDate: callSheet.shootingDate,
    crewCall: callSheet.crewCall,
    firstShot: callSheet.firstShot ?? "",
    estimatedWrap: callSheet.estimatedWrap ?? "",
    basecampLocation: callSheet.basecampLocation ?? "",
    weather: callSheet.weather ?? "",
    sunset: callSheet.sunset ?? "",
    nearestHospital: callSheet.nearestHospital ?? "",
    firstAdNotes: callSheet.firstAdNotes ?? "",
    scenes: callSheet.scenes.map((scene) => ({
      sceneId: scene.sceneId,
      description: scene.description ?? "",
      scheduledTime: scene.scheduledTime ?? "",
      castRequirements: scene.castRequirements.join(", "),
      crewRequirements: scene.crewRequirements.join(", "),
      completionStatus: scene.completionStatus,
    })),
    crew: callSheet.crew.map((entry) => ({
      crewMemberId: entry.crewMemberId,
      callTime: entry.callTime,
      hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime ?? "",
      onSetTime: entry.onSetTime ?? "",
      confirmationStatus: entry.confirmationStatus,
    })),
    cast: callSheet.cast.map((entry) => ({
      castingActorId: entry.castingActorId,
      callTime: entry.callTime,
      hairMakeupWardrobeTime: entry.hairMakeupWardrobeTime ?? "",
      onSetTime: entry.onSetTime ?? "",
      confirmationStatus: entry.confirmationStatus,
    })),
  };
}

function CallSheetForm({
  scenes,
  crew,
  casting,
  initialValues,
  isPending,
  submitLabel = "Add call sheet",
  onSubmit,
}: {
  scenes: SceneDto[];
  crew: CrewMemberDto[];
  casting: CastingActorDto[];
  initialValues?: CallSheetFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: CallSheetFormValues) => void;
}) {
  const [values, setValues] = useState<CallSheetFormValues>(
    initialValues ?? {
      status: "DRAFT",
      dayLabel: "",
      shootingDate: "",
      crewCall: "",
      firstShot: "",
      estimatedWrap: "",
      basecampLocation: "",
      weather: "",
      sunset: "",
      nearestHospital: "",
      firstAdNotes: "",
      scenes: [],
      crew: [],
      cast: [],
    },
  );
  const [error, setError] = useState<string>();

  function setValue<Key extends keyof CallSheetFormValues>(
    key: Key,
    value: CallSheetFormValues[Key],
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
          values.dayLabel.trim().length === 0 ||
          values.shootingDate.length === 0 ||
          values.crewCall.length === 0
        ) {
          setError("Day label, shooting date, and crew call are required.");
          return;
        }
        setError(undefined);
        onSubmit(values);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="call-day-label">Day label</Label>
        <Input
          id="call-day-label"
          value={values.dayLabel}
          onChange={(event) => setValue("dayLabel", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-shooting-date">Shooting date</Label>
        <Input
          id="call-shooting-date"
          type="date"
          value={values.shootingDate}
          onChange={(event) => setValue("shootingDate", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-status">Status</Label>
        <Select
          id="call-status"
          value={values.status}
          onChange={(event) =>
            setValue("status", event.target.value as CallSheetStatus)
          }
        >
          {CALL_SHEET_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-crew-time">Crew call</Label>
        <Input
          id="call-crew-time"
          type="time"
          step="1"
          value={values.crewCall}
          onChange={(event) => setValue("crewCall", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-first-shot">First shot</Label>
        <Input
          id="call-first-shot"
          type="time"
          step="1"
          value={values.firstShot}
          onChange={(event) => setValue("firstShot", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-wrap">Estimated wrap</Label>
        <Input
          id="call-wrap"
          type="time"
          step="1"
          value={values.estimatedWrap}
          onChange={(event) => setValue("estimatedWrap", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-basecamp">Basecamp</Label>
        <Input
          id="call-basecamp"
          value={values.basecampLocation}
          onChange={(event) => setValue("basecampLocation", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-weather">Weather</Label>
        <Input
          id="call-weather"
          value={values.weather}
          onChange={(event) => setValue("weather", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-sunset">Sunset</Label>
        <Input
          id="call-sunset"
          type="time"
          step="1"
          value={values.sunset}
          onChange={(event) => setValue("sunset", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="call-hospital">Nearest hospital</Label>
        <Input
          id="call-hospital"
          value={values.nearestHospital}
          onChange={(event) => setValue("nearestHospital", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="call-notes">First AD notes</Label>
        <Textarea
          id="call-notes"
          value={values.firstAdNotes}
          onChange={(event) => setValue("firstAdNotes", event.target.value)}
        />
      </div>

      <NestedScenesEditor
        scenes={scenes}
        values={values.scenes}
        onChange={(next) => setValue("scenes", next)}
      />
      <NestedCrewEditor
        crew={crew}
        values={values.crew}
        onChange={(next) => setValue("crew", next)}
      />
      <NestedCastEditor
        casting={casting}
        values={values.cast}
        onChange={(next) => setValue("cast", next)}
      />

      <FieldError message={error} />
      <div>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function NestedScenesEditor({
  scenes,
  values,
  onChange,
}: {
  scenes: SceneDto[];
  values: CallSheetFormValues["scenes"];
  onChange: (values: CallSheetFormValues["scenes"]) => void;
}) {
  return (
    <fieldset className="space-y-3 md:col-span-2">
      <div className="flex items-center justify-between">
        <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">
          Scheduled scenes
        </legend>
        <Button
          variant="quiet"
          disabled={scenes.length === 0}
          onClick={() =>
            onChange([
              ...values,
              {
                sceneId: scenes[0]?.id ?? "",
                description: "",
                scheduledTime: "",
                castRequirements: "",
                crewRequirements: "",
                completionStatus: "NOT_STARTED",
              },
            ])
          }
        >
          Add scene
        </Button>
      </div>
      {values.map((entry, index) => (
        <div
          key={index}
          className="grid gap-3 border border-white/15 p-4 lg:grid-cols-2"
        >
          <Select
            aria-label={`Scene ${index + 1}`}
            value={entry.sceneId}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, sceneId: event.target.value }
                    : item,
                ),
              )
            }
          >
            <option value="">Select a scene</option>
            {scenes.map((scene) => (
              <option key={scene.id} value={scene.id}>
                {scene.sceneNumber} · {scene.slugline}
              </option>
            ))}
          </Select>
          <Input
            aria-label={`Scene ${index + 1} time`}
            type="time"
            step="1"
            value={entry.scheduledTime}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, scheduledTime: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Input
            aria-label={`Scene ${index + 1} description`}
            value={entry.description}
            placeholder="Scene description"
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, description: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Select
            aria-label={`Scene ${index + 1} completion`}
            value={entry.completionStatus}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? {
                        ...item,
                        completionStatus: event.target
                          .value as keyof typeof completionLabels,
                      }
                    : item,
                ),
              )
            }
          >
            {CALL_SHEET_SCENE_COMPLETION_STATUSES.map((item) => (
              <option key={item} value={item}>
                {completionLabels[item]}
              </option>
            ))}
          </Select>
          <Input
            aria-label={`Scene ${index + 1} cast requirements`}
            value={entry.castRequirements}
            placeholder="Cast requirements, comma separated"
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, castRequirements: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Input
            aria-label={`Scene ${index + 1} crew requirements`}
            value={entry.crewRequirements}
            placeholder="Crew requirements, comma separated"
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, crewRequirements: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Button
            variant="quiet"
            onClick={() =>
              onChange(values.filter((_, itemIndex) => itemIndex !== index))
            }
          >
            Remove scene
          </Button>
        </div>
      ))}
    </fieldset>
  );
}

function NestedCrewEditor({
  crew,
  values,
  onChange,
}: {
  crew: CrewMemberDto[];
  values: CallSheetFormValues["crew"];
  onChange: (values: CallSheetFormValues["crew"]) => void;
}) {
  return (
    <fieldset className="space-y-3">
      <div className="flex items-center justify-between">
        <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">
          Crew calls
        </legend>
        <Button
          variant="quiet"
          disabled={crew.length === 0}
          onClick={() =>
            onChange([
              ...values,
              {
                crewMemberId: crew[0]?.id ?? "",
                callTime: "",
                hairMakeupWardrobeTime: "",
                onSetTime: "",
                confirmationStatus: "PENDING",
              },
            ])
          }
        >
          Add crew
        </Button>
      </div>
      {values.map((entry, index) => (
        <div key={index} className="grid gap-3 border border-white/15 p-3">
          <Select
            aria-label={`Crew member ${index + 1}`}
            value={entry.crewMemberId}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, crewMemberId: event.target.value }
                    : item,
                ),
              )
            }
          >
            <option value="">Select crew</option>
            {crew.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.title}
              </option>
            ))}
          </Select>
          <Input
            aria-label={`Crew ${index + 1} call time`}
            type="time"
            step="1"
            value={entry.callTime}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, callTime: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Select
            aria-label={`Crew ${index + 1} confirmation`}
            value={entry.confirmationStatus}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? {
                        ...item,
                        confirmationStatus: event.target
                          .value as ConfirmationStatus,
                      }
                    : item,
                ),
              )
            }
          >
            {CONFIRMATION_STATUSES.map((item) => (
              <option key={item} value={item}>
                {confirmationLabels[item]}
              </option>
            ))}
          </Select>
          <Button
            variant="quiet"
            onClick={() =>
              onChange(values.filter((_, itemIndex) => itemIndex !== index))
            }
          >
            Remove crew
          </Button>
        </div>
      ))}
    </fieldset>
  );
}

function NestedCastEditor({
  casting,
  values,
  onChange,
}: {
  casting: CastingActorDto[];
  values: CallSheetFormValues["cast"];
  onChange: (values: CallSheetFormValues["cast"]) => void;
}) {
  return (
    <fieldset className="space-y-3">
      <div className="flex items-center justify-between">
        <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">
          Cast calls
        </legend>
        <Button
          variant="quiet"
          disabled={casting.length === 0}
          onClick={() =>
            onChange([
              ...values,
              {
                castingActorId: casting[0]?.id ?? "",
                callTime: "",
                hairMakeupWardrobeTime: "",
                onSetTime: "",
                confirmationStatus: "PENDING",
              },
            ])
          }
        >
          Add cast
        </Button>
      </div>
      {values.map((entry, index) => (
        <div key={index} className="grid gap-3 border border-white/15 p-3">
          <Select
            aria-label={`Cast member ${index + 1}`}
            value={entry.castingActorId}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, castingActorId: event.target.value }
                    : item,
                ),
              )
            }
          >
            <option value="">Select cast</option>
            {casting.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.name}
                {actor.characterRole ? ` · ${actor.characterRole}` : ""}
              </option>
            ))}
          </Select>
          <Input
            aria-label={`Cast ${index + 1} call time`}
            type="time"
            step="1"
            value={entry.callTime}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, callTime: event.target.value }
                    : item,
                ),
              )
            }
          />
          <Select
            aria-label={`Cast ${index + 1} confirmation`}
            value={entry.confirmationStatus}
            onChange={(event) =>
              onChange(
                values.map((item, itemIndex) =>
                  itemIndex === index
                    ? {
                        ...item,
                        confirmationStatus: event.target
                          .value as ConfirmationStatus,
                      }
                    : item,
                ),
              )
            }
          >
            {CONFIRMATION_STATUSES.map((item) => (
              <option key={item} value={item}>
                {confirmationLabels[item]}
              </option>
            ))}
          </Select>
          <Button
            variant="quiet"
            onClick={() =>
              onChange(values.filter((_, itemIndex) => itemIndex !== index))
            }
          >
            Remove cast
          </Button>
        </div>
      ))}
    </fieldset>
  );
}
