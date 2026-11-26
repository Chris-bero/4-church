import React, { useState } from 'react';
import {
  BookOpen,
  Mail,
  Lock,
  AlertCircle,
  Play,
  Settings,
  ShieldCheck,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { isFirebaseConfigured } from '../firebase';

interface LoginViewProps {
  onOpenGuide: () => void;
}

export function LoginView({ onOpenGuide }: LoginViewProps) {
  const {
    user,
    isEmailVerified,
    loginWithEmail,
    enterDemoMode,
    resendVerificationEmail,
    reloadCurrentUser,
    logout,
  } = useAppData();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else if (code.includes('api-key-not-valid')) {
        setErrorMsg(
          'مفتاح Firebase API المستخدم غير مقبول من خوادم Google (API_KEY_INVALID). يرجى نسخ Web API Key الصحيح من Firebase Console > Project Settings لمشروع grade4-service والتأكد من عدم تقييده.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'تسجيل الدخول بالبريد الإلكتروني غير مفعّل بعد في Firebase Console. افتح دليل الإعداد لتفعيله في ثوانٍ.'
        );
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار قليلاً ثم المحاولة.');
      } else {
        setErrorMsg('تعذر تسجيل الدخول. يرجى التحقق من الاتصال وإعدادات الحساب.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Signed in via Email/Password but email not verified yet
  if (user && !isEmailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">تأكيد البريد الإلكتروني</h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            لحماية بيانات المخدومين وأرقام هواتف الخدام، تتطلب قواعد الأمان تأكيد بريد أمين الخدمة قبل فتح السجلات. اضغط لإرسال رسالة التأكيد ثم افتح الرابط في بريدك.
          </p>

          <div className="space-y-3">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                try {
                  await resendVerificationEmail();
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#115e59] transition-colors disabled:opacity-60 cursor-pointer"
            >
              إرسال رابط تأكيد البريد الإلكتروني
            </button>

            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                try {
                  await reloadCurrentUser();
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>تم التأكيد — متابعة للدخول</span>
            </button>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={enterDemoMode}
                className="min-h-[44px] text-xs font-semibold text-[#0f766e] hover:text-[#115e59] cursor-pointer"
              >
                فتح الوضع التجريبي مؤقتاً
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="min-h-[44px] text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col lg:flex-row">
      {/* Editorial Side Context Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-5/12 xl:w-1/2 bg-[#1e293b] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0f766e] flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight block leading-tight">متابعة رابعة ابتدائي</span>
            <span className="text-xs text-slate-400">لوحة أمين الخدمة</span>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-snug text-balance">
            متابعة التزام خدام رابعة ابتدائي وافتقاد المخدومين بوضوح وسرعة
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            لوحة تنفيذية هادئة ومصممة خصيصاً لأمين خدمة رابعة ابتدائي لتسجيل الحضور الأسبوعي، حضور القداس، تحضير الدروس، ومتابعة الافتقاد والتنبيهات الذكية — مع دعم العمل بدون إنترنت والمزامنة التلقائية.
          </p>

          <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-700/80 text-sm">
            <div>
              <p className="font-semibold text-white">تنبيهات ذكية وتواصل فوري</p>
              <p className="text-slate-400 text-xs mt-1">
                اكتشاف تلقائي للغياب المتكرر أو تأخر الافتقاد ورسائل واتساب جاهزة بضغطة واحدة.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white">مصفوفة الأسابيع ومقارنة الفصول</p>
              <p className="text-slate-400 text-xs mt-1">
                متابعة فصول رابعة الخمسة وتقارير جاهزة للطباعة والنسخ الاحتياطي.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          نظام خاص بأمين خدمة رابعة ابتدائي — دخول مصرح به فقط
        </p>
      </div>

      {/* Main Login Form Area */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#0f766e] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#1e293b] truncate">متابعة رابعة ابتدائي</h1>
              <p className="text-xs text-slate-500">لوحة أمين خدمة مدارس الأحد</p>
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>إعدادات Firebase غير مكتملة</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                لم يتم تعيين مفاتيح Firebase بعد في ملف src/firebase.js. يمكنك فتح دليل الإعداد لمراجعة الخطوات.
              </p>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">تسجيل دخول أمين الخدمة</h2>
              <p className="text-sm text-slate-500 mt-1">
                أدخل البريد الإلكتروني وكلمة المرور المعتمدة للخدمة
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-sm font-semibold text-slate-700"
                >
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="leader@church.org"
                    className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base md:text-sm text-left placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-slate-700"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base md:text-sm text-left placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !isFirebaseConfigured}
                className="w-full min-h-[48px] rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#115e59] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'جارٍ تسجيل الدخول...' : 'دخول'}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenGuide}
                className="min-h-[40px] px-2.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>دليل إعداد الحساب</span>
              </button>

              <button
                type="button"
                onClick={enterDemoMode}
                className="min-h-[40px] px-2.5 rounded-lg text-slate-400 hover:text-[#0f766e] hover:bg-teal-50/70 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>معاينة محلية</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
