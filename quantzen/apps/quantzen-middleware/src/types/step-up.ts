export type StepUpTokenStatus = "active" | "used" | "expired" | "revoked";

export type StepUpTokenRecord = {
  token_id: string;
  token: string;
  user_id: string;
  transaction_binding_hash: string;
  profile: string;
  service_id?: string;
  purpose: string;
  status: StepUpTokenStatus;
  issued_at: string;
  expires_at: string;
  used_at?: string;
  proof: {
    type: "local-demo-rsa-sha256" | "none";
    signature?: string;
    note: string;
  };
};
