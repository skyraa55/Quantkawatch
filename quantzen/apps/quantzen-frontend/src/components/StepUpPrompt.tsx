import type { StepUpBindingContext } from "../types/transaction";

export function StepUpPrompt({
  binding,
  token
}: {
  binding: StepUpBindingContext | null;
  token?: string;
}) {
  if (!binding) {
    return null;
  }

  return (
    <section className="panel mini">
      <h3>Step-Up Status</h3>
      <p><strong>Required:</strong> {binding.required ? "Yes" : "No"}</p>
      <p><strong>Timestamp:</strong> {binding.timestamp}</p>
      <p><strong>Nonce:</strong> {binding.nonce}</p>
      <p><strong>Token:</strong> {token ? "issued" : "not issued"}</p>
    </section>
  );
}
