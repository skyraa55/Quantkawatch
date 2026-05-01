import { useMemo, useState } from "react";
import { DataTable } from "../../components/corporate/data-table";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { createPayment } from "../../services/corporateBankingService";

type BulkRow = {
  entityId: string;
  accountId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  productType: string;
  validation: "valid" | "invalid";
  message: string;
};

export function BulkPaymentsPage() {
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [status, setStatus] = useState("");

  const validRows = useMemo(() => rows.filter((row) => row.validation === "valid"), [rows]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Bulk Payments Upload</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <input
            type="file"
            accept=".csv"
            className="text-sm"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              const parsed = parseCsv(text);
              setRows(parsed);
              setStatus(`Loaded ${parsed.length} rows (${parsed.filter((row) => row.validation === "valid").length} valid)`);
            }}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={async () => {
                let created = 0;
                for (const row of validRows) {
                  const response = await createPayment({
                    entityId: row.entityId,
                    accountId: row.accountId,
                    beneficiaryId: row.beneficiaryId,
                    amount: row.amount,
                    currency: row.currency,
                    productType: row.productType
                  });
                  if (response.ok) created += 1;
                }
                setStatus(`Submitted ${created} payment instructions`);
              }}
              disabled={validRows.length === 0}
            >
              Submit Valid Rows
            </Button>
          </div>
          {status ? <p className="text-muted-foreground">{status}</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Validation Table</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={rows}
            columns={[
              { key: "entity", header: "Entity", render: (row) => row.entityId },
              { key: "account", header: "Account", render: (row) => row.accountId },
              { key: "beneficiary", header: "Beneficiary", render: (row) => row.beneficiaryId },
              { key: "amount", header: "Amount", render: (row) => `${row.currency} ${row.amount.toLocaleString("en-IN")}` },
              { key: "product", header: "Product", render: (row) => row.productType },
              { key: "validation", header: "Validation", render: (row) => `${row.validation.toUpperCase()} - ${row.message}` }
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function parseCsv(text: string): BulkRow[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const rows: BulkRow[] = [];

  for (const line of lines.slice(1)) {
    const [entityId = "", accountId = "", beneficiaryId = "", amountRaw = "0", currency = "INR", productType = ""] = line.split(",").map((part) => part.trim());
    const amount = Number(amountRaw);
    const valid = Boolean(entityId && accountId && beneficiaryId && productType && Number.isFinite(amount) && amount > 0);
    rows.push({
      entityId,
      accountId,
      beneficiaryId,
      amount,
      currency,
      productType,
      validation: valid ? "valid" : "invalid",
      message: valid ? "Ready" : "Missing required value"
    });
  }
  return rows;
}
