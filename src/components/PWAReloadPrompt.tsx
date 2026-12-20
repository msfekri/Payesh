import React from 'react';
// @ts-ignore
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';

export function PWAReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      // Check for updates every hour
      if (r) {
        setInterval(() => {
          r.update();
        }, 60 * 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.log('SW registration error', error);
    },
  });

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  if (!offlineReady && !needRefresh) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 bg-white border border-[#E5E5E5] p-4 rounded-xl shadow-xl flex items-center justify-between">
      <div className="text-xs font-bold text-[#1A1A1A]">
        {offlineReady
          ? 'اپلیکیشن آماده کار در حالت آفلاین است.'
          : 'نسخه جدیدی در دسترس است. برای بروزرسانی کلیک کنید.'}
      </div>
      <div className="flex items-center gap-2">
        {needRefresh && (
          <button
            onClick={() => updateServiceWorker(true)}
            className="flex items-center gap-1 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
          >
            <RefreshCw className="w-3 h-3" /> بروزرسانی
          </button>
        )}
        <button onClick={close} className="p-1.5 text-[#888] hover:bg-[#F5F5F5] rounded-lg">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
