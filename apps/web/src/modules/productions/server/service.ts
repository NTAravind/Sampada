import "server-only";

import type { PaginatedResponse, ProductionDto } from "@sampada/types";
import type {
  ProductionCreateInput,
  ProductionUpdateInput,
} from "@sampada/validators";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { mapDatabaseError } from "@/modules/api/core/database";
import { ApiError } from "@/modules/api/core/errors";
import {
  requireProductionCapability,
  requireProductionRole,
} from "./authorization";
import {
  createProductionRepository,
  type ProductionRepository,
  type ProductionWithRole,
} from "./repository";

function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);

  return slug || "production";
}

function toProductionDto(row: ProductionWithRole): ProductionDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logline: row.logline,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    role: row.role,
  };
}

export class ProductionService {
  private readonly repository: ProductionRepository;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly userId: string,
  ) {
    this.repository = createProductionRepository(supabase);
  }

  async list(
    page: number,
    pageSize: number,
  ): Promise<PaginatedResponse<ProductionDto>> {
    try {
      const { rows, total } = await this.repository.list(
        this.userId,
        page,
        pageSize,
      );
      const items = rows.map((row) => toProductionDto(row));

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
      throw mapDatabaseError(error, {
        fallbackMessage: "Productions could not be loaded.",
      });
    }
  }

  async get(productionId: string): Promise<ProductionDto> {
    const role = await requireProductionRole(
      this.supabase,
      this.userId,
      productionId,
    );
    const row = await this.repository.findById(productionId);

    if (!row) {
      throw new ApiError({
        code: "NOT_FOUND",
        message: "Production was not found.",
        status: 404,
      });
    }

    return toProductionDto({ ...row, role });
  }

  async create(input: ProductionCreateInput): Promise<ProductionDto> {
    const baseSlug = input.slug ?? slugify(input.name);
    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const slug =
        attempt === 0
          ? baseSlug
          : `${baseSlug.slice(0, 72)}-${crypto.randomUUID().slice(0, 6)}`;

      try {
        const row = await this.repository.create({
          name: input.name,
          slug,
          logline: input.logline ?? null,
          userId: this.userId,
        });

        return toProductionDto({ ...row, role: "OWNER" });
      } catch (error) {
        lastError = error;
        if (!(error instanceof Error) || !("code" in error)) {
          break;
        }
        if (error.code !== "23505") {
          break;
        }
        if (input.slug) {
          break;
        }
      }
    }

    throw mapDatabaseError(lastError, {
      fallbackMessage: "The production could not be created.",
      conflictMessage: "A production with this slug already exists.",
    });
  }

  async update(
    productionId: string,
    input: ProductionUpdateInput,
  ): Promise<ProductionDto> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "production.update",
    );

    try {
      const row = await this.repository.update(productionId, input);
      if (!row) {
        throw new ApiError({
          code: "NOT_FOUND",
          message: "Production was not found.",
          status: 404,
        });
      }

      const role = await this.repository.findMemberRole(
        productionId,
        this.userId,
      );
      return toProductionDto({ ...row, role: role ?? "CREW_MEMBER" });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The production could not be updated.",
        conflictMessage: "A production with this slug already exists.",
      });
    }
  }

  async remove(productionId: string): Promise<{ id: string }> {
    await requireProductionCapability(
      this.supabase,
      this.userId,
      productionId,
      "production.delete",
    );

    try {
      const id = await this.repository.remove(productionId);
      if (!id) {
        throw new ApiError({
          code: "NOT_FOUND",
          message: "Production was not found.",
          status: 404,
        });
      }
      return { id };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw mapDatabaseError(error, {
        fallbackMessage: "The production could not be deleted.",
      });
    }
  }
}
