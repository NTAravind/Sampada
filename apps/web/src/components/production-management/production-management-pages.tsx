"use client";

import { roleHasCapability, type ProductionRole } from "@sampada/types";
import { useQuery } from "@tanstack/react-query";
import { getWebApiClient } from "@/lib/api-client";
import { CallSheetManagement } from "@/components/production-management/call-sheet-management";
import { CastingManagement } from "@/components/production-management/casting-management";
import { ChannelManagement } from "@/components/production-management/channel-management";
import { CrewManagement } from "@/components/production-management/crew-management";
import { EditManagement } from "@/components/production-management/edit-management";
import { ExpenseManagement } from "@/components/production-management/expense-management";
import { FinanceManagement } from "@/components/production-management/finance-management";
import { MoodboardManagement } from "@/components/production-management/moodboard-management";
import { NotificationManagement } from "@/components/production-management/notification-management";
import { SceneManagement } from "@/components/production-management/scene-management";
import { ShotManagement } from "@/components/production-management/shot-management";
import { TaskManagement } from "@/components/production-management/task-management";
import { ResourceError } from "@/components/production-management/shared";

export function ProductionManagementPage({
  productionId,
  resource,
}: {
  productionId: string;
  resource:
    | "crew"
    | "tasks"
    | "casting"
    | "scenes"
    | "shots"
    | "edit"
    | "budget"
    | "expenses"
    | "moodboards"
    | "channels"
    | "notifications"
    | "call-sheets";
}) {
  const api = getWebApiClient();
  const productionQuery = useQuery({
    queryKey: ["production", productionId],
    queryFn: () => api.productions.get(productionId),
  });

  if (productionQuery.isPending) {
    return <div className="h-80 animate-pulse bg-panel" aria-label="Loading" />;
  }
  if (productionQuery.isError) {
    return (
      <ResourceError
        error={productionQuery.error}
        onRetry={() => void productionQuery.refetch()}
      />
    );
  }

  return (
    <ProductionManagementContent
      productionId={productionId}
      role={productionQuery.data.role}
      resource={resource}
    />
  );
}

function ProductionManagementContent({
  productionId,
  role,
  resource,
}: {
  productionId: string;
  role: ProductionRole;
  resource:
    | "crew"
    | "tasks"
    | "casting"
    | "scenes"
    | "shots"
    | "edit"
    | "budget"
    | "expenses"
    | "moodboards"
    | "channels"
    | "notifications"
    | "call-sheets";
}) {
  const canReadCrewDirectory = roleHasCapability(role, "crew.read");
  const canReadCasting = roleHasCapability(role, "casting.read");
  const canReadScenes = roleHasCapability(role, "scenes.read");
  const canReadShooting = roleHasCapability(role, "shooting.read");
  const canReadEdit = roleHasCapability(role, "edit.read");
  const canReadTasks =
    roleHasCapability(role, "tasks.read") ||
    roleHasCapability(role, "tasks.assigned.read");
  const canReadSchedules =
    roleHasCapability(role, "schedules.read") ||
    roleHasCapability(role, "schedules.assigned.read");

  if (resource === "crew") {
    if (!canReadCrewDirectory && !roleHasCapability(role, "crew.self.read")) {
      return <NoAccess />;
    }
    return (
      <CrewManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "crew.manage")}
        canManageAvailability={roleHasCapability(
          role,
          "crew.availability.manage",
        )}
        canReadDirectory={canReadCrewDirectory}
      />
    );
  }

  if (resource === "tasks") {
    if (!canReadTasks) return <NoAccess />;
    return (
      <TaskManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "tasks.manage")}
        canReadCrewDirectory={canReadCrewDirectory}
      />
    );
  }

  if (resource === "casting") {
    if (!canReadCasting) return <NoAccess />;
    return (
      <CastingManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "casting.manage")}
      />
    );
  }

  if (resource === "scenes") {
    if (!canReadScenes) return <NoAccess />;
    return (
      <SceneManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "scenes.manage")}
      />
    );
  }

  if (resource === "shots") {
    if (!canReadShooting) return <NoAccess />;
    return (
      <ShotManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "shooting.manage")}
        canApprove={roleHasCapability(role, "shots.approve")}
      />
    );
  }

  if (resource === "edit") {
    if (!canReadEdit) return <NoAccess />;
    return (
      <EditManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "edit.manage")}
      />
    );
  }

  if (resource === "budget") {
    if (!roleHasCapability(role, "budgets.read")) return <NoAccess />;
    return (
      <FinanceManagement
        productionId={productionId}
        canManageBudgets={roleHasCapability(role, "budgets.manage")}
      />
    );
  }

  if (resource === "expenses") {
    if (!roleHasCapability(role, "expenses.submit")) return <NoAccess />;
    return (
      <ExpenseManagement
        productionId={productionId}
        canSubmit={roleHasCapability(role, "expenses.submit")}
        canReview={roleHasCapability(role, "expenses.review")}
      />
    );
  }

  if (resource === "moodboards") {
    if (!roleHasCapability(role, "moodboards.read")) return <NoAccess />;
    return (
      <MoodboardManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "moodboards.manage")}
      />
    );
  }

  if (resource === "channels") {
    if (!roleHasCapability(role, "channels.read")) return <NoAccess />;
    return (
      <ChannelManagement
        productionId={productionId}
        canManage={roleHasCapability(role, "channels.manage")}
      />
    );
  }

  if (resource === "notifications") {
    if (!roleHasCapability(role, "channels.read")) return <NoAccess />;
    return (
      <NotificationManagement
        productionId={productionId}
        canSendAlerts={roleHasCapability(role, "alerts.manage")}
      />
    );
  }

  if (!canReadSchedules) return <NoAccess />;
  return (
    <CallSheetManagement
      productionId={productionId}
      canManage={roleHasCapability(role, "schedules.manage")}
      canReadCrewDirectory={canReadCrewDirectory}
      canReadCasting={canReadCasting}
      canReadScenes={canReadScenes}
    />
  );
}

function NoAccess() {
  return (
    <div className="border border-white/20 bg-panel p-6" role="status">
      <p className="text-lg font-semibold">This module is not available.</p>
      <p className="mt-2 text-sm text-white/55">
        Your production role does not include access to this resource.
      </p>
    </div>
  );
}
