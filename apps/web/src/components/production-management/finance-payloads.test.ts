import { describe, expect, it } from "vitest";
import {
  toBudgetPayload,
  toDepartmentPayload,
  toExpensePayload,
  toVfxEstimatePayload,
} from "./finance-payloads";

describe("toDepartmentPayload", () => {
  it("normalises the code and parses the allocation", () => {
    expect(
      toDepartmentPayload({
        name: "  Marketing ",
        code: "marketing",
        allocatedAmount: "250000",
      }),
    ).toEqual({
      name: "Marketing",
      code: "MARKETING",
      allocatedAmount: 250000,
    });
  });

  it("rejects a code that is not uppercase alphanumeric", () => {
    expect(() =>
      toDepartmentPayload({
        name: "Marketing",
        code: "1MARKET",
        allocatedAmount: "0",
      }),
    ).toThrow(/Department code/);
  });

  it("rejects a negative allocation", () => {
    expect(() =>
      toDepartmentPayload({
        name: "Marketing",
        code: "MARKETING",
        allocatedAmount: "-1",
      }),
    ).toThrow(/zero or greater/);
  });
});

describe("toExpensePayload", () => {
  it("builds the claim payload", () => {
    expect(
      toExpensePayload({
        departmentId: "dept-1",
        category: " Travel ",
        description: " Taxi to location ",
        amount: "1250.50",
        paymentMode: "UPI",
      }),
    ).toEqual({
      departmentId: "dept-1",
      category: "Travel",
      description: "Taxi to location",
      amount: 1250.5,
      paymentMode: "UPI",
    });
  });

  it("requires a department", () => {
    expect(() =>
      toExpensePayload({
        departmentId: "",
        category: "Travel",
        description: "Taxi",
        amount: "10",
        paymentMode: "CASH",
      }),
    ).toThrow(/department is required/);
  });

  it("rejects a zero amount", () => {
    expect(() =>
      toExpensePayload({
        departmentId: "dept-1",
        category: "Travel",
        description: "Taxi",
        amount: "0",
        paymentMode: "CASH",
      }),
    ).toThrow(/greater than zero/);
  });
});

describe("toVfxEstimatePayload", () => {
  it("clears the estimate for an empty value", () => {
    expect(toVfxEstimatePayload({ estimatedVfxCost: "  " })).toEqual({
      estimatedVfxCost: null,
    });
  });

  it("parses the estimate", () => {
    expect(toVfxEstimatePayload({ estimatedVfxCost: "125000" })).toEqual({
      estimatedVfxCost: 125000,
    });
  });
});

describe("toBudgetPayload", () => {
  it("parses the cap and the contingency", () => {
    expect(
      toBudgetPayload({
        vfxCap: "1500000",
        vfxContingencyPercent: "10",
      }),
    ).toEqual({ vfxCap: 1500000, vfxContingencyPercent: 10 });
  });

  it("rejects a contingency above 100 percent", () => {
    expect(() =>
      toBudgetPayload({ vfxCap: "1500000", vfxContingencyPercent: "120" }),
    ).toThrow(/100 percent or less/);
  });
});
