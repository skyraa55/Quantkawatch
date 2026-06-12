export type DeploymentEnvironment = "local" | "uat" | "prod";
export type ServiceChannelType = "GENERIC" | "NETBANKING" | "UPI" | "CARD_CREDIT" | "CARD_DEBIT";

export type AuthorizationRequirements = {
  require_signed_request: boolean;
  require_pqc: boolean;
  require_user_context: boolean;
  require_session_context: boolean;
  require_device_context: boolean;
  require_step_up_for_amount_over?: number;
  require_second_approval_for_amount_over?: number;
};

export type ServiceRegistryEntry = {
  service_id: string;
  service_name: string;
  route_prefix: string;
  environment: DeploymentEnvironment;
  protection_enabled: boolean;
  pqc_required: boolean;
  allowed_algorithms: string[];
  required_profile: string;
  channel_type: ServiceChannelType;
  policy_id: string;
  enforcement_mode: "enforce" | "monitor" | "disabled";
  hybrid_required_components: Array<"hmac-sha256" | "rsa" | "ml-dsa">;
  authorization_requirements: AuthorizationRequirements;
  created_at: string;
  updated_at: string;
};

export type ServiceRegistryHistoryEvent = {
  id: string;
  event_type: "service_created" | "service_updated" | "service_deleted";
  service_id: string;
  service_name?: string;
  environment: DeploymentEnvironment;
  actor: string;
  changed_at: string;
  before?: ServiceRegistryEntry;
  after?: ServiceRegistryEntry;
};
