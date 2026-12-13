"use client";

import type { DepartmentDto, ShotDto } from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import {
  EmptyState,
  LoadingRows,
  ManagementHeading,
  ResourceError,
  formatCurrency,
} from "@/components/production-management/shared";
import {
  toBudgetPayload,
  toDepartmentPayload,
  toVfxEstimatePayload,
  type BudgetFormValues,
  type DepartmentFormValues,
  type VfxEstimateFormValues,
} from "@/components/production-management/finance-payloads";

const emptyDepartmentValues: DepartmentFormValues = {
  name: "",
  code: "",
  allocatedAmount: "0",
};

export function FinanceManagement({
  productionId,
  canManageBudgets,
}: {
  productionId: string;
  canManageBudgets: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [budgetValues, setBudgetValues] = useState<BudgetFormValues | null>(
    null,
  );
  const [departmentValues, setDepartmentValues] =
    useState<DepartmentFormValues>(emptyDepartmentValues);
  const [isDepartmentOpen, setIsDepartmentOpen] = useState(false);
  const [editingDepartmentId, setEditingDepartmentId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | undefined>(undefined);

  const budgetQuery = useQuery({
    queryKey: ["production-budget", productionId],
    queryFn: () => api.budget.get(productionId),
  });

  const shotsQuery = useQuery({
    queryKey: ["production-shots", productionId],
    queryFn: () => api.shots.list(productionId, { pageSize: 100 }),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-budget", productionId],
    });

  const budgetMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toBudgetPayload>) =>
      api.budget.update(productionId, payload),
    onSuccess: async () => {
      setBudgetValues(null);
      setError(undefined);
      await invalidate();
    },
  });

  const departmentMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toDepartmentPayload>) =>
      editingDepartmentId
        ? api.departments.update(productionId, editingDepartmentId, payload)
        : api.departments.create(productionId, payload),
    onSuccess: async () => {
      setIsDepartmentOpen(false);
      setEditingDepartmentId(null);
      setDepartmentValues(emptyDepartmentValues);
      setError(undefined);
      await invalidate();
    },
  });

  const deleteDepartmentMutation = useMutation({
    mutationFn: (id: string) => api.departments.remove(productionId, id),
    onSuccess: async () => {
      setError(undefined);
      await invalidate();
    },
  });

  if (budgetQuery.isPending) {
    return <LoadingRows count={4} />;
  }
  if (budgetQuery.isError) {
    return (
      <ResourceError
        error={budgetQuery.error}
        onRetry={() => void budgetQuery.refetch()}
      />
    );
  }

  const overview = budgetQuery.data;
  const shots = shotsQuery.data?.items ?? [];
  const isMutating =
    budgetMutation.isPending ||
    departmentMutation.isPending ||
    deleteDepartmentMutation.isPending;

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Finance"
        title="Budget"
        description="Project the VFX spend of the production against its cap and track the departmental budgets. Estimates are projections, not actual expenses."
      />

      <VfxSandbox
        overview={overview}
        shots={shots}
        canManage={canManageBudgets}
        budgetValues={budgetValues}
        onBudgetValuesChange={setBudgetValues}
        onSaveBudget={(payload) =>
          budgetMutation.mutate(payload, {
            onError: (mutationError) =>
              setError(getApiErrorMessage(mutationError)),
          })
        }
        onSaveEstimate={(shotId, payload) =>
          api.budget
            .setShotVfxEstimate(productionId, shotId, payload)
            .then(() => invalidate())
            .catch((mutationError: unknown) =>
              setError(getApiErrorMessage(mutationError)),
            )
        }
        isMutating={isMutating}
      />

      <DepartmentBudgets
        departments={overview.departments}
        canManage={canManageBudgets}
        isOpen={isDepartmentOpen}
        editingId={editingDepartmentId}
        values={departmentValues}
        onOpen={() => {
          setIsDepartmentOpen(true);
          setEditingDepartmentId(null);
          setDepartmentValues(emptyDepartmentValues);
          setError(undefined);
        }}
        onClose={() => {
          setIsDepartmentOpen(false);
          setEditingDepartmentId(null);
          setDepartmentValues(emptyDepartmentValues);
        }}
        onEdit={(department) => {
          setIsDepartmentOpen(true);
          setEditingDepartmentId(department.id);
          setDepartmentValues({
            name: department.name,
            code: department.code,
            allocatedAmount: String(department.allocatedAmount),
          });
          setError(undefined);
        }}
        onValuesChange={setDepartmentValues}
        onSubmit={() => {
          try {
            const payload = toDepartmentPayload(departmentValues);
            setError(undefined);
            departmentMutation.mutate(payload, {
              onError: (mutationError) =>
                setError(getApiErrorMessage(mutationError)),
            });
          } catch (submissionError) {
            setError(
              submissionError instanceof Error
                ? submissionError.message
                : "The department could not be prepared.",
            );
          }
        }}
        onDelete={(id) =>
          deleteDepartmentMutation.mutate(id, {
            onError: (mutationError) =>
              setError(getApiErrorMessage(mutationError)),
          })
        }
        isMutating={isMutating}
      />

      {error ? <FieldError message={error} /> : null}
    </div>
  );
}

function VfxSandbox({
  overview,
  shots,
  canManage,
  budgetValues,
  onBudgetValuesChange,
  onSaveBudget,
  onSaveEstimate,
  isMutating,
}: {
  overview: {
    vfx: {
      cap: number;
      contingencyPercent: number;
      contingencyAmount: number;
      projectedExpenditure: number;
      remaining: number;
      remainingAfterContingency: number;
      overCap: boolean;
      contingencyExceeded: boolean;
      estimatedShotCount: number;
      byMethod: Array<{
        method: string;
        shotCount: number;
        estimatedAmount: number;
      }>;
    };
  };
  shots: ShotDto[];
  canManage: boolean;
  budgetValues: BudgetFormValues | null;
  onBudgetValuesChange: (values: BudgetFormValues | null) => void;
  onSaveBudget: (payload: ReturnType<typeof toBudgetPayload>) => void;
  onSaveEstimate: (
    shotId: string,
    payload: ReturnType<typeof toVfxEstimatePayload>,
  ) => void;
  isMutating: boolean;
}) {
  const vfx = overview.vfx;
  const [estimateValues, setEstimateValues] = useState<
    Record<string, VfxEstimateFormValues>
  >({});

  return (
    <Panel>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">
          VFX budget sandbox
        </h2>
        {canManage ? (
          <Button
            variant="secondary"
            onClick={() =>
              onBudgetValuesChange(
                budgetValues
                  ? null
                  : {
                      vfxCap: String(vfx.cap),
                      vfxContingencyPercent: String(vfx.contingencyPercent),
                    },
              )
            }
          >
            {budgetValues ? "Close" : "Edit cap"}
          </Button>
        ) : null}
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="VFX cap" value={formatCurrency(vfx.cap)} />
        <Metric
          label="Projected expenditure"
          value={formatCurrency(vfx.projectedExpenditure)}
        />
        <Metric label="Remaining" value={formatCurrency(vfx.remaining)} />
        <Metric
          label="Contingency"
          value={`${formatCurrency(vfx.contingencyAmount)} (${vfx.contingencyPercent}%)`}
        />
      </dl>

      {vfx.overCap ? (
        <p
          className="mt-6 border border-white/25 bg-panel px-4 py-3 text-sm"
          role="status"
        >
          The projected VFX expenditure exceeds the cap by{" "}
          {formatCurrency(Math.abs(vfx.remaining))}.
        </p>
      ) : null}
      {!vfx.overCap && vfx.contingencyExceeded ? (
        <p
          className="mt-6 border border-white/25 bg-panel px-4 py-3 text-sm"
          role="status"
        >
          The contingency is consumed: only {formatCurrency(vfx.remaining)} of
          the cap is left.
        </p>
      ) : null}

      {budgetValues ? (
        <form
          className="mt-6 grid gap-5 md:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            try {
              onSaveBudget(toBudgetPayload(budgetValues));
            } catch {
              // The form keeps the entered values; the API reports the error.
            }
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="budget-vfx-cap">VFX cap</Label>
            <Input
              id="budget-vfx-cap"
              type="number"
              min="0"
              value={budgetValues.vfxCap}
              onChange={(event) =>
                onBudgetValuesChange({
                  ...budgetValues,
                  vfxCap: event.target.value,
                })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="budget-contingency">Contingency percent</Label>
            <Input
              id="budget-contingency"
              type="number"
              min="0"
              max="100"
              value={budgetValues.vfxContingencyPercent}
              onChange={(event) =>
                onBudgetValuesChange({
                  ...budgetValues,
                  vfxContingencyPercent: event.target.value,
                })
              }
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={isMutating}>
              Save budget
            </Button>
          </div>
        </form>
      ) : null}

      <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.18em] text-white/45">
        Shot estimates
      </h3>
      {shots.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No shots found"
            description="Create shots to attach VFX estimates to the sandbox."
          />
        </div>
      ) : (
        <div className="mt-4 divide-y divide-white/10 border-y border-white/15">
          {shots.map((shot) => {
            const values = estimateValues[shot.id] ?? {
              estimatedVfxCost:
                shot.estimatedVfxCost === null
                  ? ""
                  : String(shot.estimatedVfxCost),
            };
            return (
              <form
                key={shot.id}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-end sm:justify-between"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    onSaveEstimate(shot.id, toVfxEstimatePayload(values));
                  } catch {
                    // The API reports the validation error.
                  }
                }}
              >
                <div>
                  <p className="text-sm font-semibold">
                    Shot {shot.shotNumber}
                  </p>
                  <p className="mt-1 text-sm text-white/55">
                    {shot.description}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/45">
                    {shot.productionMethod.replace("_", " ")}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex items-end gap-3">
                    <div className="w-40 space-y-2">
                      <Label htmlFor={`estimate-${shot.id}`}>Estimate</Label>
                      <Input
                        id={`estimate-${shot.id}`}
                        type="number"
                        min="0"
                        value={values.estimatedVfxCost}
                        onChange={(event) =>
                          setEstimateValues((current) => ({
                            ...current,
                            [shot.id]: {
                              estimatedVfxCost: event.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="secondary"
                      disabled={isMutating}
                    >
                      Save
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-white/60">
                    {shot.estimatedVfxCost === null
                      ? "No estimate"
                      : formatCurrency(shot.estimatedVfxCost)}
                  </p>
                )}
              </form>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-white/15 bg-panel px-4 py-4">
      <dt className="text-xs uppercase tracking-[0.14em] text-white/45">
        {label}
      </dt>
      <dd className="mt-2 text-xl font-semibold tracking-[-0.02em]">{value}</dd>
    </div>
  );
}

function DepartmentBudgets({
  departments,
  canManage,
  isOpen,
  editingId,
  values,
  onOpen,
  onClose,
  onEdit,
  onValuesChange,
  onSubmit,
  onDelete,
  isMutating,
}: {
  departments: DepartmentDto[];
  canManage: boolean;
  isOpen: boolean;
  editingId: string | null;
  values: DepartmentFormValues;
  onOpen: () => void;
  onClose: () => void;
  onEdit: (department: DepartmentDto) => void;
  onValuesChange: (values: DepartmentFormValues) => void;
  onSubmit: () => void;
  onDelete: (id: string) => void;
  isMutating: boolean;
}) {
  return (
    <Panel>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">
          Departmental budgets
        </h2>
        {canManage ? (
          <Button onClick={isOpen ? onClose : onOpen}>
            {isOpen ? "Close" : "Add department"}
          </Button>
        ) : null}
      </div>

      {isOpen ? (
        <form
          className="mt-6 grid gap-5 md:grid-cols-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="department-name">Name</Label>
            <Input
              id="department-name"
              value={values.name}
              onChange={(event) =>
                onValuesChange({ ...values, name: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="department-code">Code</Label>
            <Input
              id="department-code"
              value={values.code}
              onChange={(event) =>
                onValuesChange({ ...values, code: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="department-allocated">Allocated amount</Label>
            <Input
              id="department-allocated"
              type="number"
              min="0"
              value={values.allocatedAmount}
              onChange={(event) =>
                onValuesChange({
                  ...values,
                  allocatedAmount: event.target.value,
                })
              }
            />
          </div>
          <div className="md:col-span-3">
            <Button type="submit" disabled={isMutating}>
              {editingId ? "Save department" : "Create department"}
            </Button>
          </div>
        </form>
      ) : null}

      {departments.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No departments"
            description="Add a department to allocate its budget."
          />
        </div>
      ) : (
        <div className="mt-6 divide-y divide-white/10 border-y border-white/15">
          {departments.map((department) => (
            <div
              key={department.id}
              className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-semibold">{department.name}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/45">
                  {department.code}
                </p>
              </div>
              <dl className="flex flex-wrap gap-6 text-sm">
                <div>
                  <dt className="text-white/45">Allocated</dt>
                  <dd className="mt-1 font-semibold">
                    {formatCurrency(department.allocatedAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-white/45">Spent</dt>
                  <dd className="mt-1 font-semibold">
                    {formatCurrency(department.spentAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-white/45">Remaining</dt>
                  <dd className="mt-1 font-semibold">
                    {formatCurrency(department.remainingAmount)}
                  </dd>
                </div>
              </dl>
              {canManage ? (
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => onEdit(department)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="quiet"
                    onClick={() => onDelete(department.id)}
                    disabled={isMutating}
                  >
                    Delete
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
