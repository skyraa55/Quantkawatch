export function ErrorDisplay({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }
  return <div className="panel blocked"><h3>Request Blocked</h3><p>{message}</p></div>;
}
