"use client";

import {
  CREW_AVAILABILITIES,
  CREW_DEPARTMENTS,
  type CrewAvailability,
  type CrewDepartment,
  type CrewMemberDto,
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
  formatCurrency,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";

const departmentLabels: Record<CrewDepartment, string> = {
  DIRECTION: "Direction",
  CAMERA: "Camera",
  LIGHTING: "Lighting",
  SOUND: "Sound",
  MAKEUP: "Makeup",
  COSTUME: "Costume",
  ART_DIRECTION: "Art direction",
  EDITING: "Editing",
  VFX: "VFX",
  PRODUCTION: "Production",
  MARKETING: "Marketing",
};

const availabilityLabels: Record<CrewAvailability, string> = {
  AVAILABLE: "Available",
  LIMITED: "Limited",
  UNAVAILABLE: "Unavailable",
};

interface CrewFormValues {
  name: string;
  title: string;
  department: CrewDepartment;
  email: string;
  phone: string;
  dayRate: string;
  projectRate: string;
  availability: CrewAvailability;
  notes: string;
}

const emptyForm: CrewFormValues = {
  name: "",
  title: "",
  department: "PRODUCTION",
  email: "",
  phone: "",
  dayRate: "",
  projectRate: "",
  availability: "AVAILABLE",
  notes: "",
};

export function CrewManagement({
  productionId,
  canManage,
  canManageAvailability,
  canReadDirectory,
}: {
  productionId: string;
  canManage: boolean;
  canManageAvailability: boolean;
  canReadDirectory: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState<CrewDepartment | "">("");
  const [availability, setAvailability] = useState<CrewAvailability | "">("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const crewQuery = useQuery({
    queryKey: [
      "production-crew",
      productionId,
      search,
      department,
      availability,
    ],
    queryFn: () =>
      canReadDirectory
        ? api.crew.list(productionId, {
            pageSize: 100,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(department ? { department } : {}),
            ...(availability ? { availability } : {}),
          })
        : api.crew.me(productionId).then((crewMember) => ({
            items: [crewMember],
            pageInfo: { page: 1, pageSize: 1, total: 1, totalPages: 1 },
          })),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["production-crew", productionId],
    });
  };

  const createMutation = useMutation({
    mutationFn: (values: CrewFormValues) =>
      api.crew.create(productionId, {
        name: values.name.trim(),
        title: values.title.trim(),
        department: values.department,
        email: values.email.trim() || null,
        phone: values.phone.trim() || null,
        dayRate: values.dayRate.trim() ? Number(values.dayRate) : null,
        projectRate: values.projectRate.trim()
          ? Number(values.projectRate)
          : null,
        availability: values.availability,
        notes: values.notes.trim() || null,
      }),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: CrewFormValues }) =>
      api.crew.update(productionId, id, {
        name: values.name.trim(),
        title: values.title.trim(),
        department: values.department,
        email: values.email.trim() || null,
        phone: values.phone.trim() || null,
        dayRate: values.dayRate.trim() ? Number(values.dayRate) : null,
        projectRate: values.projectRate.trim()
          ? Number(values.projectRate)
          : null,
        availability: values.availability,
        notes: values.notes.trim() || null,
      }),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const availabilityMutation = useMutation({
    mutationFn: (input: { id: string; nextAvailability: CrewAvailability }) =>
      api.crew.updateAvailability(productionId, input.id, {
        availability: input.nextAvailability,
      }),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.crew.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const items = crewQuery.data?.items ?? [];
  const mutationError =
    createMutation.error ??
    updateMutation.error ??
    availabilityMutation.error ??
    deleteMutation.error;

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Production directory"
        title={canReadDirectory ? "Crew" : "My crew profile"}
        description={
          canReadDirectory
            ? "Keep one production-scoped record for each crew member, including external hires, contact details, rates, and availability."
            : "Your linked production profile and current availability are visible here. Broader crew-directory access remains restricted."
        }
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add crew member"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Add crew member
          </h2>
          <CrewForm
            onSubmit={(values) => createMutation.mutate(values)}
            isPending={createMutation.isPending}
          />
        </Panel>
      ) : null}

      {canReadDirectory ? (
        <div className="grid gap-3 border-y border-white/15 py-4 md:grid-cols-[minmax(220px,1fr)_200px_200px]">
          <Input
            aria-label="Search crew"
            placeholder="Search by name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            aria-label="Filter by department"
            value={department}
            onChange={(event) =>
              setDepartment(event.target.value as CrewDepartment | "")
            }
          >
            <option value="">All departments</option>
            {CREW_DEPARTMENTS.map((item) => (
              <option key={item} value={item}>
                {departmentLabels[item]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by availability"
            value={availability}
            onChange={(event) =>
              setAvailability(event.target.value as CrewAvailability | "")
            }
          >
            <option value="">All availability</option>
            {CREW_AVAILABILITIES.map((item) => (
              <option key={item} value={item}>
                {availabilityLabels[item]}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {crewQuery.isPending ? (
        <LoadingRows />
      ) : crewQuery.isError ? (
        <ResourceError
          error={crewQuery.error}
          onRetry={() => void crewQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No crew records found"
          description="Adjust the filters or add the first crew record for this production."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {items.map((crewMember) => (
            <CrewRow
              key={crewMember.id}
              crewMember={crewMember}
              canManage={canManage}
              canManageAvailability={canManageAvailability}
              isEditing={editingId === crewMember.id}
              isMutating={
                updateMutation.isPending ||
                availabilityMutation.isPending ||
                deleteMutation.isPending
              }
              onEdit={() =>
                setEditingId((current) =>
                  current === crewMember.id ? null : crewMember.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: crewMember.id, values })
              }
              onAvailabilityChange={(nextAvailability) =>
                availabilityMutation.mutate({
                  id: crewMember.id,
                  nextAvailability,
                })
              }
              onDelete={() => {
                if (
                  window.confirm(
                    `Delete ${crewMember.name}? Existing assignments will be updated by the server.`,
                  )
                ) {
                  deleteMutation.mutate(crewMember.id);
                }
              }}
            />
          ))}
        </div>
      )}
      <FieldError message={getApiErrorMessage(mutationError)} />
    </div>
  );
}

function CrewRow({
  crewMember,
  canManage,
  canManageAvailability,
  isEditing,
  isMutating,
  onEdit,
  onSave,
  onAvailabilityChange,
  onDelete,
}: {
  crewMember: CrewMemberDto;
  canManage: boolean;
  canManageAvailability: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onSave: (values: CrewFormValues) => void;
  onAvailabilityChange: (availability: CrewAvailability) => void;
  onDelete: () => void;
}) {
  return (
    <article className="py-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_190px_190px_auto] lg:items-center">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            {crewMember.name}
          </h2>
          <p className="mt-1 text-sm text-white/55">
            {crewMember.title} · {departmentLabels[crewMember.department]}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/40">
            {crewMember.email ? <span>{crewMember.email}</span> : null}
            {crewMember.phone ? <span>{crewMember.phone}</span> : null}
            <span className="tabular-nums">
              Day {formatCurrency(crewMember.dayRate, crewMember.currency)}
            </span>
            <span className="tabular-nums">
              Project{" "}
              {formatCurrency(crewMember.projectRate, crewMember.currency)}
            </span>
          </div>
        </div>
        <div>
          <Label htmlFor={`availability-${crewMember.id}`}>Availability</Label>
          <Select
            id={`availability-${crewMember.id}`}
            className="mt-2"
            value={crewMember.availability}
            disabled={!canManageAvailability || isMutating}
            onChange={(event) =>
              onAvailabilityChange(event.target.value as CrewAvailability)
            }
          >
            {CREW_AVAILABILITIES.map((item) => (
              <option key={item} value={item}>
                {availabilityLabels[item]}
              </option>
            ))}
          </Select>
        </div>
        <p className="text-xs text-white/40">
          {crewMember.productionMemberId
            ? "Linked production member"
            : "External crew record"}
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
          <CrewForm
            key={crewMember.id}
            initialValues={{
              name: crewMember.name,
              title: crewMember.title,
              department: crewMember.department,
              email: crewMember.email ?? "",
              phone: crewMember.phone ?? "",
              dayRate:
                crewMember.dayRate === null ? "" : String(crewMember.dayRate),
              projectRate:
                crewMember.projectRate === null
                  ? ""
                  : String(crewMember.projectRate),
              availability: crewMember.availability,
              notes: crewMember.notes ?? "",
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

function CrewForm({
  initialValues = emptyForm,
  isPending,
  submitLabel = "Add crew member",
  onSubmit,
}: {
  initialValues?: CrewFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: CrewFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string>();

  function setValue<Key extends keyof CrewFormValues>(
    key: Key,
    value: CrewFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (values.name.trim().length < 2 || values.title.trim().length < 2) {
          setError("Name and job title are required.");
          return;
        }
        setError(undefined);
        onSubmit(values);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="crew-name">Name</Label>
        <Input
          id="crew-name"
          value={values.name}
          onChange={(event) => setValue("name", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-title">Job title</Label>
        <Input
          id="crew-title"
          value={values.title}
          onChange={(event) => setValue("title", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-department">Department</Label>
        <Select
          id="crew-department"
          value={values.department}
          onChange={(event) =>
            setValue("department", event.target.value as CrewDepartment)
          }
        >
          {CREW_DEPARTMENTS.map((item) => (
            <option key={item} value={item}>
              {departmentLabels[item]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-availability">Availability</Label>
        <Select
          id="crew-availability"
          value={values.availability}
          onChange={(event) =>
            setValue("availability", event.target.value as CrewAvailability)
          }
        >
          {CREW_AVAILABILITIES.map((item) => (
            <option key={item} value={item}>
              {availabilityLabels[item]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-email">Email</Label>
        <Input
          id="crew-email"
          type="email"
          value={values.email}
          onChange={(event) => setValue("email", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-phone">Phone</Label>
        <Input
          id="crew-phone"
          type="tel"
          value={values.phone}
          onChange={(event) => setValue("phone", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-day-rate">Day rate (INR)</Label>
        <Input
          id="crew-day-rate"
          type="number"
          min="0"
          step="1"
          value={values.dayRate}
          onChange={(event) => setValue("dayRate", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="crew-project-rate">Project rate (INR)</Label>
        <Input
          id="crew-project-rate"
          type="number"
          min="0"
          step="1"
          value={values.projectRate}
          onChange={(event) => setValue("projectRate", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="crew-notes">Notes</Label>
        <Textarea
          id="crew-notes"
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
