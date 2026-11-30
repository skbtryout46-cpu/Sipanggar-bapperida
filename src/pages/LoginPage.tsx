import { useState } from 'react';
import { ArrowRight, KeyRound, Lock, Shield, UserCheck } from 'lucide-react';
import { INSTITUTION_INFO, PREDEFINED_USERS } from '../config/appConfig';
import { UserAccount } from '../types/budget';
import { LogoNagekeo } from '../components/ui/LogoNagekeo';

interface LoginPageProps {
  onLogin: (user: UserAccount) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('keuangan.bapperida');
  const [password, setPassword] = useState('bapperida2025');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = PREDEFINED_USERS.find(
      (u) =>
        u.username.toLowerCase() === username.trim().toLowerCase() &&
        u.passwordDemo === password,
    );
    if (!matched) {
      setError('Nama pengguna atau kata sandi tidak sesuai. Silakan periksa kembali.');
      return;
    }
    const { passwordDemo: _ignored, ...account } = matched;
    onLogin(account);
  };

  const handleQuickLogin = (userWithPass: (typeof PREDEFINED_USERS)[number]) => {
    const { passwordDemo: _ignored, ...account } = userWithPass;
    onLogin(account);
  };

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
            </div>
          </div>

          <div className="mt-6 lg:mt-8 pt-4 border-t border-white/10 text-xs text-blue-200/75">
            {INSTITUTION_INFO.location}
          </div>
        </div>

        {/* Right Auth Column */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-9 flex flex-col justify-center">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Masuk ke Dashboard SIPANGGAR
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Gunakan akun pengelola keuangan atau pimpinan BAPPERIDA Kabupaten Nagekeo.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                  }}
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  placeholder="Contoh: keuangan.bapperida"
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
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2447] text-white text-sm font-semibold hover:bg-blue-900 transition-colors"
            >
              <span>Masuk ke Sistem</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Akses Cepat Peran */}
          <div className="mt-7 pt-6 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-3">
              Akses Cepat Berdasarkan Hak Akses:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PREDEFINED_USERS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleQuickLogin(u)}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left transition-colors"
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
        </div>
      </div>
    </div>
  );
}
