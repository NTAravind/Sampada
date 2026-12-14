import type { ChannelDto, ChannelType } from "@sampada/types";
import { roleHasCapability } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getMobileApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/errors";
import { StateMessage } from "@/components/state-message";
import { colors, spacing, typography } from "@/theme";
import {
  channelCreatePayload,
  messageCreatePayload,
  useFormValues,
} from "@/features/production-management/production-management-forms";

export interface ChannelsViewProps {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}

const channelTypeLabels: Record<ChannelType, string> = {
  GENERAL: "General",
  ANNOUNCEMENTS: "Announcements",
};

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));
}

export function ChannelsView({ productionId, role }: ChannelsViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const canRead = roleHasCapability(role, "channels.read");
  const canManage = roleHasCapability(role, "channels.manage");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({
    name: "",
    description: "",
    channelType: "GENERAL",
  });

  const channelsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "channels"],
    queryFn: () => api.channels.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "channels"],
    });

  const createMutation = useMutation({
    mutationFn: (input: Record<string, string>) =>
      api.channels.create(productionId, channelCreatePayload(input)),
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

  if (channelsQuery.isPending) {
    return <ActivityIndicator color={colors.white} />;
  }
  if (channelsQuery.isError) {
    return (
      <StateMessage
        alert
        eyebrow="Unable to load"
        message={getApiErrorMessage(
          channelsQuery.error,
          "The channels could not be loaded.",
        )}
        title="The channels could not be loaded."
      />
    );
  }

  const channels = channelsQuery.data.items;

  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>Channels</Text>
          <Text style={styles.resourceDescription}>
            Talk through the shoot. Open a channel to read the conversation and
            post a message.
          </Text>
        </View>
        {canManage ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setFormError(undefined);
              setValue("name", "");
              setValue("description", "");
              setValue("channelType", "GENERAL");
              setIsFormOpen((open) => !open);
            }}
            style={({ pressed }) => [
              styles.addButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.addLabel}>
              {isFormOpen ? "Close form" : "Add channel"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isFormOpen && canManage ? (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput
              onChangeText={(value) => setValue("name", value)}
              placeholder="Production talk"
              placeholderTextColor={colors.grey}
              style={styles.input}
              value={values.name ?? ""}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              multiline
              onChangeText={(value) => setValue("description", value)}
              placeholder="Day-to-day coordination"
              placeholderTextColor={colors.grey}
              style={[styles.input, styles.inputMultiline]}
              value={values.description ?? ""}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Type</Text>
            <View style={styles.typeRow}>
              {(Object.keys(channelTypeLabels) as ChannelType[]).map((type) => {
                const isSelected = (values.channelType ?? "GENERAL") === type;
                return (
                  <Pressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setValue("channelType", type)}
                    style={({ pressed }) => [
                      styles.typeButton,
                      isSelected ? styles.typeButtonSelected : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeLabel,
                        isSelected ? styles.typeLabelSelected : null,
                      ]}
                    >
                      {channelTypeLabels[type]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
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
                  channelCreatePayload(values);
                  setFormError(undefined);
                  createMutation.mutate(values);
                } catch (error) {
                  setFormError(
                    error instanceof Error
                      ? error.message
                      : "The channel could not be prepared.",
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

      {channels.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No channels</Text>
          <Text style={styles.emptyDescription}>
            A producer can create the first channel for this production.
          </Text>
        </View>
      ) : (
        channels.map((channel) => (
          <ChannelCard
            key={channel.id}
            productionId={productionId}
            channel={channel}
            canManage={canManage}
          />
        ))
      )}
    </View>
  );
}

function ChannelCard({
  productionId,
  channel,
  canManage,
}: {
  productionId: string;
  channel: ChannelDto;
  canManage: boolean;
}) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [threadMessageId, setThreadMessageId] = useState<string>();
  const [messageBody, setMessageBody] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [formError, setFormError] = useState<string>();

  const canPost = channel.channelType === "GENERAL" || canManage;

  const messagesQuery = useQuery({
    queryKey: [
      "mobile",
      "production",
      productionId,
      "channel-messages",
      channel.id,
    ],
    queryFn: () =>
      api.channels.listMessages(productionId, channel.id, { pageSize: 100 }),
    enabled: isOpen,
  });

  const repliesQuery = useQuery({
    queryKey: [
      "mobile",
      "production",
      productionId,
      "channel-replies",
      channel.id,
      threadMessageId ?? "none",
    ],
    queryFn: () =>
      api.channels.listReplies(
        productionId,
        channel.id,
        threadMessageId as string,
      ),
    enabled: isOpen && threadMessageId !== undefined,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "channel-messages"],
    });
    await queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "channel-replies"],
    });
  };

  const postMutation = useMutation({
    mutationFn: (body: string) =>
      api.channels.createMessage(productionId, channel.id, { body }),
    onSuccess: async () => {
      setMessageBody("");
      setFormError(undefined);
      await invalidate();
    },
  });

  const replyMutation = useMutation({
    mutationFn: (body: string) =>
      api.channels.reply(productionId, channel.id, threadMessageId as string, {
        body,
      }),
    onSuccess: async () => {
      setReplyBody("");
      setFormError(undefined);
      await invalidate();
    },
  });

  const messages = messagesQuery.data?.items ?? [];
  const replies = repliesQuery.data ?? [];

  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{channel.name}</Text>
          <Text style={styles.subtitle}>
            {channelTypeLabels[channel.channelType]} · {channel.messageCount}{" "}
            messages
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
          {messagesQuery.isPending ? (
            <ActivityIndicator color={colors.white} />
          ) : null}

          {messagesQuery.isError ? (
            <Text style={styles.formError}>
              {getApiErrorMessage(
                messagesQuery.error,
                "The messages could not be loaded.",
              )}
            </Text>
          ) : null}

          {messages.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No messages</Text>
              <Text style={styles.emptyDescription}>
                Start the conversation for this channel.
              </Text>
            </View>
          ) : (
            messages.map((message) => (
              <View key={message.id} style={styles.messageRow}>
                <Text style={styles.messageBody}>{message.body}</Text>
                <Text style={styles.messageMeta}>
                  {formatTimestamp(message.createdAt)} · {message.replyCount}{" "}
                  replies
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setThreadMessageId((current) =>
                      current === message.id ? undefined : message.id,
                    )
                  }
                  style={({ pressed }) => [
                    styles.threadButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.threadLabel}>
                    {threadMessageId === message.id
                      ? "Hide thread"
                      : "Open thread"}
                  </Text>
                </Pressable>
              </View>
            ))
          )}

          {threadMessageId ? (
            <View style={styles.thread}>
              <Text style={styles.threadTitle}>Thread</Text>
              {replies.length === 0 ? (
                <Text style={styles.subtitle}>No replies yet.</Text>
              ) : (
                replies.map((reply) => (
                  <View key={reply.id} style={styles.messageRow}>
                    <Text style={styles.messageBody}>{reply.body}</Text>
                    <Text style={styles.messageMeta}>
                      {formatTimestamp(reply.createdAt)}
                    </Text>
                  </View>
                ))
              )}
              {canPost ? (
                <View style={styles.composer}>
                  <TextInput
                    multiline
                    onChangeText={setReplyBody}
                    placeholder="Write a reply"
                    placeholderTextColor={colors.grey}
                    style={[styles.input, styles.inputMultiline]}
                    value={replyBody}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      busy: replyMutation.isPending,
                      disabled: replyMutation.isPending,
                    }}
                    disabled={replyMutation.isPending}
                    onPress={() => {
                      try {
                        const payload = messageCreatePayload({
                          body: replyBody,
                        });
                        setFormError(undefined);
                        replyMutation.mutate(payload.body);
                      } catch (error) {
                        setFormError(
                          error instanceof Error
                            ? error.message
                            : "The reply could not be prepared.",
                        );
                      }
                    }}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed ? styles.pressed : null,
                      replyMutation.isPending ? styles.disabled : null,
                    ]}
                  >
                    <Text style={styles.primaryLabel}>Reply</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {canPost ? (
            <View style={styles.composer}>
              <TextInput
                multiline
                onChangeText={setMessageBody}
                placeholder="Write a message"
                placeholderTextColor={colors.grey}
                style={[styles.input, styles.inputMultiline]}
                value={messageBody}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  busy: postMutation.isPending,
                  disabled: postMutation.isPending,
                }}
                disabled={postMutation.isPending}
                onPress={() => {
                  try {
                    const payload = messageCreatePayload({ body: messageBody });
                    setFormError(undefined);
                    postMutation.mutate(payload.body);
                  } catch (error) {
                    setFormError(
                      error instanceof Error
                        ? error.message
                        : "The message could not be prepared.",
                    );
                  }
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed ? styles.pressed : null,
                  postMutation.isPending ? styles.disabled : null,
                ]}
              >
                <Text style={styles.primaryLabel}>Post</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.subtitle}>
              Only a producer can post in an announcements channel.
            </Text>
          )}

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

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
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  messageRow: {
    borderTopColor: colors.grey,
    borderTopWidth: 1,
    gap: spacing.xs,
    paddingTop: spacing.md,
  },
  messageBody: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 20,
  },
  messageMeta: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    lineHeight: 16,
  },
  thread: {
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  threadTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  threadButton: {
    alignSelf: "flex-start",
  },
  threadLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  composer: {
    gap: spacing.sm,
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
    lineHeight: 20,
  },
  emptyDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  form: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
    lineHeight: 13,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.black,
    borderColor: colors.grey,
    borderWidth: 1,
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  typeRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  typeButton: {
    borderColor: colors.grey,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  typeButtonSelected: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  typeLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
  },
  typeLabelSelected: {
    color: colors.black,
  },
  formActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  formError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 17,
  },
  addButton: {
    borderColor: colors.white,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  addLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.white,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.lg,
  },
  primaryLabel: {
    color: colors.black,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    lineHeight: 17,
    textTransform: "uppercase",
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
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.45,
  },
});
