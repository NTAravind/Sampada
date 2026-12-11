import "server-only";

import type { ProductionMemberDto } from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";

type MemberRow = Database["public"]["Tables"]["production_members"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export interface MemberRepository {
  list: (
    productionId: string,
    page: number,
    pageSize: number,
  ) => Promise<{ rows: MemberRow[]; total: number }>;
  findProfile: (userId: string) => Promise<ProfileRow | null>;
  updateRole: (
    productionId: string,
    memberId: string,
    role: Database["public"]["Enums"]["production_role"],
  ) => Promise<MemberRow | null>;
  remove: (productionId: string, memberId: string) => Promise<string | null>;
}

export function createMemberRepository(
  supabase: SupabaseClient<Database>,
): MemberRepository {
  return {
    async list(productionId, page, pageSize) {
      const start = (page - 1) * pageSize;
      const { data, error, count } = await supabase
        .from("production_members")
        .select("*", { count: "exact" })
        .eq("production_id", productionId)
        .order("joined_at", { ascending: true })
        .range(start, start + pageSize - 1);

      assertDatabaseSuccess(error);
      const rows = data ?? [];
      return { rows, total: count ?? rows.length };
    },

    async findProfile(userId) {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      assertDatabaseSuccess(error);
      return data;
    },

    async updateRole(productionId, memberId, role) {
      const { data, error } = await supabase.rpc(
        "update_production_member_role",
        {
          new_role: role,
          target_member_id: memberId,
          target_production_id: productionId,
        },
      );

      assertDatabaseSuccess(error);
      if (!data) {
        return null;
      }
      return data;
    },

    async remove(productionId, memberId) {
      const { data, error } = await supabase.rpc("remove_production_member", {
        target_member_id: memberId,
        target_production_id: productionId,
      });

      assertDatabaseSuccess(error);
      return data;
    },
  };
}

export function toProductionMemberDto(
  member: MemberRow,
  profile: ProfileRow,
): ProductionMemberDto {
  return {
    id: member.id,
    productionId: member.production_id,
    userId: member.user_id,
    role: member.role,
    profile: {
      id: profile.id,
      email: profile.email,
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url,
    },
    joinedAt: member.joined_at,
    createdAt: member.created_at,
  };
}
