"use client";

import type {
  AlertSeverity,
  NotificationKind,
  NotificationPreferenceDto,
} from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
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
  toNotificationPreferencePayload,
  toPushTokenPayload,
  toUnitAlertPayload,
  type NotificationPreferenceFormValues,
  type PushTokenFormValues,
  type UnitAlertFormValues,
} from "@/components/production-management/notification-payloads";

const emptyAlertValues: UnitAlertFormValues = {
  title: "",
  body: "",
  severity: "INFO",
};

const emptyPushTokenValues: PushTokenFormValues = {
  token: "",
  platform: "ANDROID",
  deviceName: "",
};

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

export function NotificationManagement({
  productionId,
  canSendAlerts,
}: {
  productionId: string;
  canSendAlerts: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [alertValues, setAlertValues] =
    useState<UnitAlertFormValues>(emptyAlertValues);
  const [isAlertFormOpen, setIsAlertFormOpen] = useState(false);
  const [pushTokenValues, setPushTokenValues] =
    useState<PushTokenFormValues>(emptyPushTokenValues);
  const [error, setError] = useState<string | undefined>(undefined);

  const notificationsQuery = useQuery({
    queryKey: ["production-notifications", productionId],
    queryFn: () => api.notifications.list(productionId, { pageSize: 50 }),
  });

  const unreadCountQuery = useQuery({
    queryKey: ["production-notifications-unread", productionId],
    queryFn: () => api.notifications.unreadCount(productionId),
  });

  const alertsQuery = useQuery({
    queryKey: ["production-unit-alerts", productionId],
    queryFn: () =>
      api.notifications.listUnitAlerts(productionId, { pageSize: 25 }),
  });

  const preferencesQuery = useQuery({
    queryKey: ["production-notification-preferences", productionId],
    queryFn: () => api.notifications.getPreferences(productionId),
  });

  const pushTokensQuery = useQuery({
    queryKey: ["push-tokens"],
    queryFn: () => api.pushTokens.list(),
  });

  // Live updates. The inbox is published, so an authorized member receives a
  // new notification without reloading the page. The realtime select policy
  // only delivers the notifications of the inbox of the member.
  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    const channel = supabase
      .channel(`production-notifications:${productionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `production_id=eq.${productionId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["production-notifications", productionId],
          });
          void queryClient.invalidateQueries({
            queryKey: ["production-notifications-unread", productionId],
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [productionId, queryClient]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["production-notifications", productionId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["production-notifications-unread", productionId],
    });
  };

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      api.notifications.markRead(productionId, notificationId),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.notifications.markAllRead(productionId),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const createAlertMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toUnitAlertPayload>) =>
      api.notifications.createUnitAlert(productionId, payload),
    onSuccess: async () => {
      setAlertValues(emptyAlertValues);
      setIsAlertFormOpen(false);
      setError(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["production-unit-alerts", productionId],
      });
    },
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toNotificationPreferencePayload>) =>
      api.notifications.updatePreferences(productionId, payload),
    onSuccess: async () => {
      setError(undefined);
      await queryClient.invalidateQueries({
        queryKey: ["production-notification-preferences", productionId],
      });
    },
  });

  const registerPushTokenMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toPushTokenPayload>) =>
      api.pushTokens.register(payload),
    onSuccess: async () => {
      setPushTokenValues(emptyPushTokenValues);
      setError(undefined);
      await queryClient.invalidateQueries({ queryKey: ["push-tokens"] });
    },
  });

  const deletePushTokenMutation = useMutation({
    mutationFn: (pushTokenId: string) => api.pushTokens.remove(pushTokenId),
    onSuccess: async () => {
      setError(undefined);
      await queryClient.invalidateQueries({ queryKey: ["push-tokens"] });
    },
  });

  if (notificationsQuery.isPending) {
    return <LoadingRows count={4} />;
  }
  if (notificationsQuery.isError) {
    return (
      <ResourceError
        error={notificationsQuery.error}
        onRetry={() => void notificationsQuery.refetch()}
      />
    );
  }

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = unreadCountQuery.data?.unreadCount ?? 0;
  const alerts = alertsQuery.data?.items ?? [];
  const pushTokens = pushTokensQuery.data ?? [];

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Communication"
        title="Notifications"
        description="Everything that needs your attention in this production: new messages, unit alerts, and the settings that decide what reaches you."
        action={
          <div className="flex gap-2">
            {canSendAlerts ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setIsAlertFormOpen((open) => !open);
                  setError(undefined);
                }}
              >
                {isAlertFormOpen ? "Close" : "Send alert"}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() =>
                markAllReadMutation.mutate(undefined, {
                  onError: (mutationError) =>
                    setError(getApiErrorMessage(mutationError)),
                })
              }
            >
              Mark all read
            </Button>
          </div>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {isAlertFormOpen ? (
            <Panel>
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Send a unit alert
              </h2>
              <p className="mt-2 text-sm text-white/50">
                The alert reaches every other member of the production that
                wants unit alerts in the app.
              </p>
              <form
                className="mt-5 space-y-4"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    const payload = toUnitAlertPayload(alertValues);
                    setError(undefined);
                    createAlertMutation.mutate(payload, {
                      onError: (mutationError) =>
                        setError(getApiErrorMessage(mutationError)),
                    });
                  } catch (submissionError) {
                    setError(
                      submissionError instanceof Error
                        ? submissionError.message
                        : "The alert could not be prepared.",
                    );
                  }
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="alert-title">Title</Label>
                  <Input
                    id="alert-title"
                    value={alertValues.title}
                    onChange={(event) =>
                      setAlertValues({
                        ...alertValues,
                        title: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="alert-body">Message</Label>
                  <Textarea
                    id="alert-body"
                    value={alertValues.body}
                    onChange={(event) =>
                      setAlertValues({
                        ...alertValues,
                        body: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="alert-severity">Severity</Label>
                  <Select
                    id="alert-severity"
                    value={alertValues.severity}
                    onChange={(event) =>
                      setAlertValues({
                        ...alertValues,
                        severity: event.target.value as AlertSeverity,
                      })
                    }
                  >
                    {Object.entries(severityLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="submit" disabled={createAlertMutation.isPending}>
                  Send alert
                </Button>
              </form>
            </Panel>
          ) : null}

          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Inbox
              </h2>
              <span className="text-xs text-white/45">
                {unreadCount} unread
              </span>
            </div>

            {notifications.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="Nothing to read"
                  description="New messages and unit alerts appear here as soon as they arrive."
                />
              </div>
            ) : (
              <ul
                className="mt-5 divide-y divide-white/10"
                aria-label="Notifications"
              >
                {notifications.map((notification) => (
                  <li className="py-4" key={notification.id}>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-sm font-semibold">
                        {notification.title}
                      </span>
                      <span className="text-xs text-white/40">
                        {kindLabels[notification.kind]}
                      </span>
                      <span className="text-xs text-white/40">
                        {formatTimestamp(notification.createdAt)}
                      </span>
                      {notification.readAt ? null : (
                        <span className="text-xs font-semibold text-white/75">
                          Unread
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/85">
                      {notification.body}
                    </p>
                    {notification.readAt ? null : (
                      <button
                        type="button"
                        className="mt-3 text-xs font-semibold text-white/55 transition-colors duration-150 hover:text-white"
                        onClick={() =>
                          markReadMutation.mutate(notification.id, {
                            onError: (mutationError) =>
                              setError(getApiErrorMessage(mutationError)),
                          })
                        }
                      >
                        Mark as read
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Unit alerts
            </h2>
            {alerts.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="No unit alerts"
                  description="A producer can broadcast a call-time change, a weather hold, or any other unit-wide news."
                />
              </div>
            ) : (
              <ul
                className="mt-5 divide-y divide-white/10"
                aria-label="Unit alerts"
              >
                {alerts.map((alert) => (
                  <li className="py-4" key={alert.id}>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-sm font-semibold">
                        {alert.title}
                      </span>
                      <span className="text-xs text-white/40">
                        {severityLabels[alert.severity]}
                      </span>
                      <span className="text-xs text-white/40">
                        {formatTimestamp(alert.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/85">
                      {alert.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Preferences
            </h2>
            <p className="mt-2 text-sm text-white/50">
              The preferences decide what the database raises for you.
            </p>
            {preferencesQuery.data ? (
              <NotificationPreferenceForm
                key={`${preferencesQuery.data.id}-${preferencesQuery.data.updatedAt}`}
                preferences={preferencesQuery.data}
                isPending={updatePreferencesMutation.isPending}
                onSubmit={(payload) =>
                  updatePreferencesMutation.mutate(payload, {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  })
                }
              />
            ) : (
              <p className="mt-5 text-sm text-white/50">
                The preferences are loading.
              </p>
            )}
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Devices
            </h2>
            <p className="mt-2 text-sm text-white/50">
              A push token addresses the device, so only a masked suffix is
              shown here.
            </p>
            {pushTokens.length === 0 ? (
              <p className="mt-5 text-sm text-white/50">
                No device is registered for push notifications.
              </p>
            ) : (
              <ul
                className="mt-5 divide-y divide-white/10"
                aria-label="Push tokens"
              >
                {pushTokens.map((token) => (
                  <li
                    className="flex items-center justify-between gap-3 py-3"
                    key={token.id}
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {token.deviceName ?? "Unnamed device"}
                      </p>
                      <p className="text-xs text-white/40">
                        {token.platform} · {token.tokenSuffix}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs font-semibold text-white/55 transition-colors duration-150 hover:text-white"
                      onClick={() =>
                        deletePushTokenMutation.mutate(token.id, {
                          onError: (mutationError) =>
                            setError(getApiErrorMessage(mutationError)),
                        })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-5 space-y-4 border-t border-white/10 pt-5"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const payload = toPushTokenPayload(pushTokenValues);
                  setError(undefined);
                  registerPushTokenMutation.mutate(payload, {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  });
                } catch (submissionError) {
                  setError(
                    submissionError instanceof Error
                      ? submissionError.message
                      : "The push token could not be prepared.",
                  );
                }
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="push-token">Push token</Label>
                <Input
                  id="push-token"
                  value={pushTokenValues.token}
                  onChange={(event) =>
                    setPushTokenValues({
                      ...pushTokenValues,
                      token: event.target.value,
                    })
                  }
                  placeholder="ExponentPushToken[…]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="push-token-platform">Platform</Label>
                <Select
                  id="push-token-platform"
                  value={pushTokenValues.platform}
                  onChange={(event) =>
                    setPushTokenValues({
                      ...pushTokenValues,
                      platform: event.target.value as "IOS" | "ANDROID",
                    })
                  }
                >
                  <option value="ANDROID">Android</option>
                  <option value="IOS">iOS</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="push-token-device">Device name</Label>
                <Input
                  id="push-token-device"
                  value={pushTokenValues.deviceName}
                  onChange={(event) =>
                    setPushTokenValues({
                      ...pushTokenValues,
                      deviceName: event.target.value,
                    })
                  }
                />
              </div>
              <Button
                type="submit"
                disabled={registerPushTokenMutation.isPending}
              >
                Register device
              </Button>
            </form>
          </Panel>

          {error ? (
            <p className="text-sm text-white/70" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function NotificationPreferenceForm({
  preferences,
  isPending,
  onSubmit,
}: {
  preferences: NotificationPreferenceDto;
  isPending: boolean;
  onSubmit: (
    payload: ReturnType<typeof toNotificationPreferencePayload>,
  ) => void;
}) {
  const [values, setValues] = useState<NotificationPreferenceFormValues>(
    () => ({
      messageNotifications: preferences.messageNotifications,
      unitAlertNotifications: preferences.unitAlertNotifications,
      pushNotifications: preferences.pushNotifications,
      inAppNotifications: preferences.inAppNotifications,
    }),
  );

  return (
    <form
      className="mt-5 space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(toNotificationPreferencePayload(values));
      }}
    >
      <PreferenceToggle
        id="preference-messages"
        label="Messages"
        checked={values.messageNotifications}
        onChange={(checked) =>
          setValues({ ...values, messageNotifications: checked })
        }
      />
      <PreferenceToggle
        id="preference-alerts"
        label="Unit alerts"
        checked={values.unitAlertNotifications}
        onChange={(checked) =>
          setValues({ ...values, unitAlertNotifications: checked })
        }
      />
      <PreferenceToggle
        id="preference-in-app"
        label="In-app notifications"
        checked={values.inAppNotifications}
        onChange={(checked) =>
          setValues({ ...values, inAppNotifications: checked })
        }
      />
      <PreferenceToggle
        id="preference-push"
        label="Push notifications"
        checked={values.pushNotifications}
        onChange={(checked) =>
          setValues({ ...values, pushNotifications: checked })
        }
      />
      <Button type="submit" disabled={isPending}>
        Save preferences
      </Button>
    </form>
  );
}

function PreferenceToggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-white"
      />
    </div>
  );
}
