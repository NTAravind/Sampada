"use client";

import type {
  ExpenseClaimDto,
  ExpenseClaimStatus,
  ExpensePaymentMode,
} from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  LoadingRows,
  ManagementHeading,
  ResourceError,
  formatCurrency,
} from "@/components/production-management/shared";
import {
  toExpensePayload,
  type ExpenseFormValues,
  type ExpensePayload,
} from "@/components/production-management/finance-payloads";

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

const emptyExpenseValues: ExpenseFormValues = {
  departmentId: "",
  category: "",
  description: "",
  amount: "",
  paymentMode: "UPI",
};

export function ExpenseManagement({
  productionId,
  canSubmit,
  canReview,
}: {
  productionId: string;
  canSubmit: boolean;
  canReview: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ExpenseClaimStatus | "">("");
  const [mineOnly, setMineOnly] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [values, setValues] = useState<ExpenseFormValues>(emptyExpenseValues);
  const [error, setError] = useState<string | undefined>(undefined);

  const departmentsQuery = useQuery({
    queryKey: ["production-departments", productionId],
    queryFn: () => api.departments.list(productionId),
    enabled: canSubmit,
  });

  const claimsQuery = useQuery({
    queryKey: ["production-expenses", productionId, statusFilter, mineOnly],
    queryFn: () =>
      api.expenses.list(productionId, {
        pageSize: 100,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(mineOnly ? { mine: true } : {}),
      }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-expenses", productionId],
    });

  const createMutation = useMutation({
    mutationFn: (payload: ExpensePayload) =>
      api.expenses.create(productionId, payload),
    onSuccess: async () => {
      setIsCreateOpen(false);
      setValues(emptyExpenseValues);
      setError(undefined);
      await invalidate();
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      action,
      note,
    }: {
      id: string;
      action: "approve" | "reject";
      note?: string;
    }) =>
      action === "approve"
        ? api.expenses.approve(productionId, id, note ? { note } : {})
        : api.expenses.reject(productionId, id, note ? { note } : {}),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const reimburseMutation = useMutation({
    mutationFn: ({ id, reference }: { id: string; reference: string }) =>
      api.expenses.reimburse(productionId, id, { reference }),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const receiptMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      api.expenses.uploadReceipt(productionId, id, file),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.expenses.remove(productionId, id),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  if (claimsQuery.isPending) {
    return <LoadingRows count={4} />;
  }
  if (claimsQuery.isError) {
    return (
      <ResourceError
        error={claimsQuery.error}
        onRetry={() => void claimsQuery.refetch()}
      />
    );
  }

  const claims = claimsQuery.data.items;
  const departments = departmentsQuery.data ?? [];
  const isMutating =
    createMutation.isPending ||
    reviewMutation.isPending ||
    reimburseMutation.isPending ||
    receiptMutation.isPending ||
    deleteMutation.isPending;

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Finance"
        title="Expense claims"
        description="Submit reimbursement claims with a receipt, then track the approval and reimbursement of every claim."
        action={
          canSubmit ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Submit claim"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen && canSubmit ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            Submit an expense claim
          </h2>
          <form
            className="mt-6 grid gap-5 md:grid-cols-2"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              try {
                const payload = toExpensePayload(values);
                setError(undefined);
                createMutation.mutate(payload, {
                  onError: (mutationError) =>
                    setError(getApiErrorMessage(mutationError)),
                });
              } catch (submissionError) {
                setError(
                  submissionError instanceof Error
                    ? submissionError.message
                    : "The claim could not be prepared.",
                );
              }
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="expense-department">Department</Label>
              <Select
                id="expense-department"
                value={values.departmentId}
                onChange={(event) =>
                  setValues({ ...values, departmentId: event.target.value })
                }
              >
                <option value="">Select a department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-category">Category</Label>
              <Input
                id="expense-category"
                value={values.category}
                onChange={(event) =>
                  setValues({ ...values, category: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Amount</Label>
              <Input
                id="expense-amount"
                type="number"
                min="0"
                value={values.amount}
                onChange={(event) =>
                  setValues({ ...values, amount: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-payment-mode">Payment mode</Label>
              <Select
                id="expense-payment-mode"
                value={values.paymentMode}
                onChange={(event) =>
                  setValues({
                    ...values,
                    paymentMode: event.target.value,
                  })
                }
              >
                {(Object.keys(paymentModeLabels) as ExpensePaymentMode[]).map(
                  (mode) => (
                    <option key={mode} value={mode}>
                      {paymentModeLabels[mode]}
                    </option>
                  ),
                )}
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="expense-description">Description</Label>
              <Textarea
                id="expense-description"
                value={values.description}
                onChange={(event) =>
                  setValues({ ...values, description: event.target.value })
                }
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={isMutating}>
                Submit claim
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      <div className="flex flex-col gap-3 border-y border-white/15 py-4 sm:flex-row sm:items-center">
        <Select
          aria-label="Filter expense claims by status"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as ExpenseClaimStatus | "")
          }
        >
          <option value="">All statuses</option>
          {(Object.keys(expenseStatusLabels) as ExpenseClaimStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {expenseStatusLabels[status]}
              </option>
            ),
          )}
        </Select>
        {canSubmit ? (
          <Button
            variant={mineOnly ? "primary" : "secondary"}
            onClick={() => setMineOnly((current) => !current)}
          >
            {mineOnly ? "Showing my claims" : "Show my claims"}
          </Button>
        ) : null}
      </div>

      {error ? <FieldError message={error} /> : null}

      {claims.length === 0 ? (
        <EmptyState
          title="No expense claims"
          description="Submit the first claim to start the reimbursement workflow."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {claims.map((claim) => (
            <ExpenseClaimRow
              key={claim.id}
              claim={claim}
              canReview={canReview}
              isMutating={isMutating}
              onApprove={() =>
                reviewMutation.mutate(
                  { id: claim.id, action: "approve" },
                  {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  },
                )
              }
              onReject={() =>
                reviewMutation.mutate(
                  { id: claim.id, action: "reject" },
                  {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  },
                )
              }
              onReimburse={(reference) =>
                reimburseMutation.mutate(
                  { id: claim.id, reference },
                  {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  },
                )
              }
              onUploadReceipt={(file) =>
                receiptMutation.mutate(
                  { id: claim.id, file },
                  {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  },
                )
              }
              onDelete={() =>
                deleteMutation.mutate(claim.id, {
                  onError: (mutationError) =>
                    setError(getApiErrorMessage(mutationError)),
                })
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ExpenseClaimRow({
  claim,
  canReview,
  isMutating,
  onApprove,
  onReject,
  onReimburse,
  onUploadReceipt,
  onDelete,
}: {
  claim: ExpenseClaimDto;
  canReview: boolean;
  isMutating: boolean;
  onApprove: () => void;
  onReject: () => void;
  onReimburse: (reference: string) => void;
  onUploadReceipt: (file: File) => void;
  onDelete: () => void;
}) {
  const [reference, setReference] = useState("");

  return (
    <article className="flex flex-col gap-4 py-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold">{claim.category}</p>
          <p className="mt-1 text-sm text-white/55">{claim.description}</p>
          <p className="mt-2 text-xs uppercase tracking-[0.14em] text-white/45">
            {claim.departmentName} · {claim.claimantName ?? "Unknown claimant"}{" "}
            · {paymentModeLabels[claim.paymentMode]}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-lg font-semibold tracking-[-0.02em]">
            {formatCurrency(claim.amount)}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/45">
            {expenseStatusLabels[claim.status]}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {claim.receiptUrl ? (
          <a
            href={claim.receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm underline underline-offset-4"
          >
            View receipt
          </a>
        ) : null}
        {claim.reimbursementReference ? (
          <span className="text-sm text-white/55">
            Reference {claim.reimbursementReference}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {canReview && claim.status === "PENDING" ? (
          <>
            <Button onClick={onApprove} disabled={isMutating}>
              Approve
            </Button>
            <Button
              variant="secondary"
              onClick={onReject}
              disabled={isMutating}
            >
              Reject
            </Button>
          </>
        ) : null}
        {canReview && claim.status === "APPROVED" ? (
          <div className="flex items-end gap-3">
            <div className="w-48 space-y-2">
              <Label htmlFor={`reference-${claim.id}`}>
                Reimbursement reference
              </Label>
              <Input
                id={`reference-${claim.id}`}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
            </div>
            <Button
              onClick={() => onReimburse(reference)}
              disabled={isMutating || reference.trim().length === 0}
            >
              Mark reimbursed
            </Button>
          </div>
        ) : null}
        {claim.status === "PENDING" ? (
          <>
            <label className="text-sm underline underline-offset-4">
              Attach receipt
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onUploadReceipt(file);
                  }
                }}
              />
            </label>
            <Button variant="quiet" onClick={onDelete} disabled={isMutating}>
              Delete
            </Button>
          </>
        ) : null}
      </div>
    </article>
  );
}
