import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export const instant = false;

function safeNextPath(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/productions";
  }

  return candidate;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const confirmationError =
    params.error === "confirmation_failed"
      ? "The confirmation link is invalid or has expired."
      : params.error === "missing_confirmation_token"
        ? "The confirmation link is incomplete."
        : undefined;

  return (
    <div className="w-full">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
        Authorized access
      </p>
      <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em]">
        Sign in to your workspace.
      </h1>
      <p className="mt-4 text-sm leading-6 text-white/60">
        Use your production account to continue. Roles and memberships are
        resolved by the API for every request.
      </p>

      <div className="mt-10">
        <SignInForm nextPath={nextPath} initialError={confirmationError} />
      </div>

      <p className="mt-8 border-t border-white/15 pt-6 text-sm text-white/55">
        New to SAMPADA?{" "}
        <Link
          href="/signup"
          className="font-semibold text-white underline decoration-white/35 underline-offset-4 transition-colors duration-150 hover:decoration-white"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
