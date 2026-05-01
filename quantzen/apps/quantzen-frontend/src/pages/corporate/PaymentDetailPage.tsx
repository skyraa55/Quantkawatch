import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { DataTable } from "../../components/corporate/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Drawer, DrawerContent } from "../../components/ui/drawer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { fetchPaymentDetail } from "../../services/corporateBankingService";
import type { ApprovalTask, PaymentInstruction } from "../../types/corporate";

export function PaymentDetailPage() {
  const { paymentId = "" } = useParams();
  const [payment, setPayment] = useState<PaymentInstruction | null>(null);
  const [approvals, setApprovals] = useState<ApprovalTask[]>([]);
  const [showTimeline, setShowTimeline] = useState(false);

  useEffect(() => {
    if (!paymentId) return;
    fetchPaymentDetail(paymentId)
      .then((response) => {
        if (response.ok) {
          setPayment(response.body.payment);
          setApprovals(response.body.approvals);
        }
      })
      .catch(() => undefined);
  }, [paymentId]);

  if (!payment) {
    return <p className="text-sm text-muted-foreground">Select a payment from the payments list.</p>;
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="details" className="w-full">
        <TabsList>
          <TabsTrigger value="details">Payment Detail</TabsTrigger>
          <TabsTrigger value="approval">Approval Chain</TabsTrigger>
          <TabsTrigger value="release">Release + Policy</TabsTrigger>
        </TabsList>

        <TabsContent value="details">
          <Card>
            <CardHeader><CardTitle>Instruction Detail</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm md:grid-cols-2">
              <Field label="Payment ID" value={payment.id} />
              <Field label="Entity" value={payment.entityId} />
              <Field label="Account" value={payment.accountId} />
              <Field label="Beneficiary" value={payment.beneficiaryId} />
              <Field label="Amount" value={`${payment.currency} ${payment.amount.toLocaleString("en-IN")}`} />
              <Field label="Product" value={payment.productType} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approval">
          <Card>
            <CardHeader><CardTitle>Approval Chain</CardTitle></CardHeader>
            <CardContent>
              <DataTable
                rows={approvals}
                columns={[
                  { key: "approver", header: "Approver", render: (row) => row.approverId },
                  { key: "level", header: "Level", render: (row) => row.requiredLevel },
                  { key: "status", header: "Status", render: (row) => row.status },
                  { key: "stepup", header: "Step-up", render: (row) => (row.stepUpRequired ? "Required" : "Not required") },
                  { key: "completed", header: "Completed", render: (row) => row.completedAt ?? "-" }
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="release">
          <Card>
            <CardHeader><CardTitle>Release Decision Context</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm md:grid-cols-2">
              <Field label="Release State" value={payment.releaseState} />
              <Field label="Approval State" value={payment.approvalState} />
              <Field label="Protection" value={toProtectionLabel(payment.protectionState)} />
              <Field label="Policy Decision" value={payment.policyEvaluation?.decision ?? "-"} />
              <Field label="Quorum Required" value={String(payment.policyEvaluation?.quorumRequired ?? "-")} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Timeline</CardTitle>
          <button className="text-xs text-primary" onClick={() => setShowTimeline(true)}>Expand</button>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={payment.timeline.slice(-5)}
            columns={[
              { key: "at", header: "At", render: (row) => row.at },
              { key: "stage", header: "Stage", render: (row) => row.stage },
              { key: "by", header: "Actor", render: (row) => row.by },
              { key: "note", header: "Note", render: (row) => row.note }
            ]}
          />
        </CardContent>
      </Card>

      <Drawer open={showTimeline} onOpenChange={setShowTimeline}>
        <DrawerContent>
          <h3 className="mb-3 text-sm font-semibold">Full Timeline</h3>
          <DataTable
            rows={payment.timeline}
            columns={[
              { key: "at", header: "At", render: (row) => row.at },
              { key: "stage", header: "Stage", render: (row) => row.stage },
              { key: "by", header: "Actor", render: (row) => row.by },
              { key: "note", header: "Note", render: (row) => row.note }
            ]}
          />
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </>
  );
}

function toProtectionLabel(state: PaymentInstruction["protectionState"]) {
  if (state === "ENHANCED_SIGNING_REQUIRED") return "Enhanced Signing Required";
  if (state === "PROTECTED") return "Protected";
  return "Standard";
}
