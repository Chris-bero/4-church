import { X, ExternalLink, CheckCircle2, Database, KeyRound } from 'lucide-react';
import { firebaseProjectId, isFirebaseConfigured } from '../firebase';

interface FirebaseGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function FirebaseGuideModal({ open, onClose }: FirebaseGuideModalProps) {
  if (!open) return null;

  const authConsoleUrl = firebaseProjectId
    ? `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`
    : 'https://console.firebase.google.com/';

  const usersConsoleUrl = firebaseProjectId
    ? `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/users`
    : 'https://console.firebase.google.com/';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 shrink-0">
          <h2 id="firebase-guide-title" className="text-base sm:text-lg font-bold text-slate-900">
            دليل ربط Firebase وإعداد حساب أمين الخدمة
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto touch-scroll-y space-y-6 text-sm text-slate-700 leading-relaxed">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              {isFirebaseConfigured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Database className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>
                {isFirebaseConfigured
                  ? `تم ربط قاعدة بيانات Firestore تلقائياً (المشروع: ${firebaseProjectId})`
                  : 'لم يتم إدخال مفاتيح Firebase بعد'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {isFirebaseConfigured
                ? 'تم ربط التطبيق مباشرة بقاعدة بيانات Cloud Firestore مع تفعيل الحفظ المحلي بدون إنترنت (IndexedDB Persistence). سجّل الدخول بحساب أمين الخدمة للعمل المباشر.'
                : 'يمكنك إضافة مفاتيح مشروعك في ملف src/firebase.js.'}
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0f766e]" />
              <span>خطوات تفعيل دخول أمين الخدمة (Email / Password)</span>
            </h3>

            <ol className="space-y-3 list-decimal list-inside text-slate-700">
              <li>
                افتح لوحة تحكم Firebase Authentication واختر{' '}
                <span className="font-semibold text-slate-900">Sign-in method</span> ثم فعّل خيار{' '}
                <span className="font-semibold text-slate-900">Email/Password</span>.
              </li>
              <li>
                انتقل إلى تبويب{' '}
                <span className="font-semibold text-slate-900">Users</span> واضغط{' '}
                <span className="font-semibold text-slate-900">Add user</span> لإضافة البريد الإلكتروني وكلمة المرور الخاصة بأمين الخدمة (لأمان الخدمة لا يوجد زر تسجيل عام داخل التطبيق).
              </li>
              <li>
                سجّل الدخول من شاشة التطبيق بنفس البريد وكلمة المرور، ثم اضغط «إضافة فصول رابعة ابتدائي الـ 5 تلقائيًا» عند أول دخول.
              </li>
            </ol>

            {isFirebaseConfigured && (
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={authConsoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-800 font-semibold text-xs inline-flex items-center gap-2 hover:bg-slate-50 transition-colors"
                >
                  <span>فتح إعدادات Sign-in method</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={usersConsoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-800 font-semibold text-xs inline-flex items-center gap-2 hover:bg-slate-50 transition-colors"
                >
                  <span>إضافة حساب أمين الخدمة (Users)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
            يتم قراءة إعدادات الاتصال مباشرة من كائن{' '}
            <code className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
              firebaseConfig
            </code>{' '}
            داخل الملف{' '}
            <code className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
              src/firebase.js
            </code>
            .
          </div>
        </div>

        <div className="px-5 sm:px-6 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#115e59] transition-colors cursor-pointer"
          >
            فهمت، إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
