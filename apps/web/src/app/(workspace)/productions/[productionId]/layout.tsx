import type { ReactNode } from "react";
import { ProductionManagementShell } from "@/components/production-management/production-management-shell";

export const instant = false;

export default async function ProductionManagementLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ productionId: string }>;
}) {
  const { productionId } = await params;

  return (
    <ProductionManagementShell productionId={productionId}>
      {children}
    </ProductionManagementShell>
  );
}
