import {describe, expect, it} from 'vitest';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_CATEGORIES = new Set(['Concentration', 'Liquidity', 'Drawdown', 'Execution']);
const VALID_STATUSES = new Set(['Compliant', 'Attention']);

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function isValidWorkspaceId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 24 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function canCreatePolicy(
  workspaceId: string,
  policyId: string,
  data: Record<string, unknown>,
  parentWorkspaceExists: boolean,
  serverTimeMs: number,
): boolean {
  if (!isValidWorkspaceId(workspaceId) || !isValidId(policyId)) return false;
  if (!parentWorkspaceExists) return false;

  const requiredKeys = [
    'workspaceId',
    'title',
    'category',
    'ruleSummary',
    'thresholdValue',
    'unit',
    'currentValue',
    'enabled',
    'status',
    'walletAddress',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(data);
  if (!requiredKeys.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => requiredKeys.includes(k))) return false;

  if (!isValidWorkspaceId(data['workspaceId']) || data['workspaceId'] !== workspaceId) {
    return false;
  }
  if (typeof data['title'] !== 'string' || data['title'].length < 2 || data['title'].length > 120) {
    return false;
  }
  if (typeof data['category'] !== 'string' || !VALID_CATEGORIES.has(data['category'])) {
    return false;
  }
  if (
    typeof data['ruleSummary'] !== 'string' ||
    data['ruleSummary'].length < 3 ||
    data['ruleSummary'].length > 300
  ) {
    return false;
  }
  if (
    typeof data['thresholdValue'] !== 'number' ||
    data['thresholdValue'] < 1 ||
    data['thresholdValue'] > 100
  ) {
    return false;
  }
  if (data['unit'] !== '%') return false;
  if (
    typeof data['currentValue'] !== 'number' ||
    data['currentValue'] < 0 ||
    data['currentValue'] > 100
  ) {
    return false;
  }
  if (typeof data['enabled'] !== 'boolean') return false;
  if (typeof data['status'] !== 'string' || !VALID_STATUSES.has(data['status'])) return false;
  if (typeof data['walletAddress'] !== 'string' || data['walletAddress'].length > 64) return false;
  if (data['createdAt'] !== serverTimeMs || data['updatedAt'] !== serverTimeMs) return false;

  return true;
}

describe('VaultMind Auth-Free Workspace Security Invariants', () => {
  const serverNow = 1_760_000_000_000;
  const ws1 = 'ws-a8f31c90-4e2b-47d1-9c12-9876543210ab';
  const ws2 = 'ws-b9e42d01-5f3c-48e2-8d23-1234567890cd';
  const validPolicy = {
    workspaceId: ws1,
    title: 'SOL Concentration Cap',
    category: 'Concentration',
    ruleSummary: 'Alert above 50% allocation.',
    thresholdValue: 50,
    unit: '%',
    currentValue: 42,
    enabled: true,
    status: 'Compliant',
    walletAddress: '',
    createdAt: serverNow,
    updatedAt: serverNow,
  };

  it('rejects short or predictable workspaceId (< 24 chars)', () => {
    expect(canCreatePolicy('short-ws-id', 'pol-1', {...validPolicy, workspaceId: 'short-ws-id'}, true, serverNow)).toBe(false);
  });

  it('rejects cross-workspace workspaceId spoofing', () => {
    expect(canCreatePolicy(ws1, 'pol-1', {...validPolicy, workspaceId: ws2}, true, serverNow)).toBe(false);
  });

  it('rejects shadow / ghost fields', () => {
    expect(canCreatePolicy(ws1, 'pol-1', {...validPolicy, isAdmin: true}, true, serverNow)).toBe(false);
  });

  it('rejects poisoned document IDs', () => {
    expect(canCreatePolicy(ws1, 'bad$id..!', validPolicy, true, serverNow)).toBe(false);
  });

  it('rejects forged client timestamps', () => {
    expect(canCreatePolicy(ws1, 'pol-1', {...validPolicy, createdAt: serverNow - 5000}, true, serverNow)).toBe(false);
  });

  it('rejects orphaned subcollection writes when parent workspace doc does not exist', () => {
    expect(canCreatePolicy(ws1, 'pol-1', validPolicy, false, serverNow)).toBe(false);
  });

  it('rejects out-of-bounds threshold or oversized title', () => {
    expect(canCreatePolicy(ws1, 'pol-1', {...validPolicy, thresholdValue: 999}, true, serverNow)).toBe(false);
    expect(canCreatePolicy(ws1, 'pol-1', {...validPolicy, title: 'x'.repeat(121)}, true, serverNow)).toBe(false);
  });

  it('accepts strictly validated workspace-scoped policy payload without user auth', () => {
    expect(canCreatePolicy(ws1, 'pol-1', validPolicy, true, serverNow)).toBe(true);
  });
});
