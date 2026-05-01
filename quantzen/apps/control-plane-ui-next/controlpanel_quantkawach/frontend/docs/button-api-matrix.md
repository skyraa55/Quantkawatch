# Control Panel Button -> FE Handler -> API -> Backend Mapping

## Legend
- `FE handler`: React function handling click/event.
- `API client`: wrapper in `src/api/controlPlane.ts`.
- `Backend route`: Fastify route in middleware.
- `Backend function`: service method called by that route.

## Dashboard (`/dashboard`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Auto refresh telemetry (5s) | `load()` in `ControlCenterPage.tsx` | `fetchAuditLogs()` (`GET /api/audit/logs`), `fetchAuditReport()` (`GET /api/audit/report`), `fetchPolicyConfig()` (`GET /api/policies`), `fetchServicePosture()` (`GET /api/services/posture`) | `/api/audit/logs`, `/api/audit/report`, `/api/policies`, `/api/services/posture` | `auditLogService.list/stats/report`, `policyService.getConfig/getPolicySets`, `serviceRegistry.list` |

## Transactions (`/transactions`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Refresh button | `load()` | `fetchAuditLogs()` (`GET /api/audit/logs`) | `/api/audit/logs` | `auditLogService.list`, `auditLogService.stats` |
| View button on row | `openDetail(id)` | `fetchTransactionDetail(id)` (`GET /api/transactions/:id`) | `/api/transactions/:id` | `auditLogService.getById/list`, `receiptService.getByTransactionId` |

## Security Events (`/security-events`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial events load | `useEffect` body | `fetchAuditReport()` (`GET /api/audit/report`) | `/api/audit/report` | `auditLogService.report` |

## Services (`/services`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Refresh button | `load()` | `fetchServices(env)` (`GET /api/services?environment=`), `fetchAuditReport()` (`GET /api/audit/report`), `fetchPolicyDiagnostics()` (`GET /api/policies/diagnostics`) | `/api/services`, `/api/audit/report`, `/api/policies/diagnostics` | `serviceRegistry.list`, `auditLogService.report`, `policyService.diagnostics(serviceRegistry.list(...))` |
| Create Service | `onCreate()` | `createService(payload)` (`POST /api/services`) | `/api/services` | `serviceRegistry.create` |
| Configure button | `setEditing({...s})` | none (UI state) | none | none |
| Save Service Changes | `onSaveEdit()` | `updateService(serviceId,payload)` (`PUT /api/services/:serviceId`) | `/api/services/:serviceId` | `serviceRegistry.update` |
| Cancel Edit | `setEditing(null)` | none | none | none |

## Policies (`/policies`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Refresh button | `load()` | `fetchPolicyConfig()` (`GET /api/policies`), `fetchPolicyHistory()` (`GET /api/policies/history`), `fetchPolicyDiagnostics()` (`GET /api/policies/diagnostics`) | `/api/policies`, `/api/policies/history`, `/api/policies/diagnostics` | `policyService.getConfig/getPolicySets/history/diagnostics` |
| Save Policy JSON | `save()` | `updatePolicyConfig(policy)` (`PUT /api/policies`, header `x-qz-admin-key`) | `/api/policies` | `policyService.updateConfig` |
| Rollback button | `rollback(historyId)` | `rollbackPolicyConfig(historyId)` (`POST /api/policies/rollback`, header `x-qz-admin-key`) | `/api/policies/rollback` | `policyService.rollbackTo` |

## Crypto (`/crypto`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial load | `useEffect` body | `fetchCryptoCapabilities()` (`GET /api/crypto/capabilities`) | `/api/crypto/capabilities` | `cryptoServices.capabilities` (read) |

## Keys (`/keys`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Environment change load | `useEffect` on `environment` | `fetchKeys(environment)` (`GET /api/keys?environment=`) | `/api/keys` | `keyRegistry.list` |

## Identities (`/identities`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial load | `useEffect` body | `fetchIdentities("local")` (`GET /api/identities?environment=local`) | `/api/identities` | `identityRegistry.list` |

## Devices (`/devices`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial load | `useEffect` body | `fetchDevices("local")` (`GET /api/devices?environment=local`) | `/api/devices` | `deviceRegistry.list` |

## Sessions (`/sessions`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial load | `useEffect` body | `fetchSessions()` (`GET /api/sessions`) | `/api/sessions` | `sessionContextService.list` |

## Step-Up (`/step-up`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Initial load | `useEffect` body | `fetchStepUpTokens()` (`GET /api/stepup/tokens`) | `/api/stepup/tokens` | `stepUpTokenService.list` |

## Admin Management (`/admin-management`)
| UI Action | FE handler | API client (HTTP) | Backend route | Backend function |
|---|---|---|---|---|
| Approve/Reject admin | `approveAdmin/rejectAdmin` (Zustand actions) | none (currently local) | none | none |
| Toggle permissions | `togglePermission` (Zustand action) | none (currently local) | none | none |
| Suspend/Activate admin | `suspendAdmin/activateAdmin` (Zustand action) | none (currently local) | none | none |

## Auth Pages (Login/Register/2FA/Device Trust)
These are currently demo/local flow in Zustand and do not call middleware auth endpoints yet.

## Source Pointers
- FE API client: `src/api/controlPlane.ts`
- Main backend routes: `apps/quantzen-middleware/src/core/build-app.ts`
- Legacy compat routes: `apps/quantzen-middleware/src/core/frontend-compat-routes.ts`
