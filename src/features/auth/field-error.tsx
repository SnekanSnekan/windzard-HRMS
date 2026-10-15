export function errorText(errors: unknown[]) {
  const first = errors.find(Boolean);
  if (!first) return undefined;
  return typeof first === "string" ? first : (first as { message?: string }).message;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}
