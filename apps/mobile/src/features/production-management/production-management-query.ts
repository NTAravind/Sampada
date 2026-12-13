import type { ProductionRole } from "@sampada/types";
import { useQuery } from "@tanstack/react-query";
import { getMobileApiClient } from "@/lib/api-client";
import { isUnauthenticatedError } from "@/lib/errors";

export interface ProductionAccess {
  id: string;
  name: string;
  slug: string;
  logline: string | null;
  status: string;
  role: ProductionRole;
}

export const productionAccessQueryKey = [
  "mobile",
  "production",
  "production-access",
] as const;

export function useProductionAccess(productionId: string) {
  return useQuery({
    queryKey: [...productionAccessQueryKey, productionId],
    queryFn: async (): Promise<ProductionAccess> => {
      const api = getMobileApiClient();
      const production = await api.productions.get(productionId);
      return {
        id: production.id,
        name: production.name,
        slug: production.slug,
        logline: production.logline,
        status: production.status,
        role: production.role,
      };
    },
    enabled: productionId.length > 0,
    retry: (failureCount, error) => {
      if (isUnauthenticatedError(error)) {
        return false;
      }
      return failureCount < 1;
    },
  });
}
