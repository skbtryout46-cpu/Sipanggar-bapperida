import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  authenticateLogin,
  changeUserPassword,
  getAuthStatus,
  revokeSessionToken,
  setupInitialCredentials,
  verifySessionToken,
} from './server/authStore.ts';
import { appendAuditLog, listAuditLogs } from './server/auditStore.ts';
import {
  createBackup,
  listBackups,
  readVerifiedBackup,
  restoreFromBackup,
  startPeriodicBackupScheduler,
} from './server/backupStore.ts';
import {
  getClientIp,
  isValidSafeId,
  sanitizeDeep,
  securityHeadersMiddleware,
  validateSafeExternalUrl,
} from './server/security.ts';
import {
  commitSnapshotImport,
  deleteSnapshotById,
  getSanitizedWorkspaceForClient,
  getWorkspaceState,
  resetWorkspaceToOfficialBaseline,
  selectActiveSnapshot,
  updateSnapshotQuarterly,
  updateWorkspaceSettings,
} from './server/workspaceStore.ts';
import type { AuditStatus, UserAccount } from './src/types/budget.ts';

interface AuthContext {
  token: string;
  user: UserAccount;
  expiresAt: number;
  lastActivityAt: number;
}

interface AuthenticatedRequest extends Request {
  authContext?: AuthContext;
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return undefined;
  const match = header.match(/^Bearer\s+([a-fA-F0-9]{32,128})$/);
  return match ? match[1] : undefined;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  const ip = getClientIp(req);
  const touchActivity = req.query.passive !== '1';
  const result = verifySessionToken(token, ip, { touchActivity });

  if (!result.ok) {
    res.status(401).json({
      error: result.message,
      reason: result.reason,
    });
    return;
  }

  req.authContext = {
    token: token!,
    user: result.session.user,
    expiresAt: result.session.expiresAt,
    lastActivityAt: result.session.lastActivityAt,
  };
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const ctx = req.authContext;
  if (!ctx) {
    res.status(401).json({ error: 'Autentikasi diperlukan.' });
    return;
  }
  if (ctx.user.role !== 'admin') {
    appendAuditLog({
      userId: ctx.user.id,
      username: ctx.user.username,
      namaLengkap: ctx.user.namaLengkap,
      role: ctx.user.role,
      action: 'ACCESS_DENIED',
      target: req.originalUrl,
      status: 'ditolak',
      ipAddress: getClientIp(req),
      detail: `Akun peran ${ctx.user.role} mencoba mengakses fungsi khusus Admin Keuangan.`,
    });
    res.status(403).json({
      error: 'Akses ditolak. Fitur ini hanya tersedia untuk Admin Keuangan.',
    });
    return;
  }
  next();
}

async function fetchExternalWithSafeRedirects(
  initialUrl: string,
  allowedHosts: string[] | undefined,
  init: RequestInit,
  maxRedirects = 3,
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await validateSafeExternalUrl(currentUrl, allowedHosts);
    if (!check.ok) {
      throw new Error(check.error);
    }

    const res = await fetch(check.url.toString(), {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) {
        throw new Error('Respons pengalihan eksternal tidak memiliki tujuan.');
      }
      currentUrl = new URL(loc, check.url).toString();
      continue;
    }
    return res;
  }
  throw new Error('Terlalu banyak pengalihan URL eksternal.');
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '5mb' }));

  // Tangani payload JSON tidak valid dengan rapi
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && req.path.startsWith('/api/')) {
      res.status(400).json({ error: 'Format JSON permintaan tidak valid.' });
      return;
    }
    next(err);
  });

  // Inisialisasi workspace & jadwal backup berkala otomatis
  getWorkspaceState();
  startPeriodicBackupScheduler((meta) => {
    appendAuditLog({
      userId: 'system',
      username: 'system',
      namaLengkap: 'Sistem SIPANGGAR',
      role: 'admin',
      action: 'BACKUP_CREATED',
      target: meta.id,
      status: 'berhasil',
      ipAddress: '127.0.0.1',
      detail: `${meta.note} (${meta.snapshotCount} snapshot).`,
    });
  });

  // --- AUTHENTICATION ENDPOINTS ---
  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  app.post('/api/auth/setup', (req, res) => {
    const body = sanitizeDeep(req.body || {}) as {
      adminPassword?: string;
      pimpinanPassword?: string;
    };
    const result = setupInitialCredentials(
      String(body.adminPassword ?? ''),
      String(body.pimpinanPassword ?? ''),
      getClientIp(req),
    );
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({
      user: result.user,
      token: result.token,
      idleTimeoutMs: result.idleTimeoutMs,
      expiresAt: result.expiresAt,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = sanitizeDeep(req.body || {}) as {
      username?: string;
      password?: string;
    };
    const result = authenticateLogin(
      String(body.username ?? ''),
      String(body.password ?? ''),
      getClientIp(req),
    );
    if (!result.ok) {
      res.status(result.statusCode).json({
        error: result.error,
        retryAfterSeconds: result.retryAfterSeconds,
        remainingAttempts: result.remainingAttempts,
      });
      return;
    }
    res.json({
      user: result.user,
      token: result.token,
      idleTimeoutMs: result.idleTimeoutMs,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res) => {
    const ctx = req.authContext!;
    res.json({
      user: ctx.user,
      expiresAt: new Date(ctx.expiresAt).toISOString(),
      lastActivityAt: new Date(ctx.lastActivityAt).toISOString(),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    const body = sanitizeDeep(req.body || {}) as { reason?: string };
    const reason = body.reason === 'idle_timeout' ? 'idle_timeout' : 'manual';
    revokeSessionToken(token, getClientIp(req), reason);
    res.json({ ok: true });
  });

  app.post(
    '/api/auth/change-password',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as {
        targetUserId?: string;
        currentPassword?: string;
        newPassword?: string;
      };
      const result = changeUserPassword(
        ctx.user,
        String(body.targetUserId ?? ctx.user.id),
        String(body.currentPassword ?? ''),
        String(body.newPassword ?? ''),
        ctx.token,
        getClientIp(req),
      );
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
    },
  );

  // --- WORKSPACE DATA ENDPOINTS (AUTH REQUIRED) ---
  app.get('/api/workspace', requireAuth, (_req, res) => {
    res.json(getSanitizedWorkspaceForClient());
  });

  app.post(
    '/api/snapshots/import',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as {
        snapshot?: unknown;
        historyEntry?: unknown;
      };

      const safetyMeta = createBackup(
        'pra_perubahan',
        ctx.user.namaLengkap,
        'Backup otomatis sebelum impor data Excel baru',
      );
      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'BACKUP_CREATED',
        target: safetyMeta.id,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: safetyMeta.note,
      });

      const result = commitSnapshotImport(
        body.snapshot,
        body.historyEntry,
        ctx.user.namaLengkap,
        ctx.user.jabatan,
      );

      if (!result.ok) {
        appendAuditLog({
          userId: ctx.user.id,
          username: ctx.user.username,
          namaLengkap: ctx.user.namaLengkap,
          role: ctx.user.role,
          action: 'IMPORT_SNAPSHOT',
          target: 'Kertas Kerja Excel',
          status: 'gagal',
          ipAddress: getClientIp(req),
          detail: result.error,
        });
        res.status(400).json({ error: result.error });
        return;
      }

      const newestSnap = result.state.snapshots[0];
      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'IMPORT_SNAPSHOT',
        target: newestSnap.sumberBerkas,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Mengimpor ${newestSnap.items.length} baris rekening untuk TA ${newestSnap.tahunAnggaran} (ID: ${newestSnap.id}).`,
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  app.post(
    '/api/snapshots/select',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as { snapshotId?: string };
      const snapshotId = String(body.snapshotId ?? '').trim();
      if (!isValidSafeId(snapshotId)) {
        res.status(400).json({ error: 'ID snapshot tidak valid.' });
        return;
      }

      const result = selectActiveSnapshot(snapshotId);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'SELECT_SNAPSHOT',
        target: snapshotId,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Mengaktifkan snapshot periode ${snapshotId} sebagai data utama dashboard.`,
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  app.delete(
    '/api/snapshots/:id',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const snapshotId = String(req.params.id ?? '').trim();
      if (!isValidSafeId(snapshotId)) {
        res.status(400).json({ error: 'ID snapshot tidak valid.' });
        return;
      }

      createBackup(
        'pra_perubahan',
        ctx.user.namaLengkap,
        `Backup otomatis sebelum penghapusan snapshot ${snapshotId}`,
      );

      const result = deleteSnapshotById(snapshotId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'DELETE_SNAPSHOT',
        target: result.deletedName,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Menghapus snapshot "${result.deletedName}" (${snapshotId}).`,
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  app.put(
    '/api/snapshots/:id/quarterly',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const snapshotId = String(req.params.id ?? '').trim();
      if (!isValidSafeId(snapshotId)) {
        res.status(400).json({ error: 'ID snapshot tidak valid.' });
        return;
      }
      const body = sanitizeDeep(req.body || {}) as {
        quarterlyData?: unknown;
        historisLengkap?: boolean;
      };

      const result = updateSnapshotQuarterly(
        snapshotId,
        body.quarterlyData,
        Boolean(body.historisLengkap),
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'UPDATE_QUARTERLY',
        target: snapshotId,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: 'Memperbarui validasi realisasi kumulatif Triwulan I–IV.',
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  app.put(
    '/api/settings',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as {
        settings?: unknown;
        clearRemoteToken?: boolean;
      };

      const result = updateWorkspaceSettings(
        body.settings ?? body,
        Boolean(body.clearRemoteToken),
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'UPDATE_SETTINGS',
        target: 'Pengaturan SIPANGGAR',
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Memperbarui konfigurasi aplikasi (ambang ${result.state.settings.ambangRealisasiBaik}%, fase ${result.state.settings.faseAnggaranAktif}, mode ${result.state.settings.storageMode}).`,
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  app.post(
    '/api/workspace/reset',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      createBackup(
        'pra_perubahan',
        ctx.user.namaLengkap,
        'Backup otomatis sebelum pemulihan data awal resmi',
      );
      resetWorkspaceToOfficialBaseline();

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'RESET_BASELINE',
        target: 'Workspace SIPANGGAR',
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: 'Memulihkan workspace ke data baseline resmi awal.',
      });

      res.json(getSanitizedWorkspaceForClient());
    },
  );

  // --- SECURE OUTBOUND PROXIES (SSRF PROTECTED, ADMIN ONLY) ---
  app.post(
    '/api/import/fetch-gsheet',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as { url?: string };
      const rawUrl = String(body.url ?? '').trim();

      try {
        const externalRes = await fetchExternalWithSafeRedirects(
          rawUrl,
          ['docs.google.com', 'googleusercontent.com'],
          { method: 'GET' },
        );

        const contentType = externalRes.headers.get('content-type') || '';
        if (!externalRes.ok) {
          res.status(502).json({
            error: `Gagal mengambil data spreadsheet (HTTP ${externalRes.status}). Pastikan Google Spreadsheet telah dipublikasikan ke web (format CSV).`,
          });
          return;
        }
        if (contentType.includes('text/html')) {
          res.status(400).json({
            error:
              'Google mengembalikan halaman HTML/Login, bukan data CSV. Gunakan menu File → Bagikan → Publikasikan ke web (CSV) di Google Sheets.',
          });
          return;
        }

        const arrBuf = await externalRes.arrayBuffer();
        if (arrBuf.byteLength > 10 * 1024 * 1024) {
          res.status(413).json({
            error: 'Ukuran berkas spreadsheet melebihi batas maksimum 10 MB.',
          });
          return;
        }

        const base64 = Buffer.from(arrBuf).toString('base64');
        res.json({
          contentBase64: base64,
          contentType,
          byteLength: arrBuf.byteLength,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal mengakses URL Google Spreadsheet.';
        appendAuditLog({
          userId: ctx.user.id,
          username: ctx.user.username,
          namaLengkap: ctx.user.namaLengkap,
          role: ctx.user.role,
          action: 'IMPORT_GSHEET_FETCH',
          target: rawUrl.slice(0, 140),
          status: 'gagal',
          ipAddress: getClientIp(req),
          detail: message,
        });
        res.status(400).json({ error: message });
      }
    },
  );

  app.post(
    '/api/sync',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as {
        snapshotId?: string;
        remoteEndpointUrl?: string;
        remoteApiToken?: string;
      };
      const state = getWorkspaceState();
      const targetUrl = String(
        body.remoteEndpointUrl ?? state.settings.remoteEndpointUrl ?? '',
      ).trim();

      if (!targetUrl) {
        res.status(400).json({
          error:
            'URL endpoint Google Apps Script / REST API belum dikonfigurasi pada menu Pengaturan.',
        });
        return;
      }

      const incomingToken = String(body.remoteApiToken ?? '').trim();
      const effectiveToken =
        incomingToken && !/^•+$/.test(incomingToken)
          ? incomingToken
          : state.settings.remoteApiToken;

      const snapshot =
        state.snapshots.find((s) => s.id === body.snapshotId) ||
        state.snapshots.find((s) => s.id === state.activeSnapshotId) ||
        state.snapshots[0];

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (effectiveToken) {
          headers.Authorization = `Bearer ${effectiveToken}`;
        }

        const remoteRes = await fetchExternalWithSafeRedirects(
          targetUrl,
          undefined,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              action: 'save_snapshot',
              snapshot,
            }),
          },
        );

        if (!remoteRes.ok) {
          const msg = `Server remote mengembalikan status ${remoteRes.status} (${remoteRes.statusText}).`;
          appendAuditLog({
            userId: ctx.user.id,
            username: ctx.user.username,
            namaLengkap: ctx.user.namaLengkap,
            role: ctx.user.role,
            action: 'REMOTE_SYNC',
            target: targetUrl.slice(0, 140),
            status: 'gagal',
            ipAddress: getClientIp(req),
            detail: msg,
          });
          res.status(502).json({ ok: false, message: msg });
          return;
        }

        const nowIso = new Date().toISOString();
        updateWorkspaceSettings({
          ...state.settings,
          remoteEndpointUrl: targetUrl,
          remoteApiToken: effectiveToken,
          lastSyncedAt: nowIso,
        });

        appendAuditLog({
          userId: ctx.user.id,
          username: ctx.user.username,
          namaLengkap: ctx.user.namaLengkap,
          role: ctx.user.role,
          action: 'REMOTE_SYNC',
          target: targetUrl.slice(0, 140),
          status: 'berhasil',
          ipAddress: getClientIp(req),
          detail: `Snapshot ${snapshot.id} berhasil disinkronkan ke endpoint remote.`,
        });

        res.json({
          ok: true,
          message: 'Snapshot berhasil dikirim ke endpoint remote secara aman melalui server.',
          workspace: getSanitizedWorkspaceForClient(),
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal menghubungi endpoint remote.';
        appendAuditLog({
          userId: ctx.user.id,
          username: ctx.user.username,
          namaLengkap: ctx.user.namaLengkap,
          role: ctx.user.role,
          action: 'REMOTE_SYNC',
          target: targetUrl.slice(0, 140),
          status: 'gagal',
          ipAddress: getClientIp(req),
          detail: msg,
        });
        res.status(400).json({ ok: false, message: msg });
      }
    },
  );

  // --- AUDIT TRAIL & BACKUP ENDPOINTS (ADMIN ONLY) ---
  app.get('/api/audit', requireAuth, requireAdmin, (req, res) => {
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status = (
      statusRaw && ['berhasil', 'gagal', 'ditolak'].includes(statusRaw)
        ? statusRaw
        : undefined
    ) as AuditStatus | undefined;
    const limit = Number(req.query.limit) || 200;

    res.json({ logs: listAuditLogs({ action, status, limit }) });
  });

  app.get('/api/backups', requireAuth, requireAdmin, (_req, res) => {
    res.json({ backups: listBackups() });
  });

  app.post(
    '/api/backups',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const body = sanitizeDeep(req.body || {}) as { note?: string };
      const note =
        String(body.note ?? '').trim().slice(0, 200) ||
        'Backup manual oleh Admin Keuangan';

      const meta = createBackup('manual', ctx.user.namaLengkap, note);
      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'BACKUP_CREATED',
        target: meta.id,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `${note} (${meta.snapshotCount} snapshot, SHA-256: ${meta.checksumSha256.slice(0, 12)}...).`,
      });

      res.json({ backup: meta, backups: listBackups() });
    },
  );

  app.get(
    '/api/backups/:id/download',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const id = String(req.params.id ?? '').trim();
      const result = readVerifiedBackup(id);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'BACKUP_DOWNLOADED',
        target: id,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Mengunduh arsip backup terverifikasi (${id}).`,
      });

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="SIPANGGAR_Backup_${id}.json"`,
      );
      res.send(result.rawJson);
    },
  );

  app.post(
    '/api/backups/:id/restore',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const ctx = req.authContext!;
      const id = String(req.params.id ?? '').trim();
      const result = restoreFromBackup(id, ctx.user.namaLengkap);
      if (!result.ok) {
        appendAuditLog({
          userId: ctx.user.id,
          username: ctx.user.username,
          namaLengkap: ctx.user.namaLengkap,
          role: ctx.user.role,
          action: 'BACKUP_RESTORED',
          target: id,
          status: 'gagal',
          ipAddress: getClientIp(req),
          detail: result.error,
        });
        res.status(400).json({ error: result.error });
        return;
      }

      appendAuditLog({
        userId: ctx.user.id,
        username: ctx.user.username,
        namaLengkap: ctx.user.namaLengkap,
        role: ctx.user.role,
        action: 'BACKUP_RESTORED',
        target: id,
        status: 'berhasil',
        ipAddress: getClientIp(req),
        detail: `Berhasil memulihkan data anggaran dari arsip backup ${id}.`,
      });

      res.json({
        workspace: getSanitizedWorkspaceForClient(),
        backups: listBackups(),
      });
    },
  );

  // Unknown API endpoints return 404 JSON
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Vite dev middleware atau static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist tidak ditemukan.');
      }
    });
  }

  return app;
}

const port = Number(process.env.PORT) || 3000;
createApp()
  .then((app) => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`SIPANGGAR server listening on http://0.0.0.0:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start SIPANGGAR server:', err);
    process.exit(1);
  });
