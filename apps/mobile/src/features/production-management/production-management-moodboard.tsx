import type {
  MoodboardCardDto,
  MoodboardCardType,
  MoodboardDto,
} from "@sampada/types";
import { roleHasCapability } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getMobileApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/errors";
import { StateMessage } from "@/components/state-message";
import { colors, spacing, typography } from "@/theme";
import {
  FormFields,
  type FormFieldDefinition,
  moodboardCardCreatePayload,
  moodboardCardUpdatePayload,
  moodboardCreatePayload,
  useFormValues,
} from "@/features/production-management/production-management-forms";

export interface MoodboardViewProps {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}

const cardTypeLabels: Record<MoodboardCardType, string> = {
  IMAGE: "Image",
  TEXT: "Text",
  COLOUR_SWATCH: "Colour swatch",
};

const CANVAS_EXTENT = 1600;

export function MoodboardsView({ productionId, role }: MoodboardViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const canRead = roleHasCapability(role, "moodboards.read");
  const canManage = roleHasCapability(role, "moodboards.manage");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({ title: "", description: "" });

  const boardsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "moodboards"],
    queryFn: () => api.moodboards.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "moodboards"],
    });

  const createMutation = useMutation({
    mutationFn: (input: Record<string, string>) =>
      api.moodboards.create(productionId, moodboardCreatePayload(input)),
    onSuccess: async () => {
      setIsFormOpen(false);
      setFormError(undefined);
      await invalidate();
    },
  });

  if (!canRead) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  if (boardsQuery.isPending) {
    return <ActivityIndicator color={colors.white} />;
  }
  if (boardsQuery.isError) {
    return (
      <StateMessage
        alert
        eyebrow="Unable to load"
        message={getApiErrorMessage(
          boardsQuery.error,
          "The moodboards could not be loaded.",
        )}
        title="The moodboards could not be loaded."
      />
    );
  }

  const boards = boardsQuery.data.items;

  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>Moodboards</Text>
          <Text style={styles.resourceDescription}>
            Collect references, notes, and colours on a canvas. Open a board to
            see its cards and edit the layout.
          </Text>
        </View>
        {canManage ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setFormError(undefined);
              setValue("title", "");
              setValue("description", "");
              setIsFormOpen((open) => !open);
            }}
            style={({ pressed }) => [
              styles.addButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.addLabel}>
              {isFormOpen ? "Close form" : "Add board"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isFormOpen && canManage ? (
        <View style={styles.form}>
          <FormFields
            fields={boardFields}
            values={values}
            onChange={(key, value) => setValue(key, value)}
          />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <View style={styles.formActions}>
            <Pressable
              accessibilityRole="button"
              disabled={createMutation.isPending}
              onPress={() => setIsFormOpen(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                busy: createMutation.isPending,
                disabled: createMutation.isPending,
              }}
              disabled={createMutation.isPending}
              onPress={() => {
                try {
                  moodboardCreatePayload(values);
                  setFormError(undefined);
                  createMutation.mutate(values);
                } catch (error) {
                  setFormError(
                    error instanceof Error
                      ? error.message
                      : "The moodboard could not be prepared.",
                  );
                }
              }}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.pressed : null,
                createMutation.isPending ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryLabel}>Save</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {boards.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No moodboards</Text>
          <Text style={styles.emptyDescription}>
            Create a board to start collecting references.
          </Text>
        </View>
      ) : (
        boards.map((board) => (
          <MoodboardCard
            key={board.id}
            productionId={productionId}
            board={board}
            canManage={canManage}
          />
        ))
      )}
    </View>
  );
}

function MoodboardCard({
  productionId,
  board,
  canManage,
}: {
  productionId: string;
  board: MoodboardDto;
  canManage: boolean;
}) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isCardFormOpen, setIsCardFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [zoom, setZoom] = useState(100);
  const [values, setValue] = useFormValues({
    cardType: "TEXT",
    content: "",
    colourValue: "#191919",
  });

  const boardQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "moodboard", board.id],
    queryFn: () => api.moodboards.get(productionId, board.id),
    enabled: isOpen,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "moodboard", board.id],
    });

  const cardMutation = useMutation({
    mutationFn: (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) => {
      if (!input.id) {
        return api.moodboards.createCard(
          productionId,
          board.id,
          moodboardCardCreatePayload(input.values),
        );
      }
      const version = boardQuery.data?.cards.find(
        (card) => card.id === input.id,
      )?.version;
      return api.moodboards.updateCard(productionId, board.id, input.id, {
        ...moodboardCardUpdatePayload(input.values),
        ...(version === undefined ? {} : { expectedVersion: version }),
      });
    },
    onSuccess: async () => {
      setIsCardFormOpen(false);
      setEditingId(undefined);
      setFormError(undefined);
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (cardId: string) =>
      api.moodboards.removeCard(productionId, board.id, cardId),
    onSuccess: async () => {
      await invalidate();
    },
  });

  const cards = boardQuery.data?.cards ?? [];

  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{board.title}</Text>
          <Text style={styles.subtitle}>
            {board.cardCount} cards · {board.description ?? "No description"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setIsOpen((open) => !open)}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.secondaryLabel}>{isOpen ? "Close" : "Open"}</Text>
        </Pressable>
      </View>

      {isOpen ? (
        <View style={styles.detail}>
          {boardQuery.isPending ? (
            <ActivityIndicator color={colors.white} />
          ) : null}

          {boardQuery.isError ? (
            <Text style={styles.formError}>
              {getApiErrorMessage(
                boardQuery.error,
                "The moodboard could not be loaded.",
              )}
            </Text>
          ) : null}

          {cards.length > 0 ? (
            <View style={styles.canvasControls}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setZoom((value) => Math.max(55, value - 10))}
                style={({ pressed }) => [
                  styles.zoomButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={styles.zoomLabel}>−</Text>
              </Pressable>
              <Text style={styles.zoomValue}>{zoom}%</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setZoom((value) => Math.min(150, value + 10))}
                style={({ pressed }) => [
                  styles.zoomButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={styles.zoomLabel}>+</Text>
              </Pressable>
            </View>
          ) : null}

          {cards.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              style={styles.canvasScroll}
            >
              <ScrollView style={styles.canvasScrollVertical}>
                <View
                  style={[
                    styles.canvas,
                    {
                      transform: [{ scale: zoom / 100 }],
                    },
                  ]}
                >
                  {cards.map((card) => (
                    <MobileCanvasCard key={card.id} card={card} />
                  ))}
                </View>
              </ScrollView>
            </ScrollView>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No cards</Text>
              <Text style={styles.emptyDescription}>
                Add a card to start building the board.
              </Text>
            </View>
          )}

          {cards.map((card) => (
            <View key={card.id} style={styles.cardRow}>
              <View style={styles.headingCopy}>
                <Text style={styles.rowTitle}>
                  {cardTypeLabels[card.cardType]}
                </Text>
                <Text style={styles.subtitle}>
                  {card.cardType === "COLOUR_SWATCH"
                    ? (card.colourValue ?? "No colour")
                    : (card.content ?? card.imageFilename ?? "Empty")}
                </Text>
              </View>
              {canManage ? (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setFormError(undefined);
                      setEditingId(card.id);
                      setValue("cardType", card.cardType);
                      setValue("content", card.content ?? "");
                      setValue("colourValue", card.colourValue ?? "#191919");
                      setIsCardFormOpen(true);
                    }}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.secondaryLabel}>Edit</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: deleteMutation.isPending }}
                    disabled={deleteMutation.isPending}
                    onPress={() => deleteMutation.mutate(card.id)}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.secondaryLabel}>Delete</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}

          {canManage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFormError(undefined);
                setEditingId(undefined);
                setValue("cardType", "TEXT");
                setValue("content", "");
                setValue("colourValue", "#191919");
                setIsCardFormOpen((open) => !open);
              }}
              style={({ pressed }) => [
                styles.addButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.addLabel}>
                {isCardFormOpen ? "Close form" : "Add card"}
              </Text>
            </Pressable>
          ) : null}

          {isCardFormOpen && canManage ? (
            <View style={styles.form}>
              <FormFields
                fields={cardFields}
                values={values}
                onChange={(key, value) => setValue(key, value)}
              />
              {formError ? (
                <Text style={styles.formError}>{formError}</Text>
              ) : null}
              <View style={styles.formActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={cardMutation.isPending}
                  onPress={() => setIsCardFormOpen(false)}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.secondaryLabel}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    busy: cardMutation.isPending,
                    disabled: cardMutation.isPending,
                  }}
                  disabled={cardMutation.isPending}
                  onPress={() => {
                    try {
                      if (editingId) {
                        moodboardCardUpdatePayload(values);
                      } else {
                        moodboardCardCreatePayload(values);
                      }
                      setFormError(undefined);
                      cardMutation.mutate(
                        editingId ? { id: editingId, values } : { values },
                      );
                    } catch (error) {
                      setFormError(
                        error instanceof Error
                          ? error.message
                          : "The card could not be prepared.",
                      );
                    }
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed ? styles.pressed : null,
                    cardMutation.isPending ? styles.disabled : null,
                  ]}
                >
                  <Text style={styles.primaryLabel}>Save</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function MobileCanvasCard({ card }: { card: MoodboardCardDto }) {
  return (
    <View
      style={[
        styles.canvasCard,
        {
          left: card.positionX,
          top: card.positionY,
          width: card.width,
          height: card.height,
          zIndex: card.zIndex,
        },
      ]}
    >
      {card.cardType === "IMAGE" ? (
        card.imageUrl ? (
          <Image
            source={{ uri: card.imageUrl }}
            style={styles.canvasImage}
            accessibilityLabel={card.imageFilename ?? "Moodboard reference"}
          />
        ) : (
          <Text style={styles.canvasPlaceholder}>No image</Text>
        )
      ) : null}

      {card.cardType === "TEXT" ? (
        <Text numberOfLines={6} style={styles.canvasText}>
          {card.content}
        </Text>
      ) : null}

      {card.cardType === "COLOUR_SWATCH" ? (
        <View
          style={[
            styles.canvasSwatch,
            { backgroundColor: card.colourValue ?? colors.graphite },
          ]}
        />
      ) : null}
    </View>
  );
}

const boardFields: FormFieldDefinition[] = [
  { key: "title", label: "Title", placeholder: "Night palette" },
  { key: "description", label: "Description", multiline: true },
];

const cardFields: FormFieldDefinition[] = [
  { key: "cardType", label: "Card type", placeholder: "TEXT" },
  { key: "content", label: "Text", multiline: true },
  { key: "colourValue", label: "Colour", placeholder: "#191919" },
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
  card: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  detail: {
    gap: spacing.md,
  },
  headingRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 23,
  },
  rowTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  cardRow: {
    alignItems: "flex-start",
    borderTopColor: colors.grey,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    paddingTop: spacing.md,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  canvasControls: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  canvasScroll: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    height: 260,
  },
  canvasScrollVertical: {
    height: 260,
  },
  canvas: {
    height: CANVAS_EXTENT,
    width: CANVAS_EXTENT,
  },
  canvasCard: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    padding: 8,
    position: "absolute",
  },
  canvasImage: {
    height: "100%",
    width: "100%",
  },
  canvasText: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 17,
  },
  canvasSwatch: {
    flex: 1,
  },
  canvasPlaceholder: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    textTransform: "uppercase",
  },
  zoomButton: {
    alignItems: "center",
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  zoomLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 18,
    fontWeight: "700",
  },
  zoomValue: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    minWidth: 56,
    textAlign: "center",
  },
  empty: {
    borderColor: colors.grey,
    borderStyle: "dashed",
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  emptyTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "700",
  },
  emptyDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  addButton: {
    alignItems: "center",
    borderColor: colors.white,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  addLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "700",
  },
  form: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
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
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  primaryLabel: {
    color: colors.black,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryButton: {
    alignItems: "center",
    borderColor: colors.grey,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  secondaryLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.45,
  },
});
