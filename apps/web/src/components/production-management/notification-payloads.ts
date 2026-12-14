import type {
  AlertSeverity,
  NotificationPreferenceUpdateRequest,
  PushTokenCreateRequest,
  UnitAlertCreateRequest,
} from "@sampada/types";

export interface UnitAlertFormValues {
  title: string;
  body: string;
  severity: AlertSeverity;
}

export interface PushTokenFormValues {
  token: string;
  platform: "IOS" | "ANDROID";
  deviceName: string;
}

export interface NotificationPreferenceFormValues {
  messageNotifications: boolean;
  unitAlertNotifications: boolean;
  pushNotifications: boolean;
  inAppNotifications: boolean;
}

/**
 * Builds the unit-alert payload. The title and the body are trimmed, and an
 * empty field is rejected before the request leaves the browser.
 */
export function toUnitAlertPayload(
  values: UnitAlertFormValues,
): UnitAlertCreateRequest {
  const title = values.title.trim();
  if (title.length === 0) {
    throw new Error("The alert title must not be empty.");
  }
  const body = values.body.trim();
  if (body.length === 0) {
    throw new Error("The alert body must not be empty.");
  }
  return { title, body, severity: values.severity };
}

/**
 * Builds the push-token payload. The device name is sent as null when it is
 * empty, so the stored value stays clean.
 */
export function toPushTokenPayload(
  values: PushTokenFormValues,
): PushTokenCreateRequest {
  const token = values.token.trim();
  if (token.length < 8) {
    throw new Error("The push token must be at least 8 characters.");
  }
  const deviceName = values.deviceName.trim();
  return {
    token,
    platform: values.platform,
    deviceName: deviceName.length > 0 ? deviceName : null,
  };
}

/**
 * Builds the preference payload. Only the settings that the form carries are
 * sent, so an omitted setting keeps its stored value.
 */
export function toNotificationPreferencePayload(
  values: NotificationPreferenceFormValues,
): NotificationPreferenceUpdateRequest {
  return {
    messageNotifications: values.messageNotifications,
    unitAlertNotifications: values.unitAlertNotifications,
    pushNotifications: values.pushNotifications,
    inAppNotifications: values.inAppNotifications,
  };
}
