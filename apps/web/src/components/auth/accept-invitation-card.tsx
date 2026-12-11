"use client";

import { SampadaApiError } from "@sampada/api-client";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Panel } from "@/components/ui/panel";

export function AcceptInvitationCard({ token }: { token: string }) {
  const api = getWebApiClient();
  const router = useRouter();
  const acceptance = useMutation({
    mutationFn: () => api.invitations.accept({ token }),
    onError: (error) => {
      if (
        error instanceof SampadaApiError &&
        error.code === "UNAUTHENTICATED"
      ) {
        router.replace(
          `/login?next=${encodeURIComponent(`/accept-invite?token=${token}`)}`,
        );
      }
    },
  });

  return (
    <Panel className="w-full max-w-xl">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
        Production invitation
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em]">
        Join the production workspace.
      </h1>
      <p className="mt-4 text-sm leading-6 text-white/60">
        Confirm this invitation to create your production membership. The
        assigned role and every future access check are resolved by the API.
      </p>

      {!token ? (
        <FieldError message="This invitation link is missing its token." />
      ) : acceptance.isSuccess ? (
        <div className="mt-8 border border-white/20 bg-black p-5">
          <p className="text-sm font-semibold">Invitation accepted.</p>
          <p className="mt-2 text-sm text-white/60">
            You joined{" "}
            <span className="text-white">
              {acceptance.data.production.name}
            </span>{" "}
            as {acceptance.data.production.role}.
          </p>
          <Link href="/productions" className="mt-5 inline-flex">
            <Button>Open productions</Button>
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          <FieldError message={getApiErrorMessage(acceptance.error)} />
          <Button
            className="w-full"
            onClick={() => acceptance.mutate()}
            disabled={acceptance.isPending || !token}
            aria-busy={acceptance.isPending}
          >
            {acceptance.isPending ? "Accepting…" : "Accept invitation"}
          </Button>
        </div>
      )}
    </Panel>
  );
}
