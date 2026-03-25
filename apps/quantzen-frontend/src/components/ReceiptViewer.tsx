import type { AuthorizationReceipt } from "../types/transaction";

export function ReceiptViewer({ receipt }: { receipt: AuthorizationReceipt | null }) {
  if (!receipt) {
    return null;
  }

  return (
    <section className="panel mini">
      <h3>Authorization Receipt</h3>
      <p><strong>Receipt ID:</strong> {receipt.receipt_id}</p>
      <p><strong>Transaction:</strong> {receipt.transaction_id}</p>
      <p><strong>Profile:</strong> {receipt.profile}</p>
      <p><strong>Algorithm:</strong> {receipt.algorithm_used}</p>
      <p><strong>Issued:</strong> {new Date(receipt.issued_at).toLocaleString()}</p>
    </section>
  );
}
