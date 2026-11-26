import { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`min-h-[40px] rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
          compact ? 'px-3' : 'w-full px-3.5'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  // Provide clean guided installation for iOS Safari or browsers where prompt hasn't fired yet
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`min-h-[40px] rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
          compact ? 'px-3' : 'w-full px-3.5'
        }`}
      >
        <Smartphone className="w-4 h-4 text-teal-700 shrink-0" />
        <span>{isIOS ? 'تثبيت على آيفون' : 'إضافة للشاشة الرئيسية'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 id="pwa-guide-title" className="text-base font-bold text-slate-900">
                تثبيت «متابعة رابعة ابتدائي» على الهاتف
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
                  <span>
                    اضغط على زر <strong>المشاركة (Share)</strong> في شريط Safari السفلي.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
                  <span>
                    اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط «إضافة».
                  </span>
                </li>
              </ol>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed">
                من قائمة المتصفح (الثلاث نقاط بالأعلى)، اختر{' '}
                <strong>تثبيت التطبيق (Install app)</strong> أو{' '}
                <strong>إضافة إلى الشاشة الرئيسية</strong> للوصول السريع أثناء الخدمة وحتى بدون إنترنت.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
}
