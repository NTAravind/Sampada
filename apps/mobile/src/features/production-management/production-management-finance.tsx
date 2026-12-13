import type {
  DepartmentDto,
  ExpenseClaimDto,
  ExpensePaymentMode,
  ExpenseClaimStatus,
} from "@sampada/types";
import { roleHasCapability } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getMobileApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/errors";
import { StateMessage } from "@/components/state-message";
import { colors, spacing, typography } from "@/theme";
import {
  FormFields,
  type FormFieldDefinition,
  budgetUpdatePayload,
  departmentCreatePayload,
  departmentUpdatePayload,
  expenseClaimCreatePayload,
  expenseClaimUpdatePayload,
  shotVfxEstimatePayload,
  useFormValues,
} from "@/features/production-management/production-management-forms";

export interface FinanceViewProps {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}

const expenseStatusLabels: Record<ExpenseClaimStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REIMBURSED: "Reimbursed",
  REJECTED: "Rejected",
};

const paymentModeLabels: Record<ExpensePaymentMode, string> = {
  UPI: "UPI",
  CASH: "Cash",
  CARD: "Card",
};

function formatCurrency(value: number): string {
  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })}`;
}

export function BudgetView({ productionId, role }: FinanceViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const canRead = roleHasCapability(role, "budgets.read");
  const canManage = roleHasCapability(role, "budgets.manage");

  const [isBudgetOpen, setIsBudgetOpen] = useState(false);
  const [isDepartmentOpen, setIsDepartmentOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [budgetValues, setBudgetValue] = useFormValues({
    vfxCap: "",
    vfxContingencyPercent: "",
  });
  const [departmentValues, setDepartmentValue] = useFormValues({
    name: "",
    code: "",
    allocatedAmount: "0",
  });

  const budgetQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "budget"],
    queryFn: () => api.budget.get(productionId),
    enabled: canRead,
  });
  const shotsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "shots"],
    queryFn: () => api.shots.list(productionId, { pageSize: 100 }),
    enabled: canRead,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "budget"],
    });

  const budgetMutation = useMutation({
    mutationFn: (values: Record<string, string>) =>
      api.budget.update(productionId, budgetUpdatePayload(values)),
    onSuccess: async () => {
      setIsBudgetOpen(false);
      setFormError(undefined);
      await invalidate();
    },
  });

  const departmentMutation = useMutation({
    mutationFn: (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) =>
      input.id
        ? api.departments.update(
            productionId,
            input.id,
            departmentUpdatePayload(input.values),
          )
        : api.departments.create(
            productionId,
            departmentCreatePayload(input.values),
          ),
    onSuccess: async () => {
      setIsDepartmentOpen(false);
      setEditingId(undefined);
      setFormError(undefined);
      await invalidate();
    },
  });

  const deleteDepartmentMutation = useMutation({
    mutationFn: (id: string) => api.departments.remove(productionId, id),
    onSuccess: async () => {
      await invalidate();
    },
  });

  const estimateMutation = useMutation({
    mutationFn: (input: { shotId: string; values: Record<string, string> }) =>
      api.budget.setShotVfxEstimate(
        productionId,
        input.shotId,
        shotVfxEstimatePayload(input.values),
      ),
    onSuccess: async () => {
      setFormError(undefined);
      await invalidate();
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "production", productionId, "shots"],
      });
    },
  });

  if (!canRead) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  if (budgetQuery.isPending) {
    return <ActivityIndicator color={colors.white} />;
  }
  if (budgetQuery.isError) {
    return (
      <StateMessage
        alert
        eyebrow="Unable to load"
        message={getApiErrorMessage(
          budgetQuery.error,
          "The budget could not be loaded.",
        )}
        title="The budget could not be loaded."
      />
    );
  }

  const overview = budgetQuery.data;
  const shots = shotsQuery.data?.items ?? [];
  const isMutating =
    budgetMutation.isPending ||
    departmentMutation.isPending ||
    deleteDepartmentMutation.isPending ||
    estimateMutation.isPending;

  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>Budget</Text>
          <Text style={styles.resourceDescription}>
            Project the VFX spend against the cap and track the departmental
            allocations. Estimates are projections, not actual expenses.
          </Text>
        </View>
      </View>

      <View style={styles.summary}>
        <SummaryRow label="VFX cap" value={formatCurrency(overview.vfx.cap)} />
        <SummaryRow
          label="Projected expenditure"
          value={formatCurrency(overview.vfx.projectedExpenditure)}
        />
        <SummaryRow
          label="Remaining"
          value={formatCurrency(overview.vfx.remaining)}
        />
        <SummaryRow
          label="Contingency"
          value={`${formatCurrency(overview.vfx.contingencyAmount)} (${overview.vfx.contingencyPercent}%)`}
        />
      </View>

      {overview.vfx.overCap ? (
        <Text style={styles.warning}>
          The projected VFX expenditure exceeds the cap by{" "}
          {formatCurrency(Math.abs(overview.vfx.remaining))}.
        </Text>
      ) : null}
      {!overview.vfx.overCap && overview.vfx.contingencyExceeded ? (
        <Text style={styles.warning}>
          The contingency is consumed: only{" "}
          {formatCurrency(overview.vfx.remaining)}
          of the cap is left.
        </Text>
      ) : null}

      {canManage ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFormError(undefined);
            setIsBudgetOpen((open) => !open);
            setBudgetValue("vfxCap", String(overview.vfx.cap));
            setBudgetValue(
              "vfxContingencyPercent",
              String(overview.vfx.contingencyPercent),
            );
          }}
          style={({ pressed }) => [
            styles.addButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.addLabel}>
            {isBudgetOpen ? "Close budget form" : "Edit VFX cap"}
          </Text>
        </Pressable>
      ) : null}

      {isBudgetOpen && canManage ? (
        <View style={styles.form}>
          <FormFields
            fields={budgetFields}
            values={budgetValues}
            onChange={(key, value) => setBudgetValue(key, value)}
          />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <View style={styles.formActions}>
            <Pressable
              accessibilityRole="button"
              disabled={isMutating}
              onPress={() => setIsBudgetOpen(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isMutating, disabled: isMutating }}
              disabled={isMutating}
              onPress={() => {
                const cap = Number(budgetValues.vfxCap ?? 0);
                const contingency = Number(
                  budgetValues.vfxContingencyPercent ?? 0,
                );
                if (!Number.isFinite(cap) || cap < 0) {
                  setFormError("The VFX cap must be zero or greater.");
                  return;
                }
                if (
                  !Number.isFinite(contingency) ||
                  contingency < 0 ||
                  contingency > 100
                ) {
                  setFormError("The contingency must be between 0 and 100.");
                  return;
                }
                setFormError(undefined);
                budgetMutation.mutate(budgetValues);
              }}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.pressed : null,
                isMutating ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryLabel}>Save</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Departmental budgets</Text>
      {overview.departments.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No departments</Text>
          <Text style={styles.emptyDescription}>
            Add a department to allocate its budget.
          </Text>
        </View>
      ) : (
        overview.departments.map((department) => (
          <DepartmentCard
            key={department.id}
            department={department}
            canManage={canManage}
            isMutating={isMutating}
            onEdit={() => {
              setFormError(undefined);
              setEditingId(department.id);
              setDepartmentValue("name", department.name);
              setDepartmentValue("code", department.code);
              setDepartmentValue(
                "allocatedAmount",
                String(department.allocatedAmount),
              );
              setIsDepartmentOpen(true);
            }}
            onDelete={() => deleteDepartmentMutation.mutate(department.id)}
          />
        ))
      )}

      {canManage ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFormError(undefined);
            setEditingId(undefined);
            setDepartmentValue("name", "");
            setDepartmentValue("code", "");
            setDepartmentValue("allocatedAmount", "0");
            setIsDepartmentOpen((open) => !open);
          }}
          style={({ pressed }) => [
            styles.addButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.addLabel}>
            {isDepartmentOpen ? "Close form" : "Add department"}
          </Text>
        </Pressable>
      ) : null}

      {isDepartmentOpen && canManage ? (
        <View style={styles.form}>
          <FormFields
            fields={departmentFields}
            values={departmentValues}
            onChange={(key, value) => setDepartmentValue(key, value)}
          />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <View style={styles.formActions}>
            <Pressable
              accessibilityRole="button"
              disabled={isMutating}
              onPress={() => setIsDepartmentOpen(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isMutating, disabled: isMutating }}
              disabled={isMutating}
              onPress={() => {
                const code = (departmentValues.code ?? "").trim().toUpperCase();
                if ((departmentValues.name ?? "").trim().length < 2) {
                  setFormError("The department name is required.");
                  return;
                }
                if (!/^[A-Z][A-Z0-9_]{1,15}$/.test(code)) {
                  setFormError(
                    "The department code must start with a letter and use uppercase letters, digits, or underscores.",
                  );
                  return;
                }
                setFormError(undefined);
                departmentMutation.mutate(
                  editingId
                    ? { id: editingId, values: departmentValues }
                    : { values: departmentValues },
                );
              }}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.pressed : null,
                isMutating ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryLabel}>Save</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Shot estimates</Text>
      {shots.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No shots found</Text>
          <Text style={styles.emptyDescription}>
            Create shots to attach VFX estimates to the sandbox.
          </Text>
        </View>
      ) : (
        shots.map((shot) => (
          <ShotEstimateCard
            key={shot.id}
            shotNumber={shot.shotNumber}
            description={shot.description}
            productionMethod={shot.productionMethod}
            estimatedVfxCost={shot.estimatedVfxCost}
            canManage={canManage}
            isMutating={isMutating}
            onSave={(values) =>
              estimateMutation.mutate({ shotId: shot.id, values })
            }
          />
        ))
      )}
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function DepartmentCard({
  department,
  canManage,
  isMutating,
  onEdit,
  onDelete,
}: {
  department: DepartmentDto;
  canManage: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{department.name}</Text>
          <Text style={styles.subtitle}>{department.code}</Text>
        </View>
        <Text style={styles.badge}>
          {formatCurrency(department.remainingAmount)}
        </Text>
      </View>
      <Text style={styles.detail}>
        Allocated {formatCurrency(department.allocatedAmount)} · Spent{" "}
        {formatCurrency(department.spentAmount)}
      </Text>
      {canManage ? (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={onEdit}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Edit</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isMutating }}
            disabled={isMutating}
            onPress={onDelete}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Delete</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function ShotEstimateCard({
  shotNumber,
  description,
  productionMethod,
  estimatedVfxCost,
  canManage,
  isMutating,
  onSave,
}: {
  shotNumber: string;
  description: string;
  productionMethod: string;
  estimatedVfxCost: number | null;
  canManage: boolean;
  isMutating: boolean;
  onSave: (values: Record<string, string>) => void;
}) {
  const [values, setValue] = useFormValues({
    estimatedVfxCost: estimatedVfxCost === null ? "" : String(estimatedVfxCost),
  });

  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>Shot {shotNumber}</Text>
          <Text style={styles.subtitle}>
            {productionMethod.replace("_", " ")}
          </Text>
        </View>
        <Text style={styles.badge}>
          {estimatedVfxCost === null
            ? "No estimate"
            : formatCurrency(estimatedVfxCost)}
        </Text>
      </View>
      <Text style={styles.detail}>{description}</Text>
      {canManage ? (
        <>
          <FormFields
            fields={estimateFields}
            values={values}
            onChange={(key, value) => setValue(key, value)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isMutating, disabled: isMutating }}
            disabled={isMutating}
            onPress={() => onSave(values)}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Save estimate</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

export function ExpensesView({ productionId, role }: FinanceViewProps) {
  const api = getMobileApiClient();
  const queryClient = useQueryClient();
  const canSubmit = roleHasCapability(role, "expenses.submit");
  const canReview = roleHasCapability(role, "expenses.review");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [values, setValue] = useFormValues({
    departmentId: "",
    category: "",
    description: "",
    amount: "",
    paymentMode: "UPI",
  });

  const claimsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "expenses"],
    queryFn: () => api.expenses.list(productionId, { pageSize: 100 }),
    enabled: canSubmit,
  });
  const departmentsQuery = useQuery({
    queryKey: ["mobile", "production", productionId, "departments"],
    queryFn: () => api.departments.list(productionId),
    enabled: canSubmit,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["mobile", "production", productionId, "expenses"],
    });

  const mutation = useMutation({
    mutationFn: (input: {
      id?: string | undefined;
      values: Record<string, string>;
    }) =>
      input.id
        ? api.expenses.update(
            productionId,
            input.id,
            expenseClaimUpdatePayload(input.values),
          )
        : api.expenses.create(
            productionId,
            expenseClaimCreatePayload(input.values),
          ),
    onSuccess: async () => {
      setIsFormOpen(false);
      setEditingId(undefined);
      setFormError(undefined);
      await invalidate();
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (input: { id: string; action: "approve" | "reject" }) =>
      input.action === "approve"
        ? api.expenses.approve(productionId, input.id)
        : api.expenses.reject(productionId, input.id),
    onSuccess: async () => {
      await invalidate();
    },
  });

  const reimburseMutation = useMutation({
    mutationFn: (input: { id: string; reference: string }) =>
      api.expenses.reimburse(productionId, input.id, {
        reference: input.reference,
      }),
    onSuccess: async () => {
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.expenses.remove(productionId, id),
    onSuccess: async () => {
      await invalidate();
    },
  });

  if (!canSubmit) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  if (claimsQuery.isPending) {
    return <ActivityIndicator color={colors.white} />;
  }
  if (claimsQuery.isError) {
    return (
      <StateMessage
        alert
        eyebrow="Unable to load"
        message={getApiErrorMessage(
          claimsQuery.error,
          "The expense claims could not be loaded.",
        )}
        title="The expense claims could not be loaded."
      />
    );
  }

  const claims = claimsQuery.data.items;
  const departments = departmentsQuery.data ?? [];

  return (
    <View style={styles.resource}>
      <View style={styles.resourceHeading}>
        <View style={styles.headingCopy}>
          <Text style={styles.resourceTitle}>Expense claims</Text>
          <Text style={styles.resourceDescription}>
            Submit reimbursement claims and track the approval and reimbursement
            of every claim.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFormError(undefined);
            setEditingId(undefined);
            setValue("departmentId", departments[0]?.id ?? "");
            setValue("category", "");
            setValue("description", "");
            setValue("amount", "");
            setValue("paymentMode", "UPI");
            setIsFormOpen((open) => !open);
          }}
          style={({ pressed }) => [
            styles.addButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.addLabel}>
            {isFormOpen ? "Close form" : "Submit claim"}
          </Text>
        </Pressable>
      </View>

      {isFormOpen ? (
        <View style={styles.form}>
          <FormFields
            fields={expenseFields}
            values={values}
            onChange={(key, value) => setValue(key, value)}
          />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <View style={styles.formActions}>
            <Pressable
              accessibilityRole="button"
              disabled={mutation.isPending}
              onPress={() => setIsFormOpen(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                busy: mutation.isPending,
                disabled: mutation.isPending,
              }}
              disabled={mutation.isPending}
              onPress={() => {
                const departmentId = (values.departmentId ?? "").trim();
                if (!departmentId) {
                  setFormError("A department is required.");
                  return;
                }
                const amount = Number(values.amount ?? 0);
                if (!Number.isFinite(amount) || amount <= 0) {
                  setFormError("The amount must be greater than zero.");
                  return;
                }
                if ((values.category ?? "").trim().length < 2) {
                  setFormError("The category is required.");
                  return;
                }
                if ((values.description ?? "").trim().length < 2) {
                  setFormError("The description is required.");
                  return;
                }
                setFormError(undefined);
                mutation.mutate(
                  editingId ? { id: editingId, values } : { values },
                );
              }}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.pressed : null,
                mutation.isPending ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryLabel}>Save</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {claims.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No expense claims</Text>
          <Text style={styles.emptyDescription}>
            Submit the first claim to start the reimbursement workflow.
          </Text>
        </View>
      ) : (
        claims.map((claim) => (
          <ExpenseClaimCard
            key={claim.id}
            claim={claim}
            canReview={canReview}
            isMutating={
              reviewMutation.isPending ||
              reimburseMutation.isPending ||
              deleteMutation.isPending
            }
            onApprove={() =>
              reviewMutation.mutate({ id: claim.id, action: "approve" })
            }
            onReject={() =>
              reviewMutation.mutate({ id: claim.id, action: "reject" })
            }
            onReimburse={(reference) =>
              reimburseMutation.mutate({ id: claim.id, reference })
            }
            onDelete={() => deleteMutation.mutate(claim.id)}
            onEdit={
              claim.status === "PENDING"
                ? () => {
                    setFormError(undefined);
                    setEditingId(claim.id);
                    setValue("departmentId", claim.departmentId);
                    setValue("category", claim.category);
                    setValue("description", claim.description);
                    setValue("amount", String(claim.amount));
                    setValue("paymentMode", claim.paymentMode);
                    setIsFormOpen(true);
                  }
                : undefined
            }
          />
        ))
      )}
    </View>
  );
}

function ExpenseClaimCard({
  claim,
  canReview,
  isMutating,
  onApprove,
  onReject,
  onReimburse,
  onDelete,
  onEdit,
}: {
  claim: ExpenseClaimDto;
  canReview: boolean;
  isMutating: boolean;
  onApprove: () => void;
  onReject: () => void;
  onReimburse: (reference: string) => void;
  onDelete: () => void;
  onEdit?: (() => void) | undefined;
}) {
  const [reference, setReference] = useState("");

  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{claim.category}</Text>
          <Text style={styles.subtitle}>
            {claim.departmentName} · {claim.claimantName ?? "Unknown claimant"}{" "}
            · {paymentModeLabels[claim.paymentMode]}
          </Text>
        </View>
        <Text style={styles.badge}>
          {formatCurrency(claim.amount)} · {expenseStatusLabels[claim.status]}
        </Text>
      </View>
      <Text style={styles.detail}>{claim.description}</Text>
      {claim.reimbursementReference ? (
        <Text style={styles.detail}>
          Reference {claim.reimbursementReference}
        </Text>
      ) : null}
      {canReview && claim.status === "APPROVED" ? (
        <FormFields
          fields={reimbursementFields}
          values={{ reference }}
          onChange={(_key, value) => setReference(value)}
        />
      ) : null}
      <View style={styles.actions}>
        {canReview && claim.status === "PENDING" ? (
          <>
            <Pressable
              accessibilityRole="button"
              disabled={isMutating}
              onPress={onApprove}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Approve</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isMutating}
              onPress={onReject}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryLabel}>Reject</Text>
            </Pressable>
          </>
        ) : null}
        {canReview && claim.status === "APPROVED" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isMutating || !reference.trim() }}
            disabled={isMutating || reference.trim().length === 0}
            onPress={() => onReimburse(reference.trim())}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Mark reimbursed</Text>
          </Pressable>
        ) : null}
        {onEdit ? (
          <Pressable
            accessibilityRole="button"
            onPress={onEdit}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Edit</Text>
          </Pressable>
        ) : null}
        {claim.status === "PENDING" ? (
          <Pressable
            accessibilityRole="button"
            disabled={isMutating}
            onPress={onDelete}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryLabel}>Delete</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const budgetFields: FormFieldDefinition[] = [
  { key: "vfxCap", label: "VFX cap", keyboardType: "numeric" },
  {
    key: "vfxContingencyPercent",
    label: "Contingency %",
    keyboardType: "numeric",
  },
];

const departmentFields: FormFieldDefinition[] = [
  { key: "name", label: "Department name", placeholder: "Camera" },
  { key: "code", label: "Code", placeholder: "CAMERA" },
  {
    key: "allocatedAmount",
    label: "Allocated amount",
    keyboardType: "numeric",
  },
];

const estimateFields: FormFieldDefinition[] = [
  { key: "estimatedVfxCost", label: "VFX estimate", keyboardType: "numeric" },
];

const expenseFields: FormFieldDefinition[] = [
  {
    key: "departmentId",
    label: "Department ID",
    placeholder: "Department UUID",
  },
  { key: "category", label: "Category", placeholder: "Travel" },
  { key: "description", label: "Description", multiline: true },
  { key: "amount", label: "Amount", keyboardType: "numeric" },
  { key: "paymentMode", label: "Payment mode", placeholder: "UPI" },
];

const reimbursementFields: FormFieldDefinition[] = [
  { key: "reference", label: "Reimbursement reference" },
];

const styles = StyleSheet.create({
  resource: {
    gap: spacing.lg,
  },
  resourceHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  headingCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  resourceTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  resourceDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  sectionTitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  summary: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  summaryRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  summaryValue: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  warning: {
    borderColor: colors.white,
    borderWidth: 1,
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
    padding: spacing.md,
  },
  addButton: {
    borderColor: colors.white,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  addLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  card: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  headingRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 21,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  badge: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16,
    textAlign: "right",
  },
  detail: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  empty: {
    borderColor: colors.grey,
    borderStyle: "dashed",
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.xl,
  },
  emptyTitle: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 21,
  },
  emptyDescription: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  form: {
    backgroundColor: colors.graphite,
    borderColor: colors.white,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  formError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
  },
  formActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 48,
  },
  primaryLabel: {
    color: colors.black,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: colors.black,
    borderColor: colors.white,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  secondaryLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.5,
  },
});
