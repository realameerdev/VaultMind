# VaultMind Security Specification (Auth-Free Capability Workspace)

## 1. Data Invariants

1. **Zero-Auth Capability Isolation**: VaultMind requires no user login or Firebase Auth account. Data is partitioned under `/workspaces/{workspaceId}`, where `workspaceId` is a high-entropy client-generated capability token (24–128 chars, `^[a-zA-Z0-9_-]+$`).
2. **Non-Enumerability (`allow list: if false`)**: Top-level `/workspaces/{workspaceId}` explicitly disables `list` queries so callers cannot enumerate or scan workspace IDs. Only direct `get` with exact knowledge of the `workspaceId` is allowed.
3. **Zero PII Policy**: No email addresses, auth UIDs, display names, or personal identifiers are stored anywhere in Firestore.
4. **Parent Workspace Gate Integrity**: No policy or alert under `/workspaces/{workspaceId}/policies/{policyId}` or `/workspaces/{workspaceId}/alerts/{alertId}` can be created, updated, or deleted unless the parent `/workspaces/{workspaceId}` document exists (`exists(...)` + `workspaceId` match).
5. **Strict Key & Bounds Validation**: Every entity enforces `keys().hasAll(...) && keys().hasOnly(...)`, rejects unknown/ghost keys, and constrains string `.size()`, numeric ranges, and enum sets.
6. **Immutable Ownership & Server Timestamps**: `workspaceId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
7. **Scoped Subcollection Listing & Granular Updates**: Subcollection `list` requires `existing().workspaceId == workspaceId` with valid `workspaceId` format; `update` restricts modifications via `affectedKeys().hasOnly(...)` action branches.

## 2. Adversarial Payloads

| # | Attack Vector | Collection / Operation | Expected Result |
|---|---------------|------------------------|-----------------|
| 1 | Workspace enumeration / collection scan | `/workspaces` (list) | `PERMISSION_DENIED` |
| 2 | Short or predictable `workspaceId` (< 24 chars) | `/workspaces/short-id` (create/get) | `PERMISSION_DENIED` |
| 3 | Cross-workspace `workspaceId` spoofing | `/workspaces/{ws1}/policies/pol-1` (`workspaceId: ws2`) | `PERMISSION_DENIED` |
| 4 | Shadow / ghost field injection (`isAdmin: true`) | `/workspaces/{ws1}/policies/pol-1` (create) | `PERMISSION_DENIED` |
| 5 | Path variable ID poisoning (invalid characters / > 128 chars) | `/workspaces/{ws1}/policies/bad$id..!` (create) | `PERMISSION_DENIED` |
| 6 | Client-forged timestamp (`createdAt` != `request.time`) | `/workspaces/{ws1}/policies/pol-1` (create) | `PERMISSION_DENIED` |
| 7 | Orphaned subcollection write (parent workspace missing) | `/workspaces/{ws1}/policies/pol-1` (create) | `PERMISSION_DENIED` |
| 8 | Out-of-bounds value / oversized string (`thresholdValue: 999` or title > 120 chars) | `/workspaces/{ws1}/policies/pol-1` (create/update) | `PERMISSION_DENIED` |
