import "server-only";

import type { ProductionRole } from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";

type ProductionRow = Database["public"]["Tables"]["productions"]["Row"];
type MemberRow = Database["public"]["Tables"]["production_members"]["Row"];

export interface ProductionRepository {
  list: (
    userId: string,
    page: number,
    pageSize: number,
  ) => Promise<{ rows: ProductionWithRole[]; total: number }>;
  findById: (productionId: string) => Promise<ProductionRow | null>;
  findMemberRole: (
    productionId: string,
    userId: string,
  ) => Promise<ProductionRole | null>;
  create: (input: {
    name: string;
    slug: string;
    logline: string | null;
    userId: string;
  }) => Promise<ProductionRow>;
  update: (
    productionId: string,
    input: {
      name?: string | undefined;
      slug?: string | undefined;
      logline?: string | null | undefined;
      status?: "ACTIVE" | "ARCHIVED" | undefined;
    },
  ) => Promise<ProductionRow | null>;
  remove: (productionId: string) => Promise<string | null>;
}

export function createProductionRepository(
  supabase: SupabaseClient<Database>,
): ProductionRepository {
  return {
    async list(userId, page, pageSize) {
      const start = (page - 1) * pageSize;
      const { data, error, count } = await supabase
        .from("productions")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(start, start + pageSize - 1);

      assertDatabaseSuccess(error);

      const rows = data ?? [];
      const productionIds = rows.map((row) => row.id);
      const roleByProduction = new Map<string, ProductionRole>();

      if (productionIds.length > 0) {
        const { data: memberships, error: membershipError } = await supabase
          .from("production_members")
          .select("production_id, role")
          .eq("user_id", userId)
          .in("production_id", productionIds);

        assertDatabaseSuccess(membershipError);
        (memberships ?? []).forEach((membership) => {
          roleByProduction.set(membership.production_id, membership.role);
        });
      }

      return {
        rows: rows.map((row) => ({
          ...row,
          role: roleByProduction.get(row.id) ?? ("CREW_MEMBER" as const),
        })),
        total: count ?? rows.length,
      };
    },

    async findById(productionId) {
      const { data, error } = await supabase
        .from("productions")
        .select("*")
        .eq("id", productionId)
        .maybeSingle();

      assertDatabaseSuccess(error);
      return data;
    },

    async findMemberRole(productionId, userId) {
      const { data, error } = await supabase
        .from("production_members")
        .select("role")
        .eq("production_id", productionId)
        .eq("user_id", userId)
        .maybeSingle();

      assertDatabaseSuccess(error);
      return data?.role ?? null;
    },

    async create(input) {
      const { data, error } = await supabase.rpc("create_production", {
        production_name: input.name,
        production_slug: input.slug,
        ...(input.logline === null || input.logline === undefined
          ? {}
          : { production_logline: input.logline }),
      });

      assertDatabaseSuccess(error);
      if (!data) {
        throw new Error("create_production returned no record.");
      }

      return data;
    },

    async update(productionId, input) {
      const { data, error } = await supabase.rpc("update_production", {
        target_production_id: productionId,
        ...(input.name === undefined ? {} : { new_name: input.name }),
        ...(input.slug === undefined ? {} : { new_slug: input.slug }),
        ...(input.logline === undefined || input.logline === null
          ? {}
          : { new_logline: input.logline }),
        ...(input.status === undefined ? {} : { new_status: input.status }),
        clear_logline: input.logline === null,
      });

      assertDatabaseSuccess(error);
      if (!data) {
        return null;
      }
      return data;
    },

    async remove(productionId) {
      const { data, error } = await supabase.rpc("delete_production", {
        target_production_id: productionId,
      });

      assertDatabaseSuccess(error);
      return data;
    },
  };
}

export type ProductionWithRole = ProductionRow & { role: ProductionRole };
export type ProductionMemberWithRole = MemberRow & { role: ProductionRole };
