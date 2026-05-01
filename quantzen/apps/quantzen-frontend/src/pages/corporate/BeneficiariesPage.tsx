import { useEffect, useState } from "react";
import { DataTable } from "../../components/corporate/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Drawer, DrawerContent, DrawerHeader } from "../../components/ui/drawer";
import { fetchBeneficiaries } from "../../services/corporateBankingService";
import type { Beneficiary } from "../../types/corporate";

export function BeneficiariesPage() {
  const [rows, setRows] = useState<Beneficiary[]>([]);
  const [selected, setSelected] = useState<Beneficiary | null>(null);

  useEffect(() => {
    fetchBeneficiaries()
      .then((response) => {
        if (response.ok) setRows(response.body.beneficiaries);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Beneficiaries</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={rows}
            onRowClick={setSelected}
            columns={[
              { key: "id", header: "ID", render: (row) => row.id },
              { key: "name", header: "Name", render: (row) => row.name },
              { key: "risk", header: "Risk Flag", render: (row) => row.riskFlag },
              { key: "first", header: "First Use", render: (row) => (row.firstUse ? "Yes" : "No") }
            ]}
          />
        </CardContent>
      </Card>

      <Drawer open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DrawerContent>
          <DrawerHeader>
            <h3 className="text-sm font-semibold">Beneficiary Detail</h3>
          </DrawerHeader>
          {selected ? (
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">ID</span><span>{selected.id}</span>
              <span className="text-muted-foreground">Name</span><span>{selected.name}</span>
              <span className="text-muted-foreground">Account</span><span>{selected.accountDetails.accountNumber ?? "-"}</span>
              <span className="text-muted-foreground">IFSC</span><span>{selected.accountDetails.ifsc ?? "-"}</span>
              <span className="text-muted-foreground">UPI</span><span>{selected.accountDetails.upiId ?? "-"}</span>
              <span className="text-muted-foreground">Risk</span><span>{selected.riskFlag}</span>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
