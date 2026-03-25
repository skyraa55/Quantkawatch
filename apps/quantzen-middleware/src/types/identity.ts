import type { DeploymentEnvironment } from "./service-registry";

export type UserIdentityStatus = "active" | "inactive";
export type TransactionChannel = "netbanking" | "mobile" | "corporate" | "upi" | "card_credit" | "card_debit" | "generic";

export type UserIdentityEntry = {
  user_id: string;
  user_key_id: string;
  user_status: UserIdentityStatus;
  allowed_channels: TransactionChannel[];
  linked_device_ids: string[];
  environment: DeploymentEnvironment;
  created_at: string;
  updated_at: string;
};
