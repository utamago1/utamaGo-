import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogIn,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BRAND_ASSETS } from '../data/utamagoContent';
import { useLanguage, type AppLanguage } from '../i18n/LanguageContext';
import {
  formatAccountAuthError,
  loginWithUsernameOrEmail,
  registerWithUsernameEmailPassword,
  requestPasswordResetByEmail,
  type AuthenticatedUserProfile,
} from '../services/accountAuth';
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
} from '../utils/accountValidation';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import type { LegalModalTab } from '../utils/appLegal';

type AuthMode = 'login' | 'register' | 'forgot';

interface LoginScreenProps {
  onLoginSuccess: (profile: AuthenticatedUserProfile) => void;
  onOpenLegal?: (tab: LegalModalTab) => void;
  noticeMessage?: string | null;
}

export function LoginScreen({
  onLoginSuccess,
  onOpenLegal,
  noticeMessage,
}: LoginScreenProps) {
  const { lang, setLang, t } = useLanguage();
  const [mode, setMode] = useState<AuthMode>('login');
  const [logoFailed, setLogoFailed] = useState(false);

  const [usernameInput, setUsernameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    vibrateTap();
    setMode(nextMode);
    setErrorMessage(null);
    setResetSentEmail(null);
    setPasswordInput('');
    setShowPassword(false);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    vibrateTap();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const profile = await loginWithUsernameOrEmail(
        usernameInput,
        passwordInput,
      );
      vibrateSuccess();
      onLoginSuccess(profile);
    } catch (err) {
      vibrateError();
      setErrorMessage(formatAccountAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    vibrateTap();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const profile = await registerWithUsernameEmailPassword({
        username: usernameInput,
        email: emailInput,
        password: passwordInput,
      });
      vibrateSuccess();
      onLoginSuccess(profile);
    } catch (err) {
      vibrateError();
      setErrorMessage(formatAccountAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    vibrateTap();
    setErrorMessage(null);
    setResetSentEmail(null);
    setSubmitting(true);

    try {
      const sentTo = await requestPasswordResetByEmail(emailInput);
      vibrateSuccess();
      setResetSentEmail(sentTo);
    } catch (err) {
      vibrateError();
      setErrorMessage(formatAccountAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const headingTitle =
    mode === 'register'
      ? t('Buat Akun UtamaGo!', 'Create UtamaGo! Account')
      : mode === 'forgot'
        ? t('Lupa Password', 'Reset Password')
        : t('Masuk ke UtamaGo!', 'Sign in to UtamaGo!');

  const headingSubtitle =
    mode === 'register'
      ? t(
          'Daftar gratis untuk menyimpan progres belajar JLPT N5–N1.',
          'Sign up free to save your JLPT N5–N1 study progress.',
        )
      : mode === 'forgot'
        ? t(
            'Masukkan email akunmu untuk menerima link reset password.',
            'Enter your account email to receive a password reset link.',
          )
        : t(
            'Masuk untuk melanjutkan progres belajarmu.',
            'Sign in to continue your study progress.',
          );

  return (
    <main className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto bg-surface px-4 py-8 text-on-surface pt-safe pb-safe pl-safe pr-safe sm:px-6 lg:px-10">
      <div className="grid w-full max-w-md items-stretch gap-8 lg:max-w-5xl lg:grid-cols-12 lg:gap-12">
        {/* Desktop Editorial Brand Panel (eliminates empty desktop void) */}
        <aside className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:rounded-2xl lg:border lg:border-outline-variant lg:bg-surface-container-low lg:p-10">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-outline-variant bg-paper-art p-1.5 shadow-xs dark:border-white/15">
                {!logoFailed ? (
                  <img
                    src={BRAND_ASSETS.logoPath}
                    alt="Logo UtamaGo!"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setLogoFailed(true)}
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                ) : (
                  <span className="font-display text-base font-extrabold text-on-surface">
                    Utama<span className="text-primary">Go!</span>
                  </span>
                )}
              </div>
              <div>
                <p className="font-display text-xl font-extrabold tracking-tight text-on-surface">
                  Utama<span className="text-primary">Go!</span>
                </p>
                <p className="text-xs font-normal text-on-surface-variant">
                  {t('Ruang Belajar JLPT N5–N1 Gratis', 'Free JLPT N5–N1 Study Space')}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-on-surface">
                {t(
                  'Belajar bahasa Jepang terstruktur dari nol sampai siap ujian.',
                  'Structured Japanese study from basics to JLPT exam readiness.',
                )}
              </h2>
              <p className="text-sm font-normal leading-relaxed text-on-surface-variant">
                {t(
                  'Satu tempat untuk menghafal Kanji & Kosakata dengan sistem Anki, memahami Bunpou, membaca berita Jepang bertingkat, hingga simulasi Try Out.',
                  'One calm workspace for Anki flashcards, Kanji, Grammar, graded Japanese news reading, and full JLPT mock exams.',
                )}
              </p>
            </div>

            <ul className="divide-y divide-outline-variant border-t border-outline-variant pt-2 text-sm">
              {[
                {
                  label: t('Kurikulum N5 sampai N1', 'N5 to N1 Curriculum'),
                  desc: t(
                    'Kana, Kanji, Kosakata, Bunpou, dan Fondasi per bab.',
                    'Kana, Kanji, Vocabulary, Grammar, and Foundations by chapter.',
                  ),
                },
                {
                  label: t('Hafalan Anki & Audio', 'Anki SRS & Audio'),
                  desc: t(
                    'Jadwal pengulangan otomatis agar hafalan menempel kuat.',
                    'Spaced repetition intervals tuned for long-term retention.',
                  ),
                },
                {
                  label: t('Berita Jepang & Try Out', 'Live News & Mock Exams'),
                  desc: t(
                    'Bacaan berita nyata + soal pemahaman dan laporan skor.',
                    'Real Japanese news with comprehension checks and score reports.',
                  ),
                },
              ].map((item) => (
                <li key={item.label} className="py-3">
                  <p className="font-display text-sm font-semibold text-on-surface">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs font-normal text-on-surface-variant">
                    {item.desc}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <p className="pt-6 text-xs font-normal text-on-surface-variant">
            {t(
              'Progres tersimpan otomatis di akun dan bisa dilanjutkan di HP atau laptop.',
              'Your progress syncs automatically across mobile and desktop.',
            )}
          </p>
        </aside>

        {/* Auth Form Card */}
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.18 }}
          className="relative z-10 flex w-full flex-col items-center rounded-2xl border border-outline-variant bg-surface-container-low p-6 sm:p-8 lg:col-span-6 lg:justify-center"
        >
          <div className="mb-4 flex w-full items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary">
              UtamaGo!
            </span>
            <div
              role="radiogroup"
              aria-label={t('Pilih bahasa aplikasi', 'Switch app language')}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-outline-variant bg-surface p-0.5"
            >
              <Globe
                className="ml-1.5 h-3.5 w-3.5 text-on-surface-variant"
                aria-hidden="true"
              />
              {(['id', 'en'] as readonly AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={lang === code}
                  onClick={() => {
                    vibrateTap();
                    setLang(code);
                  }}
                  className={`min-h-[36px] min-w-[36px] rounded-lg px-2 py-1 font-mono text-[11px] font-bold uppercase transition-colors ${
                    lang === code
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-outline-variant bg-paper-art p-2 shadow-xs dark:border-white/15 lg:hidden">
            {!logoFailed ? (
              <img
                src={BRAND_ASSETS.logoPath}
                alt="Logo UtamaGo!"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain mix-blend-multiply"
              />
            ) : (
              <span className="font-display text-base font-extrabold text-on-surface">
                Utama<span className="text-primary">Go!</span>
              </span>
            )}
          </div>

          <h1 className="mt-3 text-center font-display text-2xl font-extrabold tracking-tight text-on-surface lg:mt-0">
            {headingTitle}
          </h1>
          <p className="mt-1.5 text-center text-xs font-normal leading-relaxed text-on-surface-variant sm:text-sm">
            {headingSubtitle}
          </p>

        {errorMessage && (
          <div
            id="login-form-error"
            role="alert"
            className="mt-4 flex w-full items-start gap-2.5 rounded-xl border border-primary/30 bg-primary-container/50 p-3.5 text-left text-xs leading-relaxed text-on-primary-container"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        {resetSentEmail && (
          <div
            role="status"
            className="mt-4 flex w-full items-start gap-2.5 rounded-2xl border border-success/30 bg-success-container p-3.5 text-left text-xs leading-relaxed text-on-success-container"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <span>
              {t(
                'Tautan reset password telah dikirim ke ',
                'A password reset link has been sent to ',
              )}
              <strong>{resetSentEmail}</strong>
              {t(
                '. Cek kotak masuk atau folder Spam di emailmu, lalu klik tautan tersebut untuk mengatur password baru.',
                '. Check your inbox or Spam folder and click the link to set a new password.',
              )}
            </span>
          </div>
        )}

        {mode === 'login' && (
          <form
            onSubmit={(e) => void handleLoginSubmit(e)}
            className="mt-6 w-full space-y-4 text-left"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t('Email', 'Email')}</span>
              </label>
              <input
                id="login-username"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                value={usernameInput}
                maxLength={EMAIL_MAX_LENGTH}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? 'login-form-error' : undefined}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={t(
                  'Masukkan alamat email akunmu',
                  'Enter your account email',
                )}
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
                >
                  <KeyRound
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>{t('Password', 'Password')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  {t('Lupa password?', 'Forgot password?')}
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passwordInput}
                  maxLength={PASSWORD_MAX_LENGTH}
                  aria-invalid={Boolean(errorMessage)}
                  aria-describedby={errorMessage ? 'login-form-error' : undefined}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={t('Masukkan password', 'Enter password')}
                  className="min-h-[48px] w-full rounded-xl border border-outline bg-surface py-2.5 pr-12 pl-4 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t('Sembunyikan password', 'Hide password')
                      : t('Lihat password', 'Show password')
                  }
                  className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="m3-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-extrabold text-on-primary shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? t('Memproses...', 'Signing in...')
                  : t('Masuk', 'Sign In')}
              </span>
            </button>

            <div className="border-t border-outline-variant pt-4 text-center">
              <p className="text-xs text-on-surface-variant">
                {t('Belum punya akun?', "Don't have an account?")}
              </p>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="m3-tactile mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-outline bg-surface px-4 py-2.5 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{t('Buat Akun Baru', 'Create New Account')}</span>
              </button>
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form
            onSubmit={(e) => void handleRegisterSubmit(e)}
            className="mt-6 w-full space-y-4 text-left"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="register-username"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t('Username', 'Username')}</span>
              </label>
              <input
                id="register-username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                value={usernameInput}
                maxLength={USERNAME_MAX_LENGTH}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? 'login-form-error' : undefined}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={t('contoh: budi_jlpt', 'e.g. budi_jlpt')}
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
              />
              <p className="text-[11px] text-on-surface-variant">
                {t(
                  '3–24 karakter: huruf kecil, angka, titik (.), atau garis bawah (_).',
                  '3–24 characters: lowercase letters, numbers, dot (.), or underscore (_).',
                )}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-email"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Email</span>
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                value={emailInput}
                maxLength={EMAIL_MAX_LENGTH}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? 'login-form-error' : undefined}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={t('nama@gmail.com', 'name@example.com')}
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
              />
              <p className="text-[11px] text-on-surface-variant">
                {t(
                  'Digunakan untuk mengirim link jika kamu lupa password.',
                  'Used to send a recovery link if you forget your password.',
                )}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-password"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <KeyRound
                  className="h-3.5 w-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>Password</span>
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={passwordInput}
                  maxLength={PASSWORD_MAX_LENGTH}
                  aria-invalid={Boolean(errorMessage)}
                  aria-describedby={errorMessage ? 'login-form-error' : undefined}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={t('Minimal 6 karakter', 'Minimum 6 characters')}
                  className="min-h-[48px] w-full rounded-xl border border-outline bg-surface py-2.5 pr-12 pl-4 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t('Sembunyikan password', 'Hide password')
                      : t('Lihat password', 'Show password')
                  }
                  className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="m3-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-extrabold text-on-primary shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? t('Membuat Akun...', 'Creating Account...')
                  : t('Daftar & Masuk', 'Sign Up & Sign In')}
              </span>
            </button>

            <div className="border-t border-outline-variant pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('Sudah Punya Akun? Masuk', 'Already Have an Account? Sign In')}
                </span>
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form
            onSubmit={(e) => void handleForgotSubmit(e)}
            className="mt-6 w-full space-y-4 text-left"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t('Email Akun', 'Account Email')}</span>
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                value={emailInput}
                maxLength={EMAIL_MAX_LENGTH}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? 'login-form-error' : undefined}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={t('nama@gmail.com', 'name@example.com')}
                className="min-h-[48px] w-full rounded-xl border border-outline bg-surface px-4 py-2.5 text-sm font-medium text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="m3-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-extrabold text-on-primary shadow-sm hover:bg-primary-hover disabled:opacity-60"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? t('Mengirim Email...', 'Sending Email...')
                  : t('Kirim Link Reset Password', 'Send Password Reset Link')}
              </span>
            </button>

            <div className="border-t border-outline-variant pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('Kembali ke Halaman Masuk', 'Back to Sign In')}
                </span>
              </button>
            </div>
          </form>
        )}

        {noticeMessage && (
          <div
            role="status"
            className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-success/35 bg-success-container px-3.5 py-2.5 text-left text-xs font-medium text-on-success-container"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>{noticeMessage}</span>
          </div>
        )}

        {mode !== 'forgot' && (
          <div className="mt-5 w-full space-y-2 border-t border-outline-variant pt-4 text-center text-[11px] font-normal text-on-surface-variant">
            <p className="lg:hidden">
              {t(
                'Kanji · Kosakata · Bunpou · Anki · Try Out JLPT N5–N1',
                'Kanji · Vocabulary · Grammar · Anki · JLPT N5–N1 Mock Exams',
              )}
            </p>
            {onOpenLegal && (
              <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onOpenLegal('privacy');
                  }}
                  className="underline decoration-outline underline-offset-2 hover:text-primary"
                >
                  {t('Kebijakan Privasi', 'Privacy Policy')}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onOpenLegal('terms');
                  }}
                  className="underline decoration-outline underline-offset-2 hover:text-primary"
                >
                  {t('Syarat & Disclaimer JLPT', 'Terms & JLPT Disclaimer')}
                </button>
              </p>
            )}
          </div>
        )}
      </motion.div>
      </div>
    </main>
  );
}
