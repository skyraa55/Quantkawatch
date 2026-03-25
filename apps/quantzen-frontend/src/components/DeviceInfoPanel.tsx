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
    <section className="panel mini">
      <h3>Device Context</h3>
      <p><strong>Device:</strong> {deviceId ?? "-"}</p>
      <p><strong>TPM Key:</strong> {tpmKeyId ?? "-"}</p>
      <p><strong>Attestation:</strong> {tpmAttestation ?? "-"}</p>
    </section>
  );
}
