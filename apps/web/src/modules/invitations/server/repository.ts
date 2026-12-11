import "server-only";

import type { ProductionRole } from "@sampada/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assertDatabaseSuccess } from "@/modules/api/core/database";

type InvitationRow = Database["public"]["Tables"]["invitations"]["Row"];

export interface InvitationRepository {
  create: (input: {
    productionId: string;
    email: string;
    role: ProductionRole;
    tokenHash: string;
    expiresAt: string;
    createdBy: string;
  }) => Promise<InvitationRow>;
  accept: (token: string) => Promise<{
    invitationId: string;
    productionId: string;
    assignedRole: ProductionRole;
  } | null>;
}

export function createInvitationRepository(
  supabase: SupabaseClient<Database>,
): InvitationRepository {
  return {
    async create(input) {
      const { data, error } = await supabase.rpc(
        "create_production_invitation",
        {
          target_production_id: input.productionId,
          invitation_email: input.email,
          invitation_role: input.role,
          invitation_token_hash: input.tokenHash,
          invitation_expires_at: input.expiresAt,
        },
      );

      assertDatabaseSuccess(error);
      if (!data) {
        throw new Error("create_production_invitation returned no record.");
      }
      return data;
    },

    async accept(token) {
      const { data, error } = await supabase.rpc(
        "accept_production_invitation",
        { raw_token: token },
      );

      assertDatabaseSuccess(error);
      const accepted = data?.[0];
      if (!accepted) {
        return null;
      }

      return {
        invitationId: accepted.invitation_id,
        productionId: accepted.production_id,
        assignedRole: accepted.assigned_role,
      };
    },
  };
}
