"use client";

import {
  TASK_STATUSES,
  type TaskCategoryDto,
  type TaskDto,
  type TaskStatus,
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
  formatDate,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";

const statusLabels: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

interface TaskFormValues {
  categoryId: string;
  title: string;
  description: string;
  status: TaskStatus;
  dueDate: string;
  assigneeCrewMemberIds: string[];
  steps: Array<{ label: string; completed: boolean }>;
}

export function TaskManagement({
  productionId,
  canManage,
  canReadCrewDirectory,
}: {
  productionId: string;
  canManage: boolean;
  canReadCrewDirectory: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TaskStatus | "">("");
  const [categoryId, setCategoryId] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["production-task-categories", productionId],
    queryFn: () => api.taskCategories.list(productionId, { pageSize: 100 }),
  });
  const tasksQuery = useQuery({
    queryKey: ["production-tasks", productionId, search, status, categoryId],
    queryFn: () =>
      api.tasks.list(productionId, {
        pageSize: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(status ? { status } : {}),
        ...(categoryId ? { categoryId } : {}),
      }),
  });
  const crewQuery = useQuery({
    queryKey: ["production-crew", productionId],
    queryFn: () => api.crew.list(productionId, { pageSize: 100 }),
    enabled: canManage && canReadCrewDirectory,
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["production-tasks", productionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["production-task-categories", productionId],
      }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (values: TaskFormValues) =>
      api.tasks.create(productionId, {
        categoryId: values.categoryId,
        title: values.title.trim(),
        description: values.description.trim() || null,
        status: values.status,
        dueDate: values.dueDate || null,
        assigneeCrewMemberIds: values.assigneeCrewMemberIds,
        steps: values.steps.map((step, position) => ({
          label: step.label.trim(),
          completed: step.completed,
          position,
        })),
      }),
    onSuccess: async () => {
      setIsCreateOpen(false);
      await invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: TaskFormValues }) =>
      api.tasks.update(productionId, id, {
        categoryId: values.categoryId,
        title: values.title.trim(),
        description: values.description.trim() || null,
        status: values.status,
        dueDate: values.dueDate || null,
        assigneeCrewMemberIds: values.assigneeCrewMemberIds,
        steps: values.steps.map((step, position) => ({
          label: step.label.trim(),
          completed: step.completed,
          position,
        })),
      }),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.tasks.remove(productionId, id),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });

  const categories = categoriesQuery.data?.items ?? [];
  const categoryById = new Map(
    categories.map((category) => [category.id, category] as const),
  );
  const tasks = tasksQuery.data?.items ?? [];

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Pre-production"
        title="Tasks"
        description="Turn the production plan into accountable, assignable work. Categories and steps stay ordered, and task visibility follows production assignment scope."
        action={
          canManage ? (
            <Button
              onClick={() => setIsCreateOpen((open) => !open)}
              variant={isCreateOpen ? "quiet" : "primary"}
            >
              {isCreateOpen ? "Close" : "Add task"}
            </Button>
          ) : null
        }
      />

      {isCreateOpen ? (
        <Panel>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">Add task</h2>
          <TaskForm
            categories={categories}
            crew={canReadCrewDirectory ? (crewQuery.data?.items ?? []) : []}
            isPending={createMutation.isPending}
            onSubmit={(values) => createMutation.mutate(values)}
          />
        </Panel>
      ) : null}

      <TaskCategoryManager
        productionId={productionId}
        categories={categories}
        canManage={canManage}
        isLoading={categoriesQuery.isPending}
        error={categoriesQuery.error}
        onRetry={() => void categoriesQuery.refetch()}
      />

      <div className="grid gap-3 border-y border-white/15 py-4 md:grid-cols-[minmax(220px,1fr)_200px_220px]">
        <Input
          aria-label="Search tasks"
          placeholder="Search task titles"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          aria-label="Filter tasks by status"
          value={status}
          onChange={(event) => setStatus(event.target.value as TaskStatus | "")}
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter tasks by category"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </div>

      {tasksQuery.isPending ? (
        <LoadingRows />
      ) : tasksQuery.isError ? (
        <ResourceError
          error={tasksQuery.error}
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No tasks found"
          description="Adjust the filters or add a production task."
        />
      ) : (
        <div className="divide-y divide-white/10 border-y border-white/15">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              category={categoryById.get(task.categoryId)}
              categories={categories}
              crew={canReadCrewDirectory ? (crewQuery.data?.items ?? []) : []}
              canManage={canManage}
              isEditing={editingId === task.id}
              isMutating={updateMutation.isPending || deleteMutation.isPending}
              onEdit={() =>
                setEditingId((current) =>
                  current === task.id ? null : task.id,
                )
              }
              onSave={(values) =>
                updateMutation.mutate({ id: task.id, values })
              }
              onDelete={() => {
                if (window.confirm(`Delete “${task.title}”?`)) {
                  deleteMutation.mutate(task.id);
                }
              }}
            />
          ))}
        </div>
      )}
      <FieldError
        message={getApiErrorMessage(
          createMutation.error ?? updateMutation.error ?? deleteMutation.error,
        )}
      />
    </div>
  );
}

function TaskRow({
  task,
  category,
  categories,
  crew,
  canManage,
  isEditing,
  isMutating,
  onEdit,
  onSave,
  onDelete,
}: {
  task: TaskDto;
  category: TaskCategoryDto | undefined;
  categories: TaskCategoryDto[];
  crew: Array<{ id: string; name: string }>;
  canManage: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onEdit: () => void;
  onSave: (values: TaskFormValues) => void;
  onDelete: () => void;
}) {
  return (
    <article className="py-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_150px_140px_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-white/20 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
              {category?.name ?? "Uncategorised"}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
              {statusLabels[task.status]}
            </span>
          </div>
          <h2 className="mt-3 text-lg font-semibold tracking-[-0.02em]">
            {task.title}
          </h2>
          {task.description ? (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/50">
              {task.description}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/40">
            {task.assignees.length > 0 ? (
              <span>
                Assigned to {task.assignees.map((item) => item.name).join(", ")}
              </span>
            ) : (
              <span>Unassigned</span>
            )}
            <span>{task.steps.length} steps</span>
          </div>
        </div>
        <p className="text-sm text-white/55">
          <span className="mr-2 text-xs uppercase tracking-[0.12em] text-white/30">
            Due
          </span>
          {formatDate(task.dueDate)}
        </p>
        <p className="text-xs text-white/40">
          <span className="mr-2 uppercase tracking-[0.12em] text-white/30">
            Progress
          </span>
          <span className="tabular-nums">
            {task.steps.filter((step) => step.completed).length}/
            {task.steps.length}
          </span>
        </p>
        {canManage ? (
          <div className="flex gap-2 lg:justify-end">
            <Button variant="secondary" onClick={onEdit}>
              {isEditing ? "Close" : "Edit"}
            </Button>
            <Button variant="quiet" disabled={isMutating} onClick={onDelete}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>
      {isEditing ? (
        <div className="mt-6 border-l border-white/30 pl-5">
          <TaskForm
            key={task.id}
            categories={categories}
            crew={crew}
            initialValues={{
              categoryId: task.categoryId,
              title: task.title,
              description: task.description ?? "",
              status: task.status,
              dueDate: task.dueDate ?? "",
              assigneeCrewMemberIds: task.assignees.map(
                (assignee) => assignee.crewMemberId,
              ),
              steps: task.steps.map((step) => ({
                label: step.label,
                completed: step.completed,
              })),
            }}
            isPending={isMutating}
            submitLabel="Save changes"
            onSubmit={onSave}
          />
        </div>
      ) : null}
    </article>
  );
}

function TaskForm({
  categories,
  crew,
  initialValues,
  isPending,
  submitLabel = "Add task",
  onSubmit,
}: {
  categories: TaskCategoryDto[];
  crew: Array<{ id: string; name: string }>;
  initialValues?: TaskFormValues;
  isPending: boolean;
  submitLabel?: string;
  onSubmit: (values: TaskFormValues) => void;
}) {
  const [values, setValues] = useState<TaskFormValues>(
    initialValues ?? {
      categoryId: categories[0]?.id ?? "",
      title: "",
      description: "",
      status: "TODO",
      dueDate: "",
      assigneeCrewMemberIds: [],
      steps: [],
    },
  );
  const [error, setError] = useState<string>();

  // The category list can resolve after the form mounts. Fall back to the
  // first category at render time so the select and the submitted payload
  // always agree, instead of failing validation with a stale empty value.
  const categoryId = values.categoryId || (categories[0]?.id ?? "");

  function setValue<Key extends keyof TaskFormValues>(
    key: Key,
    value: TaskFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="mt-6 grid gap-5 md:grid-cols-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!categoryId || values.title.trim().length < 2) {
          setError("Choose a category and enter a task title.");
          return;
        }
        if (
          values.steps.some((step) => step.label.trim().length === 0) &&
          values.steps.length > 0
        ) {
          setError("Every task step needs a label.");
          return;
        }
        setError(undefined);
        onSubmit({ ...values, categoryId });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="task-category">Category</Label>
        <Select
          id="task-category"
          value={categoryId}
          onChange={(event) => setValue("categoryId", event.target.value)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="task-status">Status</Label>
        <Select
          id="task-status"
          value={values.status}
          onChange={(event) =>
            setValue("status", event.target.value as TaskStatus)
          }
        >
          {TASK_STATUSES.map((item) => (
            <option key={item} value={item}>
              {statusLabels[item]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          value={values.title}
          onChange={(event) => setValue("title", event.target.value)}
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="task-description">Description</Label>
        <Textarea
          id="task-description"
          value={values.description}
          onChange={(event) => setValue("description", event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="task-due-date">Due date</Label>
        <Input
          id="task-due-date"
          type="date"
          value={values.dueDate}
          onChange={(event) => setValue("dueDate", event.target.value)}
        />
      </div>
      {crew.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">
            Assignees
          </legend>
          <div className="grid max-h-36 gap-2 overflow-y-auto border border-white/15 p-3 sm:grid-cols-2">
            {crew.map((member) => (
              <label
                key={member.id}
                className="flex min-h-11 items-center gap-3 text-sm text-white/70"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-white"
                  checked={values.assigneeCrewMemberIds.includes(member.id)}
                  onChange={(event) =>
                    setValue(
                      "assigneeCrewMemberIds",
                      event.target.checked
                        ? [...values.assigneeCrewMemberIds, member.id]
                        : values.assigneeCrewMemberIds.filter(
                            (id) => id !== member.id,
                          ),
                    )
                  }
                />
                {member.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <fieldset className="space-y-3 md:col-span-2">
        <div className="flex items-center justify-between">
          <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-white/65">
            Steps
          </legend>
          <Button
            variant="quiet"
            onClick={() =>
              setValue("steps", [
                ...values.steps,
                { label: "", completed: false },
              ])
            }
          >
            Add step
          </Button>
        </div>
        {values.steps.length === 0 ? (
          <p className="border border-dashed border-white/20 px-3 py-4 text-sm text-white/40">
            No steps have been added.
          </p>
        ) : (
          values.steps.map((step, index) => (
            <div
              key={`${index}-${step.label}`}
              className="grid gap-3 border border-white/15 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
            >
              <label className="flex min-h-11 items-center gap-2 text-xs text-white/55">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-white"
                  checked={step.completed}
                  onChange={(event) =>
                    setValue(
                      "steps",
                      values.steps.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, completed: event.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                Done
              </label>
              <Input
                aria-label={`Step ${index + 1}`}
                value={step.label}
                onChange={(event) =>
                  setValue(
                    "steps",
                    values.steps.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, label: event.target.value }
                        : item,
                    ),
                  )
                }
              />
              <Button
                variant="quiet"
                onClick={() =>
                  setValue(
                    "steps",
                    values.steps.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))
        )}
      </fieldset>
      <FieldError message={error} />
      <div>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TaskCategoryManager({
  productionId,
  categories,
  canManage,
  isLoading,
  error,
  onRetry,
}: {
  productionId: string;
  categories: TaskCategoryDto[];
  canManage: boolean;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [editingId, setEditingId] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["production-task-categories", productionId],
    });

  const createMutation = useMutation({
    mutationFn: () =>
      api.taskCategories.create(productionId, {
        name: name.trim(),
        sortOrder: Number(sortOrder),
      }),
    onSuccess: async () => {
      setName("");
      setSortOrder("0");
      setIsOpen(false);
      await invalidate();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, nextName }: { id: string; nextName: string }) =>
      api.taskCategories.update(productionId, id, { name: nextName }),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.taskCategories.remove(productionId, id),
    onSuccess: invalidate,
  });

  return (
    <section aria-labelledby="categories-heading" className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-white/15 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
            Workstreams
          </p>
          <h2
            id="categories-heading"
            className="mt-2 text-xl font-semibold tracking-[-0.02em]"
          >
            Task categories
          </h2>
        </div>
        {canManage ? (
          <Button
            variant="secondary"
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? "Close" : "Add category"}
          </Button>
        ) : null}
      </div>
      {isOpen ? (
        <form
          className="grid gap-3 border border-white/15 p-4 sm:grid-cols-[minmax(0,1fr)_130px_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim().length < 2) return;
            createMutation.mutate();
          }}
        >
          <Input
            aria-label="New task category"
            placeholder="Category name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            aria-label="Category sort order"
            type="number"
            min="0"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
          />
          <Button type="submit" disabled={createMutation.isPending}>
            Add
          </Button>
        </form>
      ) : null}
      {isLoading ? (
        <LoadingRows count={2} />
      ) : error ? (
        <ResourceError error={error} onRetry={onRetry} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {categories.map((category) =>
            editingId === category.id ? (
              <CategoryEditor
                key={category.id}
                category={category}
                isPending={updateMutation.isPending}
                onCancel={() => setEditingId(null)}
                onSave={(nextName) =>
                  updateMutation.mutate({ id: category.id, nextName })
                }
              />
            ) : (
              <div
                key={category.id}
                className="flex min-h-11 items-center border border-white/20 bg-panel"
              >
                <span className="px-3 text-sm font-semibold">
                  {category.name}
                </span>
                <span className="border-l border-white/15 px-3 text-xs tabular-nums text-white/40">
                  {category.sortOrder}
                </span>
                {canManage ? (
                  <button
                    type="button"
                    onClick={() => setEditingId(category.id)}
                    className="min-h-11 border-l border-white/15 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/55 hover:text-white"
                  >
                    Edit
                  </button>
                ) : null}
                {canManage ? (
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(category.id)}
                    className="min-h-11 border-l border-white/15 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/55 hover:text-white"
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            ),
          )}
        </div>
      )}
      <FieldError
        message={getApiErrorMessage(
          createMutation.error ?? updateMutation.error ?? deleteMutation.error,
        )}
      />
    </section>
  );
}

function CategoryEditor({
  category,
  isPending,
  onCancel,
  onSave,
}: {
  category: TaskCategoryDto;
  isPending: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(category.name);
  return (
    <form
      className="flex min-h-11 border border-white/35 bg-panel"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim().length >= 2) onSave(name.trim());
      }}
    >
      <Input
        aria-label={`Rename ${category.name}`}
        className="min-w-44 border-0"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" disabled={isPending}>
        Save
      </Button>
      <Button variant="quiet" onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
