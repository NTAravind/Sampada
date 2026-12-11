import "server-only";

import type { MeDto } from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";
import { ProductionService } from "@/modules/productions/server/service";

export class IdentityService {
  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly userId: string,
    private readonly userEmail: string,
  ) {}

  async get(): Promise<MeDto> {
    const { data: profile, error } = await this.supabase
      .from("profiles")
      .select("*")
      .eq("id", this.userId)
      .maybeSingle();

    assertDatabaseSuccess(error);
    if (!profile) {
      throw new ApiError({
        code: "INTERNAL_ERROR",
        message: "The user profile could not be loaded.",
        status: 500,
      });
    }

    const productionService = new ProductionService(this.supabase, this.userId);
    const productions = await productionService.list(1, 100);

    return {
      user: {
        id: this.userId,
        email: this.userEmail,
      },
      profile: {
        id: profile.id,
        email: profile.email,
        displayName: profile.display_name,
        avatarUrl: profile.avatar_url,
        createdAt: profile.created_at,
        updatedAt: profile.updated_at,
      },
      productions: productions.items.map((production) => ({
        id: production.id,
        name: production.name,
        slug: production.slug,
        status: production.status,
        role: production.role,
      })),
    };
  }
}
