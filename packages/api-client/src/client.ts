import type {
  CallSheetListQuery,
  CastingActorListQuery,
  ChannelListQuery,
  CrewMemberListQuery,
  EditEntryListQuery,
  ExpenseClaimListQuery,
  MessageListQuery,
  MoodboardListQuery,
  NotificationListQuery,
  SceneListQuery,
  ShotListQuery,
  TakeListQuery,
  TaskCategoryListQuery,
  TaskListQuery,
  UnitAlertListQuery,
} from "@sampada/types";
import type { components } from "./generated/openapi";

export type ApiSchemas = components["schemas"];

export interface SampadaClientOptions {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  onRequestError?: (error: unknown) => void;
}

export interface PaginationOptions {
  page?: number;
  pageSize?: number;
  [key: string]: string | number | undefined;
}

/** A file accepted by the upload endpoints (a browser file or a mobile URI). */
export type ApiFile =
  | Blob
  | {
      uri: string;
      name?: string;
      type?: string;
    };

export type CastingPhotoFile = ApiFile;

/** Builds the multipart body of the file upload endpoints. */
function createFileFormData(file: ApiFile, fallbackName: string): FormData {
  const formData = new FormData();
  const resolvedFileName =
    (file && typeof file === "object" && "name" in file
      ? file.name
      : undefined) ?? fallbackName;
  formData.append("file", file as Blob, resolvedFileName);
  return formData;
}

export interface DeleteResult {
  id: string;
}

export class SampadaApiError extends Error {
  readonly code: ApiSchemas["ApiError"]["code"];
  readonly status: number;
  readonly details: unknown;

  constructor(options: {
    code: ApiSchemas["ApiError"]["code"];
    message: string;
    status: number;
    details?: unknown;
  }) {
    super(options.message);
    this.name = "SampadaApiError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: object;
  authenticated?: boolean;
  timeoutMs?: number;
};

type ErrorEnvelope = {
  success: false;
  error: {
    code: ApiSchemas["ApiError"]["code"];
    message: string;
    details?: unknown;
  };
};

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<ErrorEnvelope>;
  return (
    candidate.success === false &&
    typeof candidate.error === "object" &&
    candidate.error !== null &&
    typeof candidate.error.code === "string" &&
    typeof candidate.error.message === "string"
  );
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: RequestOptions["query"],
): string {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path.replace(/^\//, "");
  const url = new URL(normalizedPath, normalizedBase);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}

export function createSampadaClient(options: SampadaClientOptions) {
  const fetchImplementation = options.fetch ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 15_000;

  async function request<T>(
    path: string,
    requestOptions: RequestOptions = {},
  ): Promise<T> {
    const controller = new AbortController();
    const requestTimeoutMs = requestOptions.timeoutMs ?? timeoutMs;
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    const headers = new Headers({ Accept: "application/json" });

    if (requestOptions.authenticated !== false) {
      const accessToken = await options.getAccessToken();
      if (!accessToken) {
        clearTimeout(timeout);
        throw new SampadaApiError({
          code: "UNAUTHENTICATED",
          message: "A valid access token is required.",
          status: 401,
        });
      }
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    if (
      requestOptions.body !== undefined &&
      !(requestOptions.body instanceof FormData)
    ) {
      headers.set("Content-Type", "application/json");
    }

    try {
      const requestInit: RequestInit = {
        method: requestOptions.method ?? "GET",
        headers,
        signal: controller.signal,
      };

      if (requestOptions.body !== undefined) {
        requestInit.body =
          requestOptions.body instanceof FormData
            ? requestOptions.body
            : JSON.stringify(requestOptions.body);
      }

      const response = await fetchImplementation(
        buildUrl(options.baseUrl, path, requestOptions.query),
        requestInit,
      );

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        if (isErrorEnvelope(payload)) {
          throw new SampadaApiError({
            code: payload.error.code,
            message: payload.error.message,
            status: response.status,
            details: payload.error.details,
          });
        }

        throw new SampadaApiError({
          code: "INTERNAL_ERROR",
          message: "The server could not complete the request.",
          status: response.status,
        });
      }

      if (
        !payload ||
        typeof payload !== "object" ||
        !("success" in payload) ||
        payload.success !== true ||
        !("data" in payload)
      ) {
        throw new SampadaApiError({
          code: "INTERNAL_ERROR",
          message: "The server returned an invalid response.",
          status: response.status,
        });
      }

      return payload.data as T;
    } catch (error) {
      if (error instanceof SampadaApiError) {
        throw error;
      }

      const isAbortError =
        error instanceof Error && error.name === "AbortError";

      if (isAbortError) {
        throw new SampadaApiError({
          code: "INTERNAL_ERROR",
          message: "The request timed out.",
          status: 408,
        });
      }

      options.onRequestError?.(error);
      throw new SampadaApiError({
        code: "INTERNAL_ERROR",
        message: "The API could not be reached.",
        status: 0,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Requests a plain-text resource, such as a cut list summary. The response
   * body is returned verbatim; errors still use the standard JSON envelope.
   */
  async function requestText(
    path: string,
    requestOptions: RequestOptions = {},
  ): Promise<string> {
    const controller = new AbortController();
    const requestTimeoutMs = requestOptions.timeoutMs ?? timeoutMs;
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    const headers = new Headers({ Accept: "text/plain, text/csv" });

    if (requestOptions.authenticated !== false) {
      const accessToken = await options.getAccessToken();
      if (!accessToken) {
        clearTimeout(timeout);
        throw new SampadaApiError({
          code: "UNAUTHENTICATED",
          message: "A valid access token is required.",
          status: 401,
        });
      }
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    try {
      const response = await fetchImplementation(
        buildUrl(options.baseUrl, path, requestOptions.query),
        {
          method: requestOptions.method ?? "GET",
          headers,
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        if (isErrorEnvelope(payload)) {
          throw new SampadaApiError({
            code: payload.error.code,
            message: payload.error.message,
            status: response.status,
            details: payload.error.details,
          });
        }
        throw new SampadaApiError({
          code: "INTERNAL_ERROR",
          message: "The server could not complete the request.",
          status: response.status,
        });
      }

      return await response.text();
    } catch (error) {
      if (error instanceof SampadaApiError) {
        throw error;
      }

      const isAbortError =
        error instanceof Error && error.name === "AbortError";

      if (isAbortError) {
        throw new SampadaApiError({
          code: "INTERNAL_ERROR",
          message: "The request timed out.",
          status: 408,
        });
      }

      options.onRequestError?.(error);
      throw new SampadaApiError({
        code: "INTERNAL_ERROR",
        message: "The API could not be reached.",
        status: 0,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    health: () =>
      request<ApiSchemas["HealthSuccess"]["data"]>("/health", {
        authenticated: false,
      }),

    me: {
      get: () => request<ApiSchemas["MeSuccess"]["data"]>("/me"),
    },

    productions: {
      list: (pagination: PaginationOptions = {}) =>
        request<ApiSchemas["ProductionListSuccess"]["data"]>("/productions", {
          query: pagination,
        }),
      create: (input: ApiSchemas["ProductionCreate"]) =>
        request<ApiSchemas["ProductionSuccess"]["data"]>("/productions", {
          method: "POST",
          body: input,
        }),
      get: (productionId: string) =>
        request<ApiSchemas["ProductionSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}`,
        ),
      update: (productionId: string, input: ApiSchemas["ProductionUpdate"]) =>
        request<ApiSchemas["ProductionSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}`,
          {
            method: "PATCH",
            body: input,
          },
        ),
      remove: (productionId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}`,
          { method: "DELETE" },
        ),
    },

    members: {
      list: (productionId: string, pagination: PaginationOptions = {}) =>
        request<ApiSchemas["MemberListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/members`,
          { query: pagination },
        ),
      updateRole: (
        productionId: string,
        memberId: string,
        input: ApiSchemas["MemberRoleUpdate"],
      ) =>
        request<ApiSchemas["MemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/members/${encodeURIComponent(memberId)}`,
          {
            method: "PATCH",
            body: input,
          },
        ),
      remove: (productionId: string, memberId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/members/${encodeURIComponent(memberId)}`,
          { method: "DELETE" },
        ),
    },

    invitations: {
      create: (productionId: string, input: ApiSchemas["InvitationCreate"]) =>
        request<ApiSchemas["InvitationCreatedSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/invitations`,
          {
            method: "POST",
            body: input,
          },
        ),
      accept: (input: ApiSchemas["AcceptInvitation"]) =>
        request<ApiSchemas["AcceptInvitationSuccess"]["data"]>(
          "/invitations/accept",
          {
            method: "POST",
            body: input,
          },
        ),
    },

    crew: {
      list: (productionId: string, query: CrewMemberListQuery = {}) =>
        request<ApiSchemas["CrewMemberListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["CrewMemberCreate"]) =>
        request<ApiSchemas["CrewMemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew`,
          { method: "POST", body: input },
        ),
      me: (productionId: string) =>
        request<ApiSchemas["CrewMemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew/me`,
        ),
      get: (productionId: string, crewMemberId: string) =>
        request<ApiSchemas["CrewMemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew/${encodeURIComponent(crewMemberId)}`,
        ),
      update: (
        productionId: string,
        crewMemberId: string,
        input: ApiSchemas["CrewMemberUpdate"],
      ) =>
        request<ApiSchemas["CrewMemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew/${encodeURIComponent(crewMemberId)}`,
          { method: "PATCH", body: input },
        ),
      updateAvailability: (
        productionId: string,
        crewMemberId: string,
        input: ApiSchemas["CrewAvailabilityUpdate"],
      ) =>
        request<ApiSchemas["CrewMemberSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/crew/${encodeURIComponent(crewMemberId)}/availability`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, crewMemberId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/crew/${encodeURIComponent(crewMemberId)}`,
          { method: "DELETE" },
        ),
    },

    taskCategories: {
      list: (productionId: string, query: TaskCategoryListQuery = {}) =>
        request<ApiSchemas["TaskCategoryListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/task-categories`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["TaskCategoryCreate"]) =>
        request<ApiSchemas["TaskCategorySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/task-categories`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, taskCategoryId: string) =>
        request<ApiSchemas["TaskCategorySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/task-categories/${encodeURIComponent(taskCategoryId)}`,
        ),
      update: (
        productionId: string,
        taskCategoryId: string,
        input: ApiSchemas["TaskCategoryUpdate"],
      ) =>
        request<ApiSchemas["TaskCategorySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/task-categories/${encodeURIComponent(taskCategoryId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, taskCategoryId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/task-categories/${encodeURIComponent(taskCategoryId)}`,
          { method: "DELETE" },
        ),
    },

    tasks: {
      list: (productionId: string, query: TaskListQuery = {}) =>
        request<ApiSchemas["TaskListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/tasks`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["TaskCreate"]) =>
        request<ApiSchemas["TaskSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/tasks`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, taskId: string) =>
        request<ApiSchemas["TaskSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/tasks/${encodeURIComponent(taskId)}`,
        ),
      update: (
        productionId: string,
        taskId: string,
        input: ApiSchemas["TaskUpdate"],
      ) =>
        request<ApiSchemas["TaskSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/tasks/${encodeURIComponent(taskId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, taskId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/tasks/${encodeURIComponent(taskId)}`,
          { method: "DELETE" },
        ),
    },

    casting: {
      list: (productionId: string, query: CastingActorListQuery = {}) =>
        request<ApiSchemas["CastingActorListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/casting`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["CastingActorCreate"]) =>
        request<ApiSchemas["CastingActorSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/casting`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, castingActorId: string) =>
        request<ApiSchemas["CastingActorSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/casting/${encodeURIComponent(castingActorId)}`,
        ),
      update: (
        productionId: string,
        castingActorId: string,
        input: ApiSchemas["CastingActorUpdate"],
      ) =>
        request<ApiSchemas["CastingActorSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/casting/${encodeURIComponent(castingActorId)}`,
          { method: "PATCH", body: input },
        ),
      uploadPhoto: async (
        productionId: string,
        castingActorId: string,
        file: CastingPhotoFile,
        fileName?: string,
      ) => {
        const resolvedFileName =
          fileName ??
          ("name" in file ? file.name : undefined) ??
          "casting-photo";
        const formData = new FormData();
        formData.append("file", file as Blob, resolvedFileName);

        return request<ApiSchemas["CastingActorSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/casting/${encodeURIComponent(castingActorId)}/photo`,
          { method: "POST", body: formData },
        );
      },
      remove: (productionId: string, castingActorId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/casting/${encodeURIComponent(castingActorId)}`,
          { method: "DELETE" },
        ),
    },

    scenes: {
      list: (productionId: string, query: SceneListQuery = {}) =>
        request<ApiSchemas["SceneListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/scenes`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["SceneCreate"]) =>
        request<ApiSchemas["SceneSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/scenes`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, sceneId: string) =>
        request<ApiSchemas["SceneSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/scenes/${encodeURIComponent(sceneId)}`,
        ),
      update: (
        productionId: string,
        sceneId: string,
        input: ApiSchemas["SceneUpdate"],
      ) =>
        request<ApiSchemas["SceneSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/scenes/${encodeURIComponent(sceneId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, sceneId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/scenes/${encodeURIComponent(sceneId)}`,
          { method: "DELETE" },
        ),
    },

    shots: {
      list: (productionId: string, query: ShotListQuery = {}) =>
        request<ApiSchemas["ShotListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["ShotCreate"]) =>
        request<ApiSchemas["ShotSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, shotId: string) =>
        request<ApiSchemas["ShotSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots/${encodeURIComponent(shotId)}`,
        ),
      update: (
        productionId: string,
        shotId: string,
        input: ApiSchemas["ShotUpdate"],
      ) =>
        request<ApiSchemas["ShotSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots/${encodeURIComponent(shotId)}`,
          { method: "PATCH", body: input },
        ),
      approve: (
        productionId: string,
        shotId: string,
        input: ApiSchemas["ShotApproval"],
      ) =>
        request<ApiSchemas["ShotSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots/${encodeURIComponent(shotId)}/approve`,
          { method: "POST", body: input },
        ),
      remove: (productionId: string, shotId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/shots/${encodeURIComponent(shotId)}`,
          { method: "DELETE" },
        ),
    },

    takes: {
      list: (productionId: string, query: TakeListQuery = {}) =>
        request<ApiSchemas["TakeListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/takes`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["TakeCreate"]) =>
        request<ApiSchemas["TakeSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/takes`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, takeId: string) =>
        request<ApiSchemas["TakeSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/takes/${encodeURIComponent(takeId)}`,
        ),
      update: (
        productionId: string,
        takeId: string,
        input: ApiSchemas["TakeUpdate"],
      ) =>
        request<ApiSchemas["TakeSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/takes/${encodeURIComponent(takeId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, takeId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/takes/${encodeURIComponent(takeId)}`,
          { method: "DELETE" },
        ),
    },

    editEntries: {
      list: (productionId: string, query: EditEntryListQuery = {}) =>
        request<ApiSchemas["EditEntryListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/edit-entries`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["EditEntryCreate"]) =>
        request<ApiSchemas["EditEntrySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/edit-entries`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, entryId: string) =>
        request<ApiSchemas["EditEntrySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/edit-entries/${encodeURIComponent(entryId)}`,
        ),
      update: (
        productionId: string,
        entryId: string,
        input: ApiSchemas["EditEntryUpdate"],
      ) =>
        request<ApiSchemas["EditEntrySuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/edit-entries/${encodeURIComponent(entryId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, entryId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/edit-entries/${encodeURIComponent(entryId)}`,
          { method: "DELETE" },
        ),
      summaryCsv: (productionId: string) =>
        requestText(
          `/productions/${encodeURIComponent(productionId)}/edit-entries/summary.csv`,
        ),
      summaryEdl: (productionId: string) =>
        requestText(
          `/productions/${encodeURIComponent(productionId)}/edit-entries/summary.edl`,
        ),
    },

    budget: {
      get: (productionId: string) =>
        request<ApiSchemas["BudgetOverviewSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/budget`,
        ),
      update: (productionId: string, input: ApiSchemas["BudgetUpdate"]) =>
        request<ApiSchemas["BudgetOverviewSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/budget`,
          { method: "PATCH", body: input },
        ),
      setShotVfxEstimate: (
        productionId: string,
        shotId: string,
        input: ApiSchemas["ShotVfxEstimate"],
      ) =>
        request<ApiSchemas["ShotSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/shots/${encodeURIComponent(shotId)}/vfx-estimate`,
          { method: "PATCH", body: input },
        ),
    },

    departments: {
      list: (productionId: string) =>
        request<ApiSchemas["DepartmentListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/departments`,
        ),
      create: (productionId: string, input: ApiSchemas["DepartmentCreate"]) =>
        request<ApiSchemas["DepartmentSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/departments`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, departmentId: string) =>
        request<ApiSchemas["DepartmentSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/departments/${encodeURIComponent(departmentId)}`,
        ),
      update: (
        productionId: string,
        departmentId: string,
        input: ApiSchemas["DepartmentUpdate"],
      ) =>
        request<ApiSchemas["DepartmentSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/departments/${encodeURIComponent(departmentId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, departmentId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/departments/${encodeURIComponent(departmentId)}`,
          { method: "DELETE" },
        ),
    },

    expenses: {
      list: (productionId: string, query: ExpenseClaimListQuery = {}) =>
        request<ApiSchemas["ExpenseClaimListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["ExpenseClaimCreate"]) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, expenseId: string) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}`,
        ),
      update: (
        productionId: string,
        expenseId: string,
        input: ApiSchemas["ExpenseClaimUpdate"],
      ) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, expenseId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}`,
          { method: "DELETE" },
        ),
      uploadReceipt: (
        productionId: string,
        expenseId: string,
        file: ApiFile,
        fileName?: string,
      ) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}/receipt`,
          {
            method: "POST",
            body: createFileFormData(file, fileName ?? "expense-receipt"),
          },
        ),
      approve: (
        productionId: string,
        expenseId: string,
        input: ApiSchemas["ExpenseClaimReview"] = {},
      ) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}/approve`,
          { method: "POST", body: input },
        ),
      reject: (
        productionId: string,
        expenseId: string,
        input: ApiSchemas["ExpenseClaimReview"] = {},
      ) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}/reject`,
          { method: "POST", body: input },
        ),
      reimburse: (
        productionId: string,
        expenseId: string,
        input: ApiSchemas["ExpenseClaimReimbursement"],
      ) =>
        request<ApiSchemas["ExpenseClaimSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/expenses/${encodeURIComponent(expenseId)}/reimburse`,
          { method: "POST", body: input },
        ),
    },

    moodboards: {
      list: (productionId: string, query: MoodboardListQuery = {}) =>
        request<ApiSchemas["MoodboardListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["MoodboardCreate"]) =>
        request<ApiSchemas["MoodboardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, moodboardId: string) =>
        request<ApiSchemas["MoodboardDetailSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}`,
        ),
      update: (
        productionId: string,
        moodboardId: string,
        input: ApiSchemas["MoodboardUpdate"],
      ) =>
        request<ApiSchemas["MoodboardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, moodboardId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}`,
          { method: "DELETE" },
        ),
      listCards: (productionId: string, moodboardId: string) =>
        request<ApiSchemas["MoodboardCardListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards`,
        ),
      createCard: (
        productionId: string,
        moodboardId: string,
        input: ApiSchemas["MoodboardCardCreate"],
      ) =>
        request<ApiSchemas["MoodboardCardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards`,
          { method: "POST", body: input },
        ),
      updateCard: (
        productionId: string,
        moodboardId: string,
        cardId: string,
        input: ApiSchemas["MoodboardCardUpdate"],
      ) =>
        request<ApiSchemas["MoodboardCardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards/${encodeURIComponent(cardId)}`,
          { method: "PATCH", body: input },
        ),
      moveCard: (
        productionId: string,
        moodboardId: string,
        cardId: string,
        input: ApiSchemas["MoodboardCardMove"],
      ) =>
        request<ApiSchemas["MoodboardCardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards/${encodeURIComponent(cardId)}/move`,
          { method: "POST", body: input },
        ),
      removeCard: (productionId: string, moodboardId: string, cardId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards/${encodeURIComponent(cardId)}`,
          { method: "DELETE" },
        ),
      uploadCardImage: (
        productionId: string,
        moodboardId: string,
        cardId: string,
        file: ApiFile,
        fileName?: string,
      ) =>
        request<ApiSchemas["MoodboardCardSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/moodboards/${encodeURIComponent(moodboardId)}/cards/${encodeURIComponent(cardId)}/image`,
          {
            method: "POST",
            body: createFileFormData(file, fileName ?? "moodboard-image"),
          },
        ),
    },

    channels: {
      list: (productionId: string, query: ChannelListQuery = {}) =>
        request<ApiSchemas["ChannelListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["ChannelCreate"]) =>
        request<ApiSchemas["ChannelSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, channelId: string) =>
        request<ApiSchemas["ChannelSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}`,
        ),
      update: (
        productionId: string,
        channelId: string,
        input: ApiSchemas["ChannelUpdate"],
      ) =>
        request<ApiSchemas["ChannelSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}`,
          { method: "PATCH", body: input },
        ),
      remove: (productionId: string, channelId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}`,
          { method: "DELETE" },
        ),
      listMessages: (
        productionId: string,
        channelId: string,
        query: MessageListQuery = {},
      ) =>
        request<ApiSchemas["MessageListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages`,
          { query },
        ),
      createMessage: (
        productionId: string,
        channelId: string,
        input: ApiSchemas["MessageCreate"],
      ) =>
        request<ApiSchemas["MessageSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages`,
          { method: "POST", body: input },
        ),
      getMessage: (
        productionId: string,
        channelId: string,
        messageId: string,
      ) =>
        request<ApiSchemas["MessageSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
        ),
      updateMessage: (
        productionId: string,
        channelId: string,
        messageId: string,
        input: ApiSchemas["MessageUpdate"],
      ) =>
        request<ApiSchemas["MessageSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
          { method: "PATCH", body: input },
        ),
      removeMessage: (
        productionId: string,
        channelId: string,
        messageId: string,
      ) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
          { method: "DELETE" },
        ),
      listReplies: (
        productionId: string,
        channelId: string,
        messageId: string,
      ) =>
        request<ApiSchemas["MessageReplyListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}/replies`,
        ),
      reply: (
        productionId: string,
        channelId: string,
        messageId: string,
        input: ApiSchemas["MessageCreate"],
      ) =>
        request<ApiSchemas["MessageSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}/replies`,
          { method: "POST", body: input },
        ),
    },

    notifications: {
      list: (productionId: string, query: NotificationListQuery = {}) =>
        request<ApiSchemas["NotificationListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notifications`,
          { query },
        ),
      unreadCount: (productionId: string) =>
        request<ApiSchemas["NotificationUnreadCountSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notifications/unread-count`,
        ),
      get: (productionId: string, notificationId: string) =>
        request<ApiSchemas["NotificationSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notifications/${encodeURIComponent(notificationId)}`,
        ),
      markRead: (productionId: string, notificationId: string) =>
        request<ApiSchemas["NotificationSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notifications/${encodeURIComponent(notificationId)}`,
          { method: "PATCH" },
        ),
      markAllRead: (productionId: string) =>
        request<ApiSchemas["NotificationReadAllSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notifications/read-all`,
          { method: "POST" },
        ),
      getPreferences: (productionId: string) =>
        request<ApiSchemas["NotificationPreferenceSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notification-preferences`,
        ),
      updatePreferences: (
        productionId: string,
        input: ApiSchemas["NotificationPreferenceUpdate"],
      ) =>
        request<ApiSchemas["NotificationPreferenceSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/notification-preferences`,
          { method: "PATCH", body: input },
        ),
      listUnitAlerts: (productionId: string, query: UnitAlertListQuery = {}) =>
        request<ApiSchemas["UnitAlertListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/unit-alerts`,
          { query },
        ),
      createUnitAlert: (
        productionId: string,
        input: ApiSchemas["UnitAlertCreate"],
      ) =>
        request<ApiSchemas["UnitAlertSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/unit-alerts`,
          { method: "POST", body: input },
        ),
    },

    pushTokens: {
      list: () =>
        request<ApiSchemas["PushTokenListSuccess"]["data"]>(
          "/notifications/push-tokens",
        ),
      register: (input: ApiSchemas["PushTokenCreate"]) =>
        request<ApiSchemas["PushTokenSuccess"]["data"]>(
          "/notifications/push-tokens",
          { method: "POST", body: input },
        ),
      remove: (pushTokenId: string) =>
        request<DeleteResult>(
          `/notifications/push-tokens/${encodeURIComponent(pushTokenId)}`,
          { method: "DELETE" },
        ),
    },

    callSheets: {
      list: (productionId: string, query: CallSheetListQuery = {}) =>
        request<ApiSchemas["CallSheetListSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets`,
          { query },
        ),
      create: (productionId: string, input: ApiSchemas["CallSheetCreate"]) =>
        request<ApiSchemas["CallSheetSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets`,
          { method: "POST", body: input },
        ),
      get: (productionId: string, callSheetId: string) =>
        request<ApiSchemas["CallSheetSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets/${encodeURIComponent(callSheetId)}`,
        ),
      update: (
        productionId: string,
        callSheetId: string,
        input: ApiSchemas["CallSheetUpdate"],
      ) =>
        request<ApiSchemas["CallSheetSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets/${encodeURIComponent(callSheetId)}`,
          { method: "PATCH", body: input },
        ),
      duplicate: (
        productionId: string,
        callSheetId: string,
        input: ApiSchemas["CallSheetDuplicate"] = {},
      ) =>
        request<ApiSchemas["CallSheetSuccess"]["data"]>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets/${encodeURIComponent(callSheetId)}/duplicate`,
          { method: "POST", body: input },
        ),
      remove: (productionId: string, callSheetId: string) =>
        request<DeleteResult>(
          `/productions/${encodeURIComponent(productionId)}/call-sheets/${encodeURIComponent(callSheetId)}`,
          { method: "DELETE" },
        ),
    },
  };
}

export type SampadaClient = ReturnType<typeof createSampadaClient>;
