import { useLocalSearchParams } from "expo-router";
import type { ProductionResource } from "@/features/production-management/production-management-nav";
import { ProductionManagementScreen } from "@/features/production-management/production-management-screen";

const resources = new Set<ProductionResource>([
  "crew",
  "tasks",
  "casting",
  "scenes",
  "shots",
  "call-sheets",
]);

export default function ProductionResourceScreen() {
  const params = useLocalSearchParams<{
    productionId: string | string[];
    resource: string | string[];
  }>();
  const productionId =
    typeof params.productionId === "string" ? params.productionId : "";
  const resourceParam =
    typeof params.resource === "string" ? params.resource : "";
  const resource = resources.has(resourceParam as ProductionResource)
    ? (resourceParam as ProductionResource)
    : "tasks";

  return (
    <ProductionManagementScreen
      productionId={productionId}
      resource={resource}
    />
  );
}
