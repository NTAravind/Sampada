export interface DepartmentFormValues {
  name: string;
  code: string;
  allocatedAmount: string;
}

export interface DepartmentPayload {
  name: string;
  code: string;
  allocatedAmount: number;
}

export interface ExpenseFormValues {
  departmentId: string;
  category: string;
  description: string;
  amount: string;
  paymentMode: string;
}

export interface ExpensePayload {
  departmentId: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: "UPI" | "CASH" | "CARD";
}

export interface VfxEstimateFormValues {
  estimatedVfxCost: string;
}

export interface VfxEstimatePayload {
  estimatedVfxCost: number | null;
}

export interface BudgetFormValues {
  vfxCap: string;
  vfxContingencyPercent: string;
}

export interface BudgetPayload {
  vfxCap: number;
  vfxContingencyPercent: number;
}

function parseAmount(value: string, label: string): number {
  const parsed = Number(value.trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${label} must be zero or greater.`);
  }
  return parsed;
}

/**
 * Builds the departmental budget payload. The code is normalised to the
 * uppercase form the API and the database expect.
 */
export function toDepartmentPayload(
  values: DepartmentFormValues,
): DepartmentPayload {
  const name = values.name.trim();
  const code = values.code.trim().toUpperCase();
  if (name.length < 2) {
    throw new Error("Department name must be at least 2 characters.");
  }
  if (!/^[A-Z][A-Z0-9_]{1,15}$/.test(code)) {
    throw new Error(
      "Department code must start with a letter and use uppercase letters, digits, or underscores.",
    );
  }
  return {
    name,
    code,
    allocatedAmount: parseAmount(values.allocatedAmount, "Allocated amount"),
  };
}

/** Builds the expense claim payload. */
export function toExpensePayload(values: ExpenseFormValues): ExpensePayload {
  const category = values.category.trim();
  const description = values.description.trim();
  if (!values.departmentId) {
    throw new Error("A department is required.");
  }
  if (category.length < 2) {
    throw new Error("Expense category must be at least 2 characters.");
  }
  if (description.length < 2) {
    throw new Error("Expense description must be at least 2 characters.");
  }
  const amount = parseAmount(values.amount, "Amount");
  if (amount <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (
    values.paymentMode !== "UPI" &&
    values.paymentMode !== "CASH" &&
    values.paymentMode !== "CARD"
  ) {
    throw new Error("Select a valid payment mode.");
  }
  return {
    departmentId: values.departmentId,
    category,
    description,
    amount,
    paymentMode: values.paymentMode,
  };
}

/**
 * Builds the VFX estimate payload. An empty value clears the estimate.
 */
export function toVfxEstimatePayload(
  values: VfxEstimateFormValues,
): VfxEstimatePayload {
  const trimmed = values.estimatedVfxCost.trim();
  if (trimmed.length === 0) {
    return { estimatedVfxCost: null };
  }
  return {
    estimatedVfxCost: parseAmount(trimmed, "VFX estimate"),
  };
}

/** Builds the VFX budget settings payload. */
export function toBudgetPayload(values: BudgetFormValues): BudgetPayload {
  const contingency = parseAmount(values.vfxContingencyPercent, "Contingency");
  if (contingency > 100) {
    throw new Error("Contingency must be 100 percent or less.");
  }
  return {
    vfxCap: parseAmount(values.vfxCap, "VFX cap"),
    vfxContingencyPercent: contingency,
  };
}
