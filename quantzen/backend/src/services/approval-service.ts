import { randomUUID } from "node:crypto";
import type { ApprovalTask, ApprovalTaskStatus, PaymentInstruction } from "../domain/models";
import type { InMemoryCorporateStore } from "./in-memory-store";

export class ApprovalService {
  constructor(private readonly store: InMemoryCorporateStore) {}

  createTasks(payment: PaymentInstruction, quorum: number, stepUpRequired: boolean): ApprovalTask[] {
    const candidateApprovers = this.store.entitlements.filter(
      (entry) =>
        entry.role === "checker" &&
        (entry.canApproveProducts.includes("*") || entry.canApproveProducts.includes(payment.productType))
    );

    const selected = candidateApprovers.slice(0, Math.max(1, quorum));
    const now = new Date().toISOString();
    const tasks = selected.map((approver, index) => {
      const task: ApprovalTask = {
        id: randomUUID(),
        paymentId: payment.id,
        approverId: approver.userId,
        status: "PENDING",
        requiredLevel: index + 1,
        stepUpRequired,
        createdAt: now
      };
      this.store.approvals.set(task.id, task);
      return task;
    });

    return tasks;
  }

  getPendingApprovals(approverId?: string) {
    const all = Array.from(this.store.approvals.values()).filter((task) => task.status === "PENDING");
    if (!approverId) {
      return all;
    }
    return all.filter((task) => task.approverId === approverId);
  }

  approvePayment(taskId: string, approverId: string) {
    const task = this.store.approvals.get(taskId);
    if (!task) {
      throw new Error("approval_task_not_found");
    }
    if (task.approverId !== approverId) {
      throw new Error("approver_mismatch");
    }
    if (task.status !== "PENDING") {
      throw new Error("approval_task_not_pending");
    }
    task.status = "APPROVED";
    task.completedAt = new Date().toISOString();
    this.store.approvals.set(task.id, task);
    return task;
  }

  rejectPayment(taskId: string, approverId: string) {
    const task = this.store.approvals.get(taskId);
    if (!task) {
      throw new Error("approval_task_not_found");
    }
    if (task.approverId !== approverId) {
      throw new Error("approver_mismatch");
    }
    if (task.status !== "PENDING") {
      throw new Error("approval_task_not_pending");
    }
    task.status = "REJECTED";
    task.completedAt = new Date().toISOString();
    this.store.approvals.set(task.id, task);
    return task;
  }

  escalateTask(taskId: string) {
    const task = this.store.approvals.get(taskId);
    if (!task) {
      throw new Error("approval_task_not_found");
    }
    if (task.status !== "PENDING") {
      throw new Error("approval_task_not_pending");
    }
    task.status = "ESCALATED";
    this.store.approvals.set(task.id, task);
    return task;
  }

  evaluateQuorum(paymentId: string, requiredQuorum: number): {
    approvedCount: number;
    rejectedCount: number;
    pendingCount: number;
    achieved: boolean;
    terminalState: ApprovalTaskStatus | null;
  } {
    const related = Array.from(this.store.approvals.values()).filter((task) => task.paymentId === paymentId);
    const approvedCount = related.filter((task) => task.status === "APPROVED").length;
    const rejectedCount = related.filter((task) => task.status === "REJECTED").length;
    const pendingCount = related.filter((task) => task.status === "PENDING").length;
    const achieved = approvedCount >= requiredQuorum;
    const terminalState: ApprovalTaskStatus | null = rejectedCount > 0 ? "REJECTED" : achieved ? "APPROVED" : null;

    return {
      approvedCount,
      rejectedCount,
      pendingCount,
      achieved,
      terminalState
    };
  }
}
