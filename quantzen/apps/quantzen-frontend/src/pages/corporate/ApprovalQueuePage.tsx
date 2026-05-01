import { useEffect, useState } from "react";
import { DataTable } from "../../components/corporate/data-table";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Drawer, DrawerContent, DrawerHeader } from "../../components/ui/drawer";
import { approveTask, escalateTask, fetchApprovals, rejectTask } from "../../services/corporateBankingService";
import { getUserContext } from "../../services/userContext";
import type { ApprovalTask } from "../../types/corporate";

export function ApprovalQueuePage() {
  const user = getUserContext();
  const [rows, setRows] = useState<ApprovalTask[]>([]);
  const [selected, setSelected] = useState<ApprovalTask | null>(null);
  const [status, setStatus] = useState("");

  async function load() {
    const response = await fetchApprovals(user.userId);
    if (response.ok) setRows(response.body.approvals);
  }

  useEffect(() => {
    void load();
  }, [user.userId]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Approval Queue</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={rows}
            onRowClick={setSelected}
            columns={[
              { key: "task", header: "Task ID", render: (row) => row.id.slice(0, 8) },
              { key: "payment", header: "Payment", render: (row) => row.paymentId.slice(0, 8) },
              { key: "approver", header: "Approver", render: (row) => row.approverId },
              { key: "level", header: "Level", render: (row) => row.requiredLevel },
              {
                key: "status",
                header: "Status",
                render: (row) => <Badge variant={row.status === "PENDING" ? "warning" : "outline"}>{row.status}</Badge>
              },
              { key: "stepup", header: "Step-up", render: (row) => (row.stepUpRequired ? "Required" : "Not required") }
            ]}
          />
          {status ? <p className="mt-3 text-sm text-muted-foreground">{status}</p> : null}
        </CardContent>
      </Card>

      <Drawer open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DrawerContent>
          <DrawerHeader>
            <h3 className="text-sm font-semibold">Approval Action Panel</h3>
          </DrawerHeader>
          {selected ? (
            <div className="space-y-4 text-sm">
              <p><span className="text-muted-foreground">Task ID:</span> {selected.id}</p>
              <p><span className="text-muted-foreground">Payment ID:</span> {selected.paymentId}</p>
              <p><span className="text-muted-foreground">Assigned Approver:</span> {selected.approverId}</p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    const response = await approveTask(selected.id, user.userId);
                    setStatus(response.ok ? `Approved ${selected.id}` : `Approve failed (HTTP ${response.status})`);
                    await load();
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const response = await rejectTask(selected.id, user.userId);
                    setStatus(response.ok ? `Rejected ${selected.id}` : `Reject failed (HTTP ${response.status})`);
                    await load();
                  }}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const response = await escalateTask(selected.id);
                    setStatus(response.ok ? `Escalated ${selected.id}` : `Escalate failed (HTTP ${response.status})`);
                    await load();
                  }}
                >
                  Escalate
                </Button>
              </div>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
