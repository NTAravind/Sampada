import type { ApiSchemas } from "@sampada/api-client";
import { useQuery } from "@tanstack/react-query";
import { getMobileApiClient } from "@/lib/api-client";
import { isUnauthenticatedError } from "@/lib/errors";

export type Production =
  ApiSchemas["ProductionListSuccess"]["data"]["items"][number];

export interface ProductionsPayload {
  profile: ApiSchemas["MeSuccess"]["data"]["profile"];
  productions: Production[];
}

export const productionsQueryKey = ["mobile", "productions"] as const;

export async function fetchProductions(): Promise<ProductionsPayload> {
  const api = getMobileApiClient();
  const [me, firstPage] = await Promise.all([
    api.me.get(),
    api.productions.list({ page: 1, pageSize: 100 }),
  ]);

  const remainingPageCount = Math.max(firstPage.pageInfo.totalPages - 1, 0);
  const remainingPages = await Promise.all(
    Array.from({ length: remainingPageCount }, (_, index) =>
      api.productions.list({ page: index + 2, pageSize: 100 }),
    ),
  );

  const productions = [
    ...firstPage.items,
    ...remainingPages.flatMap((page) => page.items),
  ];
  const uniqueProductions = Array.from(
    new Map(
      productions.map((production) => [production.id, production]),
    ).values(),
  );

  return {
    profile: me.profile,
    productions: uniqueProductions,
  };
}

export function useProductionsQuery(enabled: boolean) {
  return useQuery({
    queryKey: productionsQueryKey,
    queryFn: fetchProductions,
    enabled,
    staleTime: 30_000,
    retry: (failureCount, error) => {
      if (isUnauthenticatedError(error)) {
        return false;
      }

      return failureCount < 1;
    },
  });
}
