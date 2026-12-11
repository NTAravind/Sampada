import "server-only";

import {
  roleHasCapability,
  type ProductionCapability,
  type ProductionRole,
} from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";

export async function requireProductionRole(
  supabase: SupabaseClient<Database>,
  userId: string,
  productionId: string,
): Promise<ProductionRole> {
  const { data, error } = await supabase
    .from("production_members")
    .select("role")
    .eq("production_id", productionId)
    .eq("user_id", userId)
    .maybeSingle();

  assertDatabaseSuccess(error);

  if (!data) {
    throw new ApiError({
      code: "NOT_FOUND",
      message: "Production was not found.",
      status: 404,
    });
  }

  return data.role;
}

export async function requireProductionCapability(
  supabase: SupabaseClient<Database>,
  userId: string,
  productionId: string,
  capability: ProductionCapability,
): Promise<ProductionRole> {
  return requireProductionCapabilityAny(
    supabase,
    userId,
    productionId,
    [capability],
  );
}

export async function requireProductionCapabilityAny(
  supabase: SupabaseClient<Database>,
  userId: string,
  productionId: string,
  capabilities: readonly ProductionCapability[],
): Promise<ProductionRole> {
  const role = await requireProductionRole(supabase, userId, productionId);

  if (!capabilities.some((capability) => roleHasCapability(role, capability))) {
    throw new ApiError({
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
      status: 403,
    });
  }

  return role;
}
