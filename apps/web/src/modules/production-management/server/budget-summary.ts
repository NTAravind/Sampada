import type {
  ProductionMethod,
  VfxBudgetSummaryDto,
  VfxMethodBreakdownDto,
} from "@sampada/types";

/**
 * The shot production methods that contribute to the VFX projection. A
 * practical shot does not add to the projected VFX expenditure.
 */
export const VFX_PROJECTED_METHODS: readonly ProductionMethod[] = [
  "HYBRID",
  "FULL_VFX",
];

export interface VfxEstimateInput {
  productionMethod: ProductionMethod;
  estimatedVfxCost: number | null;
}

export interface VfxBudgetSettings {
  vfxCap: number;
  vfxContingencyPercent: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Builds the VFX sandbox summary from the persisted budget settings and the
 * persisted shot estimates. Estimates are not actual expenses: they project
 * the VFX expenditure of the production against the VFX cap.
 */
export function buildVfxBudgetSummary(
  settings: VfxBudgetSettings,
  estimates: readonly VfxEstimateInput[],
): VfxBudgetSummaryDto {
  const byMethod = new Map<ProductionMethod, VfxMethodBreakdownDto>();

  for (const method of VFX_PROJECTED_METHODS) {
    byMethod.set(method, { method, shotCount: 0, estimatedAmount: 0 });
  }

  let projectedExpenditure = 0;
  let estimatedShotCount = 0;

  for (const estimate of estimates) {
    if (!VFX_PROJECTED_METHODS.includes(estimate.productionMethod)) {
      continue;
    }
    const amount = estimate.estimatedVfxCost ?? 0;
    const entry = byMethod.get(estimate.productionMethod);
    if (entry) {
      entry.shotCount += 1;
      entry.estimatedAmount = roundMoney(entry.estimatedAmount + amount);
    }
    projectedExpenditure = roundMoney(projectedExpenditure + amount);
    if (estimate.estimatedVfxCost !== null) {
      estimatedShotCount += 1;
    }
  }

  const cap = roundMoney(settings.vfxCap);
  const contingencyAmount = roundMoney(
    (cap * settings.vfxContingencyPercent) / 100,
  );
  const remaining = roundMoney(cap - projectedExpenditure);
  const remainingAfterContingency = roundMoney(remaining - contingencyAmount);

  return {
    cap,
    contingencyPercent: settings.vfxContingencyPercent,
    contingencyAmount,
    projectedExpenditure,
    remaining,
    remainingAfterContingency,
    overCap: projectedExpenditure > cap,
    contingencyExceeded: remainingAfterContingency < 0,
    estimatedShotCount,
    byMethod: [...byMethod.values()],
  };
}
