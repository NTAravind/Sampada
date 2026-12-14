"use client";

import type { ChannelType, MessageDto } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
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
  canPostInChannel,
  toChannelPayload,
  toChannelUpdatePayload,
  toMessagePayload,
  type ChannelFormValues,
} from "@/components/production-management/channel-payloads";

const emptyChannelValues: ChannelFormValues = {
  name: "",
  description: "",
  channelType: "GENERAL",
};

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

export function ChannelManagement({
  productionId,
  canManage,
}: {
  productionId: string;
  canManage: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(
    null,
  );
  const [isChannelFormOpen, setIsChannelFormOpen] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [channelValues, setChannelValues] =
    useState<ChannelFormValues>(emptyChannelValues);
  const [messageBody, setMessageBody] = useState("");
  const [threadMessageId, setThreadMessageId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);

  const channelsQuery = useQuery({
    queryKey: ["production-channels", productionId],
    queryFn: () => api.channels.list(productionId, { pageSize: 100 }),
  });

  const membersQuery = useQuery({
    queryKey: ["production-members", productionId],
    queryFn: () => api.members.list(productionId, { pageSize: 100 }),
  });

  const sessionQuery = useQuery({
    queryKey: ["auth-session"],
    queryFn: async () => {
      const { data } = await getBrowserSupabaseClient().auth.getSession();
      return data.session?.user.id ?? null;
    },
  });

  const displayNameByUserId = useMemo(() => {
    const names = new Map<string, string>();
    for (const member of membersQuery.data?.items ?? []) {
      names.set(member.userId, member.profile.displayName);
    }
    return names;
  }, [membersQuery.data]);

  const channels = channelsQuery.data?.items ?? [];
  const activeChannelId = selectedChannelId ?? channels[0]?.id ?? null;
  const activeChannel = channels.find(
    (channel) => channel.id === activeChannelId,
  );

  const messagesQuery = useQuery({
    queryKey: ["production-channel-messages", productionId, activeChannelId],
    queryFn: () =>
      api.channels.listMessages(productionId, activeChannelId as string, {
        pageSize: 100,
      }),
    enabled: activeChannelId !== null,
  });

  const messages = messagesQuery.data?.items ?? [];

  const repliesQuery = useQuery({
    queryKey: [
      "production-channel-replies",
      productionId,
      activeChannelId,
      threadMessageId,
    ],
    queryFn: () =>
      api.channels.listReplies(
        productionId,
        activeChannelId as string,
        threadMessageId as string,
      ),
    enabled: activeChannelId !== null && threadMessageId !== null,
  });

  const replies = repliesQuery.data ?? [];

  // Live updates. The messages of the production are published, so an
  // authorized member sees a new message without reloading the page. The
  // realtime select policy is the same RLS policy the API reads through.
  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    const channel = supabase
      .channel(`production-messages:${productionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `production_id=eq.${productionId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["production-channel-messages", productionId],
          });
          void queryClient.invalidateQueries({
            queryKey: ["production-channel-replies", productionId],
          });
          void queryClient.invalidateQueries({
            queryKey: ["production-channels", productionId],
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
      queryKey: ["production-channels", productionId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["production-channel-messages", productionId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["production-channel-replies", productionId],
    });
  };

  const createChannelMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toChannelPayload>) =>
      api.channels.create(productionId, payload),
    onSuccess: async (channel) => {
      setIsChannelFormOpen(false);
      setChannelValues(emptyChannelValues);
      setSelectedChannelId(channel.id);
      setError(undefined);
      await invalidate();
    },
  });

  const updateChannelMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toChannelUpdatePayload>) =>
      api.channels.update(productionId, editingChannelId as string, payload),
    onSuccess: async () => {
      setIsChannelFormOpen(false);
      setEditingChannelId(null);
      setChannelValues(emptyChannelValues);
      setError(undefined);
      await invalidate();
    },
  });

  const deleteChannelMutation = useMutation({
    mutationFn: (id: string) => api.channels.remove(productionId, id),
    onSuccess: async () => {
      setSelectedChannelId(null);
      setEditingChannelId(null);
      setError(undefined);
      await invalidate();
    },
  });

  const postMessageMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toMessagePayload>) =>
      api.channels.createMessage(
        productionId,
        activeChannelId as string,
        payload,
      ),
    onSuccess: async () => {
      setMessageBody("");
      setError(undefined);
      await invalidate();
    },
  });

  const replyMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toMessagePayload>) =>
      api.channels.reply(
        productionId,
        activeChannelId as string,
        threadMessageId as string,
        payload,
      ),
    onSuccess: async () => {
      setReplyBody("");
      setError(undefined);
      await invalidate();
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (messageId: string) =>
      api.channels.removeMessage(
        productionId,
        activeChannelId as string,
        messageId,
      ),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const canPost = activeChannel
    ? canPostInChannel(activeChannel.channelType, canManage)
    : false;

  const sortedChannels = useMemo(
    () =>
      [...(channelsQuery.data?.items ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [channelsQuery.data],
  );

  if (channelsQuery.isPending) {
    return <LoadingRows count={4} />;
  }
  if (channelsQuery.isError) {
    return (
      <ResourceError
        error={channelsQuery.error}
        onRetry={() => void channelsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Communication"
        title="Channels"
        description="Talk through the shoot. Every message is stored with the production, and the conversation updates live for the members of the production."
      />

      <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
        <Panel className="h-fit">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              All channels
            </h2>
            {canManage ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setIsChannelFormOpen((open) => !open);
                  setEditingChannelId(null);
                  setChannelValues(emptyChannelValues);
                  setError(undefined);
                }}
              >
                {isChannelFormOpen ? "Close" : "Add"}
              </Button>
            ) : null}
          </div>

          {isChannelFormOpen ? (
            <form
              className="mt-5 space-y-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const payload = toChannelPayload(channelValues);
                  setError(undefined);
                  createChannelMutation.mutate(payload, {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  });
                } catch (submissionError) {
                  setError(
                    submissionError instanceof Error
                      ? submissionError.message
                      : "The channel could not be prepared.",
                  );
                }
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="channel-name">Name</Label>
                <Input
                  id="channel-name"
                  value={channelValues.name}
                  onChange={(event) =>
                    setChannelValues({
                      ...channelValues,
                      name: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel-description">Description</Label>
                <Textarea
                  id="channel-description"
                  value={channelValues.description}
                  onChange={(event) =>
                    setChannelValues({
                      ...channelValues,
                      description: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel-type">Type</Label>
                <Select
                  id="channel-type"
                  value={channelValues.channelType}
                  onChange={(event) =>
                    setChannelValues({
                      ...channelValues,
                      channelType: event.target.value as ChannelType,
                    })
                  }
                >
                  {Object.entries(channelTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={createChannelMutation.isPending}>
                Create channel
              </Button>
            </form>
          ) : null}

          <ul className="mt-5 divide-y divide-white/10">
            {sortedChannels.length === 0 ? (
              <li className="py-6 text-sm text-white/50">
                No channels yet. A producer can create the first one.
              </li>
            ) : (
              sortedChannels.map((channel) => (
                <li key={channel.id}>
                  <button
                    type="button"
                    aria-current={
                      channel.id === activeChannelId ? "true" : undefined
                    }
                    onClick={() => {
                      setSelectedChannelId(channel.id);
                      setThreadMessageId(null);
                      setError(undefined);
                    }}
                    className={`flex w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-150 ${
                      channel.id === activeChannelId
                        ? "text-white"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <span className="truncate text-sm font-semibold">
                      {channel.name}
                    </span>
                    <span className="shrink-0 text-xs text-white/40">
                      {channel.messageCount}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </Panel>

        <div className="space-y-6">
          {activeChannel ? (
            <Panel>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.03em]">
                    {activeChannel.name}
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    {channelTypeLabels[activeChannel.channelType]}
                    {activeChannel.description
                      ? ` — ${activeChannel.description}`
                      : ""}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setIsChannelFormOpen(true);
                        setEditingChannelId(activeChannel.id);
                        setChannelValues({
                          name: activeChannel.name,
                          description: activeChannel.description ?? "",
                          channelType: activeChannel.channelType,
                        });
                        setError(undefined);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="quiet"
                      onClick={() =>
                        deleteChannelMutation.mutate(activeChannel.id, {
                          onError: (mutationError) =>
                            setError(getApiErrorMessage(mutationError)),
                        })
                      }
                    >
                      Delete
                    </Button>
                  </div>
                ) : null}
              </div>

              {editingChannelId === activeChannel.id ? (
                <form
                  className="mt-6 space-y-4 border-t border-white/10 pt-6"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    try {
                      const payload = toChannelUpdatePayload(channelValues);
                      setError(undefined);
                      updateChannelMutation.mutate(payload, {
                        onError: (mutationError) =>
                          setError(getApiErrorMessage(mutationError)),
                      });
                    } catch (submissionError) {
                      setError(
                        submissionError instanceof Error
                          ? submissionError.message
                          : "The channel could not be prepared.",
                      );
                    }
                  }}
                >
                  <div className="space-y-2">
                    <Label htmlFor="channel-edit-name">Name</Label>
                    <Input
                      id="channel-edit-name"
                      value={channelValues.name}
                      onChange={(event) =>
                        setChannelValues({
                          ...channelValues,
                          name: event.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="channel-edit-description">
                      Description
                    </Label>
                    <Textarea
                      id="channel-edit-description"
                      value={channelValues.description}
                      onChange={(event) =>
                        setChannelValues({
                          ...channelValues,
                          description: event.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="channel-edit-type">Type</Label>
                    <Select
                      id="channel-edit-type"
                      value={channelValues.channelType}
                      onChange={(event) =>
                        setChannelValues({
                          ...channelValues,
                          channelType: event.target.value as ChannelType,
                        })
                      }
                    >
                      {Object.entries(channelTypeLabels).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </Select>
                  </div>
                  <Button
                    type="submit"
                    disabled={updateChannelMutation.isPending}
                  >
                    Save channel
                  </Button>
                </form>
              ) : null}

              <div className="mt-6 border-t border-white/10 pt-6">
                {messagesQuery.isPending ? (
                  <LoadingRows count={3} />
                ) : messagesQuery.isError ? (
                  <ResourceError
                    error={messagesQuery.error}
                    onRetry={() => void messagesQuery.refetch()}
                  />
                ) : messages.length === 0 ? (
                  <EmptyState
                    title="No messages yet"
                    description="Start the conversation. Every message is stored with the production."
                  />
                ) : (
                  <ul
                    className="divide-y divide-white/10"
                    aria-label="Channel messages"
                  >
                    {messages.map((message) => (
                      <MessageRow
                        key={message.id}
                        message={message}
                        authorName={
                          displayNameByUserId.get(message.authorId) ??
                          "Unknown member"
                        }
                        canDelete={message.authorId === sessionQuery.data}
                        isThreadOpen={threadMessageId === message.id}
                        onToggleThread={() => {
                          setThreadMessageId((current) =>
                            current === message.id ? null : message.id,
                          );
                          setReplyBody("");
                        }}
                        onDelete={() =>
                          deleteMessageMutation.mutate(message.id, {
                            onError: (mutationError) =>
                              setError(getApiErrorMessage(mutationError)),
                          })
                        }
                      />
                    ))}
                  </ul>
                )}
              </div>

              {canPost ? (
                <form
                  className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-end"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    try {
                      const payload = toMessagePayload({ body: messageBody });
                      setError(undefined);
                      postMessageMutation.mutate(payload, {
                        onError: (mutationError) =>
                          setError(getApiErrorMessage(mutationError)),
                      });
                    } catch (submissionError) {
                      setError(
                        submissionError instanceof Error
                          ? submissionError.message
                          : "The message could not be prepared.",
                      );
                    }
                  }}
                >
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="message-body">Message</Label>
                    <Textarea
                      id="message-body"
                      value={messageBody}
                      onChange={(event) => setMessageBody(event.target.value)}
                      placeholder="Write a message"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={postMessageMutation.isPending}
                  >
                    Post
                  </Button>
                </form>
              ) : (
                <p className="mt-6 border-t border-white/10 pt-6 text-sm text-white/50">
                  This is an announcements channel. Only a producer can post
                  here.
                </p>
              )}

              {error ? (
                <p className="mt-4 text-sm text-white/70" role="alert">
                  {error}
                </p>
              ) : null}
            </Panel>
          ) : (
            <Panel>
              <EmptyState
                title="No channel selected"
                description="Create a channel to start the conversation for this production."
              />
            </Panel>
          )}

          {threadMessageId ? (
            <Panel>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold tracking-[-0.02em]">
                  Thread
                </h3>
                <Button
                  variant="quiet"
                  onClick={() => setThreadMessageId(null)}
                >
                  Close
                </Button>
              </div>
              {repliesQuery.isPending ? (
                <LoadingRows count={2} />
              ) : replies.length === 0 ? (
                <p className="mt-4 text-sm text-white/50">No replies yet.</p>
              ) : (
                <ul
                  className="mt-4 divide-y divide-white/10"
                  aria-label="Thread replies"
                >
                  {replies.map((reply) => (
                    <MessageRow
                      key={reply.id}
                      message={reply}
                      authorName={
                        displayNameByUserId.get(reply.authorId) ??
                        "Unknown member"
                      }
                      canDelete={reply.authorId === sessionQuery.data}
                      onDelete={() =>
                        deleteMessageMutation.mutate(reply.id, {
                          onError: (mutationError) =>
                            setError(getApiErrorMessage(mutationError)),
                        })
                      }
                    />
                  ))}
                </ul>
              )}
              {canPost ? (
                <form
                  className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-end"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    try {
                      const payload = toMessagePayload({ body: replyBody });
                      setError(undefined);
                      replyMutation.mutate(payload, {
                        onError: (mutationError) =>
                          setError(getApiErrorMessage(mutationError)),
                      });
                    } catch (submissionError) {
                      setError(
                        submissionError instanceof Error
                          ? submissionError.message
                          : "The reply could not be prepared.",
                      );
                    }
                  }}
                >
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="reply-body">Reply</Label>
                    <Textarea
                      id="reply-body"
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.target.value)}
                      placeholder="Write a reply"
                    />
                  </div>
                  <Button type="submit" disabled={replyMutation.isPending}>
                    Reply
                  </Button>
                </form>
              ) : null}
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MessageRow({
  message,
  authorName,
  canDelete,
  isThreadOpen,
  onToggleThread,
  onDelete,
}: {
  message: MessageDto;
  authorName: string;
  canDelete: boolean;
  isThreadOpen?: boolean;
  onToggleThread?: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-semibold">{authorName}</span>
        <span className="text-xs text-white/40">
          {formatTimestamp(message.createdAt)}
        </span>
        {message.editedAt ? (
          <span className="text-xs text-white/40">Edited</span>
        ) : null}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/85">
        {message.body}
      </p>
      <div className="mt-3 flex gap-3">
        {onToggleThread ? (
          <button
            type="button"
            onClick={onToggleThread}
            className="text-xs font-semibold text-white/55 transition-colors duration-150 hover:text-white"
          >
            {isThreadOpen ? "Hide thread" : `Thread (${message.replyCount})`}
          </button>
        ) : null}
        {canDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="text-xs font-semibold text-white/55 transition-colors duration-150 hover:text-white"
          >
            Delete
          </button>
        ) : null}
      </div>
    </li>
  );
}
