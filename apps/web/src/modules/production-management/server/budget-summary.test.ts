import { describe, expect, it } from "vitest";
import { buildVfxBudgetSummary } from "./budget-summary";

describe("buildVfxBudgetSummary", () => {
  it("projects only the hybrid and full-VFX shots", () => {
    const summary = buildVfxBudgetSummary(
      { vfxCap: 1500000, vfxContingencyPercent: 10 },
      [
        {
          productionMethod: "HYBRID",
          estimatedVfxCost: 500000,
        },
        {
          productionMethod: "FULL_VFX",
          estimatedVfxCost: 250000,
        },
        {
          productionMethod: "PRACTICAL",
          estimatedVfxCost: 900000,
        },
      ],
    );

    expect(summary.projectedExpenditure).toBe(750000);
    expect(summary.remaining).toBe(750000);
    expect(summary.remainingAfterContingency).toBe(600000);
    expect(summary.estimatedShotCount).toBe(2);
    expect(summary.byMethod).toEqual([
      { method: "HYBRID", shotCount: 1, estimatedAmount: 500000 },
      { method: "FULL_VFX", shotCount: 1, estimatedAmount: 250000 },
    ]);
  });

  it("treats a missing estimate as zero", () => {
    const summary = buildVfxBudgetSummary(
      { vfxCap: 1500000, vfxContingencyPercent: 10 },
      [{ productionMethod: "HYBRID", estimatedVfxCost: null }],
    );

    expect(summary.projectedExpenditure).toBe(0);
    expect(summary.estimatedShotCount).toBe(0);
    expect(summary.remaining).toBe(1500000);
  });

  it("flags a projection over the cap", () => {
    const summary = buildVfxBudgetSummary(
      { vfxCap: 1000000, vfxContingencyPercent: 10 },
      [{ productionMethod: "FULL_VFX", estimatedVfxCost: 1200000 }],
    );

    expect(summary.overCap).toBe(true);
    expect(summary.remaining).toBe(-200000);
    expect(summary.contingencyExceeded).toBe(true);
  });

  it("flags a projection that consumes the contingency", () => {
    const summary = buildVfxBudgetSummary(
      { vfxCap: 1000000, vfxContingencyPercent: 10 },
      [{ productionMethod: "HYBRID", estimatedVfxCost: 950000 }],
    );

    expect(summary.overCap).toBe(false);
    expect(summary.contingencyExceeded).toBe(true);
    expect(summary.remainingAfterContingency).toBe(-50000);
  });

  it("rounds the money values to two decimals", () => {
    const summary = buildVfxBudgetSummary(
      { vfxCap: 1000, vfxContingencyPercent: 12.5 },
      [{ productionMethod: "HYBRID", estimatedVfxCost: 333.33 }],
    );

    expect(summary.contingencyAmount).toBe(125);
    expect(summary.remaining).toBe(666.67);
    expect(summary.remainingAfterContingency).toBe(541.67);
  });
});
