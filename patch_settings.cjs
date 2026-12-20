const fs = require('fs');

const code = `import React, { useState, useRef } from 'react';
import { useAppStore } from '../store';
import { RotateCcw, AlertTriangle, Database, Download, Upload, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';

export function SettingsPage() {
  const store = useAppStore();
  const { resetStore, importData } = store;
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleReset = () => {
    resetStore();
    setIsDone(true);
    setShowConfirm(false);
    setTimeout(() => setIsDone(false), 3000);
  };

  const handleExport = () => {
    const dataToExport = {
      categories: store.categories,
      tasks: store.tasks,
      dayPlans: store.dayPlans
    };
    const jsonStr = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const now = new Date();
    const dateStr = format(now, 'yyyy-MM-dd_HH-mm');
    
    const a = document.createElement('a');
    a.href = url;
    a.download = \`app_backup_\${dateStr}.json\`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const jsonStr = event.target?.result as string;
        const parsedData = JSON.parse(jsonStr);
        
        // Basic validation
        if (parsedData && Array.isArray(parsedData.tasks)) {
          importData(parsedData);
          setImportStatus('success');
          setTimeout(() => setImportStatus('idle'), 4000);
        } else {
          setImportStatus('error');
          setTimeout(() => setImportStatus('idle'), 4000);
        }
      } catch (err) {
        setImportStatus('error');
        setTimeout(() => setImportStatus('idle'), 4000);
      }
      
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="pb-24">
      <div className="bg-[#FDFDFD] px-6 py-6 sticky top-0 z-10 border-b border-[#EEEEEE]">
        <h1 className="text-2xl font-serif italic font-light text-[#1A1A1A]">تنظیمات</h1>
      </div>
      
      <div className="p-6 space-y-8 max-w-2xl mx-auto">
        
        {/* Backup and Restore Section */}
        <div className="bg-white border border-[#E5E5E5] rounded shadow-sm overflow-hidden">
          <div className="border-b border-[#EEEEEE] p-4 bg-[#FAFAFA] flex items-center gap-2">
            <Database className="w-5 h-5 text-[#1A1A1A]" />
            <h2 className="font-bold text-sm text-[#1A1A1A]">پشتیبان‌گیری و بازیابی اطلاعات</h2>
          </div>
          
          <div className="p-6 space-y-6">
            <div className="flex flex-col md:flex-row gap-6">
              
              {/* Export */}
              <div className="flex-1 bg-blue-50 border border-blue-100 p-4 rounded flex flex-col items-start">
                <div className="bg-blue-100 p-2 rounded-full mb-3">
                  <Download className="w-5 h-5 text-blue-700" />
                </div>
                <h3 className="text-blue-900 font-bold mb-2 text-sm">تهیه فایل پشتیبان (Export)</h3>
                <p className="text-xs text-blue-800 leading-relaxed mb-4 flex-1">
                  از تمامی داده‌های سیستم اعم از دسته‌بندی‌ها، تسک‌ها، پروژه‌ها و زمان‌بندی روزها یک خروجی یکپارچه (فرمت JSON) دریافت کنید.
                </p>
                <button 
                  onClick={handleExport}
                  className="bg-blue-600 hover:bg-blue-700 w-full justify-center text-white font-bold text-xs px-4 py-2 rounded flex items-center gap-2 transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  دریافت فایل پشتیبان
                </button>
              </div>

              {/* Import */}
              <div className="flex-1 bg-green-50 border border-green-100 p-4 rounded flex flex-col items-start">
                <div className="bg-green-100 p-2 rounded-full mb-3">
                  <Upload className="w-5 h-5 text-green-700" />
                </div>
                <h3 className="text-green-900 font-bold mb-2 text-sm">بازیابی اطلاعات (Import)</h3>
                <p className="text-xs text-green-800 leading-relaxed mb-4 flex-1">
                  فایل پشتیبانی که قبلاً از سیستم دریافت کرده‌اید را آپلود کنید تا تمام اطلاعات دقیقاً به همان حالت بازگردد.
                </p>
                
                <input 
                  type="file" 
                  accept=".json" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  className="hidden" 
                />
                
                <button 
                  onClick={handleImportClick}
                  className="bg-green-600 hover:bg-green-700 w-full justify-center text-white font-bold text-xs px-4 py-2 rounded flex items-center gap-2 transition-colors shadow-sm"
                >
                  <Upload className="w-4 h-4" />
                  آپلود و بازیابی
                </button>
                
                {importStatus === 'success' && (
                  <div className="mt-3 w-full bg-green-100 text-green-800 px-3 py-2 rounded text-[11px] font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    بازیابی با موفقیت انجام شد.
                  </div>
                )}
                {importStatus === 'error' && (
                  <div className="mt-3 w-full bg-red-100 text-red-800 px-3 py-2 rounded text-[11px] font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    فایل نامعتبر است!
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>

        {/* Reset Section */}
        <div className="bg-white border border-[#E5E5E5] rounded shadow-sm overflow-hidden">
          <div className="border-b border-[#EEEEEE] p-4 bg-[#FAFAFA] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#1A1A1A]" />
            <h2 className="font-bold text-sm text-[#1A1A1A]">تنظیمات خطرناک</h2>
          </div>
          
          <div className="p-6">
            <div className="flex items-start gap-4 p-4 border border-red-100 bg-[#FFF5F5] rounded">
              <div className="bg-red-100 p-2 rounded-full mt-1">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-red-800 font-bold mb-1 text-sm">ریست کامل سیستم</h3>
                <p className="text-xs text-red-700 leading-relaxed mb-4">
                  با کلیک روی این دکمه، تمامی اطلاعات ذخیره شده شامل دسته‌بندی‌ها، تسک‌ها، روتین‌ها و گزارشات حذف خواهد شد. لطفاً فقط در صورتی که می‌خواهید برنامه را از صفر شروع کنید، از این گزینه استفاده نمایید.
                </p>
                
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
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
`;

fs.writeFileSync('src/pages/SettingsPage.tsx', code);
