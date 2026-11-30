import type {
  AppSettings,
  AuditLogEntry,
  AuditStatus,
  AuthStatusResponse,
  BackupRecordMeta,
  BudgetSnapshot,
  ImportHistoryEntry,
  QuarterlySnapshotEntry,
  UserAccount,
} from '../types/budget';

export interface WorkspacePayload {
  snapshots: BudgetSnapshot[];
  activeSnapshotId: string;
  importHistory: ImportHistoryEntry[];
  settings: AppSettings;
  baselineSnapshotId: string;
}

export interface AuthSessionResponse {
  user: UserAccount;
  token: string;
  idleTimeoutMs: number;
  expiresAt: string;
}

// Token sesi disimpan HANYA di memori JavaScript (tidak pernah di localStorage / sessionStorage)
let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: ((reason?: string, message?: string) => void) | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function registerUnauthorizedHandler(
  handler: (reason?: string, message?: string) => void,
): void {
  unauthorizedHandler = handler;
}

export function purgeLegacySensitiveBrowserStorage(): void {
  const legacyKeys = [
    'sipanggar_snapshots_v1',
    'sipanggar_active_snapshot_id_v1',
    'sipanggar_import_history_v1',
    'sipanggar_settings_v1',
    'sipanggar_active_user_v1',
  ];
  try {
    for (const k of legacyKeys) {
      localStorage.removeItem(k);
    }
    sessionStorage.clear();
  } catch {
    // Abaikan jika browser membatasi akses storage
  }
}

export class ApiError extends Error {
  status: number;
  reason?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;

  constructor(
    message: string,
    status: number,
    extra?: {
      reason?: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    },
  ) {
    super(message);
    this.status = status;
    this.reason = extra?.reason;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.remainingAttempts = extra?.remainingAttempts;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  config?: { skipAuth?: boolean; suppressUnauthorizedCallback?: boolean },
): Promise<T> {
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!config?.skipAuth && inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (res.status === 401 && !config?.skipAuth && !config?.suppressUnauthorizedCallback) {
      inMemoryAuthToken = null;
      unauthorizedHandler?.(undefined, 'Sesi tidak valid.');
    }
    throw new ApiError(
      'Layanan backend SIPANGGAR tidak aktif pada alamat ini. Jalankan aplikasi melalui server Node.js (npm start) atau URL aplikasi resmi.',
      res.ok ? 503 : res.status,
    );
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errMsg =
      (data as { error?: string; message?: string }).error ||
      (data as { message?: string }).message ||
      `Permintaan gagal (HTTP ${res.status}).`;
    const reason = (data as { reason?: string }).reason;

    if (res.status === 401 && !config?.skipAuth && !config?.suppressUnauthorizedCallback) {
      inMemoryAuthToken = null;
      unauthorizedHandler?.(reason, errMsg);
    }

    throw new ApiError(errMsg, res.status, {
      reason,
      retryAfterSeconds: (data as { retryAfterSeconds?: number }).retryAfterSeconds,
      remainingAttempts: (data as { remainingAttempts?: number }).remainingAttempts,
    });
  }

  return data as T;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiRequest<AuthStatusResponse>('/api/auth/status', { method: 'GET' }, { skipAuth: true });
}

export async function setupInitialPasswords(
  adminPassword: string,
  pimpinanPassword: string,
): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>(
    '/api/auth/setup',
    {
      method: 'POST',
      body: JSON.stringify({ adminPassword, pimpinanPassword }),
    },
    { skipAuth: true },
  );
  inMemoryAuthToken = res.token;
  return res;
}

export async function loginWithCredentials(
  username: string,
  password: string,
): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    },
    { skipAuth: true },
  );
  inMemoryAuthToken = res.token;
  return res;
}

export async function logoutFromServer(
  reason: 'manual' | 'idle_timeout' = 'manual',
): Promise<void> {
  const token = inMemoryAuthToken;
  inMemoryAuthToken = null;
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });
  } catch {
    // Tetap pastikan sesi lokal dibersihkan meski jaringan terputus
  }
}

export async function pingServerSession(passive = true): Promise<boolean> {
  if (!inMemoryAuthToken) return false;
  try {
    await apiRequest(
      `/api/auth/session${passive ? '?passive=1' : ''}`,
      { method: 'GET' },
    );
    return true;
  } catch {
    return false;
  }
}

export async function changeUserPasswordApi(
  targetUserId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; message: string }> {
  return apiRequest<{ ok: boolean; message: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ targetUserId, currentPassword, newPassword }),
  });
}

export async function fetchWorkspaceState(): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace', { method: 'GET' });
}

export async function commitSnapshotImportApi(
  snapshot: BudgetSnapshot,
  historyEntry: ImportHistoryEntry,
): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/snapshots/import', {
    method: 'POST',
    body: JSON.stringify({ snapshot, historyEntry }),
  });
}

export async function selectActiveSnapshotApi(
  snapshotId: string,
): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/snapshots/select', {
    method: 'POST',
    body: JSON.stringify({ snapshotId }),
  });
}

export async function deleteSnapshotApi(
  snapshotId: string,
): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>(
    `/api/snapshots/${encodeURIComponent(snapshotId)}`,
    { method: 'DELETE' },
  );
}

export async function updateQuarterlyApi(
  snapshotId: string,
  quarterlyData: QuarterlySnapshotEntry[],
  historisLengkap: boolean,
): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>(
    `/api/snapshots/${encodeURIComponent(snapshotId)}/quarterly`,
    {
      method: 'PUT',
      body: JSON.stringify({ quarterlyData, historisLengkap }),
    },
  );
}

export async function saveSettingsApi(
  settings: AppSettings,
  clearRemoteToken = false,
): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify({ settings, clearRemoteToken }),
  });
}

export async function resetWorkspaceBaselineApi(): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace/reset', {
    method: 'POST',
  });
}

export async function syncSnapshotRemoteApi(
  snapshotId: string,
  remoteEndpointUrl: string,
  remoteApiToken: string,
): Promise<{ ok: boolean; message: string; workspace?: WorkspacePayload }> {
  return apiRequest<{ ok: boolean; message: string; workspace?: WorkspacePayload }>(
    '/api/sync',
    {
      method: 'POST',
      body: JSON.stringify({ snapshotId, remoteEndpointUrl, remoteApiToken }),
    },
  );
}

export async function fetchGoogleSheetProxyApi(
  url: string,
): Promise<{ contentBase64: string; contentType: string; byteLength: number }> {
  return apiRequest<{ contentBase64: string; contentType: string; byteLength: number }>(
    '/api/import/fetch-gsheet',
    {
      method: 'POST',
      body: JSON.stringify({ url }),
    },
  );
}

export async function fetchAuditLogsApi(params?: {
  action?: string;
  status?: AuditStatus | '';
  limit?: number;
}): Promise<AuditLogEntry[]> {
  const qs = new URLSearchParams();
  if (params?.action && params.action !== 'ALL') qs.set('action', params.action);
  if (params?.status) qs.set('status', params.status);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  const data = await apiRequest<{ logs: AuditLogEntry[] }>(
    `/api/audit${query ? `?${query}` : ''}`,
    { method: 'GET' },
  );
  return data.logs;
}

export async function fetchBackupsApi(): Promise<BackupRecordMeta[]> {
  const data = await apiRequest<{ backups: BackupRecordMeta[] }>('/api/backups', {
    method: 'GET',
  });
  return data.backups;
}

export async function createBackupApi(note?: string): Promise<{
  backup: BackupRecordMeta;
  backups: BackupRecordMeta[];
}> {
  return apiRequest<{ backup: BackupRecordMeta; backups: BackupRecordMeta[] }>(
    '/api/backups',
    {
      method: 'POST',
      body: JSON.stringify({ note }),
    },
  );
}

export async function downloadBackupApi(backupId: string): Promise<void> {
  if (!inMemoryAuthToken) {
    throw new Error('Sesi tidak aktif.');
  }
  const res = await fetch(
    `/api/backups/${encodeURIComponent(backupId)}/download`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${inMemoryAuthToken}`,
      },
    },
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Gagal mengunduh berkas backup.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SIPANGGAR_Backup_${backupId}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function restoreBackupApi(backupId: string): Promise<{
  workspace: WorkspacePayload;
  backups: BackupRecordMeta[];
}> {
  return apiRequest<{ workspace: WorkspacePayload; backups: BackupRecordMeta[] }>(
    `/api/backups/${encodeURIComponent(backupId)}/restore`,
    { method: 'POST' },
  );
}
