"use client";

import type {
  EditEntryDto,
  EditEntryStatus,
  ShotDto,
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
  emptyEditEntryValues,
  toEditEntryPayload,
  type EditEntryFormValues,
  type EditEntryPayload,
} from "@/components/production-management/edit-payloads";

const editEntryStatusLabels: Record<EditEntryStatus, string> = {
  PENDING: "Pending",
  SELECTED: "Selected",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

export function EditManagement({
  productionId,
  canManage,
}: {
  productionId: string;
  canManage: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<EditEntryStatus | "">("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const shotsQuery = useQuery({
    queryKey: ["production-shots", productionId],
    queryFn: () => api.shots.list(productionId, { pageSize: 100 }),
  });

  const takesQuery = useQuery({
    queryKey: ["production-takes", productionId],
    queryFn: () => api.takes.list(productionId, { pageSize: 100 }),
  });

  const entriesQuery = useQuery({
    queryKey: ["production-edit-entries", productionId, search, statusFilter],
    queryFn: () =>
      api.editEntries.list(productionId, {
        pageSize: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-edit-entries", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (payload: EditEntryPayload) =>
      api.editEntries.create(productionId, payload),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EditEntryPayload }) =>
      api.editEntries.update(productionId, id, payload),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.editEntries.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const summaryMutation = useMutation({
    mutationFn: (format: "csv" | "edl") =>
      format === "csv"
        ? api.editEntries.summaryCsv(productionId)
        : api.editEntries.summaryEdl(productionId),
    onSuccess: (body, format) => {
      downloadSummary(body, format);
    },
  });

  const entries = entriesQuery.data?.items ?? [];
  const shots = shotsQuery.data?.items ?? [];
  const takes = takesQuery.data?.items ?? [];
  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    summaryMutation.isPending;

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Editorial workflow"
        title="Cut list"
        description="Build the assembly order for the production. Every shot carries an editorial status, an optional selected take, timecodes, and notes for the conform team."
        action={
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Button
                onClick={() => setIsCreateOpen((open) => !open)}
                variant={isCreateOpen ? "quiet" : "primary"}
              >
                {isCreateOpen ? "Close" : "Add entry"}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              disabled={isMutating}
              onClick={() => summaryMutation.mutate("csv")}
            >
              {summaryMutation.isPending && summaryMutation.variables === "csv"
                ? "Preparing…"
                : "Download CSV"}
            </Button>
            <Button
              variant="secondary"
              disabled={isMutating}
              onClick={() => summaryMutation.mutate("edl")}
            >
              {summaryMutation.isPending && summaryMutation.variables === "edl"
                ? "Preparing…"
                : "Download EDL"}
            </Button>
          </div>
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Add cut list entry
          </h2>
          <EditEntryForm
            shots={shots}
            takes={takes}
            initialValues={emptyEditEntryValues}
            isPending={createMutation.isPending}
            formId="edit-new"
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <div className="flex flex-col gap-3 border-y border-white/15 py-4 sm:flex-row">
        <Input
          aria-label="Search cut list entries"
          placeholder="Search shot numbers, clips, or notes"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          aria-label="Filter cut list entries by status"
          className="sm:max-w-64"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as EditEntryStatus | "")
          }
        >
          <option value="">All statuses</option>
          {(Object.keys(editEntryStatusLabels) as EditEntryStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {editEntryStatusLabels[status]}
              </option>
            ),
          )}
        </Select>
      </div>

      {entriesQuery.isPending ? (
        <LoadingRows />
      ) : entriesQuery.isError ? (
        <ResourceError
          error={entriesQuery.error}
          onRetry={() => void entriesQuery.refetch()}
        />
      ) : entries.length === 0 ? (
        <EmptyState
          title="No cut list entries"
          description="Adjust the filters or add the first entry to start the editorial order."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {entries.map((entry) => (
            <EditEntryRow
              key={entry.id}
              entry={entry}
              shots={shots}
              takes={takes}
              canManage={canManage}
              isEditing={editingId === entry.id}
              isMutating={isMutating}
              onToggleEdit={() =>
                setEditingId((current) =>
                  current === entry.id ? null : entry.id,
                )
              }
              onSave={(payload) =>
                updateMutation.mutate({ id: entry.id, payload })
              }
              onDelete={() => {
                if (
                  window.confirm(
                    `Delete the cut list entry for shot ${entry.shotNumber ?? entry.shotId}?`,
                  )
                ) {
                  deleteMutation.mutate(entry.id);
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
            summaryMutation.error,
        )}
      />
    </div>
  );
}

function downloadSummary(body: string, format: "csv" | "edl") {
  const blob = new Blob([body], {
    type:
      format === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sampada-cut-list.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function EditEntryRow({
  entry,
  shots,
  takes,
  canManage,
  isEditing,
  isMutating,
  onToggleEdit,
  onSave,
  onDelete,
}: {
  entry: EditEntryDto;
  shots: ShotDto[];
  takes: TakeDto[];
  canManage: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onToggleEdit: () => void;
  onSave: (payload: EditEntryPayload) => void;
  onDelete: () => void;
}) {
  return (
    <article className="py-6">
      <div className="grid gap-5 lg:grid-cols-[90px_minmax(0,1fr)_auto] lg:items-start">
        <span className="border border-white/25 px-3 py-2 text-center text-sm font-semibold tabular-nums">
          {entry.sortOrder}
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              {entry.shotNumber ? `Shot ${entry.shotNumber}` : "Unlinked shot"}
            </h2>
            <span className="border border-white/30 px-2 py-1 text-xs font-semibold uppercase tracking-[0.1em]">
              {editEntryStatusLabels[entry.status]}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/45">
            {entry.sceneNumber ? `Scene ${entry.sceneNumber}` : "Scene unknown"}
            {entry.clipFilename ? ` · ${entry.clipFilename}` : ""}
            {entry.reel ? ` · Reel ${entry.reel}` : ""}
            {entry.transition ? ` · ${entry.transition}` : ""}
          </p>
          <p className="mt-1 text-xs text-white/40 tabular-nums">
            {entry.sourceIn && entry.sourceOut
              ? `Source ${entry.sourceIn} – ${entry.sourceOut}`
              : "No source timecode"}
            {entry.recordIn && entry.recordOut
              ? ` · Record ${entry.recordIn} – ${entry.recordOut}`
              : ""}
          </p>
          {entry.notes ? (
            <p className="mt-2 text-sm text-white/55">{entry.notes}</p>
          ) : null}
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Button variant="secondary" onClick={onToggleEdit}>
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
          <EditEntryForm
            key={entry.id}
            shots={shots}
            takes={takes}
            initialValues={{
              shotId: entry.shotId,
              takeId: entry.takeId ?? "",
              status: entry.status,
              notes: entry.notes ?? "",
              sortOrder: String(entry.sortOrder),
              reel: entry.reel ?? "",
              transition: entry.transition ?? "",
              sourceIn: entry.sourceIn ?? "",
              sourceOut: entry.sourceOut ?? "",
              recordIn: entry.recordIn ?? "",
              recordOut: entry.recordOut ?? "",
            }}
            isPending={isMutating}
            submitLabel="Save changes"
            formId={`edit-${entry.id}`}
            onSubmit={onSave}
          />
        </div>
      ) : null}
    </article>
  );
}

function EditEntryForm({
  shots,
  takes,
  initialValues = emptyEditEntryValues,
  isPending,
  submitLabel = "Add entry",
  formId = "edit",
  onSubmit,
}: {
  shots: ShotDto[];
  takes: TakeDto[];
  initialValues?: EditEntryFormValues;
  isPending: boolean;
  submitLabel?: string;
  formId?: string;
  onSubmit: (payload: EditEntryPayload) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  // The shot list can resolve after the form mounts, so the default selection
  // is resolved at render and at submit time.
  const shotId = values.shotId || (shots[0]?.id ?? "");
  const availableTakes = takes.filter((take) => take.shotId === shotId);

  function setValue<Key extends keyof EditEntryFormValues>(
    key: Key,
    value: EditEntryFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!shotId) {
          setError("A shot is required before adding a cut list entry.");
          return;
        }
        try {
          const payload = toEditEntryPayload({ ...values, shotId });
          setError(undefined);
          onSubmit(payload);
        } catch (submissionError) {
          setError(
            submissionError instanceof Error
              ? submissionError.message
              : "The cut list entry could not be prepared.",
          );
        }
      }}
    >
      <div className="space-y-2">
        <Label htmlFor={`${formId}-shot`}>Shot</Label>
        <Select
          id={`${formId}-shot`}
          value={shotId}
          onChange={(event) => {
            setValue("shotId", event.target.value);
            setValue("takeId", "");
          }}
        >
          <option value="">Select a shot</option>
          {shots.map((shot) => (
            <option key={shot.id} value={shot.id}>
              {shot.shotNumber} · {shot.description}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-take`}>Take</Label>
        <Select
          id={`${formId}-take`}
          value={values.takeId}
          onChange={(event) => setValue("takeId", event.target.value)}
        >
          <option value="">No take selected</option>
          {availableTakes.map((take) => (
            <option key={take.id} value={take.id}>
              Take {take.takeNumber} · {take.clipFilename}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-status`}>Editorial status</Label>
        <Select
          id={`${formId}-status`}
          value={values.status}
          onChange={(event) =>
            setValue("status", event.target.value as EditEntryStatus)
          }
        >
          {(Object.keys(editEntryStatusLabels) as EditEntryStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {editEntryStatusLabels[status]}
              </option>
            ),
          )}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-sort-order`}>Sort order</Label>
        <Input
          id={`${formId}-sort-order`}
          type="number"
          min="0"
          value={values.sortOrder}
          onChange={(event) => setValue("sortOrder", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-reel`}>Reel</Label>
        <Input
          id={`${formId}-reel`}
          value={values.reel}
          onChange={(event) => setValue("reel", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-transition`}>Transition</Label>
        <Input
          id={`${formId}-transition`}
          value={values.transition}
          onChange={(event) => setValue("transition", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-source-in`}>Source in</Label>
        <Input
          id={`${formId}-source-in`}
          placeholder="00:00:10:00"
          value={values.sourceIn}
          onChange={(event) => setValue("sourceIn", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-source-out`}>Source out</Label>
        <Input
          id={`${formId}-source-out`}
          placeholder="00:00:22:00"
          value={values.sourceOut}
          onChange={(event) => setValue("sourceOut", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-record-in`}>Record in</Label>
        <Input
          id={`${formId}-record-in`}
          placeholder="00:00:00:00"
          value={values.recordIn}
          onChange={(event) => setValue("recordIn", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${formId}-record-out`}>Record out</Label>
        <Input
          id={`${formId}-record-out`}
          placeholder="00:00:12:00"
          value={values.recordOut}
          onChange={(event) => setValue("recordOut", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor={`${formId}-notes`}>Notes</Label>
        <Textarea
          id={`${formId}-notes`}
          value={values.notes}
          onChange={(event) => setValue("notes", event.target.value)}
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
