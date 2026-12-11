import type { Metadata } from "next";
import { ProductionList } from "@/components/productions/production-list";

export const metadata: Metadata = {
  title: "Productions",
};

export default function ProductionsPage() {
  return <ProductionList />;
}
