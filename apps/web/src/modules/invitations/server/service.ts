import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { AcceptInvitationDto, InvitationCreatedDto } from "@sampada/types";
import type { InvitationCreateInput } from "@sampada/validators";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppUrl } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";
import { mapDatabaseError } from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";
import {
  requireProductionCapability,
  requireProductionRole,
} from "@/modules/productions/server/authorization";
import { ProductionService } from "@/modules/productions/server/service";
import {
  createInvitationRepository,
  type InvitationRepository,
} from "./repository";

const INVITATION_LIFETIME_DAYS = 7;

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export class InvitationService {
  private readonly repository: InvitationRepository;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly userId: string,
  ) {
    this.repository = createInvitationRepository(supabase);
  }

  async create(
    productionId: string,
    input: InvitationCreateInput,
  ): Promise<InvitationCreatedDto> {
    const callerRole = await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "invitations.manage",
    );

    if (input.role === "OWNER" && callerRole !== "OWNER") {
      throw new ApiError({
        code: "FORBIDDEN",
        message: "Only a production owner can invite another owner.",
        status: 403,
      });
    }

    try {
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(
        Date.now() + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString();
      const invitation = await this.repository.create({
        productionId,
        email: input.email.toLowerCase(),
        role: input.role,
        tokenHash: hashToken(token),
        expiresAt,
        createdBy: this.userId,
      });

      return {
        id: invitation.id,
        productionId: invitation.production_id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expires_at,
        acceptedAt: invitation.accepted_at,
        createdAt: invitation.created_at,
        token,
        acceptUrl: `${getAppUrl()}/accept-invite?token=${encodeURIComponent(token)}`,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The invitation could not be created.",
        conflictMessage: "A pending invitation already exists for this email.",
      });
    }
  }

  async accept(token: string): Promise<AcceptInvitationDto> {
    try {
      const accepted = await this.repository.accept(token);
      if (!accepted) {
        throw new ApiError({
          code: "NOT_FOUND",
          message: "The invitation is invalid, expired, or already used.",
          status: 404,
        });
      }

      const productionService = new ProductionService(
        this.supabase,
        this.userId,
      );
      const production = await productionService.get(accepted.productionId);

      return {
        invitationId: accepted.invitationId,
        production: {
          id: production.id,
          name: production.name,
          slug: production.slug,
          status: production.status,
          role: production.role,
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The invitation could not be accepted.",
      });
    }
  }

  async requireInvitationAccess(productionId: string) {
    return requireProductionRole(this.supabase, this.userId, productionId);
  }
}
