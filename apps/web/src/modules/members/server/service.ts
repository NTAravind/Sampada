import "server-only";

import type { PaginatedResponse, ProductionMemberDto } from "@sampada/types";
import type { MemberRoleUpdateInput } from "@sampada/validators";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { mapDatabaseError } from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";
import { requireProductionCapability } from "@/modules/productions/server/authorization";
import {
  createMemberRepository,
  toProductionMemberDto,
  type MemberRepository,
} from "./repository";

export class MemberService {
  private readonly repository: MemberRepository;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly userId: string,
  ) {
    this.repository = createMemberRepository(supabase);
  }

  async list(
    productionId: string,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResponse<ProductionMemberDto>> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "members.read",
    );

    try {
      const { rows, total } = await this.repository.list(
        productionId,
        page,
        pageSize,
      );
      const items = await Promise.all(
        rows.map(async (member) => {
          const profile = await this.repository.findProfile(member.user_id);
          if (!profile) {
            throw new ApiError({
              code: "INTERNAL_ERROR",
              message: "A member profile could not be loaded.",
              status: 500,
            });
          }
          return toProductionMemberDto(member, profile);
        }),
      );

      return {
        items,
        pageInfo: {
          page,
          pageSize,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "Production members could not be loaded.",
      });
    }
  }

  async updateRole(
    productionId: string,
    memberId: string,
    input: MemberRoleUpdateInput,
  ): Promise<ProductionMemberDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "members.manage",
    );

    try {
      const member = await this.repository.updateRole(
        productionId,
        memberId,
        input.role,
      );
      if (!member) {
        throw new ApiError({
          code: "NOT_FOUND",
          message: "Production member was not found.",
          status: 404,
        });
      }

      const profile = await this.repository.findProfile(member.user_id);
      if (!profile) {
        throw new ApiError({
          code: "INTERNAL_ERROR",
          message: "A member profile could not be loaded.",
          status: 500,
        });
      }

      return toProductionMemberDto(member, profile);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The member role could not be updated.",
      });
    }
  }

  async remove(
    productionId: string,
    memberId: string,
  ): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "members.manage",
    );

    try {
      const id = await this.repository.remove(productionId, memberId);
      if (!id) {
        throw new ApiError({
          code: "NOT_FOUND",
          message: "Production member was not found.",
          status: 404,
        });
      }
      return { id };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The production member could not be removed.",
      });
    }
  }
}
