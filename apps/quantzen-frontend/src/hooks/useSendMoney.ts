import { useState } from "react";
import type { ApiResult, AuditRecord, AuthorizationReceipt, LifecycleStage, SendMoneyForm, StepUpBindingContext } from "../types/transaction";
import { fetchReceipt, fetchTransactionDetail, replaySignedTransfer, sendMoney, sendMoneyWithBinding, tamperSignedTransfer } from "../services/transactionService";

export function useSendMoney() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult<{ transaction_id?: string; [key: string]: unknown }> | null>(null);
  const [detail, setDetail] = useState<AuditRecord | null>(null);
  const [receipt, setReceipt] = useState<AuthorizationReceipt | null>(null);
  const [lifecycle, setLifecycle] = useState<LifecycleStage[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: SendMoneyForm, binding?: StepUpBindingContext) {
    setLoading(true);
    setError(null);
    setResult(null);
    setDetail(null);
    setReceipt(null);
    setLifecycle(["INITIATING", "SIGNING", "VERIFYING"]);

    try {
      const response = binding ? await sendMoneyWithBinding(form, binding) : await sendMoney(form);
      setResult(response);

      const transactionId = (response.body?.transaction_id as string | undefined) ?? undefined;
      if (transactionId) {
        const detailResponse = await fetchTransactionDetail(transactionId);
        if (detailResponse.ok) {
          setDetail(detailResponse.body);
          if (detailResponse.body.authorization_passed) {
            setLifecycle((current) => [...current, "AUTHORIZED"]);
          }
          if (detailResponse.body.lifecycle_state === "EXECUTED" || response.ok) {
            setLifecycle((current) => [...current, "EXECUTED"]);
          }
        }
        const receiptResponse = await fetchReceipt(transactionId);
        if (receiptResponse.ok) {
          setReceipt(receiptResponse.body);
        }
      }
      if (!response.ok) {
        setLifecycle((current) => [...current, "BLOCKED"]);
      }
    } catch (err) {
      setLifecycle((current) => [...current, "FAILED"]);
      setError(err instanceof Error ? err.message : "Failed to submit transaction");
    } finally {
      setLoading(false);
    }
  }

  async function simulateReplay(form: SendMoneyForm) {
    setLoading(true);
    setError(null);
    setResult(null);
    setDetail(null);
    setReceipt(null);
    setLifecycle(["INITIATING", "SIGNING", "VERIFYING"]);

    try {
      const response = await replaySignedTransfer(form);
      setResult(response);

      const transactionId = (response.body?.transaction_id as string | undefined) ?? undefined;
      if (transactionId) {
        const detailResponse = await fetchTransactionDetail(transactionId);
        if (detailResponse.ok) {
          setDetail(detailResponse.body);
        }
      }
      setLifecycle((current) => [...current, "BLOCKED"]);
    } catch (err) {
      setLifecycle((current) => [...current, "FAILED"]);
      setError(err instanceof Error ? err.message : "Failed to run replay simulation");
    } finally {
      setLoading(false);
    }
  }

  async function simulateTamper(form: SendMoneyForm) {
    setLoading(true);
    setError(null);
    setResult(null);
    setDetail(null);
    setReceipt(null);
    setLifecycle(["INITIATING", "SIGNING", "VERIFYING"]);

    try {
      const response = await tamperSignedTransfer(form);
      setResult(response);

      const transactionId = (response.body?.transaction_id as string | undefined) ?? undefined;
      if (transactionId) {
        const detailResponse = await fetchTransactionDetail(transactionId);
        if (detailResponse.ok) {
          setDetail(detailResponse.body);
        }
      }
      setLifecycle((current) => [...current, "BLOCKED"]);
    } catch (err) {
      setLifecycle((current) => [...current, "FAILED"]);
      setError(err instanceof Error ? err.message : "Failed to run tamper simulation");
    } finally {
      setLoading(false);
    }
  }

  return {
    loading,
    result,
    detail,
    receipt,
    lifecycle,
    error,
    submit,
    simulateReplay,
    simulateTamper
  };
}
