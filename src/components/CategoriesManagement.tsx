import React, { useState } from 'react';
import { 
  useAppStore, 
  Category, 
  WorkDomain, 
  DomainWrapper, 
  DEFAULT_WORK_DOMAINS, 
  DEFAULT_DOMAIN_WRAPPERS 
} from '../store';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Layers, 
  Briefcase, 
  FolderGit2, 
  Check, 
  X, 
  Sparkles,
  Info
} from 'lucide-react';
import { cn } from '../lib/utils';
import { ColorPalettePicker } from './ColorPalettePicker';
import { resolveColorHex, getColorTheme, getContrastTextColor, PRESET_COLORS } from '../lib/colors';

export function CategoriesManagement() {
  const { 
    categories, 
    addCategory, 
    updateCategory, 
    deleteCategory, 
    tasks,
    workDomains: storeDomains,
    domainWrappers: storeWrappers,
    addWorkDomain,
    updateWorkDomain,
    deleteWorkDomain,
    addDomainWrapper,
    updateDomainWrapper,
    deleteDomainWrapper
  } = useAppStore();

  const workDomains = storeDomains && storeDomains.length > 0 ? storeDomains : DEFAULT_WORK_DOMAINS;
  const domainWrappers = storeWrappers && storeWrappers.length > 0 ? storeWrappers : DEFAULT_DOMAIN_WRAPPERS;

  const [activeTab, setActiveTab] = useState<'categories' | 'domains' | 'wrappers'>('categories');

  // Collect all currently used colors across the system for the palette picker
  const usedColors = Array.from(new Set([
    ...categories.map(c => c.color),
    ...workDomains.map(d => d.color),
    ...domainWrappers.map(w => w.color)
  ])).filter(Boolean);

  // ----------------------------------------------------------------------
  // 1. CATEGORY FORM STATE
  // ----------------------------------------------------------------------
  const [isCatFormOpen, setIsCatFormOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDomainId, setCatDomainId] = useState('general');
  const [catColor, setCatColor] = useState('#3B82F6');
  const [catDeleteConfirmId, setCatDeleteConfirmId] = useState<string | null>(null);

  const resetCatForm = () => {
    setIsCatFormOpen(false);
    setEditingCatId(null);
    setCatName('');
    setCatDomainId(workDomains[0]?.id || 'general');
    setCatColor(workDomains[0]?.color || '#3B82F6');
    setCatDeleteConfirmId(null);
  };

  const handleOpenAddCat = () => {
    resetCatForm();
    const defaultDom = workDomains[0] || { id: 'general', color: '#3B82F6' };
    setCatDomainId(defaultDom.id);
    setCatColor(resolveColorHex(defaultDom.color));
    setIsCatFormOpen(true);
  };

  const handleOpenEditCat = (cat: Category) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatDomainId(cat.type);
    setCatColor(resolveColorHex(cat.color));
    setIsCatFormOpen(true);
    setCatDeleteConfirmId(null);
  };

  const handleCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    const data = {
      name: catName.trim(),
      color: catColor,
      type: catDomainId,
    };

    if (editingCatId) {
      updateCategory(editingCatId, data);
    } else {
      addCategory(data);
    }
    resetCatForm();
  };

  const handleCatDelete = (id: string) => {
    if (catDeleteConfirmId === id) {
      deleteCategory(id);
      resetCatForm();
    } else {
      setCatDeleteConfirmId(id);
      setTimeout(() => setCatDeleteConfirmId(null), 3500);
    }
  };

  // ----------------------------------------------------------------------
  // 2. WORK DOMAIN FORM STATE
  // ----------------------------------------------------------------------
  const [isDomainFormOpen, setIsDomainFormOpen] = useState(false);
  const [editingDomainId, setEditingDomainId] = useState<string | null>(null);
  const [domainName, setDomainName] = useState('');
  const [domainColor, setDomainColor] = useState('#22C55E');
  const [domainDeleteConfirmId, setDomainDeleteConfirmId] = useState<string | null>(null);

  const resetDomainForm = () => {
    setIsDomainFormOpen(false);
    setEditingDomainId(null);
    setDomainName('');
    setDomainColor('#22C55E');
    setDomainDeleteConfirmId(null);
  };

  const handleOpenAddDomain = () => {
    resetDomainForm();
    setIsDomainFormOpen(true);
  };

  const handleOpenEditDomain = (dom: WorkDomain) => {
    setEditingDomainId(dom.id);
    setDomainName(dom.name);
    setDomainColor(resolveColorHex(dom.color));
    setIsDomainFormOpen(true);
    setDomainDeleteConfirmId(null);
  };

  const handleDomainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainName.trim()) return;

    if (editingDomainId) {
      updateWorkDomain(editingDomainId, {
        name: domainName.trim(),
        color: domainColor,
      });
    } else {
      addWorkDomain({
        name: domainName.trim(),
        color: domainColor,
      });
    }
    resetDomainForm();
  };

  const handleDomainDelete = (id: string) => {
    if (domainDeleteConfirmId === id) {
      deleteWorkDomain(id);
      resetDomainForm();
    } else {
      setDomainDeleteConfirmId(id);
      setTimeout(() => setDomainDeleteConfirmId(null), 3500);
    }
  };

  // ----------------------------------------------------------------------
  // 3. WRAPPER FORM STATE
  // ----------------------------------------------------------------------
  const [isWrapperFormOpen, setIsWrapperFormOpen] = useState(false);
  const [editingWrapperId, setEditingWrapperId] = useState<string | null>(null);
  const [wrapperName, setWrapperName] = useState('');
  const [wrapperColor, setWrapperColor] = useState('#2563EB');
  const [wrapperDomainIds, setWrapperDomainIds] = useState<string[]>([]);
  const [wrapperDeleteConfirmId, setWrapperDeleteConfirmId] = useState<string | null>(null);

  const resetWrapperForm = () => {
    setIsWrapperFormOpen(false);
    setEditingWrapperId(null);
    setWrapperName('');
    setWrapperColor('#2563EB');
    setWrapperDomainIds([]);
    setWrapperDeleteConfirmId(null);
  };

  const handleOpenAddWrapper = () => {
    resetWrapperForm();
    setIsWrapperFormOpen(true);
  };

  const handleOpenEditWrapper = (wrap: DomainWrapper) => {
    setEditingWrapperId(wrap.id);
    setWrapperName(wrap.name);
    setWrapperColor(resolveColorHex(wrap.color));
    setWrapperDomainIds(wrap.domainIds || []);
    setIsWrapperFormOpen(true);
    setWrapperDeleteConfirmId(null);
  };

  const toggleDomainInWrapper = (domId: string) => {
    setWrapperDomainIds(prev => 
      prev.includes(domId) ? prev.filter(id => id !== domId) : [...prev, domId]
    );
  };

  const handleWrapperSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wrapperName.trim()) return;

    if (editingWrapperId) {
      updateDomainWrapper(editingWrapperId, {
        name: wrapperName.trim(),
        color: wrapperColor,
        domainIds: wrapperDomainIds,
      });
    } else {
      addDomainWrapper({
        name: wrapperName.trim(),
        color: wrapperColor,
        domainIds: wrapperDomainIds,
      });
    }
    resetWrapperForm();
  };

  const handleWrapperDelete = (id: string) => {
    if (wrapperDeleteConfirmId === id) {
      deleteDomainWrapper(id);
      resetWrapperForm();
    } else {
      setWrapperDeleteConfirmId(id);
      setTimeout(() => setWrapperDeleteConfirmId(null), 3500);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EEEEEE] pb-4">
        <div>
          <h2 className="font-bold text-base text-[#1A1A1A] mb-1">ساختار موضوعی و دسته‌بندی‌ها</h2>
          <p className="text-xs text-gray-500">
            سازماندهی ۳ سطحی: دسته‌بندی پروژه‌ها، حوزه‌های کاری (مثل کاری و علمی) و رپرهای تجمیعی (مثل حرفه‌ای)
          </p>
        </div>

        {/* 3 Main Tabs */}
        <div className="flex items-center bg-[#F4F4F5] p-1 rounded-lg border border-[#E4E4E7] shrink-0">
          <button
            onClick={() => { setActiveTab('categories'); resetCatForm(); }}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all",
              activeTab === 'categories'
                ? "bg-white text-black shadow-xs"
                : "text-gray-500 hover:text-gray-800"
            )}
          >
            <FolderGit2 className="w-3.5 h-3.5" />
            <span>دسته‌بندی‌ها ({categories.length})</span>
          </button>

          <button
            onClick={() => { setActiveTab('domains'); resetDomainForm(); }}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all",
              activeTab === 'domains'
                ? "bg-white text-black shadow-xs"
                : "text-gray-500 hover:text-gray-800"
            )}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>حوزه‌های کاری ({workDomains.length})</span>
          </button>

          <button
            onClick={() => { setActiveTab('wrappers'); resetWrapperForm(); }}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md transition-all",
              activeTab === 'wrappers'
                ? "bg-white text-black shadow-xs"
                : "text-gray-500 hover:text-gray-800"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>رپرها و تجمیع‌ها ({domainWrappers.length})</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CATEGORIES (PROJECTS)                                        */}
      {/* =================================================================== */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>دسته‌بندی‌های مستقیمی که تسک‌ها به آنها اختصاص می‌یابند.</span>
            </div>
            {!isCatFormOpen && (
              <button
                onClick={handleOpenAddCat}
                className="flex items-center gap-1.5 bg-black hover:bg-gray-800 text-white font-bold text-xs px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                دسته‌بندی جدید
              </button>
            )}
          </div>

          {/* ADD / EDIT CATEGORY FORM */}
          {isCatFormOpen && (
            <form onSubmit={handleCatSubmit} className="bg-[#FAFAFA] p-5 rounded-xl border border-[#E5E5E5] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
                <h4 className="font-bold text-sm text-[#1A1A1A]">
                  {editingCatId ? 'ویرایش دسته‌بندی' : 'ایجاد دسته‌بندی جدید'}
                </h4>
                <button type="button" onClick={resetCatForm} className="text-gray-400 hover:text-black p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#555] mb-1">نام دسته‌بندی</label>
                  <input
                    autoFocus
                    type="text"
                    placeholder="مثلاً: برنامه‌نویسی، مطالعه آزاد، ورزش..."
                    className="w-full bg-white border border-[#DDD] rounded-lg px-3 py-2 outline-none focus:border-black text-sm"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#555] mb-1">حوزه کاری مربوطه</label>
                  <select
                    className="w-full bg-white border border-[#DDD] rounded-lg px-3 py-2 outline-none focus:border-black text-sm"
                    value={catDomainId}
                    onChange={(e) => {
                      const newDomId = e.target.value;
                      setCatDomainId(newDomId);
                      // Auto-suggest domain color if user hasn't modified it extensively
                      const matchedDom = workDomains.find(d => d.id === newDomId);
                      if (matchedDom) {
                        setCatColor(resolveColorHex(matchedDom.color));
                      }
                    }}
                  >
                    {workDomains.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Color Picker with helper */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-[#555]">رنگ دسته‌بندی</span>
                  {workDomains.find(d => d.id === catDomainId) && (
                    <button
                      type="button"
                      onClick={() => {
                        const d = workDomains.find(dom => dom.id === catDomainId);
                        if (d) setCatColor(resolveColorHex(d.color));
                      }}
                      className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      وام‌گیری رنگ از حوزه کاری ({workDomains.find(d => d.id === catDomainId)?.name})
                    </button>
                  )}
                </div>
                <ColorPalettePicker
                  value={catColor}
                  onChange={setCatColor}
                  usedColors={usedColors}
                />
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-[#EEEEEE]">
                <button
                  type="submit"
                  className="flex-1 bg-black hover:bg-gray-800 text-white font-bold text-xs py-2.5 rounded-lg transition-colors"
                >
                  {editingCatId ? 'بروزرسانی دسته‌بندی' : 'افزودن دسته‌بندی'}
                </button>
                <button
                  type="button"
                  onClick={resetCatForm}
                  className="px-4 py-2.5 bg-white border border-[#DDD] text-[#666] font-bold text-xs rounded-lg hover:bg-gray-50"
                >
                  انصراف
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => handleCatDelete(editingCatId)}
                    className={cn(
                      "px-4 py-2.5 font-bold text-xs rounded-lg border transition-colors",
                      catDeleteConfirmId === editingCatId
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                    )}
                  >
                    {catDeleteConfirmId === editingCatId ? 'تایید حذف قطعی' : 'حذف'}
                  </button>
                )}
              </div>
            </form>
          )}

          {/* CATEGORIES LIST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.length === 0 ? (
              <div className="sm:col-span-full text-center py-10 text-gray-400 border border-dashed border-gray-200 rounded-xl text-xs">
                هنوز هیچ دسته‌بندی‌ای تعریف نشده است. با کلیک بر دکمه «دسته‌بندی جدید» شروع کنید.
              </div>
            ) : (
              categories.map(cat => {
                const catHex = resolveColorHex(cat.color);
                const theme = getColorTheme(catHex);
                const domain = workDomains.find(d => d.id === cat.type) || { name: cat.type, color: '#888' };
                const domainHex = resolveColorHex(domain.color);
                const catTasks = tasks.filter(t => t.categoryId === cat.id);
                const isConfirming = catDeleteConfirmId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="p-3.5 rounded-xl border flex items-center justify-between transition-all hover:shadow-xs"
                    style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-4 h-4 rounded-full shrink-0 shadow-2xs border border-black/10"
                        style={{ backgroundColor: theme.hex }}
                      />
                      <div className="truncate">
                        <h4 className="font-bold text-xs truncate" style={{ color: theme.hex }}>
                          {cat.name}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span 
                            className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium border"
                            style={{ 
                              backgroundColor: domainHex + '18', 
                              borderColor: domainHex + '40',
                              color: domainHex 
                            }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: domainHex }} />
                            {domain.name}
                          </span>
                          <span className="text-[10px] text-gray-400">•</span>
                          <span className="text-[10px] text-gray-500">
                            {catTasks.length} تسک
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEditCat(cat)}
                        className="p-1.5 hover:bg-black/5 rounded-md text-gray-600 hover:text-black transition-colors"
                        title="ویرایش"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleCatDelete(cat.id)}
                        className={cn(
                          "p-1.5 rounded-md transition-colors text-xs",
                          isConfirming
                            ? "bg-red-600 text-white font-bold px-2"
                            : "hover:bg-red-50 text-gray-400 hover:text-red-600"
                        )}
                        title={isConfirming ? 'برای حذف قطعی کلیک کنید' : 'حذف دسته‌بندی'}
                      >
                        {isConfirming ? 'حذف؟' : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: WORK DOMAINS (حوزه‌های کاری)                                */}
      {/* =================================================================== */}
      {activeTab === 'domains' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500">
                حوزه‌های کلان کاری (مانند علمی، کاری، عمومی، خواب، اتلاف و حوزه‌های دلخواه شما). رنگ اسلات‌های برنامه و دسته‌بندی‌ها بر اساس این حوزه‌ها تعیین می‌شوند.
              </p>
            </div>
            {!isDomainFormOpen && (
              <button
                onClick={handleOpenAddDomain}
                className="flex items-center gap-1.5 bg-black hover:bg-gray-800 text-white font-bold text-xs px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                حوزه کاری جدید
              </button>
            )}
          </div>

          {/* ADD / EDIT DOMAIN FORM */}
          {isDomainFormOpen && (
            <form onSubmit={handleDomainSubmit} className="bg-[#FAFAFA] p-5 rounded-xl border border-[#E5E5E5] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
                <h4 className="font-bold text-sm text-[#1A1A1A]">
                  {editingDomainId ? 'ویرایش حوزه کاری' : 'ایجاد حوزه کاری جدید'}
                </h4>
                <button type="button" onClick={resetDomainForm} className="text-gray-400 hover:text-black p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#555] mb-1">نام حوزه کاری</label>
                <input
                  autoFocus
                  type="text"
                  placeholder="مثلاً: پژوهشی، مدیریت کسب‌وکار، آموزش..."
                  className="w-full bg-white border border-[#DDD] rounded-lg px-3 py-2 outline-none focus:border-black text-sm"
                  value={domainName}
                  onChange={(e) => setDomainName(e.target.value)}
                  required
                />
              </div>

              <div className="pt-2">
                <ColorPalettePicker
                  label="رنگ شاخص حوزه کاری (در جدول برنامه‌ها و گزارش‌ها)"
                  value={domainColor}
                  onChange={setDomainColor}
                  usedColors={usedColors}
                />
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-[#EEEEEE]">
                <button
                  type="submit"
                  className="flex-1 bg-black hover:bg-gray-800 text-white font-bold text-xs py-2.5 rounded-lg transition-colors"
                >
                  {editingDomainId ? 'بروزرسانی حوزه کاری' : 'افزودن حوزه کاری'}
                </button>
                <button
                  type="button"
                  onClick={resetDomainForm}
                  className="px-4 py-2.5 bg-white border border-[#DDD] text-[#666] font-bold text-xs rounded-lg hover:bg-gray-50"
                >
                  انصراف
                </button>
                {editingDomainId && (
                  <button
                    type="button"
                    onClick={() => handleDomainDelete(editingDomainId)}
                    className={cn(
                      "px-4 py-2.5 font-bold text-xs rounded-lg border transition-colors",
                      domainDeleteConfirmId === editingDomainId
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                    )}
                  >
                    {domainDeleteConfirmId === editingDomainId ? 'تایید حذف قطعی' : 'حذف'}
                  </button>
                )}
              </div>
            </form>
          )}

          {/* DOMAINS LIST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {workDomains.map(dom => {
              const domHex = resolveColorHex(dom.color);
              const theme = getColorTheme(domHex);
              const domCats = categories.filter(c => c.type === dom.id);
              const wrap = domainWrappers.find(w => (w.domainIds || []).includes(dom.id));
              const isConfirming = domainDeleteConfirmId === dom.id;

              return (
                <div
                  key={dom.id}
                  className="p-4 rounded-xl border flex flex-col justify-between gap-3 transition-all hover:shadow-xs"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-4 h-4 rounded-full shrink-0 shadow-2xs border border-black/10"
                        style={{ backgroundColor: theme.hex }}
                      />
                      <h4 className="font-bold text-sm truncate" style={{ color: theme.hex }}>
                        {dom.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEditDomain(dom)}
                        className="p-1.5 hover:bg-black/5 rounded-md text-gray-600 hover:text-black transition-colors"
                        title="ویرایش حوزه کاری"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDomainDelete(dom.id)}
                        className={cn(
                          "p-1.5 rounded-md transition-colors text-xs",
                          isConfirming
                            ? "bg-red-600 text-white font-bold px-2"
                            : "hover:bg-red-50 text-gray-400 hover:text-red-600"
                        )}
                        title={isConfirming ? 'برای حذف قطعی کلیک کنید' : 'حذف حوزه کاری'}
                      >
                        {isConfirming ? 'حذف؟' : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-black/5 text-gray-600">
                    <div>
                      <span>{domCats.length} دسته‌بندی زیرمجموعه</span>
                    </div>
                    {wrap ? (
                      <span 
                        className="px-2 py-0.5 rounded text-[10px] font-bold border"
                        style={{ 
                          backgroundColor: resolveColorHex(wrap.color) + '15',
                          borderColor: resolveColorHex(wrap.color) + '35',
                          color: resolveColorHex(wrap.color)
                        }}
                      >
                        رپر: {wrap.name}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[10px]">بدون رپر</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: WRAPPERS (رپرها و گروه‌های تجمیعی)                            */}
      {/* =================================================================== */}
      {activeTab === 'wrappers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500">
                رپرها، گروه‌های بالادستی برای ترکیب چند حوزه کاری هستند (مثلاً رپر «حرفه‌ای» شامل علمی + کاری است). در گزارش‌ها، فیلتر برنامه‌ها و تفکیک تسک‌ها استفاده می‌شوند.
              </p>
            </div>
            {!isWrapperFormOpen && (
              <button
                onClick={handleOpenAddWrapper}
                className="flex items-center gap-1.5 bg-black hover:bg-gray-800 text-white font-bold text-xs px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                رپر جدید
              </button>
            )}
          </div>

          {/* ADD / EDIT WRAPPER FORM */}
          {isWrapperFormOpen && (
            <form onSubmit={handleWrapperSubmit} className="bg-[#FAFAFA] p-5 rounded-xl border border-[#E5E5E5] space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
                <h4 className="font-bold text-sm text-[#1A1A1A]">
                  {editingWrapperId ? 'ویرایش رپر' : 'ایجاد رپر تجمیعی جدید'}
                </h4>
                <button type="button" onClick={resetWrapperForm} className="text-gray-400 hover:text-black p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#555] mb-1">نام رپر</label>
                <input
                  autoFocus
                  type="text"
                  placeholder="مثلاً: حرفه‌ای، توسعه فردی، امور شخصی..."
                  className="w-full bg-white border border-[#DDD] rounded-lg px-3 py-2 outline-none focus:border-black text-sm"
                  value={wrapperName}
                  onChange={(e) => setWrapperName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#555] mb-2">
                  حوزه‌های کاری عضو این رپر (چند انتخابی)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {workDomains.map(d => {
                    const isChecked = wrapperDomainIds.includes(d.id);
                    const dHex = resolveColorHex(d.color);
                    return (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => toggleDomainInWrapper(d.id)}
                        className={cn(
                          "flex items-center justify-between p-2.5 rounded-lg border text-xs font-medium transition-all text-right",
                          isChecked 
                            ? "bg-white border-black text-black shadow-xs ring-1 ring-black" 
                            : "bg-white/60 border-gray-200 text-gray-600 hover:bg-white"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full shrink-0" 
                            style={{ backgroundColor: dHex }} 
                          />
                          <span>{d.name}</span>
                        </div>
                        <div className={cn(
                          "w-4 h-4 rounded border flex items-center justify-center transition-colors",
                          isChecked ? "bg-black border-black text-white" : "border-gray-300"
                        )}>
                          {isChecked && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2">
                <ColorPalettePicker
                  label="رنگ رپر (برای کارت‌ها و نمودارهای گزارش و فیلترها)"
                  value={wrapperColor}
                  onChange={setWrapperColor}
                  usedColors={usedColors}
                />
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-[#EEEEEE]">
                <button
                  type="submit"
                  className="flex-1 bg-black hover:bg-gray-800 text-white font-bold text-xs py-2.5 rounded-lg transition-colors"
                >
                  {editingWrapperId ? 'بروزرسانی رپر' : 'افزودن رپر'}
                </button>
                <button
                  type="button"
                  onClick={resetWrapperForm}
                  className="px-4 py-2.5 bg-white border border-[#DDD] text-[#666] font-bold text-xs rounded-lg hover:bg-gray-50"
                >
                  انصراف
                </button>
                {editingWrapperId && (
                  <button
                    type="button"
                    onClick={() => handleWrapperDelete(editingWrapperId)}
                    className={cn(
                      "px-4 py-2.5 font-bold text-xs rounded-lg border transition-colors",
                      wrapperDeleteConfirmId === editingWrapperId
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                    )}
                  >
                    {wrapperDeleteConfirmId === editingWrapperId ? 'تایید حذف قطعی' : 'حذف'}
                  </button>
                )}
              </div>
            </form>
          )}

          {/* WRAPPERS LIST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {domainWrappers.map(wrap => {
              const wrapHex = resolveColorHex(wrap.color);
              const theme = getColorTheme(wrapHex);
              const includedDomains = workDomains.filter(d => (wrap.domainIds || []).includes(d.id));
              const isConfirming = wrapperDeleteConfirmId === wrap.id;

              return (
                <div
                  key={wrap.id}
                  className="p-4 rounded-xl border flex flex-col justify-between gap-3 transition-all hover:shadow-xs"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-4 h-4 rounded-full shrink-0 shadow-2xs border border-black/10"
                        style={{ backgroundColor: theme.hex }}
                      />
                      <h4 className="font-bold text-sm truncate" style={{ color: theme.hex }}>
                        {wrap.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEditWrapper(wrap)}
                        className="p-1.5 hover:bg-black/5 rounded-md text-gray-600 hover:text-black transition-colors"
                        title="ویرایش رپر"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleWrapperDelete(wrap.id)}
                        className={cn(
                          "p-1.5 rounded-md transition-colors text-xs",
                          isConfirming
                            ? "bg-red-600 text-white font-bold px-2"
                            : "hover:bg-red-50 text-gray-400 hover:text-red-600"
                        )}
                        title={isConfirming ? 'برای حذف قطعی کلیک کنید' : 'حذف رپر'}
                      >
                        {isConfirming ? 'حذف؟' : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-gray-500 mb-1.5 font-medium">حوزه‌های تحت پوشش:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {includedDomains.length === 0 ? (
                        <span className="text-[11px] text-gray-400 italic">هیچ حوزه‌ای انتخاب نشده</span>
                      ) : (
                        includedDomains.map(d => {
                          const dHex = resolveColorHex(d.color);
                          return (
                            <span
                              key={d.id}
                              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium border bg-white shadow-2xs"
                              style={{ borderColor: dHex + '50', color: dHex }}
                            >
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dHex }} />
                              {d.name}
                            </span>
                          );
                        })
                      )}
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
}
