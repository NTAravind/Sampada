import { roleHasCapability } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getMobileApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/errors";
import { StateMessage } from "@/components/state-message";
import { colors, spacing, typography } from "@/theme";
import {
  CallSheetCard,
  CastingCard,
  CrewCard,
  EditEntryCard,
  SceneCard,
  ShotCard,
  TakeCard,
  TaskCard,
} from "@/features/production-management/production-management-cards";
import {
  FormFields,
  type FormFieldDefinition,
  callSheetCreatePayload,
  callSheetUpdatePayload,
  castingCreatePayload,
  castingUpdatePayload,
  crewCreatePayload,
  crewUpdatePayload,
  editEntryCreatePayload,
  editEntryUpdatePayload,
  sceneCreatePayload,
  sceneUpdatePayload,
  shotCreatePayload,
  shotUpdatePayload,
  takeCreatePayload,
  takeUpdatePayload,
  taskCreatePayload,
  taskUpdatePayload,
  useFormValues,
} from "@/features/production-management/production-management-forms";

export interface ManagementViewProps {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}

export function CrewView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [values, setValue] = useFormValues({
    name: "",
    title: "",
    department: "PRODUCTION",
    email: "",
    phone: "",
    dayRate: "",
    projectRate: "",
    availability: "AVAILABLE",
    notes: "",
  });
  const canReadDirectory = roleHasCapability(role, "crew.read");
  const canManage = roleHasCapability(role, "crew.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "crew"],
    queryFn: async () => {
      if (canReadDirectory) {
        return api.crew.list(productionId, { pageSize: 100 });
      }
      const item = await api.crew.me(productionId);
      return {
        items: [item],
        pageInfo: { page: 1, pageSize: 1, total: 1, totalPages: 1 },
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.crew.update(
          productionId,
          input.id,
          crewUpdatePayload(input.values),
        );
      }
      return api.crew.create(productionId, crewCreatePayload(input.values));
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "crew"],
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.crew.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "crew"],
      });
    },
  });

  return (
    <ResourceView
      title={canReadDirectory ? "Crew" : "My profile"}
      description="Production-scoped crew records and availability."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No crew records"
      emptyDescription="No crew profile is linked or visible in this production."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add crew",
              onPress: () => setIsFormOpen((open) => !open),
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={crewFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setIsFormOpen(false)}
          onSubmit={() =>
            mutation.mutate(editingId ? { id: editingId, values } : { values })
          }
        />
      ) : null}
      {query.data?.items.map((item) => (
        <CrewCard
          key={item.id}
          crewMember={item}
          onEdit={
            canManage
              ? () => {
                  setEditingId(item.id);
                  setValue("name", item.name);
                  setValue("title", item.title);
                  setValue("department", item.department);
                  setValue("email", item.email ?? "");
                  setValue("phone", item.phone ?? "");
                  setValue("dayRate", item.dayRate?.toString() ?? "");
                  setValue("projectRate", item.projectRate?.toString() ?? "");
                  setValue("availability", item.availability);
                  setValue("notes", item.notes ?? "");
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(item.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

export function TasksView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [values, setValue] = useFormValues({
    categoryId: "",
    title: "",
    description: "",
    status: "TODO",
    dueDate: "",
    assigneeCrewMemberIds: "",
    steps: "",
  });
  const canManage = roleHasCapability(role, "tasks.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "tasks"],
    queryFn: () => api.tasks.list(productionId, { pageSize: 100 }),
  });
  const categoriesQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "task-categories"],
    queryFn: () => api.taskCategories.list(productionId, { pageSize: 100 }),
  });
  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.tasks.update(
          productionId,
          input.id,
          taskUpdatePayload(input.values),
        );
      }
      return api.tasks.create(productionId, taskCreatePayload(input.values));
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "tasks"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.tasks.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "tasks"],
      });
    },
  });
  const categories = categoriesQuery.data?.items ?? [];
  const categoryById = new Map(
    categories.map((item) => [item.id, item] as const),
  );

  return (
    <ResourceView
      title="Tasks"
      description="Assigned production work, task categories, and ordered steps."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No tasks"
      emptyDescription="No tasks are assigned to your scope in this production."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add task",
              onPress: () => setIsFormOpen((open) => !open),
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={taskFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setIsFormOpen(false)}
          onSubmit={() =>
            mutation.mutate(
              editingId
                ? {
                    id: editingId,
                    values: {
                      ...values,
                      categoryId:
                        values.categoryId || (categories[0]?.id ?? ""),
                    },
                  }
                : {
                    values: {
                      ...values,
                      categoryId:
                        values.categoryId || (categories[0]?.id ?? ""),
                    },
                  },
            )
          }
        />
      ) : null}
      {query.data?.items.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          category={categoryById.get(task.categoryId)}
          onEdit={
            canManage
              ? () => {
                  setEditingId(task.id);
                  setValue("categoryId", task.categoryId);
                  setValue("title", task.title);
                  setValue("description", task.description ?? "");
                  setValue("status", task.status);
                  setValue("dueDate", task.dueDate ?? "");
                  setValue(
                    "assigneeCrewMemberIds",
                    task.assignees.map((item) => item.crewMemberId).join(","),
                  );
                  setValue(
                    "steps",
                    task.steps.map((step) => step.label).join("\n"),
                  );
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(task.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

export function CastingView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [values, setValue] = useFormValues({
    name: "",
    age: "",
    characterRole: "",
    languages: "",
    email: "",
    phone: "",
    instagramUrl: "",
    auditionNotes: "",
    status: "NOT_REACHED_OUT",
  });
  const canManage = roleHasCapability(role, "casting.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "casting"],
    queryFn: () => api.casting.list(productionId, { pageSize: 100 }),
  });
  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.casting.update(
          productionId,
          input.id,
          castingUpdatePayload(input.values),
        );
      }
      return api.casting.create(
        productionId,
        castingCreatePayload(input.values),
      );
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "casting"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.casting.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "casting"],
      });
    },
  });

  return (
    <ResourceView
      title="Casting"
      description="Production casting profiles. Photos stay in private storage."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No casting profiles"
      emptyDescription="No casting profiles have been added to this production."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add profile",
              onPress: () => setIsFormOpen((open) => !open),
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={castingFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setIsFormOpen(false)}
          onSubmit={() =>
            mutation.mutate(editingId ? { id: editingId, values } : { values })
          }
        />
      ) : null}
      {query.data?.items.map((actor) => (
        <CastingCard
          key={actor.id}
          actor={actor}
          onEdit={
            canManage
              ? () => {
                  setEditingId(actor.id);
                  setValue("name", actor.name);
                  setValue("age", actor.age?.toString() ?? "");
                  setValue("characterRole", actor.characterRole ?? "");
                  setValue("languages", actor.languages.join(", "));
                  setValue("email", actor.email ?? "");
                  setValue("phone", actor.phone ?? "");
                  setValue("instagramUrl", actor.instagramUrl ?? "");
                  setValue("auditionNotes", actor.auditionNotes ?? "");
                  setValue("status", actor.status);
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(actor.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

export function ScenesView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [values, setValue] = useFormValues({
    sceneNumber: "",
    slugline: "",
    location: "",
    scriptNotes: "",
    sortOrder: "0",
  });
  const canManage = roleHasCapability(role, "scenes.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "scenes"],
    queryFn: () => api.scenes.list(productionId, { pageSize: 100 }),
  });
  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.scenes.update(
          productionId,
          input.id,
          sceneUpdatePayload(input.values),
        );
      }
      return api.scenes.create(productionId, sceneCreatePayload(input.values));
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "scenes"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.scenes.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "scenes"],
      });
    },
  });

  return (
    <ResourceView
      title="Planning scenes"
      description="Script-breakdown scenes used for production planning and call sheets."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No planning scenes"
      emptyDescription="No planning scenes have been added to this production."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add scene",
              onPress: () => setIsFormOpen((open) => !open),
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={sceneFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setIsFormOpen(false)}
          onSubmit={() =>
            mutation.mutate(editingId ? { id: editingId, values } : { values })
          }
        />
      ) : null}
      {query.data?.items.map((scene) => (
        <SceneCard
          key={scene.id}
          scene={scene}
          onEdit={
            canManage
              ? () => {
                  setEditingId(scene.id);
                  setValue("sceneNumber", scene.sceneNumber);
                  setValue("slugline", scene.slugline);
                  setValue("location", scene.location ?? "");
                  setValue("scriptNotes", scene.scriptNotes ?? "");
                  setValue("sortOrder", scene.sortOrder.toString());
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(scene.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

export function CallSheetsView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [values, setValue] = useFormValues({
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
  });
  const canManage = roleHasCapability(role, "schedules.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "call-sheets"],
    queryFn: () => api.callSheets.list(productionId, { pageSize: 100 }),
  });
  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.callSheets.update(
          productionId,
          input.id,
          callSheetUpdatePayload(input.values),
        );
      }
      return api.callSheets.create(
        productionId,
        callSheetCreatePayload(input.values),
      );
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "call-sheets"],
      });
    },
  });
  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.callSheets.duplicate(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "call-sheets"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.callSheets.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "call-sheets"],
      });
    },
  });

  return (
    <ResourceView
      title="Call sheets"
      description="Production-local daily calls, scheduled scenes, and participant status."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No call sheets"
      emptyDescription="No call sheets are visible in your assigned scope."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add call sheet",
              onPress: () => setIsFormOpen((open) => !open),
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={callSheetFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={mutation.error}
          onCancel={() => setIsFormOpen(false)}
          onSubmit={() =>
            mutation.mutate(editingId ? { id: editingId, values } : { values })
          }
        />
      ) : null}
      {query.data?.items.map((callSheet) => (
        <CallSheetCard
          key={callSheet.id}
          callSheet={callSheet}
          onEdit={
            canManage
              ? () => {
                  setEditingId(callSheet.id);
                  setValue("status", callSheet.status);
                  setValue("dayLabel", callSheet.dayLabel);
                  setValue("shootingDate", callSheet.shootingDate);
                  setValue("crewCall", callSheet.crewCall);
                  setValue("firstShot", callSheet.firstShot ?? "");
                  setValue("estimatedWrap", callSheet.estimatedWrap ?? "");
                  setValue(
                    "basecampLocation",
                    callSheet.basecampLocation ?? "",
                  );
                  setValue("weather", callSheet.weather ?? "");
                  setValue("sunset", callSheet.sunset ?? "");
                  setValue("nearestHospital", callSheet.nearestHospital ?? "");
                  setValue("firstAdNotes", callSheet.firstAdNotes ?? "");
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDuplicate={
            canManage ? () => duplicateMutation.mutate(callSheet.id) : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(callSheet.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

const shotFields: FormFieldDefinition[] = [
  { key: "sceneNumber", label: "Scene number", placeholder: "12A" },
  { key: "shotNumber", label: "Shot number", placeholder: "14" },
  { key: "description", label: "Description" },
  { key: "framing", label: "Framing", placeholder: "Wide" },
  { key: "lensRig", label: "Lens rig", placeholder: "35mm" },
  {
    key: "productionMethod",
    label: "Production method",
    placeholder: "PRACTICAL",
  },
  { key: "cameraRollCard", label: "Camera roll / card" },
  {
    key: "shootingStatus",
    label: "Shooting status",
    placeholder: "YET_TO_SHOOT",
  },
  { key: "continuityNotes", label: "Continuity notes", multiline: true },
];

const takeFields: FormFieldDefinition[] = [
  { key: "takeNumber", label: "Take number", keyboardType: "numeric" },
  { key: "clipFilename", label: "Clip filename", placeholder: "take001.mp4" },
  { key: "cameraIdentifier", label: "Camera", placeholder: "Camera A" },
  { key: "isFinal", label: "Final take", placeholder: "false" },
  { key: "takeNotes", label: "Take notes", multiline: true },
];

export function ShotsView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [expandedId, setExpandedId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({
    sceneNumber: "",
    shotNumber: "",
    description: "",
    framing: "",
    lensRig: "",
    productionMethod: "PRACTICAL",
    cameraRollCard: "",
    shootingStatus: "YET_TO_SHOOT",
    continuityNotes: "",
  });
  const canRead = roleHasCapability(role, "shooting.read");
  const canManage = roleHasCapability(role, "shooting.manage");
  const canApprove = roleHasCapability(role, "shots.approve");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "shots"],
    queryFn: () => api.shots.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });
  const scenesQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "scenes"],
    queryFn: () => api.scenes.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });

  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
      sceneId: string;
    }) => {
      const payload = shotCreatePayload({
        ...input.values,
        sceneId: input.sceneId,
      });
      if (input.id) {
        return api.shots.update(productionId, input.id, {
          ...shotUpdatePayload({ ...input.values, sceneId: input.sceneId }),
        });
      }
      return api.shots.create(productionId, payload);
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "shots"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.shots.remove(productionId, id),
    onSuccess: async () => {
      setExpandedId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "shots"],
      });
    },
  });

  const scenes = scenesQuery.data?.items ?? [];

  function resolveSceneId(): string | undefined {
    const typed = values.sceneNumber?.trim().toLowerCase() ?? "";
    const match = scenes.find(
      (scene) => scene.sceneNumber.trim().toLowerCase() === typed,
    );
    return match?.id;
  }

  function submit() {
    const sceneId = resolveSceneId();
    if (!sceneId) {
      setFormError(
        "No planning scene matches that scene number. Add the scene first.",
      );
      return;
    }
    if (!values.shotNumber?.trim() || !values.description?.trim()) {
      setFormError("Shot number and description are required.");
      return;
    }
    setFormError(undefined);
    mutation.mutate(
      editingId ? { id: editingId, values, sceneId } : { values, sceneId },
    );
  }

  if (!canRead) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  return (
    <ResourceView
      title="Shots and takes"
      description="Shooting workflow: shots, their takes, and director approval against a final take."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No shots yet"
      emptyDescription="Add the first shot for this production to start the shooting workflow."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add shot",
              onPress: () => {
                setFormError(undefined);
                setIsFormOpen((open) => !open);
              },
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={shotFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={formError ? new Error(formError) : mutation.error}
          onCancel={() => {
            setFormError(undefined);
            setIsFormOpen(false);
          }}
          onSubmit={submit}
        />
      ) : null}
      {query.data?.items.map((shot) => (
        <View key={shot.id}>
          <ShotCard
            shot={shot}
            sceneLabel={
              scenes.find((scene) => scene.id === shot.sceneId)
                ? `Scene ${
                    scenes.find((scene) => scene.id === shot.sceneId)
                      ?.sceneNumber
                  }`
                : undefined
            }
            isExpanded={expandedId === shot.id}
            onToggleTakes={() =>
              setExpandedId((current) =>
                current === shot.id ? undefined : shot.id,
              )
            }
            onEdit={
              canManage
                ? () => {
                    setEditingId(shot.id);
                    setValue(
                      "sceneNumber",
                      scenes.find((scene) => scene.id === shot.sceneId)
                        ?.sceneNumber ?? "",
                    );
                    setValue("shotNumber", shot.shotNumber);
                    setValue("description", shot.description);
                    setValue("framing", shot.framing ?? "");
                    setValue("lensRig", shot.lensRig ?? "");
                    setValue("productionMethod", shot.productionMethod);
                    setValue("cameraRollCard", shot.cameraRollCard ?? "");
                    setValue("shootingStatus", shot.shootingStatus);
                    setValue("continuityNotes", shot.continuityNotes ?? "");
                    setIsFormOpen(true);
                  }
                : undefined
            }
            onDelete={
              canManage ? () => deleteMutation.mutate(shot.id) : undefined
            }
          />
          {expandedId === shot.id ? (
            <TakesSection
              productionId={productionId}
              shotId={shot.id}
              shotStatus={shot.shootingStatus}
              canManage={canManage}
              canApprove={canApprove}
            />
          ) : null}
        </View>
      ))}
    </ResourceView>
  );
}

function TakesSection({
  productionId,
  shotId,
  shotStatus,
  canManage,
  canApprove,
}: {
  productionId: string;
  shotId: string;
  shotStatus: string;
  canManage: boolean;
  canApprove: boolean;
}) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({
    takeNumber: "1",
    clipFilename: "",
    cameraIdentifier: "",
    isFinal: "false",
    takeNotes: "",
  });

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "takes", shotId],
    queryFn: () => api.takes.list(productionId, { shotId, pageSize: 100 }),
  });
  const mutation = useMutation({
    mutationFn: (input: { id?: string | undefined }) =>
      input.id
        ? api.takes.update(
            productionId,
            input.id,
            takeUpdatePayload(shotId, values),
          )
        : api.takes.create(productionId, takeCreatePayload(shotId, values)),
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "takes", shotId],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.takes.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "takes", shotId],
      });
    },
  });
  const approveMutation = useMutation({
    mutationFn: (takeId: string) =>
      api.shots.approve(productionId, shotId, { takeId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "takes", shotId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "shots"],
      });
    },
  });

  const nextTakeNumber =
    (query.data?.items ?? []).reduce(
      (highest, take) => Math.max(highest, take.takeNumber),
      0,
    ) + 1;

  return (
    <View style={styles.takes}>
      <View style={styles.takesHeading}>
        <Text style={styles.takesTitle}>Takes</Text>
        {canManage ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setFormError(undefined);
              setEditingId(undefined);
              setValue("takeNumber", String(nextTakeNumber));
              setIsFormOpen((open) => !open);
            }}
            style={({ pressed }) => [
              styles.takesAction,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.takesActionLabel}>
              {isFormOpen ? "Close" : "Add take"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isFormOpen && canManage ? (
        <FormContainer
          fields={takeFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={formError ? new Error(formError) : mutation.error}
          onCancel={() => {
            setFormError(undefined);
            setIsFormOpen(false);
          }}
          onSubmit={() => {
            if (!values.clipFilename?.trim()) {
              setFormError("Clip filename is required.");
              return;
            }
            setFormError(undefined);
            mutation.mutate(editingId ? { id: editingId } : {});
          }}
        />
      ) : null}

      {query.isPending ? (
        <ActivityIndicator color={colors.white} />
      ) : query.isError ? (
        <Text style={styles.takesError}>{getApiErrorMessage(query.error)}</Text>
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <Text style={styles.takesEmpty}>No takes recorded yet.</Text>
      ) : (
        query.data?.items.map((take) => (
          <TakeCard
            key={take.id}
            take={take}
            onApprove={
              canApprove && !take.isFinal && shotStatus !== "FINAL_OK"
                ? () => approveMutation.mutate(take.id)
                : undefined
            }
            onEdit={
              canManage
                ? () => {
                    setEditingId(take.id);
                    setValue("takeNumber", String(take.takeNumber));
                    setValue("clipFilename", take.clipFilename);
                    setValue("cameraIdentifier", take.cameraIdentifier ?? "");
                    setValue("isFinal", take.isFinal ? "true" : "false");
                    setValue("takeNotes", take.takeNotes ?? "");
                    setIsFormOpen(true);
                  }
                : undefined
            }
            onDelete={
              canManage ? () => deleteMutation.mutate(take.id) : undefined
            }
          />
        ))
      )}

      {mutation.isError ? (
        <Text style={styles.takesError}>
          {getApiErrorMessage(mutation.error)}
        </Text>
      ) : null}
      {approveMutation.isError ? (
        <Text style={styles.takesError}>
          {getApiErrorMessage(approveMutation.error)}
        </Text>
      ) : null}
      {deleteMutation.isError ? (
        <Text style={styles.takesError}>
          {getApiErrorMessage(deleteMutation.error)}
        </Text>
      ) : null}
    </View>
  );
}

const editEntryFields: FormFieldDefinition[] = [
  { key: "shotId", label: "Shot ID", placeholder: "Shot UUID" },
  { key: "takeId", label: "Take ID", placeholder: "Take UUID" },
  { key: "status", label: "Editorial status", placeholder: "PENDING" },
  { key: "sortOrder", label: "Sort order", keyboardType: "numeric" },
  { key: "reel", label: "Reel", placeholder: "AX" },
  { key: "transition", label: "Transition", placeholder: "C" },
  { key: "sourceIn", label: "Source in", placeholder: "00:00:10:00" },
  { key: "sourceOut", label: "Source out", placeholder: "00:00:22:00" },
  { key: "recordIn", label: "Record in", placeholder: "00:00:00:00" },
  { key: "recordOut", label: "Record out", placeholder: "00:00:12:00" },
  { key: "notes", label: "Notes", multiline: true },
];

export function EditView({ productionId, role }: ManagementViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({
    shotId: "",
    takeId: "",
    status: "PENDING",
    sortOrder: "0",
    reel: "",
    transition: "",
    sourceIn: "",
    sourceOut: "",
    recordIn: "",
    recordOut: "",
    notes: "",
  });
  const canRead = roleHasCapability(role, "edit.read");
  const canManage = roleHasCapability(role, "edit.manage");

  const query = useQuery({
    queryKey: ["mobile", "production", productionId, "edit-entries"],
    queryFn: () => api.editEntries.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });
  const shotsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "shots"],
    queryFn: () => api.shots.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });

  const mutation = useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (input.id) {
        return api.editEntries.update(
          productionId,
          input.id,
          editEntryUpdatePayload(input.values),
        );
      }
      return api.editEntries.create(
        productionId,
        editEntryCreatePayload(input.values),
      );
    },
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "edit-entries"],
      });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.editEntries.remove(productionId, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "edit-entries"],
      });
    },
  });

  const shots = shotsQuery.data?.items ?? [];

  function submit() {
    const shotId = values.shotId?.trim();
    if (!shotId) {
      setFormError("A shot is required before adding a cut list entry.");
      return;
    }
    const knownShot = shots.some((shot) => shot.id === shotId);
    if (!knownShot) {
      setFormError("That shot does not belong to this production.");
      return;
    }
    setFormError(undefined);
    mutation.mutate(editingId ? { id: editingId, values } : { values });
  }

  if (!canRead) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  return (
    <ResourceView
      title="Cut list"
      description="Editorial order for the assembly: statuses, selected takes, timecodes, and conform notes."
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={(query.data?.items.length ?? 0) === 0}
      emptyTitle="No cut list entries"
      emptyDescription="Add the first entry to start the editorial order."
      action={
        canManage
          ? {
              label: isFormOpen ? "Close form" : "Add entry",
              onPress: () => {
                setFormError(undefined);
                setEditingId(undefined);
                setValue("shotId", shots[0]?.id ?? "");
                setValue("takeId", "");
                setValue("status", "PENDING");
                setValue("sortOrder", "0");
                setValue("reel", "");
                setValue("transition", "");
                setValue("sourceIn", "");
                setValue("sourceOut", "");
                setValue("recordIn", "");
                setValue("recordOut", "");
                setValue("notes", "");
                setIsFormOpen((open) => !open);
              },
            }
          : undefined
      }
    >
      {isFormOpen && canManage ? (
        <FormContainer
          fields={editEntryFields}
          values={values}
          onChange={setValue}
          isPending={mutation.isPending}
          error={formError ? new Error(formError) : mutation.error}
          onCancel={() => {
            setFormError(undefined);
            setIsFormOpen(false);
          }}
          onSubmit={submit}
        />
      ) : null}
      {query.data?.items.map((entry) => (
        <EditEntryCard
          key={entry.id}
          entry={entry}
          onEdit={
            canManage
              ? () => {
                  setEditingId(entry.id);
                  setValue("shotId", entry.shotId);
                  setValue("takeId", entry.takeId ?? "");
                  setValue("status", entry.status);
                  setValue("sortOrder", String(entry.sortOrder));
                  setValue("reel", entry.reel ?? "");
                  setValue("transition", entry.transition ?? "");
                  setValue("sourceIn", entry.sourceIn ?? "");
                  setValue("sourceOut", entry.sourceOut ?? "");
                  setValue("recordIn", entry.recordIn ?? "");
                  setValue("recordOut", entry.recordOut ?? "");
                  setValue("notes", entry.notes ?? "");
                  setIsFormOpen(true);
                }
              : undefined
          }
          onDelete={
            canManage ? () => deleteMutation.mutate(entry.id) : undefined
          }
        />
      ))}
    </ResourceView>
  );
}

function ResourceView({
  title,
  description,
  isLoading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  action,
  children,
}: {
  title: string;
  description: string;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isEmpty: boolean;
  emptyTitle: string;
  emptyDescription: string;
  action?: { label: string; onPress: () => void } | undefined;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>{title}</Text>
          <Text style={styles.resourceDescription}>{description}</Text>
        </View>
        {action ? (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.addButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.addLabel}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
      {isLoading ? (
        <ActivityIndicator color={colors.white} style={styles.loader} />
      ) : error ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>{getApiErrorMessage(error)}</Text>
          <Pressable onPress={onRetry} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : isEmpty ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyDescription}>{emptyDescription}</Text>
        </View>
      ) : (
        <View style={styles.cards}>{children}</View>
      )}
    </View>
  );
}

function FormContainer({
  fields,
  values,
  onChange,
  isPending,
  error,
  onCancel,
  onSubmit,
}: {
  fields: FormFieldDefinition[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  isPending: boolean;
  error: unknown;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <View style={styles.form}>
      <FormFields fields={fields} values={values} onChange={onChange} />
      {error ? (
        <Text style={styles.formError}>{getApiErrorMessage(error)}</Text>
      ) : null}
      <View style={styles.formActions}>
        <Pressable
          accessibilityRole="button"
          disabled={isPending}
          onPress={onCancel}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.secondaryLabel}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: isPending, disabled: isPending }}
          disabled={isPending}
          onPress={onSubmit}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.pressed : null,
            isPending ? styles.disabled : null,
          ]}
        >
          <Text style={styles.primaryLabel}>
            {isPending ? "Saving…" : "Save"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const crewFields: FormFieldDefinition[] = [
  { key: "name", label: "Name", placeholder: "Crew member name" },
  { key: "title", label: "Job title", placeholder: "Director of Photography" },
  { key: "department", label: "Department", placeholder: "CAMERA" },
  { key: "email", label: "Email", keyboardType: "email-address" },
  { key: "phone", label: "Phone", keyboardType: "phone-pad" },
  { key: "dayRate", label: "Day rate", keyboardType: "numeric" },
  { key: "projectRate", label: "Project rate", keyboardType: "numeric" },
  { key: "availability", label: "Availability", placeholder: "AVAILABLE" },
  { key: "notes", label: "Notes", multiline: true },
];

const taskFields: FormFieldDefinition[] = [
  {
    key: "categoryId",
    label: "Category ID",
    placeholder: "Task category UUID",
  },
  { key: "title", label: "Title" },
  { key: "description", label: "Description", multiline: true },
  { key: "status", label: "Status", placeholder: "TODO" },
  { key: "dueDate", label: "Due date", placeholder: "YYYY-MM-DD" },
  {
    key: "assigneeCrewMemberIds",
    label: "Assignee crew IDs",
    placeholder: "Comma-separated UUIDs",
    multiline: true,
  },
  {
    key: "steps",
    label: "Steps",
    placeholder: "One step per line",
    multiline: true,
  },
];

const castingFields: FormFieldDefinition[] = [
  { key: "name", label: "Name" },
  { key: "age", label: "Age", keyboardType: "numeric" },
  { key: "characterRole", label: "Character role" },
  { key: "languages", label: "Languages", placeholder: "English, Tamil" },
  { key: "email", label: "Email", keyboardType: "email-address" },
  { key: "phone", label: "Phone", keyboardType: "phone-pad" },
  { key: "instagramUrl", label: "Instagram URL" },
  { key: "auditionNotes", label: "Audition notes", multiline: true },
  { key: "status", label: "Status", placeholder: "NOT_REACHED_OUT" },
];

const sceneFields: FormFieldDefinition[] = [
  { key: "sceneNumber", label: "Scene number", placeholder: "12A" },
  { key: "slugline", label: "Slugline", placeholder: "INT. ARCHIVE - NIGHT" },
  { key: "location", label: "Location" },
  { key: "scriptNotes", label: "Script notes", multiline: true },
  { key: "sortOrder", label: "Sort order", keyboardType: "numeric" },
];

const callSheetFields: FormFieldDefinition[] = [
  { key: "status", label: "Status", placeholder: "DRAFT" },
  { key: "dayLabel", label: "Day label", placeholder: "Day 12" },
  { key: "shootingDate", label: "Shooting date", placeholder: "YYYY-MM-DD" },
  { key: "crewCall", label: "Crew call", placeholder: "05:30" },
  { key: "firstShot", label: "First shot", placeholder: "07:00" },
  { key: "estimatedWrap", label: "Estimated wrap", placeholder: "19:00" },
  { key: "basecampLocation", label: "Basecamp" },
  { key: "weather", label: "Weather" },
  { key: "sunset", label: "Sunset", placeholder: "17:41" },
  { key: "nearestHospital", label: "Nearest hospital" },
  { key: "firstAdNotes", label: "First AD notes", multiline: true },
];

const styles = StyleSheet.create({
  resource: {
    gap: spacing.lg,
  },
  resourceHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  headingCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  resourceTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  resourceDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  addButton: {
    borderColor: colors.white,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  addLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  loader: {
    paddingVertical: spacing.xl,
  },
  error: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  errorText: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  retryButton: {
    alignSelf: "flex-start",
    borderColor: colors.white,
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  retryLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  empty: {
    borderColor: colors.grey,
    borderStyle: "dashed",
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.xl,
  },
  emptyTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 21,
  },
  emptyDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  cards: {
    gap: spacing.sm,
  },
  takes: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.sm,
    marginTop: spacing.xs,
    padding: spacing.md,
  },
  takesHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  takesTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  takesAction: {
    borderColor: colors.white,
    borderWidth: 1,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  takesActionLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  takesEmpty: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  takesError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  form: {
    backgroundColor: colors.graphite,
    borderColor: colors.white,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  formError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  formActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 48,
  },
  primaryLabel: {
    color: colors.black,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: colors.black,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 48,
  },
  secondaryLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.42,
  },
});
