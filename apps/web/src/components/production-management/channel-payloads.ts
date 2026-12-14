import type {
  ChannelCreateRequest,
  ChannelType,
  ChannelUpdateRequest,
  MessageCreateRequest,
} from "@sampada/types";

export interface ChannelFormValues {
  name: string;
  description: string;
  channelType: ChannelType;
}

export interface MessageFormValues {
  body: string;
}

/**
 * Builds the channel create payload. The description is sent as null when it
 * is empty, so the stored value stays clean.
 */
export function toChannelPayload(
  values: ChannelFormValues,
): ChannelCreateRequest {
  const name = values.name.trim();
  if (name.length < 2) {
    throw new Error("Channel name must be at least 2 characters.");
  }
  const description = values.description.trim();
  return {
    name,
    description: description.length > 0 ? description : null,
    channelType: values.channelType,
  };
}

/**
 * Builds the channel update payload. Only the fields the form actually
 * carries are sent, so an omitted field keeps its stored value.
 */
export function toChannelUpdatePayload(
  values: ChannelFormValues,
): ChannelUpdateRequest {
  const name = values.name.trim();
  if (name.length < 2) {
    throw new Error("Channel name must be at least 2 characters.");
  }
  const description = values.description.trim();
  return {
    name,
    description: description.length > 0 ? description : null,
    channelType: values.channelType,
  };
}

/** Builds the message and reply payload. An empty body is rejected. */
export function toMessagePayload(
  values: MessageFormValues,
): MessageCreateRequest {
  const body = values.body.trim();
  if (body.length === 0) {
    throw new Error("The message must not be empty.");
  }
  return { body };
}

/**
 * Whether the caller may post in a channel. An announcements channel is
 * write-once for the members: only a caller that can manage the channels may
 * post there.
 */
export function canPostInChannel(
  channelType: ChannelType,
  canManageChannels: boolean,
): boolean {
  return channelType === "GENERAL" || canManageChannels;
}
