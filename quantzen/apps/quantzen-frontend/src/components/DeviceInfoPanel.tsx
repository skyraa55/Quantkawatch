import { BadgeCheck, Fingerprint, Shield } from "lucide-react";

export function DeviceInfoPanel({
  deviceId,
  tpmKeyId,
  tpmAttestation
}: {
  deviceId?: string;
  tpmKeyId?: string;
  tpmAttestation?: string;
}) {
  return (
    <section className="panel mini context-card">
      <h3>
        <Shield size={15} /> Device Context
      </h3>
      <p><strong>Device:</strong> {deviceId ?? "-"}</p>
      <p><strong>TPM Key:</strong> {tpmKeyId ?? "-"}</p>
      <p><strong>Attestation:</strong> {tpmAttestation ?? "-"}</p>
      <div className="status-pill ok">
        <BadgeCheck size={13} />
        <span>Device Verified</span>
      </div>
      <div className="status-pill">
        <Fingerprint size={13} />
        <span>TPM Active</span>
      </div>
    </section>
  );
}
