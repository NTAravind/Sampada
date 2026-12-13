import type {
  CallSheetDto,
  CastingActorDto,
  CrewMemberDto,
  EditEntryDto,
  SceneDto,
  ShotDto,
  TakeDto,
  TaskCategoryDto,
  TaskDto,
} from "@sampada/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/theme";

export function CrewCard({
  crewMember,
  onEdit,
  onDelete,
}: {
  crewMember: CrewMemberDto;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{crewMember.name}</Text>
          <Text style={styles.subtitle}>
            {crewMember.title} · {crewMember.department}
          </Text>
        </View>
        <Text style={styles.badge}>{crewMember.availability}</Text>
      </View>
      <Text style={styles.detail}>
        {crewMember.email ?? "No email"} · {crewMember.phone ?? "No phone"}
      </Text>
      <Text style={styles.detail}>
        Day rate {crewMember.dayRate ?? "—"} · Project rate{" "}
        {crewMember.projectRate ?? "—"}
      </Text>
      {onEdit || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function TaskCard({
  task,
  category,
  onEdit,
  onDelete,
}: {
  task: TaskDto;
  category: TaskCategoryDto | undefined;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <Text style={styles.badge}>{task.status}</Text>
        <Text style={styles.meta}>{category?.name ?? "Uncategorised"}</Text>
      </View>
      <Text style={styles.title}>{task.title}</Text>
      {task.description ? (
        <Text style={styles.detail}>{task.description}</Text>
      ) : null}
      <Text style={styles.detail}>
        Due {task.dueDate ?? "not set"} · {task.assignees.length} assignee(s) ·{" "}
        {task.steps.length} step(s)
      </Text>
      {task.assignees.length > 0 ? (
        <Text style={styles.detail}>
          {task.assignees.map((assignee) => assignee.name).join(", ")}
        </Text>
      ) : null}
      {onEdit || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function CastingCard({
  actor,
  onEdit,
  onDelete,
  onPhoto,
}: {
  actor: CastingActorDto;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  onPhoto?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{actor.name}</Text>
          <Text style={styles.subtitle}>
            {actor.characterRole ?? "Role not assigned"}
          </Text>
        </View>
        <Text style={styles.badge}>{actor.status}</Text>
      </View>
      <Text style={styles.detail}>
        {actor.languages.length > 0
          ? actor.languages.join(", ")
          : "No languages"}
      </Text>
      <Text style={styles.detail}>
        {actor.email ?? "No email"} · {actor.phone ?? "No phone"}
      </Text>
      <Text style={styles.detail}>
        Photo {actor.photo ? "available (private signed link)" : "not uploaded"}
      </Text>
      {onEdit || onDelete || onPhoto ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onPhoto ? <CardAction label="Photo" onPress={onPhoto} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function SceneCard({
  scene,
  onEdit,
  onDelete,
}: {
  scene: SceneDto;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <Text style={styles.sceneNumber}>{scene.sceneNumber}</Text>
        <Text style={styles.meta}>Order {scene.sortOrder}</Text>
      </View>
      <Text style={styles.title}>{scene.slugline}</Text>
      <Text style={styles.detail}>{scene.location ?? "Location not set"}</Text>
      {scene.scriptNotes ? (
        <Text style={styles.detail}>{scene.scriptNotes}</Text>
      ) : null}
      {onEdit || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const shootingStatusLabels: Record<string, string> = {
  YET_TO_SHOOT: "Yet to shoot",
  ONGOING: "Ongoing",
  FINAL_OK: "Final OK",
  RETAKE: "Retake",
};

export function ShotCard({
  shot,
  sceneLabel,
  onEdit,
  onDelete,
  onToggleTakes,
  isExpanded,
}: {
  shot: ShotDto;
  sceneLabel?: string | undefined;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  onToggleTakes?: (() => void) | undefined;
  isExpanded?: boolean;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <Text style={styles.sceneNumber}>{shot.shotNumber}</Text>
        <Text style={styles.badge}>
          {shootingStatusLabels[shot.shootingStatus] ?? shot.shootingStatus}
        </Text>
      </View>
      <Text style={styles.title}>{shot.description}</Text>
      <Text style={styles.detail}>
        {sceneLabel ?? "Scene not set"}
        {shot.framing ? ` · ${shot.framing}` : ""}
      </Text>
      <Text style={styles.detail}>
        {shot.lensRig ? `${shot.lensRig} · ` : ""}
        {shot.productionMethod}
        {shot.cameraRollCard ? ` · Roll ${shot.cameraRollCard}` : ""}
      </Text>
      {shot.approvedAt ? (
        <Text style={styles.detail}>
          Approved {shot.approvedAt.slice(0, 10)}
        </Text>
      ) : null}
      {onEdit || onDelete || onToggleTakes ? (
        <View style={styles.actions}>
          {onToggleTakes ? (
            <CardAction
              label={isExpanded ? "Hide takes" : "Takes"}
              onPress={onToggleTakes}
            />
          ) : null}
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function TakeCard({
  take,
  onEdit,
  onDelete,
  onApprove,
}: {
  take: TakeDto;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  onApprove?: (() => void) | undefined;
}) {
  return (
    <View style={styles.nestedCard}>
      <View style={styles.headingRow}>
        <Text style={styles.title}>Take {take.takeNumber}</Text>
        {take.isFinal ? <Text style={styles.badge}>Final</Text> : null}
      </View>
      <Text style={styles.detail}>
        {take.clipFilename}
        {take.cameraIdentifier ? ` · ${take.cameraIdentifier}` : ""}
      </Text>
      {take.takeNotes ? (
        <Text style={styles.detail}>{take.takeNotes}</Text>
      ) : null}
      {onEdit || onDelete || onApprove ? (
        <View style={styles.actions}>
          {onApprove ? (
            <CardAction label="Approve" onPress={onApprove} />
          ) : null}
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function CallSheetCard({
  callSheet,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  callSheet: CallSheetDto;
  onEdit?: (() => void) | undefined;
  onDuplicate?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{callSheet.dayLabel}</Text>
          <Text style={styles.subtitle}>{callSheet.shootingDate}</Text>
        </View>
        <Text style={styles.badge}>{callSheet.status}</Text>
      </View>
      <Text style={styles.detail}>
        Crew call {callSheet.crewCall}
        {callSheet.firstShot ? ` · First shot ${callSheet.firstShot}` : ""}
      </Text>
      <Text style={styles.detail}>
        {callSheet.scenes.length} scene(s) · {callSheet.crew.length} crew ·{" "}
        {callSheet.cast.length} cast
      </Text>
      {callSheet.crew.length > 0 ? (
        <Text style={styles.detail}>
          Crew: {callSheet.crew.map((entry) => entry.name).join(", ")}
        </Text>
      ) : null}
      {callSheet.cast.length > 0 ? (
        <Text style={styles.detail}>
          Cast: {callSheet.cast.map((entry) => entry.name).join(", ")}
        </Text>
      ) : null}
      {onEdit || onDuplicate || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDuplicate ? (
            <CardAction label="Duplicate" onPress={onDuplicate} />
          ) : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const editEntryStatusLabels: Record<string, string> = {
  PENDING: "Pending",
  SELECTED: "Selected",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

export function EditEntryCard({
  entry,
  onEdit,
  onDelete,
}: {
  entry: EditEntryDto;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>
            {entry.shotNumber ? `Shot ${entry.shotNumber}` : "Cut list entry"}
          </Text>
          <Text style={styles.subtitle}>#{entry.sortOrder}</Text>
        </View>
        <Text style={styles.badge}>
          {editEntryStatusLabels[entry.status] ?? entry.status}
        </Text>
      </View>
      <Text style={styles.detail}>
        {entry.sceneNumber ? `Scene ${entry.sceneNumber}` : "Scene unknown"}
        {entry.clipFilename ? ` · ${entry.clipFilename}` : ""}
      </Text>
      <Text style={styles.detail}>
        {entry.reel ? `Reel ${entry.reel}` : "No reel"}
        {entry.transition ? ` · ${entry.transition}` : ""}
      </Text>
      <Text style={styles.detail}>
        {entry.sourceIn && entry.sourceOut
          ? `Source ${entry.sourceIn} – ${entry.sourceOut}`
          : "No source timecode"}
      </Text>
      {entry.notes ? <Text style={styles.detail}>{entry.notes}</Text> : null}
      {onEdit || onDelete ? (
        <View style={styles.actions}>
          {onEdit ? <CardAction label="Edit" onPress={onEdit} /> : null}
          {onDelete ? <CardAction label="Delete" onPress={onDelete} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function CardAction({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
    >
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  nestedCard: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.xs,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  headingRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  headingCopy: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 23,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  badge: {
    borderColor: colors.white,
    borderWidth: 1,
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    overflow: "hidden",
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    textTransform: "uppercase",
  },
  detail: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  meta: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  sceneNumber: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  action: {
    borderColor: colors.white,
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actionLabel: {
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
});
