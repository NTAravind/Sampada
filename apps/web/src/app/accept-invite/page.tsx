import type { Metadata } from "next";
import { AcceptInvitationCard } from "@/components/auth/accept-invitation-card";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "Accept invitation",
};

export const instant = false;

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  return (
    <main className="min-h-screen bg-black px-5 py-6 text-white sm:px-10 sm:py-10">
      <Brand />
      <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center py-12">
        <AcceptInvitationCard token={token} />
      </div>
    </main>
  );
}
