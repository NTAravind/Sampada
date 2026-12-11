import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest): Promise<Response> {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const destination = new URL("/productions", request.url);

  try {
    const supabase = await createServerSupabaseClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        throw error;
      }
    } else if (tokenHash) {
      const { error } = await supabase.auth.verifyOtp({
        type: "email",
        token_hash: tokenHash,
      });
      if (error) {
        throw error;
      }
    } else {
      destination.pathname = "/login";
      destination.searchParams.set("error", "missing_confirmation_token");
      return NextResponse.redirect(destination);
    }
  } catch {
    destination.pathname = "/login";
    destination.searchParams.set("error", "confirmation_failed");
    return NextResponse.redirect(destination);
  }

  return NextResponse.redirect(destination);
}
