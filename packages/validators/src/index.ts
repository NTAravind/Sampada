import {
  ALERT_SEVERITIES,
  CALL_SHEET_SCENE_COMPLETION_STATUSES,
  CALL_SHEET_STATUSES,
  CASTING_STATUSES,
  CHANNEL_TYPES,
  CREW_AVAILABILITIES,
  CREW_DEPARTMENTS,
  CONFIRMATION_STATUSES,
  EDIT_ENTRY_STATUSES,
  EXPENSE_CLAIM_STATUSES,
  EXPENSE_PAYMENT_MODES,
  MESSAGE_BODY_MAX_LENGTH,
  MESSAGE_BODY_MIN_LENGTH,
  MOODBOARD_CARD_TYPES,
  MOODBOARD_MAX_POSITION,
  MOODBOARD_MIN_POSITION,
  NOTIFICATION_KINDS,
  PRODUCTION_METHODS,
  PRODUCTION_ROLES,
  PUSH_PLATFORMS,
  PUSH_TOKEN_MIN_LENGTH,
  SHOOTING_STATUSES,
  TASK_STATUSES,
  UNIT_ALERT_BODY_MAX_LENGTH,
  UNIT_ALERT_TITLE_MAX_LENGTH,
} from "@sampada/types";
import { z } from "zod";

const normalizedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

const slug = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers, and single hyphens.",
  );

export const uuidSchema = z.uuid();

export const productionDateSchema = z.iso.date(
  "Enter a valid ISO date (YYYY-MM-DD).",
);

export const productionLocalTimeSchema = z
  .string()
  .regex(
    /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/,
    "Enter a valid production-local time as HH:mm or HH:mm:ss.",
  );

export const nullableProductionDateSchema = productionDateSchema.nullable();
export const nullableProductionLocalTimeSchema =
  productionLocalTimeSchema.nullable();

export const signInSchema = z
  .object({
    email: normalizedEmail,
    password: z.string().min(8, "Password must contain at least 8 characters."),
  })
  .strict();

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must contain at least 2 characters.")
      .max(80),
    email: normalizedEmail,
    password: z
      .string()
      .min(8, "Password must contain at least 8 characters.")
      .regex(/[a-zA-Z]/, "Password must contain a letter.")
      .regex(/[0-9]/, "Password must contain a number."),
  })
  .strict();

export const productionCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: slug.optional(),
    logline: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const productionUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    slug: slug.optional(),
    logline: z.string().trim().max(500).nullable().optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const invitationCreateSchema = z
  .object({
    email: normalizedEmail,
    role: z.enum(PRODUCTION_ROLES),
  })
  .strict();

export const memberRoleUpdateSchema = z
  .object({
    role: z.enum(PRODUCTION_ROLES),
  })
  .strict();

export const acceptInvitationSchema = z
  .object({
    token: z.string().trim().min(32).max(256),
  })
  .strict();

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const phase2PaginationSchema = paginationSchema.strict();

const crewName = z.string().trim().min(2).max(120);
const crewTitle = z.string().trim().min(2).max(120);
const crewPhone = z.string().trim().min(7).max(30);
const crewRate = z.number().nonnegative().max(9_999_999_999.99);
const crewNotes = z.string().trim().max(2000);

export const crewMemberCreateSchema = z
  .object({
    productionMemberId: uuidSchema.nullable().optional(),
    name: crewName,
    title: crewTitle,
    department: z.enum(CREW_DEPARTMENTS),
    email: normalizedEmail.nullable().optional(),
    phone: crewPhone.nullable().optional(),
    dayRate: crewRate.nullable().optional(),
    projectRate: crewRate.nullable().optional(),
    availability: z.enum(CREW_AVAILABILITIES).default("AVAILABLE"),
    notes: crewNotes.nullable().optional(),
  })
  .strict();

export const crewMemberUpdateSchema = z
  .object({
    productionMemberId: uuidSchema.nullable().optional(),
    name: crewName.optional(),
    title: crewTitle.optional(),
    department: z.enum(CREW_DEPARTMENTS).optional(),
    email: normalizedEmail.nullable().optional(),
    phone: crewPhone.nullable().optional(),
    dayRate: crewRate.nullable().optional(),
    projectRate: crewRate.nullable().optional(),
    availability: z.enum(CREW_AVAILABILITIES).optional(),
    notes: crewNotes.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const crewAvailabilityUpdateSchema = z
  .object({
    availability: z.enum(CREW_AVAILABILITIES),
  })
  .strict();

export const crewMemberListQuerySchema = phase2PaginationSchema
  .extend({
    department: z.enum(CREW_DEPARTMENTS).optional(),
    availability: z.enum(CREW_AVAILABILITIES).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    sort: z.enum(["name", "availability", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

export const taskCategoryCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .strict();

export const taskCategoryUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const taskCategoryListQuerySchema = phase2PaginationSchema
  .extend({
    search: z.string().trim().min(1).max(80).optional(),
    sort: z.enum(["name", "sortOrder", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

export const taskStepInputSchema = z
  .object({
    label: z.string().trim().min(1).max(200),
    completed: z.boolean().default(false),
    position: z.number().int().nonnegative(),
  })
  .strict()
  .transform((step) => ({
    label: step.label,
    completed: step.completed,
    position: step.position,
  }));

const taskStepsSchema = z
  .array(taskStepInputSchema)
  .superRefine((steps, context) => {
    const positions = new Set<number>();

    for (const [index, step] of steps.entries()) {
      if (positions.has(step.position)) {
        context.addIssue({
          code: "custom",
          message: "Task step positions must be unique.",
          path: [index, "position"],
        });
      }
      positions.add(step.position);
    }
  });

const taskAssigneeIdsSchema = z
  .array(uuidSchema)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Assignee crew member IDs must be unique.",
  });

export const taskCreateSchema = z
  .object({
    categoryId: uuidSchema,
    title: z.string().trim().min(2).max(200),
    // Database category ownership is mandatory.
    description: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(TASK_STATUSES).default("TODO"),
    dueDate: nullableProductionDateSchema.optional(),
    assigneeCrewMemberIds: taskAssigneeIdsSchema.optional(),
    steps: taskStepsSchema.optional(),
  })
  .strict();

export const taskUpdateSchema = z
  .object({
    categoryId: uuidSchema.optional(),
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(TASK_STATUSES).optional(),
    dueDate: nullableProductionDateSchema.optional(),
    assigneeCrewMemberIds: taskAssigneeIdsSchema.optional(),
    steps: taskStepsSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const taskListQuerySchema = phase2PaginationSchema
  .extend({
    categoryId: uuidSchema.optional(),
    status: z.enum(TASK_STATUSES).optional(),
    assigneeCrewMemberId: uuidSchema.optional(),
    dueFrom: productionDateSchema.optional(),
    dueTo: productionDateSchema.optional(),
    search: z.string().trim().min(1).max(200).optional(),
    sort: z
      .enum(["title", "dueDate", "status", "createdAt", "updatedAt"])
      .optional(),
  })
  .strict()
  .refine(
    (value) => !value.dueFrom || !value.dueTo || value.dueFrom <= value.dueTo,
    {
      message: "dueFrom must be on or before dueTo.",
      path: ["dueFrom"],
    },
  );

const castingLanguagesSchema = z
  .array(z.string().trim().min(1).max(50))
  .max(20)
  .refine((languages) => new Set(languages).size === languages.length, {
    message: "Languages must be unique.",
  });

export const castingActorCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    age: z.number().int().min(0).max(120).nullable().optional(),
    characterRole: z.string().trim().min(1).max(120).nullable().optional(),
    languages: castingLanguagesSchema.optional(),
    email: normalizedEmail.nullable().optional(),
    phone: crewPhone.nullable().optional(),
    instagramUrl: z.url().max(500).nullable().optional(),
    auditionNotes: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(CASTING_STATUSES).default("NOT_REACHED_OUT"),
  })
  .strict();

export const castingActorUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    age: z.number().int().min(0).max(120).nullable().optional(),
    characterRole: z.string().trim().min(1).max(120).nullable().optional(),
    languages: castingLanguagesSchema.optional(),
    email: normalizedEmail.nullable().optional(),
    phone: crewPhone.nullable().optional(),
    instagramUrl: z.url().max(500).nullable().optional(),
    auditionNotes: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(CASTING_STATUSES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const castingActorListQuerySchema = phase2PaginationSchema
  .extend({
    status: z.enum(CASTING_STATUSES).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    sort: z.enum(["name", "status", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

export const sceneCreateSchema = z
  .object({
    sceneNumber: z.string().trim().min(1).max(40),
    slugline: z.string().trim().min(1).max(500),
    location: z.string().trim().max(240).nullable().optional(),
    scriptNotes: z.string().trim().max(5000).nullable().optional(),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .strict();

export const sceneUpdateSchema = z
  .object({
    sceneNumber: z.string().trim().min(1).max(40).optional(),
    slugline: z.string().trim().min(1).max(500).optional(),
    location: z.string().trim().max(240).nullable().optional(),
    scriptNotes: z.string().trim().max(5000).nullable().optional(),
    sortOrder: z.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const sceneListQuerySchema = phase2PaginationSchema
  .extend({
    search: z.string().trim().min(1).max(500).optional(),
    sort: z
      .enum(["sceneNumber", "sortOrder", "createdAt", "updatedAt"])
      .optional(),
  })
  .strict();

const callSheetSceneInputSchema = z
  .object({
    sceneId: uuidSchema,
    description: z.string().trim().max(500).nullable().optional(),
    scheduledTime: nullableProductionLocalTimeSchema.optional(),
    castRequirements: z
      .array(z.string().trim().min(1).max(120))
      .max(100)
      .default([]),
    crewRequirements: z
      .array(z.string().trim().min(1).max(120))
      .max(100)
      .default([]),
    completionStatus: z
      .enum(CALL_SHEET_SCENE_COMPLETION_STATUSES)
      .default("NOT_STARTED"),
    position: z.number().int().nonnegative(),
  })
  .strict();

const callSheetParticipantSchema = z
  .object({
    callTime: productionLocalTimeSchema,
    hairMakeupWardrobeTime: nullableProductionLocalTimeSchema.optional(),
    onSetTime: nullableProductionLocalTimeSchema.optional(),
    confirmationStatus: z.enum(CONFIRMATION_STATUSES).default("PENDING"),
  })
  .strict();

const callSheetCrewInputSchema = callSheetParticipantSchema
  .extend({
    crewMemberId: uuidSchema,
  })
  .strict();

const callSheetCastInputSchema = callSheetParticipantSchema
  .extend({
    castingActorId: uuidSchema,
  })
  .strict();

const callSheetSceneArraySchema = z
  .array(callSheetSceneInputSchema)
  .superRefine((scenes, context) => {
    const sceneIds = new Set<string>();
    const positions = new Set<number>();

    for (const [index, scene] of scenes.entries()) {
      if (sceneIds.has(scene.sceneId)) {
        context.addIssue({
          code: "custom",
          message: "A scene may appear only once in a call sheet.",
          path: [index, "sceneId"],
        });
      }
      if (positions.has(scene.position)) {
        context.addIssue({
          code: "custom",
          message: "Call sheet scene positions must be unique.",
          path: [index, "position"],
        });
      }
      sceneIds.add(scene.sceneId);
      positions.add(scene.position);
    }
  });

const callSheetCrewArraySchema = z
  .array(callSheetCrewInputSchema)
  .superRefine((entries, context) => {
    const crewMemberIds = new Set<string>();

    for (const [index, entry] of entries.entries()) {
      if (crewMemberIds.has(entry.crewMemberId)) {
        context.addIssue({
          code: "custom",
          message: "A crew member may appear only once in a call sheet.",
          path: [index, "crewMemberId"],
        });
      }
      crewMemberIds.add(entry.crewMemberId);
    }
  })
  .refine(
    (entries) =>
      new Set(entries.map((entry) => entry.crewMemberId)).size ===
      entries.length,
    {
      message: "A crew member may appear only once in a call sheet.",
    },
  );

const callSheetCastArraySchema = z
  .array(callSheetCastInputSchema)
  .superRefine((entries, context) => {
    const castingActorIds = new Set<string>();

    for (const [index, entry] of entries.entries()) {
      if (castingActorIds.has(entry.castingActorId)) {
        context.addIssue({
          code: "custom",
          message: "A cast member may appear only once in a call sheet.",
          path: [index, "castingActorId"],
        });
      }
      castingActorIds.add(entry.castingActorId);
    }
  })
  .refine(
    (entries) =>
      new Set(entries.map((entry) => entry.castingActorId)).size ===
      entries.length,
    {
      message: "A cast member may appear only once in a call sheet.",
    },
  );

export const callSheetCreateSchema = z
  .object({
    status: z.enum(CALL_SHEET_STATUSES).default("DRAFT"),
    dayLabel: z.string().trim().min(1).max(80),
    shootingDate: productionDateSchema,
    crewCall: productionLocalTimeSchema,
    firstShot: nullableProductionLocalTimeSchema.optional(),
    estimatedWrap: nullableProductionLocalTimeSchema.optional(),
    basecampLocation: z.string().trim().min(2).max(240).nullable().optional(),
    weather: z.string().trim().max(240).nullable().optional(),
    sunset: nullableProductionLocalTimeSchema.optional(),
    nearestHospital: z.string().trim().min(2).max(240).nullable().optional(),
    firstAdNotes: z.string().trim().max(10000).nullable().optional(),
    scenes: callSheetSceneArraySchema.optional(),
    crew: callSheetCrewArraySchema.optional(),
    cast: callSheetCastArraySchema.optional(),
  })
  .strict();

export const callSheetUpdateSchema = z
  .object({
    status: z.enum(CALL_SHEET_STATUSES).optional(),
    dayLabel: z.string().trim().min(1).max(80).optional(),
    shootingDate: productionDateSchema.optional(),
    crewCall: productionLocalTimeSchema.optional(),
    firstShot: nullableProductionLocalTimeSchema.optional(),
    estimatedWrap: nullableProductionLocalTimeSchema.optional(),
    basecampLocation: z.string().trim().min(2).max(240).nullable().optional(),
    weather: z.string().trim().max(240).nullable().optional(),
    sunset: nullableProductionLocalTimeSchema.optional(),
    nearestHospital: z.string().trim().min(2).max(240).nullable().optional(),
    firstAdNotes: z.string().trim().max(10000).nullable().optional(),
    scenes: callSheetSceneArraySchema.optional(),
    crew: callSheetCrewArraySchema.optional(),
    cast: callSheetCastArraySchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const callSheetDuplicateSchema = z
  .object({
    dayLabel: z.string().trim().min(1).max(80).optional(),
    shootingDate: productionDateSchema.optional(),
  })
  .strict();

export const callSheetListQuerySchema = phase2PaginationSchema
  .extend({
    status: z.enum(CALL_SHEET_STATUSES).optional(),
    shootingDate: productionDateSchema.optional(),
    sort: z
      .enum(["shootingDate", "dayLabel", "status", "createdAt", "updatedAt"])
      .optional(),
  })
  .strict();

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ProductionCreateInput = z.infer<typeof productionCreateSchema>;
export type ProductionUpdateInput = z.infer<typeof productionUpdateSchema>;
export type InvitationCreateInput = z.infer<typeof invitationCreateSchema>;
export type MemberRoleUpdateInput = z.infer<typeof memberRoleUpdateSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type CrewMemberCreateInput = z.infer<typeof crewMemberCreateSchema>;
export type CrewMemberUpdateInput = z.infer<typeof crewMemberUpdateSchema>;
export type CrewAvailabilityUpdateInput = z.infer<
  typeof crewAvailabilityUpdateSchema
>;
export type CrewMemberListQueryInput = z.infer<
  typeof crewMemberListQuerySchema
>;
export type TaskCategoryCreateInput = z.infer<typeof taskCategoryCreateSchema>;
export type TaskCategoryUpdateInput = z.infer<typeof taskCategoryUpdateSchema>;
export type TaskCategoryListQueryInput = z.infer<
  typeof taskCategoryListQuerySchema
>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
export type TaskListQueryInput = z.infer<typeof taskListQuerySchema>;
export type CastingActorCreateInput = z.infer<typeof castingActorCreateSchema>;
export type CastingActorUpdateInput = z.infer<typeof castingActorUpdateSchema>;
export type CastingActorListQueryInput = z.infer<
  typeof castingActorListQuerySchema
>;
export type SceneCreateInput = z.infer<typeof sceneCreateSchema>;
export type SceneUpdateInput = z.infer<typeof sceneUpdateSchema>;
export type SceneListQueryInput = z.infer<typeof sceneListQuerySchema>;
export type CallSheetDuplicateInput = z.infer<typeof callSheetDuplicateSchema>;
export type CallSheetCreateInput = z.infer<typeof callSheetCreateSchema>;
export type CallSheetUpdateInput = z.infer<typeof callSheetUpdateSchema>;
export type CallSheetListQueryInput = z.infer<typeof callSheetListQuerySchema>;

// Phase 3: Shooting workflow validators

const shotNumberSchema = z
  .string()
  .trim()
  .min(1)
  .max(40, "Shot number must be 40 characters or less.");

const shotDescriptionSchema = z
  .string()
  .trim()
  .min(1, "Shot description is required.")
  .max(500, "Shot description must be 500 characters or less.");

const shotFramingSchema = z
  .string()
  .trim()
  .max(100, "Framing must be 100 characters or less.")
  .nullable()
  .optional();

const shotLensRigSchema = z
  .string()
  .trim()
  .max(100, "Lens rig must be 100 characters or less.")
  .nullable()
  .optional();

const shotCameraRollCardSchema = z
  .string()
  .trim()
  .max(100, "Camera roll card must be 100 characters or less.")
  .nullable()
  .optional();

const shotContinuityNotesSchema = z
  .string()
  .trim()
  .max(5000, "Continuity notes must be 5000 characters or less.")
  .nullable()
  .optional();

export const shotCreateSchema = z
  .object({
    sceneId: uuidSchema,
    shotNumber: shotNumberSchema,
    description: shotDescriptionSchema,
    framing: shotFramingSchema,
    lensRig: shotLensRigSchema,
    productionMethod: z.enum(PRODUCTION_METHODS).optional(),
    cameraRollCard: shotCameraRollCardSchema,
    continuityNotes: shotContinuityNotesSchema,
  })
  .strict();

export const shotUpdateSchema = z
  .object({
    sceneId: uuidSchema.optional(),
    shotNumber: shotNumberSchema.optional(),
    description: shotDescriptionSchema.optional(),
    framing: shotFramingSchema,
    lensRig: shotLensRigSchema,
    productionMethod: z.enum(PRODUCTION_METHODS).optional(),
    cameraRollCard: shotCameraRollCardSchema,
    continuityNotes: shotContinuityNotesSchema,
    shootingStatus: z.enum(SHOOTING_STATUSES).optional(),
    approvedBy: uuidSchema.nullable().optional(),
    approvedAt: z.iso.datetime().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const shotListQuerySchema = phase2PaginationSchema
  .extend({
    sceneId: uuidSchema.optional(),
    shootingStatus: z.enum(SHOOTING_STATUSES).optional(),
    search: z.string().trim().min(1).max(500).optional(),
    sort: z
      .enum(["shotNumber", "shootingStatus", "createdAt", "updatedAt"])
      .optional(),
  })
  .strict();

const takeClipFilenameSchema = z
  .string()
  .trim()
  .min(1, "Clip filename is required.")
  .max(255, "Clip filename must be 255 characters or less.");

const takeCameraIdentifierSchema = z
  .string()
  .trim()
  .max(100, "Camera identifier must be 100 characters or less.")
  .nullable()
  .optional();

const takeRecordingMetadataSchema = z
  .unknown()
  .refine(
    (val): val is Record<string, unknown> =>
      val !== null && typeof val === "object" && !Array.isArray(val),
    {
      message: "Recording metadata must be a JSON object.",
    },
  )
  .nullable()
  .optional();

const takeNotesSchema = z
  .string()
  .trim()
  .max(2000, "Take notes must be 2000 characters or less.")
  .nullable()
  .optional();

export const takeCreateSchema = z
  .object({
    shotId: uuidSchema,
    takeNumber: z
      .number()
      .int()
      .positive("Take number must be a positive integer."),
    clipFilename: takeClipFilenameSchema,
    cameraIdentifier: takeCameraIdentifierSchema,
    recordingMetadata: takeRecordingMetadataSchema,
    takeNotes: takeNotesSchema,
    isFinal: z.boolean().optional(),
  })
  .strict();

export const takeUpdateSchema = z
  .object({
    shotId: uuidSchema.optional(),
    takeNumber: z
      .number()
      .int()
      .positive("Take number must be a positive integer.")
      .optional(),
    clipFilename: takeClipFilenameSchema.optional(),
    cameraIdentifier: takeCameraIdentifierSchema,
    recordingMetadata: takeRecordingMetadataSchema,
    takeNotes: takeNotesSchema,
    isFinal: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const takeListQuerySchema = phase2PaginationSchema
  .extend({
    shotId: uuidSchema.optional(),
    isFinal: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    sort: z
      .enum(["takeNumber", "isFinal", "createdAt", "updatedAt"])
      .optional(),
  })
  .strict();

// The approving user is always the verified caller; only the take is chosen
// by the request body.
export const shotApprovalSchema = z
  .object({
    takeId: uuidSchema,
  })
  .strict();

export const editEntryStatusSchema = z.enum(EDIT_ENTRY_STATUSES);

export const editEntryTimecodeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}:\d{2}:\d{2}$/, "Enter timecode as HH:MM:SS:FF.");

export const editEntryReelSchema = z
  .string()
  .trim()
  .min(1, "Reel name is required.")
  .max(8, "Reel name must be 8 characters or less.");

export const editEntryTransitionSchema = z
  .string()
  .trim()
  .min(1, "Transition is required.")
  .max(20, "Transition must be 20 characters or less.");

export const editEntryNotesSchema = z
  .string()
  .trim()
  .max(5000, "Notes must be 5000 characters or less.")
  .nullable()
  .optional();

export const editEntrySortOrderSchema = z
  .number()
  .int("Sort order must be a whole number.")
  .min(0, "Sort order must be zero or greater.")
  .max(100000, "Sort order must be 100000 or less.");

export const editEntryCreateSchema = z
  .object({
    shotId: uuidSchema,
    takeId: uuidSchema.nullable().optional(),
    status: editEntryStatusSchema.optional(),
    notes: editEntryNotesSchema,
    sortOrder: editEntrySortOrderSchema.optional(),
    reel: editEntryReelSchema.nullable().optional(),
    transition: editEntryTransitionSchema.nullable().optional(),
    sourceIn: editEntryTimecodeSchema.nullable().optional(),
    sourceOut: editEntryTimecodeSchema.nullable().optional(),
    recordIn: editEntryTimecodeSchema.nullable().optional(),
    recordOut: editEntryTimecodeSchema.nullable().optional(),
  })
  .strict();

export const editEntryUpdateSchema = z
  .object({
    shotId: uuidSchema.optional(),
    takeId: uuidSchema.nullable().optional(),
    status: editEntryStatusSchema.optional(),
    notes: editEntryNotesSchema,
    sortOrder: editEntrySortOrderSchema.optional(),
    reel: editEntryReelSchema.nullable().optional(),
    transition: editEntryTransitionSchema.nullable().optional(),
    sourceIn: editEntryTimecodeSchema.nullable().optional(),
    sourceOut: editEntryTimecodeSchema.nullable().optional(),
    recordIn: editEntryTimecodeSchema.nullable().optional(),
    recordOut: editEntryTimecodeSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const editEntryListQuerySchema = phase2PaginationSchema
  .extend({
    shotId: uuidSchema.optional(),
    status: editEntryStatusSchema.optional(),
    search: z.string().trim().min(1).max(500).optional(),
    sort: z.enum(["sortOrder", "status", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

// Phase 5A — finance -------------------------------------------------------

const moneySchema = z
  .number()
  .finite("Amount must be a finite number.")
  .min(0, "Amount must be zero or greater.")
  .max(9_999_999_999.99, "Amount is too large.");

const departmentNameSchema = z
  .string()
  .trim()
  .min(2, "Department name must be at least 2 characters.")
  .max(80, "Department name must be 80 characters or less.");

const departmentCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z][A-Z0-9_]{1,15}$/,
    "Department code must start with a letter and use uppercase letters, digits, or underscores.",
  );

const expenseCategorySchema = z
  .string()
  .trim()
  .min(2, "Expense category must be at least 2 characters.")
  .max(80, "Expense category must be 80 characters or less.");

const expenseDescriptionSchema = z
  .string()
  .trim()
  .min(2, "Expense description must be at least 2 characters.")
  .max(2000, "Expense description must be 2000 characters or less.");

export const budgetUpdateSchema = z
  .object({
    vfxCap: moneySchema.optional(),
    vfxContingencyPercent: z
      .number()
      .finite("Contingency must be a finite number.")
      .min(0, "Contingency must be zero or greater.")
      .max(100, "Contingency must be 100 percent or less.")
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const shotVfxEstimateSchema = z
  .object({
    estimatedVfxCost: moneySchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const departmentCreateSchema = z
  .object({
    name: departmentNameSchema,
    code: departmentCodeSchema,
    allocatedAmount: moneySchema.optional(),
  })
  .strict();

export const departmentUpdateSchema = z
  .object({
    name: departmentNameSchema.optional(),
    code: departmentCodeSchema.optional(),
    allocatedAmount: moneySchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const expenseClaimCreateSchema = z
  .object({
    departmentId: uuidSchema,
    category: expenseCategorySchema,
    description: expenseDescriptionSchema,
    amount: moneySchema.positive("Amount must be greater than zero."),
    paymentMode: z.enum(EXPENSE_PAYMENT_MODES),
  })
  .strict();

export const expenseClaimUpdateSchema = z
  .object({
    departmentId: uuidSchema.optional(),
    category: expenseCategorySchema.optional(),
    description: expenseDescriptionSchema.optional(),
    amount: moneySchema
      .positive("Amount must be greater than zero.")
      .optional(),
    paymentMode: z.enum(EXPENSE_PAYMENT_MODES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const expenseClaimReviewSchema = z
  .object({
    note: z
      .string()
      .trim()
      .max(2000, "Review note must be 2000 characters or less.")
      .nullable()
      .optional(),
  })
  .strict();

export const expenseClaimReimbursementSchema = z
  .object({
    reference: z
      .string()
      .trim()
      .min(1, "A reimbursement reference is required.")
      .max(120, "Reimbursement reference must be 120 characters or less."),
  })
  .strict();

export const expenseClaimListQuerySchema = phase2PaginationSchema
  .extend({
    departmentId: uuidSchema.optional(),
    status: z.enum(EXPENSE_CLAIM_STATUSES).optional(),
    mine: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    sort: z.enum(["createdAt", "amount", "status"]).optional(),
  })
  .strict();

// Phase 5B — moodboard canvas ------------------------------------------------

const moodboardTitleSchema = z
  .string()
  .trim()
  .min(2, "Moodboard title must be at least 2 characters.")
  .max(120, "Moodboard title must be 120 characters or less.");

const moodboardDescriptionSchema = z
  .string()
  .trim()
  .max(2000, "Moodboard description must be 2000 characters or less.")
  .nullable()
  .optional();

const moodboardPositionSchema = z
  .number()
  .finite("The position must be a finite number.")
  .min(MOODBOARD_MIN_POSITION, "The position is outside the board.")
  .max(MOODBOARD_MAX_POSITION, "The position is outside the board.");

const moodboardSizeSchema = z
  .number()
  .finite("The size must be a finite number.")
  .positive("The size must be greater than zero.")
  .max(5000, "The size must be 5000 units or less.");

const moodboardColourSchema = z
  .string()
  .trim()
  .regex(
    /^#[0-9A-Fa-f]{6}$/,
    "The colour must be a six-digit hex value, for example #191919.",
  )
  .nullable()
  .optional();

const moodboardContentSchema = z
  .string()
  .trim()
  .max(5000, "The card text must be 5000 characters or less.")
  .nullable()
  .optional();

export const moodboardCreateSchema = z
  .object({
    title: moodboardTitleSchema,
    description: moodboardDescriptionSchema,
  })
  .strict();

export const moodboardUpdateSchema = z
  .object({
    title: moodboardTitleSchema.optional(),
    description: moodboardDescriptionSchema,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const moodboardCardCreateSchema = z
  .object({
    cardType: z.enum(MOODBOARD_CARD_TYPES),
    positionX: moodboardPositionSchema.optional(),
    positionY: moodboardPositionSchema.optional(),
    width: moodboardSizeSchema.optional(),
    height: moodboardSizeSchema.optional(),
    zIndex: z
      .number()
      .finite("The layer must be a finite number.")
      .int("The layer must be a whole number.")
      .min(-10000, "The layer is outside the board.")
      .max(10000, "The layer is outside the board.")
      .optional(),
    content: moodboardContentSchema,
    colourValue: moodboardColourSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.cardType === "TEXT" && !value.content?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["content"],
        message: "A text card requires text.",
      });
    }
    if (value.cardType === "COLOUR_SWATCH" && !value.colourValue) {
      context.addIssue({
        code: "custom",
        path: ["colourValue"],
        message: "A colour swatch card requires a colour.",
      });
    }
  });

export const moodboardCardUpdateSchema = z
  .object({
    positionX: moodboardPositionSchema.optional(),
    positionY: moodboardPositionSchema.optional(),
    width: moodboardSizeSchema.optional(),
    height: moodboardSizeSchema.optional(),
    zIndex: z
      .number()
      .finite("The layer must be a finite number.")
      .int("The layer must be a whole number.")
      .min(-10000, "The layer is outside the board.")
      .max(10000, "The layer is outside the board.")
      .optional(),
    content: moodboardContentSchema,
    colourValue: moodboardColourSchema,
    expectedVersion: z
      .number()
      .int("The expected version must be a whole number.")
      .positive("The expected version must be greater than zero.")
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const moodboardCardMoveSchema = z
  .object({
    positionX: moodboardPositionSchema,
    positionY: moodboardPositionSchema,
    zIndex: z
      .number()
      .finite("The layer must be a finite number.")
      .int("The layer must be a whole number.")
      .min(-10000, "The layer is outside the board.")
      .max(10000, "The layer is outside the board.")
      .optional(),
    expectedVersion: z
      .number()
      .int("The expected version must be a whole number.")
      .positive("The expected version must be greater than zero.")
      .optional(),
  })
  .strict();

export const moodboardListQuerySchema = phase2PaginationSchema
  .extend({
    search: z.string().trim().max(120).optional(),
    sort: z.enum(["title", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

// Phase 6A — communication ----------------------------------------------------

const channelNameSchema = z
  .string()
  .trim()
  .min(2, "Channel name must be at least 2 characters.")
  .max(80, "Channel name must be 80 characters or less.");

const channelDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Channel description must be 500 characters or less.")
  .nullable()
  .optional();

const messageBodySchema = z
  .string()
  .trim()
  .min(MESSAGE_BODY_MIN_LENGTH, "The message must not be empty.")
  .max(
    MESSAGE_BODY_MAX_LENGTH,
    "The message must be 10000 characters or less.",
  );

export const channelCreateSchema = z
  .object({
    name: channelNameSchema,
    description: channelDescriptionSchema,
    channelType: z.enum(CHANNEL_TYPES).optional(),
  })
  .strict();

export const channelUpdateSchema = z
  .object({
    name: channelNameSchema.optional(),
    description: channelDescriptionSchema,
    channelType: z.enum(CHANNEL_TYPES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const messageCreateSchema = z
  .object({
    body: messageBodySchema,
  })
  .strict();

export const messageUpdateSchema = z
  .object({
    body: messageBodySchema,
  })
  .strict();

export const channelListQuerySchema = phase2PaginationSchema
  .extend({
    search: z.string().trim().max(120).optional(),
    sort: z.enum(["name", "createdAt", "updatedAt"]).optional(),
  })
  .strict();

export const messageListQuerySchema = phase2PaginationSchema
  .extend({
    sort: z.enum(["createdAt", "updatedAt"]).optional(),
  })
  .strict();

// Phase 6B — notifications ----------------------------------------------------

const booleanFlagSchema = z.boolean();

export const notificationListQuerySchema = phase2PaginationSchema
  .extend({
    kind: z.enum(NOTIFICATION_KINDS).optional(),
    unreadOnly: z
      .union([z.literal("true"), z.literal("false")])
      .transform((value) => value === "true")
      .optional(),
  })
  .strict();

export const unitAlertListQuerySchema = phase2PaginationSchema
  .extend({
    severity: z.enum(ALERT_SEVERITIES).optional(),
  })
  .strict();

export const unitAlertCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "The alert title must not be empty.")
      .max(
        UNIT_ALERT_TITLE_MAX_LENGTH,
        "The alert title must be 120 characters or less.",
      ),
    body: z
      .string()
      .trim()
      .min(1, "The alert body must not be empty.")
      .max(
        UNIT_ALERT_BODY_MAX_LENGTH,
        "The alert body must be 2000 characters or less.",
      ),
    severity: z.enum(ALERT_SEVERITIES).optional(),
  })
  .strict();

export const notificationPreferenceUpdateSchema = z
  .object({
    messageNotifications: booleanFlagSchema.optional(),
    unitAlertNotifications: booleanFlagSchema.optional(),
    pushNotifications: booleanFlagSchema.optional(),
    inAppNotifications: booleanFlagSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const pushTokenCreateSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(
        PUSH_TOKEN_MIN_LENGTH,
        "The push token must be at least 8 characters.",
      )
      .max(512, "The push token must be 512 characters or less."),
    platform: z.enum(PUSH_PLATFORMS),
    deviceName: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

// Type exports
export type ShotCreateInput = z.infer<typeof shotCreateSchema>;
export type ShotUpdateInput = z.infer<typeof shotUpdateSchema>;
export type ShotListQueryInput = z.infer<typeof shotListQuerySchema>;
export type TakeCreateInput = z.infer<typeof takeCreateSchema>;
export type TakeUpdateInput = z.infer<typeof takeUpdateSchema>;
export type TakeListQueryInput = z.infer<typeof takeListQuerySchema>;
export type EditEntryCreateInput = z.infer<typeof editEntryCreateSchema>;
export type EditEntryUpdateInput = z.infer<typeof editEntryUpdateSchema>;
export type EditEntryListQueryInput = z.infer<typeof editEntryListQuerySchema>;
export type BudgetUpdateInput = z.infer<typeof budgetUpdateSchema>;
export type ShotVfxEstimateInput = z.infer<typeof shotVfxEstimateSchema>;
export type DepartmentCreateInput = z.infer<typeof departmentCreateSchema>;
export type DepartmentUpdateInput = z.infer<typeof departmentUpdateSchema>;
export type ExpenseClaimCreateInput = z.infer<typeof expenseClaimCreateSchema>;
export type ExpenseClaimUpdateInput = z.infer<typeof expenseClaimUpdateSchema>;
export type ExpenseClaimReviewInput = z.infer<typeof expenseClaimReviewSchema>;
export type ExpenseClaimReimbursementInput = z.infer<
  typeof expenseClaimReimbursementSchema
>;
export type ExpenseClaimListQueryInput = z.infer<
  typeof expenseClaimListQuerySchema
>;
export type ShotApprovalInput = z.infer<typeof shotApprovalSchema>;
export type MoodboardCreateInput = z.infer<typeof moodboardCreateSchema>;
export type MoodboardUpdateInput = z.infer<typeof moodboardUpdateSchema>;
export type MoodboardCardCreateInput = z.infer<
  typeof moodboardCardCreateSchema
>;
export type MoodboardCardUpdateInput = z.infer<
  typeof moodboardCardUpdateSchema
>;
export type MoodboardCardMoveInput = z.infer<typeof moodboardCardMoveSchema>;
export type MoodboardListQueryInput = z.infer<typeof moodboardListQuerySchema>;
export type ChannelCreateInput = z.infer<typeof channelCreateSchema>;
export type ChannelUpdateInput = z.infer<typeof channelUpdateSchema>;
export type MessageCreateInput = z.infer<typeof messageCreateSchema>;
export type MessageUpdateInput = z.infer<typeof messageUpdateSchema>;
export type ChannelListQueryInput = z.infer<typeof channelListQuerySchema>;
export type MessageListQueryInput = z.infer<typeof messageListQuerySchema>;
export type NotificationListQueryInput = z.infer<
  typeof notificationListQuerySchema
>;
export type UnitAlertListQueryInput = z.infer<typeof unitAlertListQuerySchema>;
export type UnitAlertCreateInput = z.infer<typeof unitAlertCreateSchema>;
export type NotificationPreferenceUpdateInput = z.infer<
  typeof notificationPreferenceUpdateSchema
>;
export type PushTokenCreateInput = z.infer<typeof pushTokenCreateSchema>;
