import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignUpPage() {
  return (
    <div className="w-full">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
        New account
      </p>
      <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em]">
        Build your first production workspace.
      </h1>
      <p className="mt-4 text-sm leading-6 text-white/60">
        You will become the owner of every production you create. Additional
        team roles can be assigned after sign-in.
      </p>

      <div className="mt-10">
        <SignUpForm />
      </div>

      <p className="mt-8 border-t border-white/15 pt-6 text-sm text-white/55">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-white underline decoration-white/35 underline-offset-4 transition-colors duration-150 hover:decoration-white"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
