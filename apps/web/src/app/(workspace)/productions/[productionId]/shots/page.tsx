import type { Metadata } from "next";
import { ProductionManagementPage } from "@/components/production-management/production-management-pages";

export const metadata: Metadata = {
  title: "Shooting workflow",
};

export default async function ShotsPage({
  params,
}: {
  params: Promise<{ productionId: string }>;
}) {
  const { productionId } = await params;
  return (
    <ProductionManagementPage productionId={productionId} resource="shots" />
  );
}
