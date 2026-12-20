import React, { useState } from 'react';
import { useAppStore, categorySortOrder, AnnualProject, WeeklyAllocation } from '../store';
import { ChevronDown, ChevronUp, Calendar as CalIcon, Plus, Target, Trash2, Clock, CheckSquare, ListFilter } from 'lucide-react';
import { cn, toPersianDigits } from '../lib/utils';
import { FirstWeekPickerModal } from './FirstWeekPickerModal';
import { toJalaliFromGregorianStr, JALALI_MONTH_NAMES } from '../lib/annualWeeks';

// Date utility to add days
const addDays = (dateStr: string, days: number): Date => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d;
};

// Date formatter
const formatShortDate = (d: Date) => {
  return new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }).format(d);
};

export function AnnualProjectsTab() {
  const { 
    categories, 
    annualStartDate, 
    setAnnualStartDate, 
    annualProjects, 
    addAnnualProject, 
    updateAnnualProject,
    deleteAnnualProject,
    updateWeeklyAllocation,
    selectedYear
  } = useAppStore();

  const currentYear = selectedYear || 1405;
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});

  // Form State
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formTargetHours, setFormTargetHours] = useState<number | ''>('');
  const [formGoal, setFormGoal] = useState('');

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCategoryId || !formTargetHours) return;
    addAnnualProject({
      categoryId: formCategoryId,
      targetHours: Number(formTargetHours),
      overallGoal: formGoal,
      allocations: []
    });
    setFormCategoryId('');
    setFormTargetHours('');
    setFormGoal('');
    setIsFormOpen(false);
  };

  const toggleProject = (id: string) => {
    setExpandedProjects(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Generate 52 weeks
  const weeks = Array.from({ length: 52 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Settings Row */}
      <div className="bg-[#FAFAFA] border border-[#EEEEEE] rounded-xl p-4 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-[#1A1A1A] text-sm">شروع سال (هفته ۱) - سال {toPersianDigits(currentYear)}</h2>
            <span className="text-[10px] bg-violet-100 text-violet-700 px-2 py-0.5 rounded font-bold">
              سال فعال {toPersianDigits(currentYear)}
            </span>
          </div>
          <p className="text-xs text-[#717171] mt-1">
            هفته اول سال {toPersianDigits(currentYear)} را بر اساس ماه‌ها و روز اول هفته مشخص نمایید تا ۵۲ هفته سال طبق آن تنظیم شوند.
          </p>
        </div>
        <button 
          onClick={() => setIsDatePickerOpen(true)}
          className="flex items-center gap-2 bg-white border border-[#DDD] hover:border-violet-400 px-3.5 py-2.5 rounded-lg text-xs font-bold hover:bg-violet-50/40 transition-colors shadow-sm text-gray-800"
        >
          <ListFilter className="w-4 h-4 text-violet-600" />
          {annualStartDate ? (() => {
            const j = toJalaliFromGregorianStr(annualStartDate);
            return `شنبه ${toPersianDigits(j.jd)} ${JALALI_MONTH_NAMES[j.jm - 1]} (${toPersianDigits(j.jy)})`;
          })() : 'انتخاب هفته اول'}
        </button>
      </div>

      {annualStartDate && !isFormOpen && (
        <button 
          onClick={() => setIsFormOpen(true)}
          className="w-full bg-white border-2 border-dashed border-[#DDD] text-[#717171] hover:text-black hover:border-black rounded-lg py-4 flex flex-col items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-widest">تعریف پروژه سالانه جدید</span>
        </button>
      )}

      {/* CREATE FORM */}
      {isFormOpen && (
        <form onSubmit={handleCreateProject} className="bg-white p-5 rounded border border-[#E5E5E5] shadow-sm flex flex-col gap-4">
          <h3 className="font-bold text-[#1A1A1A] text-sm tracking-widest">تعریف پروژه سالانه</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#888] mb-1">دسته‌بندی (پروژه)</label>
              <select 
                className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm"
                value={formCategoryId}
                onChange={e => setFormCategoryId(e.target.value)}
                required
              >
                <option value="">-- انتخاب دسته‌بندی --</option>
                {[...categories]
                  .sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99))
                  .map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#888] mb-1">هدف کل سال (ساعت)</label>
              <input 
                type="number" 
                min="1"
                required
                className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm" 
                value={formTargetHours} 
                onChange={(e) => setFormTargetHours(Number(e.target.value))} 
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#888] mb-1">اهداف کلیت پروژه</label>
            <textarea 
              rows={3} 
              className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-3 py-2 outline-none focus:border-black text-sm resize-none" 
              value={formGoal} 
              onChange={(e) => setFormGoal(e.target.value)} 
              placeholder="مثلا: تسلط کامل بر ری‌اکت و انجام ۳ پروژه عملی..."
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className="flex-1 bg-black text-white font-bold text-xs uppercase tracking-widest py-3 rounded">ایجاد پروژه</button>
            <button type="button" onClick={() => setIsFormOpen(false)} className="flex-1 bg-[#FAFAFA] text-[#717171] border border-[#EEEEEE] font-bold text-xs uppercase tracking-widest py-3 rounded">انصراف</button>
          </div>
        </form>
      )}

      {/* PROJECTS LIST */}
      {annualStartDate && annualProjects.map(proj => {
        const cat = categories.find(c => c.id === proj.categoryId);
        if (!cat) return null;
        
        // Calculate totals
        const allocatedHours = Object.values(proj.allocations).reduce((sum, a) => sum + (a.hours || 0), 0);
        const remainingHours = proj.targetHours - allocatedHours;
        const isExpanded = expandedProjects[proj.id];

        return (
          <div key={proj.id} className="border border-[#EEEEEE] rounded-lg overflow-hidden bg-white shadow-sm">
            {/* Header */}
            <div 
              className="p-4 cursor-pointer hover:bg-[#FAFAFA] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              onClick={() => toggleProject(proj.id)}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: cat.color + '20' }}>
                  <Target className="w-5 h-5" style={{ color: cat.color }} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1A1A1A] flex items-center gap-2">
                    {cat.name}
                    <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-[#F0F0F0] text-[#717171]">پروژه سالانه</span>
                  </h3>
                  <p className="text-[11px] text-[#888] mt-1 line-clamp-1">{proj.overallGoal || 'بدون توضیحات'}</p>
                </div>
              </div>

              <div className="flex items-center gap-6 justify-between md:justify-end">
                <div className="text-center">
                  <div className="text-[10px] font-bold text-[#888] uppercase mb-1">هدف (ساعت)</div>
                  <div className="font-bold text-sm">{proj.targetHours}</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] font-bold text-[#888] uppercase mb-1">تخصیص یافته</div>
                  <div className="font-bold text-sm text-blue-600">{allocatedHours}</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] font-bold text-[#888] uppercase mb-1">باقی‌مانده</div>
                  <div className={cn("font-bold text-sm", remainingHours < 0 ? "text-red-500" : "text-green-600")}>
                    {remainingHours}
                  </div>
                </div>
                <div>
                  {isExpanded ? <ChevronUp className="w-5 h-5 text-[#AAA]" /> : <ChevronDown className="w-5 h-5 text-[#AAA]" />}
                </div>
              </div>
            </div>

            {/* Expanded 52 Weeks View */}
            {isExpanded && (
              <div className="border-t border-[#EEEEEE] bg-[#FAFAFA] p-4">
                
                <div className="flex justify-between items-center mb-4">
                  <h4 className="font-bold text-xs text-[#1A1A1A]">برنامه‌ریزی ۵۲ هفته</h4>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm('آیا از حذف این پروژه سالانه اطمینان دارید؟')) {
                        deleteAnnualProject(proj.id);
                      }
                    }}
                    className="text-red-500 hover:text-red-700 p-1 rounded"
                    title="حذف پروژه"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {weeks.map(w => {
                    const startDate = addDays(annualStartDate, (w - 1) * 7);
                    const endDate = addDays(annualStartDate, (w - 1) * 7 + 6);
                    const alloc = proj.allocations[w] || { hours: 0, description: '' };
                    
                    return (
                      <div key={w} className="bg-white border border-[#EEE] p-3 rounded shadow-sm">
                        <div className="flex justify-between items-center mb-2 border-b border-dashed border-[#EEE] pb-2">
                          <span className="font-bold text-xs text-[#1A1A1A]">هفته {w}</span>
                          <span className="text-[9px] text-[#888]">{formatShortDate(startDate)} تا {formatShortDate(endDate)}</span>
                        </div>
                        
                        <div className="space-y-2 mt-2">
                          <div>
                            <label className="block text-[9px] font-bold text-[#888] uppercase mb-1">تخصیص (ساعت)</label>
                            <input 
                              type="number" 
                              min="0"
                              className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-2 py-1 outline-none focus:border-black text-xs" 
                              value={alloc.hours || ''} 
                              onChange={(e) => updateWeeklyAllocation(proj.id, w, { hours: Number(e.target.value) })}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-[#888] uppercase mb-1">هدف هفته</label>
                            <input 
                              type="text" 
                              className="w-full bg-[#FAFAFA] border border-[#EEEEEE] rounded px-2 py-1 outline-none focus:border-black text-xs" 
                              value={alloc.description || ''} 
                              onChange={(e) => updateWeeklyAllocation(proj.id, w, { description: e.target.value })}
                              placeholder="توضیح کوتاه..."
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>
            )}
          </div>
        );
      })}

      <FirstWeekPickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        year={currentYear}
        currentStartDate={annualStartDate}
        onSelectStartDate={(date) => {
          setAnnualStartDate(date);
          setIsDatePickerOpen(false);
        }}
      />
    </div>
  );
}
