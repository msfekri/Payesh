import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { flushPendingWrites } from '../lib/safeStorage';

export function PWAReloadPrompt() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [needRefresh, setNeedRefresh] = useState(false);
  const userTriggeredRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let isMounted = true;
    let checkInterval: number | undefined;

    const handleControllerChange = () => {
      // ONLY reload when the user explicitly clicked the update button,
      // and flush all pending storage writes first so zero local data is ever lost!
      if (!userTriggeredRef.current) return;
      flushPendingWrites();
      window.location.reload();
    };

    const register = async () => {
      try {
        if (window.location.hostname === 'localhost' && import.meta.env.DEV) {
          return;
        }
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });

        if (reg.waiting && isMounted) {
          setWaitingWorker(reg.waiting);
          setNeedRefresh(true);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller && isMounted) {
              setWaitingWorker(newWorker);
              setNeedRefresh(true);
            }
          });
        });

        checkInterval = window.setInterval(() => {
          reg.update().catch(() => {});
        }, 30 * 60 * 1000);
      } catch (err) {
        console.warn('SW registration skipped:', err);
      }
    };

    register();
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    return () => {
      isMounted = false;
      if (checkInterval) window.clearInterval(checkInterval);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const handleUpdate = () => {
    flushPendingWrites();
    userTriggeredRef.current = true;
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-[120] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3.5 rounded-2xl shadow-xl flex items-center justify-between gap-3">
      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
        نسخه جدید پایش آماده است.
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleUpdate}
          className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> بروزرسانی
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          aria-label="بستن"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
