import type { Metadata } from "next";
import { ProductionWorkspace } from "@/components/productions/production-workspace";

export const metadata: Metadata = {
  title: "Production workspace",
};

export const instant = false;

export default async function ProductionPage({
  params,
}: {
  params: Promise<{ productionId: string }>;
}) {
  const { productionId } = await params;
  return <ProductionWorkspace productionId={productionId} />;
}
