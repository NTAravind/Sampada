import { describe, expect, it } from "vitest";
import { DatabaseError, mapDatabaseError } from "./database";

function databaseError(
  code: string,
  message: string,
  details?: string,
): DatabaseError {
  return new DatabaseError({
    code,
    message,
    details: details ?? null,
    hint: null,
  } as unknown as ConstructorParameters<typeof DatabaseError>[0]);
}

describe("database error mapping", () => {
  it("maps uniqueness violations to conflicts", () => {
    expect(
      mapDatabaseError(databaseError("23505", "duplicate key"), {
        fallbackMessage: "The resource could not be created.",
      }),
    ).toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("maps foreign-key violations to conflicts", () => {
    expect(
      mapDatabaseError(
        databaseError("23503", "foreign key constraint failed"),
        {
          fallbackMessage: "The resource could not be deleted.",
        },
      ),
    ).toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("keeps the uniqueness and foreign-key conflict messages apart", () => {
    const options = {
      fallbackMessage: "The resource could not be created.",
      conflictMessage: "This shot already has a cut list entry.",
      foreignKeyMessage: "The selected take does not belong to this shot.",
    };

    expect(
      mapDatabaseError(databaseError("23505", "duplicate key"), options),
    ).toMatchObject({
      code: "CONFLICT",
      status: 409,
      message: "This shot already has a cut list entry.",
    });
    expect(
      mapDatabaseError(databaseError("23503", "foreign key"), options),
    ).toMatchObject({
      code: "CONFLICT",
      status: 409,
      message: "The selected take does not belong to this shot.",
    });
  });

  it("maps permission failures to forbidden responses", () => {
    expect(
      mapDatabaseError(databaseError("42501", "permission denied"), {
        fallbackMessage: "The resource could not be loaded.",
      }),
    ).toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("maps check and invalid-parameter failures to validation errors", () => {
    for (const code of ["23514", "22023"]) {
      expect(
        mapDatabaseError(databaseError(code, "invalid value"), {
          fallbackMessage: "The request payload is invalid.",
        }),
      ).toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    }
  });

  it("maps generic procedure failures to forbidden responses", () => {
    expect(
      mapDatabaseError(databaseError("P0001", "permission denied"), {
        fallbackMessage: "The resource could not be updated.",
      }),
    ).toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("preserves the final-owner conflict", () => {
    expect(
      mapDatabaseError(
        databaseError("P0001", "Cannot remove the final owner"),
        {
          fallbackMessage: "The member could not be removed.",
        },
      ),
    ).toMatchObject({ code: "CONFLICT", status: 409 });
  });
});
