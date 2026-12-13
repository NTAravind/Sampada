import type { Metadata } from "next";
import { ProductionManagementPage } from "@/components/production-management/production-management-pages";

export const metadata: Metadata = {
  title: "Planning scenes",
};

export default async function ScenesPage({
  params,
}: {
  params: Promise<{ productionId: string }>;
}) {
  const { productionId } = await params;
  return (
    <ProductionManagementPage productionId={productionId} resource="scenes" />
  );
}
