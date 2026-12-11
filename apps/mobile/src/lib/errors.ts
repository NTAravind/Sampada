import { SampadaApiError } from "@sampada/api-client";

function readErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return "";
}

export function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  return readErrorMessage(error) || fallback;
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof SampadaApiError && error.status === 0) {
    return true;
  }

  const message = readErrorMessage(error).toLowerCase();

  return (
    error instanceof TypeError ||
    message.includes("failed to fetch") ||
    message.includes("fetch failed") ||
    message.includes("network request failed") ||
    message.includes("network error") ||
    message.includes("unable to connect") ||
    message.includes("connection refused")
  );
}

export function getAuthErrorMessage(error: unknown): string {
  if (isNetworkError(error)) {
    return "Unable to reach the sign-in service. Check your connection and try again.";
  }

  const message = readErrorMessage(error);

  if (message.toLowerCase().includes("invalid login credentials")) {
    return "The email or password is incorrect.";
  }

  return message || "Sign-in failed. Please try again.";
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error instanceof SampadaApiError) {
    if (error.status === 0) {
      return "You appear to be offline. Check your connection and try again.";
    }

    if (error.status === 401) {
      return "Your session has expired. Sign in again to continue.";
    }

    if (error.status === 408) {
      return "The request timed out. Check your connection and try again.";
    }

    return error.message || fallback;
  }

  if (isNetworkError(error)) {
    return "You appear to be offline. Check your connection and try again.";
  }

  return readErrorMessage(error) || fallback;
}

export function isUnauthenticatedError(error: unknown): boolean {
  return error instanceof SampadaApiError && error.status === 401;
}
