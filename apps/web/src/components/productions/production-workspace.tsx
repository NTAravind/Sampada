"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  PRODUCTION_ROLES,
  roleHasCapability,
  type ProductionMemberDto,
  type ProductionRole,
} from "@sampada/types";
import {
  invitationCreateSchema,
  type InvitationCreateInput,
} from "@sampada/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";

const roleLabels = {
  OWNER: "Owner",
  PRODUCER: "Producer",
  DIRECTOR: "Director",
  FIRST_ASSISTANT_DIRECTOR: "First assistant director",
  EDITOR: "Editor",
  DOP: "Director of photography",
  CAMERA: "Camera",
  DIT: "Digital imaging technician",
  LINE_PRODUCER: "Line producer",
  CREW_MEMBER: "Crew member",
} as const;

export function ProductionWorkspace({
  productionId,
}: {
  productionId: string;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const productionQuery = useQuery({
    queryKey: ["production", productionId],
    queryFn: () => api.productions.get(productionId),
  });
  const membersQuery = useQuery({
    queryKey: ["production-members", productionId],
    queryFn: () => api.members.list(productionId, { pageSize: 100 }),
  });

  const roleMutation = useMutation({
    mutationFn: (input: { memberId: string; role: ProductionRole }) =>
      api.members.updateRole(productionId, input.memberId, {
        role: input.role,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["production-members", productionId],
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) =>
      api.members.remove(productionId, memberId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["production-members", productionId],
      });
    },
  });

  if (productionQuery.isPending) {
    return <WorkspaceSkeleton />;
  }

  if (productionQuery.isError) {
    return (
      <Panel className="border-white/30" role="alert">
        <p className="text-lg font-semibold">Production could not be loaded.</p>
        <p className="mt-2 text-sm text-white/60">
          {getApiErrorMessage(
            productionQuery.error,
            "The production may not exist or may not be shared with your account.",
          )}
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            variant="secondary"
            onClick={() => void productionQuery.refetch()}
          >
            Try again
          </Button>
          <Link href="/productions">
            <Button variant="quiet">Back to productions</Button>
          </Link>
        </div>
      </Panel>
    );
  }

  const production = productionQuery.data;
  const canManageMembers = roleHasCapability(production.role, "members.manage");
  const canInvite = roleHasCapability(production.role, "invitations.manage");
  const canAssignOwner = production.role === "OWNER";

  return (
    <div className="space-y-12">
      <div className="border-b border-white/15 pb-9">
        <Link
          href="/productions"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50 transition-colors duration-150 hover:text-white"
        >
          ← All productions
        </Link>
        <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="border border-white/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
                {production.status}
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                Your role / {roleLabels[production.role]}
              </span>
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">
              {production.name}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/60 sm:text-lg">
              {production.logline ||
                "No logline has been added to this production."}
            </p>
            <p className="mt-5 font-mono text-xs text-white/35">
              /{production.slug}
            </p>
          </div>
          <dl className="grid grid-cols-2 border border-white/15 text-xs">
            <div className="border-r border-white/15 p-4">
              <dt className="uppercase tracking-[0.14em] text-white/40">
                Members
              </dt>
              <dd className="mt-2 text-lg font-semibold tabular-nums text-white">
                {membersQuery.data?.pageInfo.total ?? "—"}
              </dd>
            </div>
            <div className="p-4">
              <dt className="uppercase tracking-[0.14em] text-white/40">
                Workspace ID
              </dt>
              <dd className="mt-2 truncate font-mono text-xs text-white/70">
                {production.id}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {canInvite ? <InviteMemberPanel productionId={productionId} /> : null}

      <section aria-labelledby="members-heading">
        <div className="flex flex-col gap-3 border-b border-white/15 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
              Access control
            </p>
            <h2
              id="members-heading"
              className="mt-2 text-2xl font-semibold tracking-[-0.03em]"
            >
              Production members
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-white/50">
            Roles are enforced by the API and database policies. Hiding a
            control never replaces a server-side permission check.
          </p>
        </div>

        {membersQuery.isPending ? (
          <MembersSkeleton />
        ) : membersQuery.isError ? (
          <Panel className="mt-6 border-white/30" role="alert">
            <p className="text-sm font-semibold">
              Members could not be loaded.
            </p>
            <p className="mt-2 text-sm text-white/60">
              {getApiErrorMessage(membersQuery.error)}
            </p>
            <Button
              className="mt-5"
              variant="secondary"
              onClick={() => void membersQuery.refetch()}
            >
              Try again
            </Button>
          </Panel>
        ) : (
          <MemberTable
            members={membersQuery.data.items}
            canManage={canManageMembers}
            canAssignOwner={canAssignOwner}
            isUpdating={roleMutation.isPending}
            isRemoving={removeMutation.isPending}
            mutationError={
              roleMutation.error ?? removeMutation.error ?? undefined
            }
            onRoleChange={(memberId, role) =>
              roleMutation.mutate({ memberId, role })
            }
            onRemove={(memberId, displayName) => {
              if (
                window.confirm(
                  `Remove ${displayName} from this production? This action is audited.`,
                )
              ) {
                removeMutation.mutate(memberId);
              }
            }}
          />
        )}
      </section>
    </div>
  );
}

function InviteMemberPanel({ productionId }: { productionId: string }) {
  const api = getWebApiClient();
  const [copiedValue, setCopiedValue] = useState<string>();
  const invitationMutation = useMutation({
    mutationFn: (input: InvitationCreateInput) =>
      api.invitations.create(productionId, input),
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InvitationCreateInput>({
    resolver: zodResolver(invitationCreateSchema),
    defaultValues: { email: "", role: "CREW_MEMBER" },
  });

  async function copyValue(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedValue(label);
    window.setTimeout(() => setCopiedValue(undefined), 1600);
  }

  return (
    <Panel>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
            Membership
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
            Invite a team member
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/55">
            Invitations expire after seven days and can only be accepted by the
            invited email address.
          </p>
        </div>

        <form
          className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(190px,0.62fr)_auto] sm:items-end"
          onSubmit={handleSubmit((values) => {
            invitationMutation.mutate(values, {
              onSuccess: () => reset({ email: "", role: "CREW_MEMBER" }),
            });
          })}
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="invitation-email">Email address</Label>
            <Input
              id="invitation-email"
              type="email"
              placeholder="crew@studio.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            <FieldError message={errors.email?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invitation-role">Role</Label>
            <Select id="invitation-role" {...register("role")}>
              {PRODUCTION_ROLES.filter((role) => role !== "OWNER").map(
                (role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ),
              )}
            </Select>
          </div>
          <Button
            type="submit"
            disabled={invitationMutation.isPending}
            aria-busy={invitationMutation.isPending}
          >
            {invitationMutation.isPending ? "Inviting…" : "Invite"}
          </Button>
          <FieldError message={getApiErrorMessage(invitationMutation.error)} />
        </form>
      </div>

      {invitationMutation.data ? (
        <div className="mt-8 border border-white/20 bg-black p-5">
          <p className="text-sm font-semibold">Invitation created.</p>
          <p className="mt-2 text-sm leading-6 text-white/55">
            No transactional email provider is configured in Phase 1. Share this
            one-time acceptance link securely; it will not be shown again.
          </p>
          <div className="mt-5 grid gap-3">
            <CopyField
              label="Acceptance URL"
              value={invitationMutation.data.acceptUrl}
              copied={copiedValue === "url"}
              onCopy={() => copyValue("url", invitationMutation.data.acceptUrl)}
            />
            <CopyField
              label="Invitation token"
              value={invitationMutation.data.token}
              copied={copiedValue === "token"}
              onCopy={() => copyValue("token", invitationMutation.data.token)}
            />
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

function CopyField({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="grid gap-2 border border-white/15 p-3 sm:grid-cols-[100px_minmax(0,1fr)_auto] sm:items-center">
      <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/40">
        {label}
      </span>
      <code className="min-w-0 truncate text-xs text-white/70">{value}</code>
      <button
        type="button"
        onClick={onCopy}
        className="min-h-10 border border-white/25 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70 transition-[border-color,color,background-color] duration-150 hover:border-white hover:bg-white hover:text-black"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function MemberTable({
  members,
  canManage,
  canAssignOwner,
  isUpdating,
  isRemoving,
  mutationError,
  onRoleChange,
  onRemove,
}: {
  members: ProductionMemberDto[];
  canManage: boolean;
  canAssignOwner: boolean;
  isUpdating: boolean;
  isRemoving: boolean;
  mutationError?: unknown;
  onRoleChange: (memberId: string, role: ProductionRole) => void;
  onRemove: (memberId: string, displayName: string) => void;
}) {
  return (
    <div className="mt-2">
      <div className="hidden grid-cols-[minmax(0,1fr)_220px_120px] gap-6 border-b border-white/15 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/40 lg:grid">
        <span>Member</span>
        <span>Role</span>
        <span>Joined</span>
      </div>
      <ul className="divide-y divide-white/10">
        {members.map((member) => (
          <MemberRow
            key={`${member.id}:${member.role}`}
            member={member}
            canManage={canManage}
            canAssignOwner={canAssignOwner}
            isUpdating={isUpdating}
            isRemoving={isRemoving}
            onRoleChange={onRoleChange}
            onRemove={onRemove}
          />
        ))}
      </ul>
      <FieldError message={getApiErrorMessage(mutationError)} />
    </div>
  );
}

function MemberRow({
  member,
  canManage,
  canAssignOwner,
  isUpdating,
  isRemoving,
  onRoleChange,
  onRemove,
}: {
  member: ProductionMemberDto;
  canManage: boolean;
  canAssignOwner: boolean;
  isUpdating: boolean;
  isRemoving: boolean;
  onRoleChange: (memberId: string, role: ProductionRole) => void;
  onRemove: (memberId: string, displayName: string) => void;
}) {
  const [role, setRole] = useState<ProductionRole>(member.role);

  const availableRoles = PRODUCTION_ROLES.filter(
    (candidate) => candidate !== "OWNER" || canAssignOwner,
  );

  return (
    <li className="grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_220px_120px] lg:items-center lg:gap-6">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-white">
          {member.profile.displayName}
        </p>
        <p className="mt-1 truncate text-xs text-white/45">
          {member.profile.email}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label={`Role for ${member.profile.displayName}`}
          value={role}
          disabled={!canManage || isUpdating}
          onChange={(event) => {
            const nextRole = event.target.value as ProductionRole;
            setRole(nextRole);
            onRoleChange(member.id, nextRole);
          }}
          className="min-w-40"
        >
          {availableRoles.map((candidate) => (
            <option key={candidate} value={candidate}>
              {roleLabels[candidate]}
            </option>
          ))}
        </Select>
        {canManage ? (
          <button
            type="button"
            onClick={() => onRemove(member.id, member.profile.displayName)}
            disabled={isRemoving}
            className="min-h-11 border border-white/20 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/55 transition-[border-color,color,background-color] duration-150 hover:border-white hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Remove
          </button>
        ) : null}
      </div>
      <p className="text-xs text-white/45">
        <span className="mr-2 uppercase tracking-[0.12em] text-white/30 lg:hidden">
          Joined
        </span>
        <time dateTime={member.joinedAt}>
          {new Intl.DateTimeFormat("en", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }).format(new Date(member.joinedAt))}
        </time>
      </p>
    </li>
  );
}

function MembersSkeleton() {
  return (
    <div className="divide-y divide-white/10" aria-label="Loading members">
      {[0, 1, 2].map((item) => (
        <div key={item} className="min-h-20 animate-pulse py-6">
          <div className="h-4 w-48 bg-white/10" />
          <div className="mt-3 h-3 w-64 bg-white/5" />
        </div>
      ))}
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="animate-pulse" aria-label="Loading production">
      <div className="h-3 w-28 bg-white/10" />
      <div className="mt-10 h-14 w-2/3 max-w-xl bg-white/10" />
      <div className="mt-6 h-4 w-full max-w-2xl bg-white/5" />
      <div className="mt-16 h-64 border border-white/10 bg-panel" />
    </div>
  );
}
