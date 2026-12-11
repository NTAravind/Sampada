import { createSampadaClient, type SampadaClient } from "@sampada/api-client";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { POST as acceptInvitation } from "@/app/api/v1/invitations/accept/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import {
  GET as listProductions,
  POST as createProduction,
} from "@/app/api/v1/productions/route";
import { GET as listMembers } from "@/app/api/v1/productions/[productionId]/members/route";
import {
  DELETE as removeMember,
  PATCH as updateMemberRole,
} from "@/app/api/v1/productions/[productionId]/members/[memberId]/route";
import { POST as createInvitation } from "@/app/api/v1/productions/[productionId]/invitations/route";
import {
  DELETE as deleteProduction,
  GET as getProduction,
  PATCH as updateProduction,
} from "@/app/api/v1/productions/[productionId]/route";
import { GET as getHealth } from "@/app/api/v1/health/route";

interface TestUser {
  email: string;
  password: string;
  token: string;
  userId: string;
}

const API_BASE_URL = "http://localhost/api/v1";

function requireSegment(segments: string[], index: number): string {
  const segment = segments[index];
  if (!segment) {
    throw new Error(`Missing route segment at index ${index}.`);
  }
  return segment;
}

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for the local API integration suite.`);
  }

  return value;
}

async function createTestUser(label: string): Promise<TestUser> {
  const supabase = createClient(
    requiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requiredEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    },
  );
  const unique = crypto.randomUUID();
  const email = `${label}-${unique}@example.com`;
  const password = "Phase1Pass123!";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: `Phase 1 ${label}` },
    },
  });

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error(`Supabase did not create the ${label} test user.`);
  }

  let session = data.session;
  if (!session) {
    const signIn = await supabase.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      throw signIn.error;
    }
    session = signIn.data.session;
  }

  if (!session) {
    throw new Error(`Supabase did not create a session for the ${label} user.`);
  }

  return {
    email,
    password,
    token: session.access_token,
    userId: data.user.id,
  };
}

function createApiClient(user: TestUser): SampadaClient {
  return createSampadaClient({
    baseUrl: API_BASE_URL,
    getAccessToken: async () => user.token,
    fetch: routeFetch,
  });
}

const routeFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const segments = url.pathname
    .replace(/^\/api\/v1\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  const method = request.method.toUpperCase();

  if (segments.length === 0 && method === "GET") {
    return getHealth();
  }

  if (segments.length === 1 && segments[0] === "me" && method === "GET") {
    return getMe(request);
  }

  if (segments.length === 1 && segments[0] === "productions") {
    if (method === "GET") {
      return listProductions(request);
    }
    if (method === "POST") {
      return createProduction(request);
    }
  }

  if (segments.length === 2 && segments[0] === "productions") {
    const productionId = requireSegment(segments, 1);
    const context = { params: Promise.resolve({ productionId }) };

    if (method === "GET") {
      return getProduction(request, context);
    }
    if (method === "PATCH") {
      return updateProduction(request, context);
    }
    if (method === "DELETE") {
      return deleteProduction(request, context);
    }
  }

  if (
    segments.length === 3 &&
    segments[0] === "productions" &&
    segments[2] === "members" &&
    method === "GET"
  ) {
    const productionId = requireSegment(segments, 1);
    return listMembers(request, {
      params: Promise.resolve({ productionId }),
    });
  }

  if (
    segments.length === 4 &&
    segments[0] === "productions" &&
    segments[2] === "members"
  ) {
    const productionId = requireSegment(segments, 1);
    const memberId = requireSegment(segments, 3);
    const context = { params: Promise.resolve({ productionId, memberId }) };

    if (method === "PATCH") {
      return updateMemberRole(request, context);
    }
    if (method === "DELETE") {
      return removeMember(request, context);
    }
  }

  if (
    segments.length === 3 &&
    segments[0] === "productions" &&
    segments[2] === "invitations" &&
    method === "POST"
  ) {
    const productionId = requireSegment(segments, 1);
    return createInvitation(request, {
      params: Promise.resolve({ productionId }),
    });
  }

  if (
    segments.length === 2 &&
    segments[0] === "invitations" &&
    segments[1] === "accept" &&
    method === "POST"
  ) {
    return acceptInvitation(request);
  }

  throw new Error(`No integration route matched ${method} ${url.pathname}.`);
};

describe("Phase 1 API integration", () => {
  it("enforces authentication, membership, roles, invitations, and production isolation", async () => {
    const owner = await createTestUser("owner");
    const member = await createTestUser("member");
    const outsider = await createTestUser("outsider");
    const ownerApi = createApiClient(owner);
    const memberApi = createApiClient(member);
    const outsiderApi = createApiClient(outsider);
    const anonymousApi = createSampadaClient({
      baseUrl: API_BASE_URL,
      getAccessToken: async () => null,
      fetch: routeFetch,
    });
    let ownerProductionId: string | undefined;
    let outsiderProductionId: string | undefined;

    try {
      await expect(anonymousApi.productions.list()).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
        status: 401,
      });

      const ownerProduction = await ownerApi.productions.create({
        name: "Phase 1 Owner Production",
        logline: "A production created by the authenticated owner.",
      });
      ownerProductionId = ownerProduction.id;
      expect(ownerProduction.role).toBe("OWNER");

      const outsiderProduction = await outsiderApi.productions.create({
        name: "Phase 1 Outsider Production",
        logline: "A separate production for isolation checks.",
      });
      outsiderProductionId = outsiderProduction.id;

      const ownerList = await ownerApi.productions.list({ pageSize: 100 });
      expect(
        ownerList.items.some((item) => item.id === ownerProduction.id),
      ).toBe(true);
      expect(
        ownerList.items.some((item) => item.id === outsiderProduction.id),
      ).toBe(false);

      const identity = await ownerApi.me.get();
      expect(identity.user.id).toBe(owner.userId);
      expect(
        identity.productions.some((item) => item.id === ownerProduction.id),
      ).toBe(true);

      const updated = await ownerApi.productions.update(ownerProduction.id, {
        name: "Phase 1 Updated Production",
      });
      expect(updated.name).toBe("Phase 1 Updated Production");

      await expect(
        outsiderApi.productions.get(ownerProduction.id),
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        status: 404,
      });
      await expect(
        ownerApi.productions.get(outsiderProduction.id),
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        status: 404,
      });

      const invitation = await ownerApi.invitations.create(ownerProduction.id, {
        email: member.email,
        role: "DIRECTOR",
      });
      expect(invitation.token.length).toBeGreaterThanOrEqual(32);
      expect(invitation.acceptUrl).toContain("/accept-invite?token=");

      await expect(
        outsiderApi.invitations.accept({ token: invitation.token }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });

      const accepted = await memberApi.invitations.accept({
        token: invitation.token,
      });
      expect(accepted.production.id).toBe(ownerProduction.id);
      expect(accepted.production.role).toBe("DIRECTOR");

      const directorUpdated = await memberApi.productions.update(
        ownerProduction.id,
        { name: "Director Production Update" },
      );
      expect(directorUpdated.name).toBe("Director Production Update");

      const memberList = await ownerApi.members.list(ownerProduction.id);
      const memberRecord = memberList.items.find(
        (item) => item.userId === member.userId,
      );
      const ownerMember = memberList.items.find(
        (item) => item.userId === owner.userId,
      );
      expect(memberRecord).toBeDefined();
      expect(memberRecord?.role).toBe("DIRECTOR");
      expect(ownerMember).toBeDefined();

      await expect(
        ownerApi.members.remove(ownerProduction.id, ownerMember!.id),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        status: 409,
      });

      await expect(
        memberApi.members.updateRole(ownerProduction.id, memberRecord!.id, {
          role: "EDITOR",
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });

      const roleUpdated = await ownerApi.members.updateRole(
        ownerProduction.id,
        memberRecord!.id,
        { role: "EDITOR" },
      );
      expect(roleUpdated.role).toBe("EDITOR");

      await expect(
        memberApi.members.remove(ownerProduction.id, memberRecord!.id),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });

      await ownerApi.members.remove(ownerProduction.id, memberRecord!.id);
      await expect(
        memberApi.productions.get(ownerProduction.id),
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        status: 404,
      });

      await ownerApi.productions.remove(ownerProduction.id);
      ownerProductionId = undefined;
      await expect(
        ownerApi.productions.get(ownerProduction.id),
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        status: 404,
      });
    } finally {
      if (ownerProductionId) {
        await ownerApi.productions
          .remove(ownerProductionId)
          .catch(() => undefined);
      }
      if (outsiderProductionId) {
        await outsiderApi.productions
          .remove(outsiderProductionId)
          .catch(() => undefined);
      }
    }
  });
});
