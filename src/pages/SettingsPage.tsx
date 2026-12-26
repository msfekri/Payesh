import React, { useState, useRef } from 'react';
import { useAppStore, WeeklyRoutine } from '../store';
import { 
  Layers, 
  Trash2, 
  Tag, 
  Target, 
  ChevronLeft, 
  RotateCcw, 
  AlertTriangle, 
  Database, 
  Download, 
  Upload, 
  CheckCircle2,
  ArrowRight,
  CalendarDays,
  Plus,
  Pencil,
  Cloud,
  Sun,
  Moon,
  HardDrive
} from 'lucide-react';
import { format } from 'date-fns';
import { CategoriesManagement } from '../components/CategoriesManagement';
import { AnnualProjectsTab } from '../components/AnnualProjectsTab';
import { YearSelectionSetting } from '../components/YearSelectionSetting';
import { WeeklyRoutineEditorModal } from '../components/WeeklyRoutineEditorModal';
import { OfflineStorageManager } from '../components/OfflineStorageManager';
import { cn, toPersianDigits } from '../lib/utils';
import { useAuthStore } from '../authStore';

type SettingsSection = 'year' | 'categories' | 'annual' | 'backup' | 'storage' | 'routines' | 'reset' | null;

export function SettingsPage() {
  const store = useAppStore();
  const { resetStore, importData, weeklyRoutines, deleteWeeklyRoutine } = store;
  const authProfile = useAuthStore((s) => s.profile);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  
  const [activeSection, setActiveSection] = useState<SettingsSection>(null);
  const [selectedRoutineForEdit, setSelectedRoutineForEdit] = useState<WeeklyRoutine | null | 'new'>(null);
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
      dayPlans: store.dayPlans,
      weeklyRoutines: store.weeklyRoutines,
      segments: store.segments || [],
      annualStartDate: store.annualStartDate,
      annualProjects: store.annualProjects,
      savedFilters: store.savedFilters,
      selectedYear: store.selectedYear || 1405,
      workDomains: store.workDomains || [],
      domainWrappers: store.domainWrappers || []
    };
    const jsonStr = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const now = new Date();
    const dateStr = format(now, 'yyyy-MM-dd_HH-mm');
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `app_backup_${dateStr}.json`;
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
        
        if (parsedData && (Array.isArray(parsedData.tasks) || Array.isArray(parsedData.categories) || Array.isArray(parsedData.workDomains))) {
          importData(parsedData);
          setImportStatus('success');
          setTimeout(() => setImportStatus('idle'), 4000);
        } else {
          setImportStatus('error');
          setTimeout(() => setImportStatus('idle'), 4000);
        }
      } catch {
        setImportStatus('error');
        setTimeout(() => setImportStatus('idle'), 4000);
      }
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const menuItems = [
    {
      id: 'year' as const,
      title: 'سال و تقویم',
      subtitle: 'سال مبنا و روز شروع هفته‌ها',
      icon: CalendarDays,
      iconBg: 'bg-violet-50 text-violet-600',
      badge: `${toPersianDigits(store.selectedYear || 1405)}`,
      badgeColor: 'text-violet-600 bg-violet-50',
    },
    {
      id: 'categories' as const,
      title: 'دسته‌بندی و حوزه‌ها',
      subtitle: 'پروژه‌ها، حوزه‌های کاری و رپرها',
      icon: Tag,
      iconBg: 'bg-emerald-50 text-emerald-600',
      badge: `${toPersianDigits(store.categories.length)}`,
      badgeColor: 'text-emerald-600 bg-emerald-50',
    },
    {
      id: 'annual' as const,
      title: 'پروژه‌های سالانه',
      subtitle: 'اهداف سالانه و تخصیص ساعت',
      icon: Target,
      iconBg: 'bg-indigo-50 text-indigo-600',
      badge: store.annualProjects.length > 0 ? `${toPersianDigits(store.annualProjects.length)}` : undefined,
      badgeColor: 'text-indigo-600 bg-indigo-50',
    },
    {
      id: 'backup' as const,
      title: 'پشتیبان‌گیری',
      subtitle: 'دریافت و بازیابی فایل JSON',
      icon: Database,
      iconBg: 'bg-blue-50 text-blue-600',
      badge: undefined,
      badgeColor: '',
    },
    {
      id: 'storage' as const,
      title: 'حافظه آفلاین و مدل صوتی',
      subtitle: 'مشاهده حجم، سبک‌سازی و مدیریت کش TinyASR',
      icon: HardDrive,
      iconBg: 'bg-purple-50 text-purple-600',
      badge: undefined,
      badgeColor: '',
    },
    {
      id: 'routines' as const,
      title: 'روتین‌های هفتگی',
      subtitle: 'الگوهای تکرارشونده برنامه',
      icon: Layers,
      iconBg: 'bg-amber-50 text-amber-600',
      badge: weeklyRoutines?.length ? `${toPersianDigits(weeklyRoutines.length)}` : undefined,
      badgeColor: 'text-amber-600 bg-amber-50',
    },
    {
      id: 'reset' as const,
      title: 'پاکسازی و بازنشانی',
      subtitle: 'حذف کامل اطلاعات برنامه',
      icon: AlertTriangle,
      iconBg: 'bg-rose-50 text-rose-600',
      badge: undefined,
      badgeColor: '',
    },
  ];

  return (
    <div className="pb-24 min-h-[calc(100vh-80px)]">
      {/* Top Header */}
      <div className="bg-[#FDFDFD] px-4 sm:px-6 py-3 sticky top-0 z-10 border-b border-[#EEEEEE] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {activeSection && (
            <button
              onClick={() => setActiveSection(null)}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-black bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              بازگشت
            </button>
          )}
          <h1 className="text-base sm:text-lg font-bold text-[#1A1A1A]">
            {activeSection 
              ? menuItems.find(m => m.id === activeSection)?.title 
              : 'تنظیمات'}
          </h1>
        </div>
      </div>
      
      <div className="p-3 sm:p-5 max-w-2xl mx-auto">
        {/* MAIN MENU: MINIMAL, COMPACT, BALANCED ROWS */}
        {!activeSection && (
          <div className="space-y-3">
            <div className="bg-white border border-gray-200/90 rounded-lg divide-y divide-gray-100 shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="w-full text-right px-3.5 py-2.5 flex items-center justify-between hover:bg-gray-50/80 transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-indigo-50 text-indigo-600">
                    <Cloud className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-xs text-gray-900 group-hover:text-black leading-snug">
                      حساب کاربری و همگام‌سازی ابری
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 leading-normal">
                      {authProfile
                        ? `وارد شده با @${authProfile.username}`
                        : 'ورود با ایمیل برای ذخیره آنلاین و اشتراک‌گذاری'}
                    </p>
                  </div>
                </div>
                <ChevronLeft className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-600 transition-colors" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="w-full text-right px-3.5 py-2.5 flex items-center justify-between hover:bg-gray-50/80 transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-amber-50 text-amber-600">
                    {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-xs text-gray-900 group-hover:text-black leading-snug">
                      ظاهر برنامه (تم روشن / تیره)
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 leading-normal">
                      {theme === 'dark' ? 'حالت تیره فعال است' : 'حالت روشن فعال است'}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                  {theme === 'dark' ? 'تیره' : 'روشن'}
                </span>
              </button>
            </div>

            <div className="bg-white border border-gray-200/90 rounded-lg divide-y divide-gray-100 shadow-2xs overflow-hidden">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveSection(item.id)}
                    className="w-full text-right px-3.5 py-2.5 flex items-center justify-between hover:bg-gray-50/80 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={cn("w-7 h-7 rounded-md flex items-center justify-center shrink-0", item.iconBg)}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-xs text-gray-900 group-hover:text-black leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-gray-400 mt-0.5 leading-normal">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 mr-2">
                      {item.badge && (
                        <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded leading-none", item.badgeColor)}>
                          {item.badge}
                        </span>
                      )}
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-600 transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SUB-PAGE 0: YEAR SELECTION */}
        {activeSection === 'year' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 shadow-sm">
            <YearSelectionSetting />
          </div>
        )}

        {/* SUB-PAGE 1: CATEGORIES */}
        {activeSection === 'categories' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 shadow-sm">
            <CategoriesManagement />
          </div>
        )}

        {/* SUB-PAGE 2: ANNUAL PROJECTS */}
        {activeSection === 'annual' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 shadow-sm">
            <AnnualProjectsTab />
          </div>
        )}

        {/* SUB-PAGE 3: BACKUP AND RESTORE */}
        {activeSection === 'backup' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-bold text-base text-[#1A1A1A] mb-1">پشتیبان‌گیری و بازیابی اطلاعات</h2>
                <p className="text-xs text-gray-500">
                  پایش کاملاً روی همین دستگاه ذخیره می‌شود. می‌توانید نسخه کامل را در ابر ذخیره کنید یا به‌صورت فایل JSON خروجی بگیرید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 transition-colors"
              >
                نسخه‌های ابری پایش
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Export Card */}
              <div className="bg-blue-50/60 border border-blue-100 p-5 rounded-lg flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-700 mb-3">
                    <Download className="w-5 h-5" />
                  </div>
                  <h3 className="text-blue-900 font-bold mb-2 text-sm">تهیه فایل پشتیبان (Export)</h3>
                  <p className="text-xs text-blue-800/80 leading-relaxed mb-4">
                    از تمامی داده‌های سیستم اعم از دسته‌بندی‌ها، تسک‌ها، پروژه‌ها و زمان‌بندی روزها یک خروجی یکپارچه با فرمت JSON دریافت کنید.
                  </p>
                </div>
                <button 
                  onClick={handleExport}
                  className="bg-blue-600 hover:bg-blue-700 w-full justify-center text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  دریافت و دانلود فایل پشتیبان
                </button>
              </div>

              {/* Import Card */}
              <div className="bg-emerald-50/60 border border-emerald-100 p-5 rounded-lg flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 mb-3">
                    <Upload className="w-5 h-5" />
                  </div>
                  <h3 className="text-emerald-900 font-bold mb-2 text-sm">بازیابی اطلاعات (Import)</h3>
                  <p className="text-xs text-emerald-800/80 leading-relaxed mb-4">
                    فایل پشتیبانی که قبلاً دانلود کرده‌اید را آپلود کنید تا کلیه اطلاعات دقیقاً به حالت قبل بازگردد.
                  </p>
                </div>
                
                <div>
                  <input 
                    type="file" 
                    accept=".json" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    className="hidden" 
                  />
                  
                  <button 
                    onClick={handleImportClick}
                    className="bg-emerald-600 hover:bg-emerald-700 w-full justify-center text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <Upload className="w-4 h-4" />
                    انتخاب فایل و بازیابی
                  </button>
                  
                  {importStatus === 'success' && (
                    <div className="mt-3 w-full bg-emerald-100 text-emerald-800 px-3 py-2 rounded text-[11px] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      اطلاعات با موفقیت بازیابی شد.
                    </div>
                  )}
                  {importStatus === 'error' && (
                    <div className="mt-3 w-full bg-red-100 text-red-800 px-3 py-2 rounded text-[11px] font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      فایل انتخاب شده نامعتبر است!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-PAGE 3.5: OFFLINE STORAGE MANAGER */}
        {activeSection === 'storage' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 sm:p-6 shadow-sm">
            <OfflineStorageManager />
          </div>
        )}

        {/* SUB-PAGE 4: ROUTINES */}
        {activeSection === 'routines' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-gray-100">
              <div>
                <h2 className="font-bold text-base text-[#1A1A1A] mb-1">روتین‌های هفتگی ذخیره‌شده</h2>
                <p className="text-xs text-gray-500">
                  برای مشاهده و ویرایش جدول هفتگی فرضی، تغییر نام یا تسک‌های هر ساعت، روی هر روتین کلیک کنید:
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRoutineForEdit('new')}
                className="flex items-center gap-1.5 text-xs font-bold text-white bg-black hover:bg-gray-800 px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>ایجاد روتین هفتگی جدید</span>
              </button>
            </div>

            {(!weeklyRoutines || weeklyRoutines.length === 0) ? (
              <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl text-xs space-y-3">
                <CalendarDays className="w-8 h-8 text-gray-300 mx-auto" />
                <p>هیچ روتین هفتگی ذخیره‌شده‌ای وجود ندارد.</p>
                <button
                  type="button"
                  onClick={() => setSelectedRoutineForEdit('new')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-black border border-black hover:bg-black hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>طراحی اولین روتین هفتگی</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 pt-1">
                {weeklyRoutines.map(r => {
                  let totalAssignedSlots = 0;
                  const activeDaysCount = Object.keys(r.days || {}).filter(dKey => {
                    const hours = r.days[Number(dKey)] || [];
                    const daySlots = hours.reduce((acc, h) => acc + (h.slots?.filter(s => !!s.plannedTaskId)?.length || 0), 0);
                    totalAssignedSlots += daySlots;
                    return daySlots > 0;
                  }).length;

                  const totalHoursEst = Math.round((totalAssignedSlots * 30 / 60) * 10) / 10;

                  return (
                    <div 
                      key={r.id} 
                      onClick={() => setSelectedRoutineForEdit(r)}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-gray-200/90 hover:border-black bg-gray-50/60 hover:bg-amber-50/30 rounded-xl transition-all cursor-pointer shadow-2xs gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                          <CalendarDays className="w-5 h-5" />
                        </div>

                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-[#1A1A1A] group-hover:text-black">
                            {r.name}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-gray-500 mt-1 flex-wrap">
                            <span>{toPersianDigits(activeDaysCount)} روز فعال</span>
                            <span>•</span>
                            <span className="font-mono">{toPersianDigits(totalHoursEst)} ساعت برنامه‌ریزی</span>
                            {r.segments && r.segments.length > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded text-[11px] font-bold">
                                  {toPersianDigits(r.segments.length)} سگمنت کلان
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRoutineForEdit(r);
                          }}
                          className="flex items-center gap-1.5 text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:border-black px-3 py-1.5 rounded-lg transition-colors shadow-2xs"
                          title="مشاهده و ویرایش جدول ۲۴ ساعت هفته"
                        >
                          <Pencil className="w-3.5 h-3.5 text-amber-600" />
                          <span>مشاهده و ویرایش هفته</span>
                        </button>

                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`آیا از حذف روتین «${r.name}» اطمینان دارید؟`)) {
                              deleteWeeklyRoutine(r.id);
                            }
                          }}
                          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="حذف روتین"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUB-PAGE 5: RESET */}
        {activeSection === 'reset' && (
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-6 shadow-sm space-y-6">
            <div>
              <h2 className="font-bold text-base text-red-700 mb-1">تنظیمات خطرناک و پاکسازی</h2>
              <p className="text-xs text-gray-500">
                اقدامات غیرقابل بازگشت مربوط به حذف کل دیتابیس برنامه
              </p>
            </div>

            <div className="p-5 border border-red-100 bg-[#FFF5F5] rounded-lg">
              <div className="flex items-start gap-4">
                <div className="bg-red-100 p-2.5 rounded-full mt-0.5 shrink-0">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-red-800 font-bold text-sm mb-1">ریست کامل و پاکسازی کل دیتابیس</h3>
                  <p className="text-xs text-red-700 leading-relaxed mb-4">
                    با کلیک روی این دکمه، تمامی اطلاعات ذخیره شده شامل دسته‌بندی‌ها، تسک‌ها، پروژه‌ها، روتین‌ها و تاریخچه برنامه‌ریز به کلی حذف خواهد شد و به تنظیمات کارخانه بازمی‌گردد.
                  </p>
                  
                  {!showConfirm && !isDone && (
                    <button 
                      onClick={() => setShowConfirm(true)}
                      className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
                    >
                      <RotateCcw className="w-4 h-4" />
                      شروع پاکسازی کامل داده‌ها
                    </button>
                  )}
                  
                  {showConfirm && (
                    <div className="bg-white border border-red-200 p-4 rounded-lg shadow-sm max-w-md">
                      <p className="text-xs font-bold text-red-700 mb-3">
                        آیا کاملاً مطمئن هستید؟ این عمل غیرقابل بازگشت است!
                      </p>
                      <div className="flex gap-3">
                        <button 
                          onClick={handleReset}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-4 py-2 rounded transition-colors shadow-sm flex-1"
                        >
                          بله، کاملاً پاک شود
                        </button>
                        <button 
                          onClick={() => setShowConfirm(false)}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs px-4 py-2 rounded transition-colors flex-1"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}

                  {isDone && (
                    <div className="bg-green-50 text-green-700 border border-green-200 px-4 py-3 rounded text-xs font-bold flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                      تمام داده‌ها با موفقیت پاک شدند و سیستم بازنشانی شد.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Weekly Routine Full Editor Modal */}
      <WeeklyRoutineEditorModal
        key={selectedRoutineForEdit === 'new' ? 'new-routine' : (selectedRoutineForEdit ? selectedRoutineForEdit.id : 'closed')}
        isOpen={selectedRoutineForEdit !== null}
        onClose={() => setSelectedRoutineForEdit(null)}
        routine={selectedRoutineForEdit === 'new' ? null : selectedRoutineForEdit}
      />
    </div>
  );
}

