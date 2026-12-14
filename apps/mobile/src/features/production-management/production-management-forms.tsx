import type {
  AlertSeverity,
  BudgetUpdateRequest,
  CallSheetCreateRequest,
  CallSheetStatus,
  CallSheetUpdateRequest,
  CastingActorCreateRequest,
  CastingActorUpdateRequest,
  CastingStatus,
  ChannelCreateRequest,
  ChannelType,
  CrewAvailability,
  CrewDepartment,
  CrewMemberCreateRequest,
  CrewMemberUpdateRequest,
  DepartmentCreateRequest,
  DepartmentUpdateRequest,
  EditEntryCreateRequest,
  EditEntryStatus,
  EditEntryUpdateRequest,
  ExpenseClaimCreateRequest,
  ExpenseClaimUpdateRequest,
  ExpensePaymentMode,
  MessageCreateRequest,
  MoodboardCardCreateRequest,
  MoodboardCardType,
  MoodboardCardUpdateRequest,
  MoodboardCreateRequest,
  ProductionMethod,
  PushTokenCreateRequest,
  PushPlatform,
  SceneCreateRequest,
  SceneUpdateRequest,
  ShotCreateRequest,
  ShotUpdateRequest,
  ShotVfxEstimateRequest,
  ShootingStatus,
  TakeCreateRequest,
  TakeUpdateRequest,
  TaskCreateRequest,
  TaskStatus,
  TaskStepInput,
  TaskUpdateRequest,
  UnitAlertCreateRequest,
} from "@sampada/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, spacing, typography } from "@/theme";

export interface FormFieldDefinition {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
}

export function FormFields({
  fields,
  values,
  onChange,
}: {
  fields: FormFieldDefinition[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <View style={styles.fields}>
      {fields.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.label}>{field.label}</Text>
          <TextInput
            accessibilityLabel={field.label}
            autoCapitalize={field.key === "email" ? "none" : "sentences"}
            keyboardType={field.keyboardType ?? "default"}
            multiline={field.multiline}
            onChangeText={(value) => onChange(field.key, value)}
            placeholder={field.placeholder}
            placeholderTextColor={colors.grey}
            style={[styles.input, field.multiline ? styles.multiline : null]}
            value={values[field.key] ?? ""}
          />
        </View>
      ))}
    </View>
  );
}

export function FormActions({
  isPending,
  onCancel,
  submitLabel,
}: {
  isPending: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: isPending, disabled: isPending }}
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
        onPress={() => {
          // The parent form owns submission.
        }}
        style={({ pressed }) => [
          styles.primaryButton,
          pressed ? styles.pressed : null,
          isPending ? styles.disabled : null,
        ]}
      >
        <Text style={styles.primaryLabel}>
          {isPending ? "Saving…" : submitLabel}
        </Text>
      </Pressable>
    </View>
  );
}

export function useFormValues(
  initialValues: Record<string, string>,
): [Record<string, string>, (key: string, value: string) => void] {
  const [values, setValues] = useState(initialValues);
  return [
    values,
    (key, value) => {
      setValues((current) => ({ ...current, [key]: value }));
    },
  ];
}

export function crewCreatePayload(
  values: Record<string, string>,
): CrewMemberCreateRequest {
  return {
    name: values.name?.trim() ?? "",
    title: values.title?.trim() ?? "",
    department: (values.department || "PRODUCTION") as CrewDepartment,
    email: values.email?.trim() || null,
    phone: values.phone?.trim() || null,
    dayRate: values.dayRate?.trim() ? Number(values.dayRate) : null,
    projectRate: values.projectRate?.trim() ? Number(values.projectRate) : null,
    availability: (values.availability || "AVAILABLE") as CrewAvailability,
    notes: values.notes?.trim() || null,
  };
}

export function crewUpdatePayload(
  values: Record<string, string>,
): CrewMemberUpdateRequest {
  return crewCreatePayload(values);
}

export function taskCreatePayload(
  values: Record<string, string>,
): TaskCreateRequest & { steps: TaskStepInput[] } {
  return {
    categoryId: values.categoryId ?? "",
    title: values.title?.trim() ?? "",
    description: values.description?.trim() || null,
    status: (values.status || "TODO") as TaskStatus,
    dueDate: values.dueDate || null,
    assigneeCrewMemberIds: values.assigneeCrewMemberIds
      ? values.assigneeCrewMemberIds
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : [],
    steps: values.steps
      ? values.steps
          .split("\n")
          .map((label) => label.trim())
          .filter(Boolean)
          .map((label, position): TaskStepInput => ({
            label,
            completed: false,
            position,
          }))
      : [],
  };
}

export function taskUpdatePayload(
  values: Record<string, string>,
): TaskUpdateRequest & { steps: TaskStepInput[] } {
  return taskCreatePayload(values);
}

export function castingCreatePayload(
  values: Record<string, string>,
): CastingActorCreateRequest {
  return {
    name: values.name?.trim() ?? "",
    age: values.age?.trim() ? Number(values.age) : null,
    characterRole: values.characterRole?.trim() || null,
    languages: values.languages
      ? values.languages
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : [],
    email: values.email?.trim() || null,
    phone: values.phone?.trim() || null,
    instagramUrl: values.instagramUrl?.trim() || null,
    auditionNotes: values.auditionNotes?.trim() || null,
    status: (values.status || "NOT_REACHED_OUT") as CastingStatus,
  };
}

export function castingUpdatePayload(
  values: Record<string, string>,
): CastingActorUpdateRequest {
  return castingCreatePayload(values);
}

export function sceneCreatePayload(
  values: Record<string, string>,
): SceneCreateRequest {
  return {
    sceneNumber: values.sceneNumber?.trim() ?? "",
    slugline: values.slugline?.trim() ?? "",
    location: values.location?.trim() || null,
    scriptNotes: values.scriptNotes?.trim() || null,
    sortOrder: values.sortOrder?.trim() ? Number(values.sortOrder) : 0,
  };
}

export function sceneUpdatePayload(
  values: Record<string, string>,
): SceneUpdateRequest {
  return sceneCreatePayload(values);
}

export function shotCreatePayload(
  values: Record<string, string>,
): ShotCreateRequest {
  return {
    sceneId: values.sceneId ?? "",
    shotNumber: values.shotNumber?.trim() ?? "",
    description: values.description?.trim() ?? "",
    framing: values.framing?.trim() || null,
    lensRig: values.lensRig?.trim() || null,
    productionMethod: (values.productionMethod ||
      "PRACTICAL") as ProductionMethod,
    cameraRollCard: values.cameraRollCard?.trim() || null,
    continuityNotes: values.continuityNotes?.trim() || null,
  };
}

export function shotUpdatePayload(
  values: Record<string, string>,
): ShotUpdateRequest {
  const payload: ShotUpdateRequest = {
    ...shotCreatePayload(values),
    ...(values.shootingStatus
      ? { shootingStatus: values.shootingStatus as ShootingStatus }
      : {}),
  };
  return payload;
}

export function takeCreatePayload(
  shotId: string,
  values: Record<string, string>,
): TakeCreateRequest {
  return {
    shotId,
    takeNumber: values.takeNumber?.trim() ? Number(values.takeNumber) : 1,
    clipFilename: values.clipFilename?.trim() ?? "",
    cameraIdentifier: values.cameraIdentifier?.trim() || null,
    takeNotes: values.takeNotes?.trim() || null,
    isFinal: values.isFinal === "true",
  };
}

export function takeUpdatePayload(
  shotId: string,
  values: Record<string, string>,
): TakeUpdateRequest {
  return takeCreatePayload(shotId, values);
}

export function callSheetCreatePayload(
  values: Record<string, string>,
): CallSheetCreateRequest {
  return {
    status: (values.status || "DRAFT") as CallSheetStatus,
    dayLabel: values.dayLabel?.trim() ?? "",
    shootingDate: values.shootingDate ?? "",
    crewCall: values.crewCall ?? "",
    firstShot: values.firstShot || null,
    estimatedWrap: values.estimatedWrap || null,
    basecampLocation: values.basecampLocation?.trim() || null,
    weather: values.weather?.trim() || null,
    sunset: values.sunset || null,
    nearestHospital: values.nearestHospital?.trim() || null,
    firstAdNotes: values.firstAdNotes?.trim() || null,
  };
}

export function callSheetUpdatePayload(
  values: Record<string, string>,
): CallSheetUpdateRequest {
  return callSheetCreatePayload(values);
}

export function editEntryCreatePayload(
  values: Record<string, string>,
): EditEntryCreateRequest {
  return {
    shotId: values.shotId?.trim() ?? "",
    takeId: values.takeId?.trim() || null,
    status: (values.status || "PENDING") as EditEntryStatus,
    notes: values.notes?.trim() || null,
    sortOrder: values.sortOrder?.trim() ? Number(values.sortOrder) : 0,
    reel: values.reel?.trim() || null,
    transition: values.transition?.trim() || null,
    sourceIn: values.sourceIn?.trim() || null,
    sourceOut: values.sourceOut?.trim() || null,
    recordIn: values.recordIn?.trim() || null,
    recordOut: values.recordOut?.trim() || null,
  };
}

export function editEntryUpdatePayload(
  values: Record<string, string>,
): EditEntryUpdateRequest {
  return editEntryCreatePayload(values);
}

export function departmentCreatePayload(
  values: Record<string, string>,
): DepartmentCreateRequest {
  return {
    name: values.name?.trim() ?? "",
    code: (values.code?.trim() ?? "").toUpperCase(),
    allocatedAmount: values.allocatedAmount?.trim()
      ? Number(values.allocatedAmount)
      : 0,
  };
}

export function departmentUpdatePayload(
  values: Record<string, string>,
): DepartmentUpdateRequest {
  const payload: DepartmentUpdateRequest = {
    name: values.name?.trim() ?? "",
    code: (values.code?.trim() ?? "").toUpperCase(),
    allocatedAmount: values.allocatedAmount?.trim()
      ? Number(values.allocatedAmount)
      : 0,
  };
  return payload;
}

export function expenseClaimCreatePayload(
  values: Record<string, string>,
): ExpenseClaimCreateRequest {
  return {
    departmentId: values.departmentId?.trim() ?? "",
    category: values.category?.trim() ?? "",
    description: values.description?.trim() ?? "",
    amount: Number(values.amount ?? 0),
    paymentMode: (values.paymentMode || "UPI") as ExpensePaymentMode,
  };
}

export function expenseClaimUpdatePayload(
  values: Record<string, string>,
): ExpenseClaimUpdateRequest {
  return {
    departmentId: values.departmentId?.trim() ?? "",
    category: values.category?.trim() ?? "",
    description: values.description?.trim() ?? "",
    amount: Number(values.amount ?? 0),
    paymentMode: (values.paymentMode || "UPI") as ExpensePaymentMode,
  };
}

export function budgetUpdatePayload(
  values: Record<string, string>,
): BudgetUpdateRequest {
  return {
    vfxCap: Number(values.vfxCap ?? 0),
    vfxContingencyPercent: Number(values.vfxContingencyPercent ?? 0),
  };
}

export function shotVfxEstimatePayload(
  values: Record<string, string>,
): ShotVfxEstimateRequest {
  const raw = values.estimatedVfxCost?.trim();
  return {
    estimatedVfxCost:
      raw === undefined || raw.length === 0 ? null : Number(raw),
  };
}

export function moodboardCreatePayload(
  values: Record<string, string>,
): MoodboardCreateRequest {
  const description = (values.description ?? "").trim();
  return {
    title: (values.title ?? "").trim(),
    description: description.length > 0 ? description : null,
  };
}

export function moodboardCardCreatePayload(
  values: Record<string, string>,
): MoodboardCardCreateRequest {
  const cardType = (values.cardType ?? "TEXT") as MoodboardCardType;
  const content = (values.content ?? "").trim();
  const colourValue = (values.colourValue ?? "").trim();

  if (cardType === "TEXT" && content.length === 0) {
    throw new Error("A text card requires text.");
  }
  if (cardType === "COLOUR_SWATCH" && colourValue.length === 0) {
    throw new Error("A colour swatch card requires a colour.");
  }
  if (cardType === "COLOUR_SWATCH" && !/^#[0-9A-Fa-f]{6}$/.test(colourValue)) {
    throw new Error(
      "The colour must be a six-digit hex value, for example #191919.",
    );
  }

  return {
    cardType,
    ...(cardType === "TEXT" ? { content } : {}),
    ...(cardType === "COLOUR_SWATCH" ? { colourValue } : {}),
  };
}

export function moodboardCardUpdatePayload(
  values: Record<string, string>,
): MoodboardCardUpdateRequest {
  const content = (values.content ?? "").trim();
  const colourValue = (values.colourValue ?? "").trim();

  if (colourValue.length > 0 && !/^#[0-9A-Fa-f]{6}$/.test(colourValue)) {
    throw new Error(
      "The colour must be a six-digit hex value, for example #191919.",
    );
  }

  return {
    content: content.length > 0 ? content : null,
    colourValue: colourValue.length > 0 ? colourValue : null,
  };
}

export function channelCreatePayload(
  values: Record<string, string>,
): ChannelCreateRequest {
  const name = (values.name ?? "").trim();
  if (name.length < 2) {
    throw new Error("Channel name must be at least 2 characters.");
  }
  const description = (values.description ?? "").trim();
  return {
    name,
    description: description.length > 0 ? description : null,
    channelType: (values.channelType ?? "GENERAL") as ChannelType,
  };
}

export function messageCreatePayload(
  values: Record<string, string>,
): MessageCreateRequest {
  const body = (values.body ?? "").trim();
  if (body.length === 0) {
    throw new Error("The message must not be empty.");
  }
  return { body };
}

export function unitAlertCreatePayload(
  values: Record<string, string>,
): UnitAlertCreateRequest {
  const title = (values.title ?? "").trim();
  if (title.length === 0) {
    throw new Error("The alert title must not be empty.");
  }
  const body = (values.body ?? "").trim();
  if (body.length === 0) {
    throw new Error("The alert body must not be empty.");
  }
  return {
    title,
    body,
    severity: (values.severity ?? "INFO") as AlertSeverity,
  };
}

export function pushTokenCreatePayload(
  values: Record<string, string>,
): PushTokenCreateRequest {
  const token = (values.token ?? "").trim();
  if (token.length < 8) {
    throw new Error("The push token must be at least 8 characters.");
  }
  const deviceName = (values.deviceName ?? "").trim();
  return {
    token,
    platform: (values.platform ?? "ANDROID") as PushPlatform,
    deviceName: deviceName.length > 0 ? deviceName : null,
  };
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.3,
    lineHeight: 13,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  multiline: {
    minHeight: 104,
    textAlignVertical: "top",
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  primaryLabel: {
    color: colors.black,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    lineHeight: 18,
    textTransform: "uppercase",
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: colors.graphite,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  secondaryLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    lineHeight: 18,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.42,
  },
});
