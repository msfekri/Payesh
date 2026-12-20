const fs = require('fs');
let code = fs.readFileSync('src/pages/SettingsPage.tsx', 'utf-8');

code = code.replace(
"import React from 'react';",
"import React, { useState } from 'react';"
);

code = code.replace(
"  const { resetStore } = useAppStore();",
`  const { resetStore } = useAppStore();
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDone, setIsDone] = useState(false);`
);

code = code.replace(
`  const handleReset = () => {
    if (confirm('هشدار: آیا از ریست کامل کل سیستم و پاک کردن تمام داده‌ها اطمینان دارید؟\\nاین عمل غیرقابل بازگشت است و تمام دسته‌بندی‌ها، تسک‌ها و زمان‌های لاگ شده حذف خواهند شد!')) {
      resetStore();
      alert('تمام داده‌ها با موفقیت پاک شدند.');
    }
  };`,
`  const handleReset = () => {
    resetStore();
    setIsDone(true);
    setShowConfirm(false);
    setTimeout(() => setIsDone(false), 3000);
  };`
);

const originalButton = `<button 
                  onClick={handleReset}
                  className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2 rounded flex items-center gap-2 transition-colors shadow-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  پاکسازی کامل داده‌ها
                </button>`;

const replacementButton = `
                {!showConfirm && !isDone && (
                  <button 
                    onClick={() => setShowConfirm(true)}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2 rounded flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    پاکسازی کامل داده‌ها
                  </button>
                )}
                
                {showConfirm && (
                  <div className="bg-white border border-red-200 p-4 rounded shadow-sm">
                    <p className="text-sm font-bold text-red-700 mb-3">آیا کاملاً مطمئن هستید؟ این عمل غیرقابل بازگشت است!</p>
                    <div className="flex gap-3">
                      <button 
                        onClick={handleReset}
                        className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2 rounded transition-colors shadow-sm flex-1"
                      >
                        بله، پاک شود
                      </button>
                      <button 
                        onClick={() => setShowConfirm(false)}
                        className="bg-[#FAFAFA] border border-[#EEEEEE] hover:bg-[#F0F0F0] text-[#1A1A1A] font-bold text-xs px-4 py-2 rounded transition-colors shadow-sm flex-1"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {isDone && (
                  <div className="bg-green-50 text-green-700 border border-green-200 px-4 py-3 rounded text-sm font-bold flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    تمام داده‌ها با موفقیت پاک شدند.
                  </div>
                )}
`;

code = code.replace(originalButton, replacementButton);

fs.writeFileSync('src/pages/SettingsPage.tsx', code);
