import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { INSTITUTION_INFO } from '../config/appConfig';
import type { AuthStatusResponse, UserAccount } from '../types/budget';
import { LogoNagekeo } from '../components/ui/LogoNagekeo';
import {
  ApiError,
  fetchAuthStatus,
  loginWithCredentials,
  setupInitialPasswords,
} from '../services/apiClient';

interface LoginPageProps {
  noticeMessage?: string;
  onAuthenticated: (payload: { user: UserAccount; idleTimeoutMs: number }) => void;
}

export function LoginPage({ noticeMessage, onAuthenticated }: LoginPageProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [setupAdminPassword, setSetupAdminPassword] = useState('');
  const [setupPimpinanPassword, setSetupPimpinanPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memeriksa status keamanan server.',
        );
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0 || submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const res = await loginWithCredentials(username.trim(), password);
      setPassword('');
      onAuthenticated({
        user: res.user,
        idleTimeoutMs: res.idleTimeoutMs,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
          setLockoutSeconds(err.retryAfterSeconds);
        }
      } else {
        setError('Gagal terhubung ke layanan autentikasi SIPANGGAR.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const res = await setupInitialPasswords(
        setupAdminPassword,
        setupPimpinanPassword,
      );
      setSetupAdminPassword('');
      setSetupPimpinanPassword('');
      onAuthenticated({
        user: res.user,
        idleTimeoutMs: res.idleTimeoutMs,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan konfigurasi kata sandi awal.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const needsSetup = Boolean(authStatus?.needsSetup);
  const uninitializedList = Array.isArray(authStatus?.uninitializedUsernames)
    ? authStatus.uninitializedUsernames
    : [];
  const needAdminSetup = uninitializedList.includes('keuangan.bapperida');
  const needPimpinanSetup = uninitializedList.includes('kaban.bapperida');
  const directoryAccounts = Array.isArray(authStatus?.accounts)
    ? authStatus.accounts
    : [];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-4 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Left Institutional Column */}
        <div className="lg:col-span-6 bg-[#0f2447] text-white p-6 sm:p-8 lg:p-9 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5">
              <LogoNagekeo className="w-12 h-12 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-amber-300 tracking-wide">
                  PEMERINTAH KABUPATEN NAGEKEO
                </div>
                <div className="text-lg font-extrabold tracking-tight text-white">
                  {INSTITUTION_INFO.appName}
                </div>
              </div>
            </div>

            <h1 className="mt-6 lg:mt-7 text-xl sm:text-2xl xl:text-[28px] font-bold leading-tight text-white [text-wrap:balance]">
              Digitalisasi Pemantauan Anggaran dan Realisasi Keuangan
            </h1>
            <p className="mt-3 text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              {INSTITUTION_INFO.agencyFullName}
            </p>

            <div className="mt-6 space-y-3 text-xs text-blue-100/85 border-t border-white/15 pt-5">
              <div className="flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Terintegrasi langsung dengan kertas kerja pengesahan keuangan Excel (LPJ Bendahara Pengeluaran).
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Menyajikan pemantauan 4 Program resmi, 16 Kegiatan, 61 Subkegiatan, hingga rincian rekening &amp; rekonsiliasi kas.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                <span>
                  Dilindungi autentikasi sesi terenkripsi, kontrol hak akses peran, jejak audit aktivitas, serta backup berkala otomatis.
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 lg:mt-8 pt-4 border-t border-white/10 text-xs text-blue-200/75">
            {INSTITUTION_INFO.location}
          </div>
        </div>

        {/* Right Auth Column */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-9 flex flex-col justify-center">
          {loadingStatus ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Memeriksa status keamanan sistem...
            </div>
          ) : needsSetup ? (
            <>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Konfigurasi Keamanan Awal</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Tetapkan Kata Sandi Akun SIPANGGAR
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  Demi keamanan data keuangan BAPPERIDA, tentukan kata sandi awal yang kuat (minimal 8 karakter, kombinasi huruf dan angka) sebelum mengakses dashboard.
                </p>
              </div>

              <form onSubmit={handleSetupSubmit} className="mt-5 space-y-4">
                {needAdminSetup && (
                  <div>
                    <label
                      htmlFor="setup-admin-pw"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Kata Sandi Admin Keuangan (keuangan.bapperida)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="setup-admin-pw"
                        type="password"
                        autoComplete="new-password"
                        value={setupAdminPassword}
                        onChange={(e) => {
                          setSetupAdminPassword(e.target.value);
                          setError('');
                        }}
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                        placeholder="Minimal 8 karakter (huruf & angka)"
                        required
                      />
                    </div>
                  </div>
                )}

                {needPimpinanSetup && (
                  <div>
                    <label
                      htmlFor="setup-pimpinan-pw"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Kata Sandi Pimpinan (kaban.bapperida)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="setup-pimpinan-pw"
                        type="password"
                        autoComplete="new-password"
                        value={setupPimpinanPassword}
                        onChange={(e) => {
                          setSetupPimpinanPassword(e.target.value);
                          setError('');
                        }}
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                        placeholder="Minimal 8 karakter (huruf & angka)"
                        required
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2447] text-white text-sm font-semibold hover:bg-blue-900 transition-colors disabled:opacity-60"
                >
                  <span>
                    {submitting ? 'Menyimpan...' : 'Aktifkan Akun & Masuk'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Masuk ke Dashboard SIPANGGAR
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Gunakan akun pengelola keuangan atau pimpinan BAPPERIDA Kabupaten Nagekeo.
                </p>
              </div>

              {noticeMessage && (
                <div className="mt-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{noticeMessage}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Pengguna
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setError('');
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      placeholder="Masukkan nama pengguna"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      placeholder="Masukkan kata sandi"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                    {error}
                    {lockoutSeconds > 0 && (
                      <div className="mt-1 font-mono font-bold">
                        Terkunci sementara: {lockoutSeconds} detik
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || lockoutSeconds > 0}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2447] text-white text-sm font-semibold hover:bg-blue-900 transition-colors disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Memverifikasi...'
                      : lockoutSeconds > 0
                        ? `Tunggu ${lockoutSeconds} detik`
                        : 'Masuk ke Sistem'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Direktori Nama Pengguna Terdaftar (hanya mengisi username, tetap wajib kata sandi) */}
              {directoryAccounts.length > 0 && (
                <div className="mt-7 pt-6 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 mb-3">
                    Pilih Identitas Pengguna (Kata sandi tetap wajib diverifikasi):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {directoryAccounts.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setUsername(u.username);
                          setError('');
                        }}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          username.trim().toLowerCase() === u.username.toLowerCase()
                            ? 'border-blue-500 bg-blue-50/70'
                            : 'border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {u.role === 'admin' ? 'Admin Keuangan' : 'Pimpinan BAPPERIDA'}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate mt-0.5">
                          {u.namaLengkap}
                        </div>
                        <div className="text-[11px] font-mono text-blue-700 mt-1">
                          {u.username}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
