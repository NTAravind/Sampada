import type { AlertSeverity, NotificationKind } from "@sampada/types";
import { roleHasCapability } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { getMobileApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/errors";
import { StateMessage } from "@/components/state-message";
import { colors, spacing, typography } from "@/theme";
import {
  pushTokenCreatePayload,
  unitAlertCreatePayload,
  useFormValues,
} from "@/features/production-management/production-management-forms";

export interface NotificationsViewProps {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}

const severityLabels: Record<AlertSeverity, string> = {
  INFO: "Information",
  WARNING: "Warning",
  CRITICAL: "Critical",
};

const kindLabels: Record<NotificationKind, string> = {
  MESSAGE: "Message",
  UNIT_ALERT: "Unit alert",
};

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));
}

/**
 * Reads the Expo push token of the device.
 *
 * The token is only available on a real device, and the Expo Go client on
 * Android cannot deliver a push notification, so the failure is reported
 * instead of being hidden.
 */
async function readDevicePushToken(): Promise<string> {
  if (!Device.isDevice) {
    throw new Error(
      "Push notifications need a physical device. A simulator or the Expo Go client on Android cannot register a push token.",
    );
  }

  const existing = await Notifications.getPermissionsAsync();
  const permission =
    existing.status === "granted"
      ? existing
      : await Notifications.requestPermissionsAsync();

  if (permission.status !== "granted") {
    throw new Error(
      "The notification permission was not granted, so this device cannot receive push notifications.",
    );
  }

  const token = await Notifications.getExpoPushTokenAsync();
  if (!token.data) {
    throw new Error("The device did not return a push token.");
  }

  return token.data;
}

export function NotificationsView({
  productionId,
  role,
}: NotificationsViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const canRead = roleHasCapability(role, "channels.read");
  const canSendAlerts = roleHasCapability(role, "alerts.manage");

  const [isAlertFormOpen, setIsAlertFormOpen] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [alertValues, setValue] = useFormValues({
    title: "",
    body: "",
    severity: "INFO",
  });

  const notificationsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "notifications"],
    queryFn: () => api.notifications.list(productionId, { pageSize: 50 }),
    enabled: canRead,
  });

  const unreadCountQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "notifications-unread"],
    queryFn: () => api.notifications.unreadCount(productionId),
    enabled: canRead,
  });

  const alertsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "unit-alerts"],
    queryFn: () =>
      api.notifications.listUnitAlerts(productionId, { pageSize: 25 }),
    enabled: canRead,
  });

  const preferencesQuery = useQuery({
    queryKey: [
      "mobile",
      "production",
      productionId,
      "notification-preferences",
    ],
    queryFn: () => api.notifications.getPreferences(productionId),
    enabled: canRead,
  });

  const pushTokensQuery = useQuery({
    queryKey: ["mobile", "push-tokens"],
    queryFn: () => api.pushTokens.list(),
    enabled: canRead,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "notifications"],
    });
    await queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "notifications-unread"],
    });
  };

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      api.notifications.markRead(productionId, notificationId),
    onSuccess: async () => {
      setFormError(undefined);
      await invalidate();
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.notifications.markAllRead(productionId),
    onSuccess: async () => {
      setFormError(undefined);
      await invalidate();
    },
  });

  const createAlertMutation = useMutation({
    mutationFn: (values: Record<string, string>) =>
      api.notifications.createUnitAlert(
        productionId,
        unitAlertCreatePayload(values),
      ),
    onSuccess: async () => {
      setIsAlertFormOpen(false);
      setFormError(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "unit-alerts"],
      });
    },
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: (payload: {
      messageNotifications: boolean;
      unitAlertNotifications: boolean;
      pushNotifications: boolean;
      inAppNotifications: boolean;
    }) => api.notifications.updatePreferences(productionId, payload),
    onSuccess: async () => {
      setFormError(undefined);
      await queryClient.invalidateQueries({
        queryKey: [
          "mobile",
          "production",
          productionId,
          "notification-preferences",
        ],
      });
    },
  });

  const removePushTokenMutation = useMutation({
    mutationFn: (pushTokenId: string) => api.pushTokens.remove(pushTokenId),
    onSuccess: async () => {
      setFormError(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "push-tokens"],
      });
    },
  });

  const registerDevicePushTokenMutation = useMutation({
    mutationFn: async () => {
      const token = await readDevicePushToken();
      return api.pushTokens.register(
        pushTokenCreatePayload({
          token,
          platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
          deviceName: Device.deviceName ?? "",
        }),
      );
    },
    onSuccess: async () => {
      setFormError(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "push-tokens"],
      });
    },
    onError: (error) => {
      setFormError(
        error instanceof Error
          ? error.message
          : "The device could not be registered for push notifications.",
      );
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

  if (notificationsQuery.isPending) {
    return <ActivityIndicator color={colors.white} />;
  }
  if (notificationsQuery.isError) {
    return (
      <StateMessage
        alert
        eyebrow="Unable to load"
        message={getApiErrorMessage(
          notificationsQuery.error,
          "The notifications could not be loaded.",
        )}
        title="The notifications could not be loaded."
      />
    );
  }

  const notifications = notificationsQuery.data.items;
  const unreadCount = unreadCountQuery.data?.unreadCount ?? 0;
  const alerts = alertsQuery.data?.items ?? [];
  const pushTokens = pushTokensQuery.data ?? [];
  const preferences = preferencesQuery.data;

  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>Notifications</Text>
          <Text style={styles.resourceDescription}>
            {unreadCount} unread. New messages and unit alerts arrive here.
          </Text>
        </View>
        <View style={styles.headingActions}>
          {canSendAlerts ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFormError(undefined);
                setIsAlertFormOpen((open) => !open);
              }}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>
                {isAlertFormOpen ? "Close" : "Alert"}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              busy: markAllReadMutation.isPending,
              disabled: unreadCount === 0,
            }}
            disabled={unreadCount === 0}
            onPress={() =>
              markAllReadMutation.mutate(undefined, {
                onError: (error) =>
                  setFormError(
                    getApiErrorMessage(error, "The notifications failed."),
                  ),
              })
            }
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Mark all read</Text>
          </Pressable>
        </View>
      </View>

      {isAlertFormOpen && canSendAlerts ? (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Title</Text>
            <TextInput
              onChangeText={(value) => setValue("title", value)}
              placeholder="Weather hold"
              placeholderTextColor={colors.grey}
              style={styles.input}
              value={alertValues.title ?? ""}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Message</Text>
            <TextInput
              multiline
              onChangeText={(value) => setValue("body", value)}
              placeholder="Shooting is delayed by two hours."
              placeholderTextColor={colors.grey}
              style={[styles.input, styles.inputMultiline]}
              value={alertValues.body ?? ""}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Severity</Text>
            <View style={styles.typeRow}>
              {(Object.keys(severityLabels) as AlertSeverity[]).map(
                (severity) => {
                  const isSelected =
                    (alertValues.severity ?? "INFO") === severity;
                  return (
                    <Pressable
                      key={severity}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setValue("severity", severity)}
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
                        {severityLabels[severity]}
                      </Text>
                    </Pressable>
                  );
                },
              )}
            </View>
          </View>
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              busy: createAlertMutation.isPending,
              disabled: createAlertMutation.isPending,
            }}
            disabled={createAlertMutation.isPending}
            onPress={() => {
              try {
                unitAlertCreatePayload(alertValues);
                setFormError(undefined);
                createAlertMutation.mutate(alertValues);
              } catch (error) {
                setFormError(
                  error instanceof Error
                    ? error.message
                    : "The alert could not be prepared.",
                );
              }
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed ? styles.pressed : null,
              createAlertMutation.isPending ? styles.disabled : null,
            ]}
          >
            <Text style={styles.primaryLabel}>Send alert</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>Inbox</Text>
        {notifications.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing to read</Text>
            <Text style={styles.emptyDescription}>
              New messages and unit alerts appear here as soon as they arrive.
            </Text>
          </View>
        ) : (
          notifications.map((notification) => (
            <View key={notification.id} style={styles.row}>
              <View style={styles.headingRow}>
                <Text style={styles.title}>{notification.title}</Text>
                {notification.readAt ? null : (
                  <Text style={styles.badge}>Unread</Text>
                )}
              </View>
              <Text style={styles.meta}>
                {kindLabels[notification.kind]} ·{" "}
                {formatTimestamp(notification.createdAt)}
              </Text>
              <Text style={styles.body}>{notification.body}</Text>
              {notification.readAt ? null : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    markReadMutation.mutate(notification.id, {
                      onError: (error) =>
                        setFormError(
                          getApiErrorMessage(
                            error,
                            "The notification could not be marked as read.",
                          ),
                        ),
                    })
                  }
                  style={({ pressed }) => [
                    styles.threadButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.threadLabel}>Mark as read</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Unit alerts</Text>
        {alerts.length === 0 ? (
          <Text style={styles.subtitle}>No unit alerts yet.</Text>
        ) : (
          alerts.map((alert) => (
            <View key={alert.id} style={styles.row}>
              <View style={styles.headingRow}>
                <Text style={styles.title}>{alert.title}</Text>
                <Text style={styles.meta}>
                  {severityLabels[alert.severity]}
                </Text>
              </View>
              <Text style={styles.meta}>
                {formatTimestamp(alert.createdAt)}
              </Text>
              <Text style={styles.body}>{alert.body}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Preferences</Text>
        <Text style={styles.subtitle}>
          The preferences decide what the database raises for you.
        </Text>
        {preferences ? (
          <View style={styles.preferenceList}>
            <PreferenceRow
              label="Messages"
              value={preferences.messageNotifications}
              onChange={(checked) =>
                updatePreferencesMutation.mutate(
                  {
                    messageNotifications: checked,
                    unitAlertNotifications: preferences.unitAlertNotifications,
                    pushNotifications: preferences.pushNotifications,
                    inAppNotifications: preferences.inAppNotifications,
                  },
                  {
                    onError: (error) =>
                      setFormError(
                        getApiErrorMessage(
                          error,
                          "The preferences could not be saved.",
                        ),
                      ),
                  },
                )
              }
            />
            <PreferenceRow
              label="Unit alerts"
              value={preferences.unitAlertNotifications}
              onChange={(checked) =>
                updatePreferencesMutation.mutate(
                  {
                    messageNotifications: preferences.messageNotifications,
                    unitAlertNotifications: checked,
                    pushNotifications: preferences.pushNotifications,
                    inAppNotifications: preferences.inAppNotifications,
                  },
                  {
                    onError: (error) =>
                      setFormError(
                        getApiErrorMessage(
                          error,
                          "The preferences could not be saved.",
                        ),
                      ),
                  },
                )
              }
            />
            <PreferenceRow
              label="In-app notifications"
              value={preferences.inAppNotifications}
              onChange={(checked) =>
                updatePreferencesMutation.mutate(
                  {
                    messageNotifications: preferences.messageNotifications,
                    unitAlertNotifications: preferences.unitAlertNotifications,
                    pushNotifications: preferences.pushNotifications,
                    inAppNotifications: checked,
                  },
                  {
                    onError: (error) =>
                      setFormError(
                        getApiErrorMessage(
                          error,
                          "The preferences could not be saved.",
                        ),
                      ),
                  },
                )
              }
            />
            <PreferenceRow
              label="Push notifications"
              value={preferences.pushNotifications}
              onChange={(checked) =>
                updatePreferencesMutation.mutate(
                  {
                    messageNotifications: preferences.messageNotifications,
                    unitAlertNotifications: preferences.unitAlertNotifications,
                    pushNotifications: checked,
                    inAppNotifications: preferences.inAppNotifications,
                  },
                  {
                    onError: (error) =>
                      setFormError(
                        getApiErrorMessage(
                          error,
                          "The preferences could not be saved.",
                        ),
                      ),
                  },
                )
              }
            />
          </View>
        ) : (
          <ActivityIndicator color={colors.white} />
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Devices</Text>
        <Text style={styles.subtitle}>
          A push token addresses the device, so only a masked suffix is shown.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            busy: registerDevicePushTokenMutation.isPending,
            disabled: registerDevicePushTokenMutation.isPending,
          }}
          disabled={registerDevicePushTokenMutation.isPending}
          onPress={() => registerDevicePushTokenMutation.mutate(undefined)}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.pressed : null,
            registerDevicePushTokenMutation.isPending ? styles.disabled : null,
          ]}
        >
          <Text style={styles.primaryLabel}>Enable on this device</Text>
        </Pressable>
        {pushTokens.length === 0 ? (
          <Text style={styles.subtitle}>
            No device is registered for push notifications.
          </Text>
        ) : (
          pushTokens.map((token) => (
            <View key={token.id} style={styles.headingRow}>
              <View style={styles.headingCopy}>
                <Text style={styles.title}>
                  {token.deviceName ?? "Unnamed device"}
                </Text>
                <Text style={styles.meta}>
                  {token.platform} · {token.tokenSuffix}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  removePushTokenMutation.mutate(token.id, {
                    onError: (error) =>
                      setFormError(
                        getApiErrorMessage(
                          error,
                          "The device could not be removed.",
                        ),
                      ),
                  })
                }
                style={({ pressed }) => [
                  styles.threadButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={styles.threadLabel}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {formError ? <Text style={styles.formError}>{formError}</Text> : null}
    </View>
  );
}

function PreferenceRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <View style={styles.preferenceRow}>
      <Text style={styles.subtitle}>{label}</Text>
      <Switch
        onValueChange={onChange}
        trackColor={{ false: colors.grey, true: colors.white }}
        thumbColor={colors.white}
        value={value}
      />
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
  headingActions: {
    gap: spacing.sm,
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
  headingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 22,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  meta: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    lineHeight: 16,
  },
  body: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 20,
  },
  badge: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  row: {
    borderTopColor: colors.grey,
    borderTopWidth: 1,
    gap: spacing.xs,
    paddingTop: spacing.md,
  },
  preferenceList: {
    gap: spacing.md,
  },
  preferenceRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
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
  formError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 17,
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
