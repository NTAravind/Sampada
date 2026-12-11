export function FieldError({ message }: { message?: string | undefined }) {
  if (!message) {
    return null;
  }

  return (
    <p
      className="border-l border-white pl-3 text-sm text-white/80"
      role="alert"
    >
      {message}
    </p>
  );
}
