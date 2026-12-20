import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (<>
          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4">
            <div className="flex flex-wrap gap-2 mb-4 pb-4 border-b border-[#EEEEEE] items-center justify-between">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setShowSaveFilterModal(true)} className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded text-xs font-bold hover:bg-blue-100 transition-colors border border-blue-200">
                  <Save className="w-3.5 h-3.5" />
                  ذخیره فیلتر فعلی
                </button>
                {savedFilters && savedFilters.map(sf => (
                  <div key={sf.id} className="flex items-center bg-white border border-[#EEEEEE] rounded shadow-sm overflow-hidden">
                    <button 
                      onClick={() => {
                        setSearchQuery(sf.filters.searchQuery || '');
                        setFilterCategories(sf.filters.categories || (sf.filters.category && sf.filters.category !== 'all' ? [sf.filters.category] : []));
                        setFilterArchivedStatuses(sf.filters.archivedStatuses || (sf.filters.archived !== undefined ? (sf.filters.archived ? ['archived'] : ['active']) : ['active']));
                        setFilterPriorities(sf.filters.priorities || (sf.filters.priority && sf.filters.priority !== 'all' ? [sf.filters.priority] : []));
                        setFilterEfforts(sf.filters.efforts || (sf.filters.effort && sf.filters.effort !== 'all' ? [sf.filters.effort] : []));
                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);
                        setFilterDateRange(sf.filters.dateRange);
                        setFilterTimePresets(sf.filters.timePresets || []);
                      }}
                      className="px-3 py-1.5 text-xs font-bold hover:bg-gray-50 transition-colors"
                    >
                      {sf.name}
                    </button>
                    <button onClick={() => deleteSavedFilter(sf.id)} className="px-2 py-1.5 text-red-500 hover:bg-red-50 transition-colors border-r border-[#EEEEEE]">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategories([]);
                  setFilterArchivedStatuses(['active']);
                  setFilterPriorities([]);
                  setFilterEfforts([]);
                  setFilterStatuses([]);
                  setFilterEstRanges([]);
                  setFilterDateRange({ from: '', to: '' });
                  setFilterTimePresets([]);
                }}
                className="text-xs text-[#888] hover:text-black transition-colors"
              >
                پاک کردن فیلترها
              </button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">وضعیت آرشیو</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterArchivedStatuses.includes('archived') ? 'archived' : 'active'} onChange={e => setFilterArchivedStatuses([e.target.value])}>
                <option value="active">فعال</option>
                <option value="archived">آرشیوی</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">دسته‌بندی</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterCategories.length ? filterCategories[0] : 'all'} onChange={e => setFilterCategories(e.target.value === 'all' ? [] : [e.target.value])}>
                <option value="all">همه</option>
                <option value="null">بدون دسته</option>
                {[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">اولویت</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterPriorities.length ? filterPriorities[0] : 'all'} onChange={e => setFilterPriorities(e.target.value === 'all' ? [] : [e.target.value])}>
                <option value="all">همه</option>
                {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">جنس تسک</label>
              <select className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none" value={filterEfforts.length ? filterEfforts[0] : 'all'} onChange={e => setFilterEfforts(e.target.value === 'all' ? [] : [e.target.value])}>
                <option value="all">همه</option>
                <option value="none">-</option>
                <option value="focused">متمرکز</option>
                <option value="light">سبک</option>
                <option value="short">کوتاه</option>
              </select>
            </div>
          </div>
          
          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4">
            <div className="mb-4">
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-2">فیلترهای زمانی سریع</label>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PRESET_LABELS).map(([key, label]) => {
                  const isActive = filterTimePresets.includes(key);
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        setFilterTimePresets(prev =>
                          isActive ? prev.filter(p => p !== key) : [...prev, key]
                        );
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-xs font-bold border transition-colors",
                        isActive
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#EEEEEE] pt-4">
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">از تاریخ</label>
              <input type="text" readOnly className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none cursor-pointer" placeholder="انتخاب تاریخ" value={formatJalaali(filterDateRange.from)} onClick={() => setIsFilterFromDatePickerOpen(true)} />
              {filterDateRange.from && <button type="button" onClick={() => setFilterDateRange(prev => ({...prev, from: ''}))} className="text-red-500 text-[10px] mt-1">حذف فیلتر</button>}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#888] uppercase mb-1">تا تاریخ</label>
              <input type="text" readOnly className="w-full bg-white border border-[#EEEEEE] rounded px-2 py-1.5 text-xs outline-none cursor-pointer" placeholder="انتخاب تاریخ" value={formatJalaali(filterDateRange.to)} onClick={() => setIsFilterToDatePickerOpen(true)} />
              {filterDateRange.to && <button type="button" onClick={() => setFilterDateRange(prev => ({...prev, to: ''}))} className="text-red-500 text-[10px] mt-1">حذف فیلتر</button>}
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={filterHardDeadlineOnly} onChange={e => setFilterHardDeadlineOnly(e.target.checked)} className="rounded" />
                <span className="text-xs font-bold text-[#1A1A1A]">فقط ددلاین‌های قطعی قرمز شوند</span>
              </label>
            </div>
          </div>
          </div>
          </div>
        </>)}"""

import re
# Since the target block above may have slight formatting differences due to my manual edits for the old code,
# I'll use regex to grab everything from `{/* FILTER UI */}` up to `        {/* CATEGORY FORM */}`

# First find the boundaries
start_idx = content.find("{/* FILTER UI */}")
end_idx = content.find("{/* CATEGORY FORM */}")

if start_idx != -1 and end_idx != -1:
    new_ui = """{/* FILTER UI */}
        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (
          <div className="bg-[#FAFAFA] p-5 rounded-lg border border-[#EEEEEE] shadow-sm mb-4 space-y-6">
            
            {/* Header: Saved Filters & Clear */}
            <div className="flex flex-wrap gap-2 items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div className="flex flex-wrap gap-2 items-center">
                <button onClick={() => setShowSaveFilterModal(true)} className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded text-xs font-bold hover:bg-blue-100 transition-colors border border-blue-200">
                  <Save className="w-3.5 h-3.5" />
                  ذخیره فیلتر فعلی
                </button>
                {savedFilters && savedFilters.map(sf => (
                  <div key={sf.id} className="flex items-center bg-white border border-[#EEEEEE] rounded shadow-sm overflow-hidden">
                    <button 
                      onClick={() => {
                        setSearchQuery(sf.filters.searchQuery || '');
                        setFilterCategories(sf.filters.categories || (sf.filters.category && sf.filters.category !== 'all' ? [sf.filters.category] : []));
                        setFilterArchivedStatuses(sf.filters.archivedStatuses || (sf.filters.archived !== undefined ? (sf.filters.archived ? ['archived'] : ['active']) : ['active']));
                        setFilterPriorities(sf.filters.priorities || (sf.filters.priority && sf.filters.priority !== 'all' ? [sf.filters.priority] : []));
                        setFilterEfforts(sf.filters.efforts || (sf.filters.effort && sf.filters.effort !== 'all' ? [sf.filters.effort] : []));
                        setFilterStatuses(sf.filters.statuses || []);
                        setFilterEstRanges(sf.filters.estRanges || []);
                        setFilterDateRange(sf.filters.dateRange || { from: '', to: '' });
                        setFilterTimePresets(sf.filters.timePresets || []);
                      }}
                      className="px-3 py-1.5 text-xs font-bold hover:bg-gray-50 transition-colors text-[#333]"
                    >
                      {sf.name}
                    </button>
                    <button onClick={() => deleteSavedFilter(sf.id)} className="px-2 py-1.5 text-red-500 hover:bg-red-50 transition-colors border-r border-[#EEEEEE]" title="حذف فیلتر">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategories([]);
                  setFilterArchivedStatuses(['active']);
                  setFilterPriorities([]);
                  setFilterEfforts([]);
                  setFilterStatuses([]);
                  setFilterEstRanges([]);
                  setFilterDateRange({ from: '', to: '' });
                  setFilterTimePresets([]);
                }}
                className="text-xs font-bold text-[#888] hover:text-black transition-colors flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                پاک کردن همه فیلترها
              </button>
            </div>

            {/* Time Presets */}
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-[#888] uppercase">زمان / ددلاین</label>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PRESET_LABELS).map(([key, label]) => {
                  const isActive = filterTimePresets.includes(key);
                  return (
                    <button key={key}
                      onClick={() => setFilterTimePresets(prev => isActive ? prev.filter(p => p !== key) : [...prev, key])}
                      className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  onClick={() => setFilterTimePresets(prev => prev.includes('no_date') ? prev.filter(p => p !== 'no_date') : [...prev, 'no_date'])}
                  className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterTimePresets.includes('no_date') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                >
                  بدون زمان تعیین شده
                </button>
              </div>
              
              <div className="flex items-center gap-4 pt-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsFilterFromDatePickerOpen(true)} className="text-xs bg-white border border-[#E5E5E5] rounded px-3 py-1.5 text-[#555] hover:bg-gray-50 transition-colors">
                    {filterDateRange.from ? `از: ${formatJalaali(filterDateRange.from)}` : 'انتخاب تاریخ شروع...'}
                  </button>
                  {filterDateRange.from && <button onClick={() => setFilterDateRange(prev => ({...prev, from: ''}))} className="text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsFilterToDatePickerOpen(true)} className="text-xs bg-white border border-[#E5E5E5] rounded px-3 py-1.5 text-[#555] hover:bg-gray-50 transition-colors">
                    {filterDateRange.to ? `تا: ${formatJalaali(filterDateRange.to)}` : 'انتخاب تاریخ پایان...'}
                  </button>
                  {filterDateRange.to && <button onClick={() => setFilterDateRange(prev => ({...prev, to: ''}))} className="text-red-500 hover:text-red-700"><X className="w-3 h-3" /></button>}
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer mr-auto border border-[#E5E5E5] bg-white px-3 py-1.5 rounded">
                  <input type="checkbox" checked={filterHardDeadlineOnly} onChange={e => setFilterHardDeadlineOnly(e.target.checked)} className="rounded" />
                  <span className="text-xs font-bold text-[#1A1A1A]">فقط قطعی‌ها</span>
                </label>
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-2 pt-4 border-t border-[#E5E5E5]">
              <label className="block text-[10px] font-bold text-[#888] uppercase">دسته‌بندی‌ها</label>
              <div className="flex flex-wrap gap-2">
                {[...categories].sort((a,b)=>(categorySortOrder[a.type]||99)-(categorySortOrder[b.type]||99)).map(c => {
                  const isActive = filterCategories.includes(c.id);
                  const theme = categoryColors.find(col => col.id === c.color) || categoryColors[6];
                  return (
                    <button key={c.id}
                      onClick={() => setFilterCategories(prev => isActive ? prev.filter(x => x !== c.id) : [...prev, c.id])}
                      className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "border-transparent text-white" : "bg-white border-[#E5E5E5] text-[#555] hover:bg-gray-50")}
                      style={isActive ? { backgroundColor: theme.hex } : {}}
                    >
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: isActive ? 'white' : theme.hex }}></div>
                      {c.name}
                    </button>
                  );
                })}
                <button
                  onClick={() => setFilterCategories(prev => prev.includes('uncategorized') ? prev.filter(x => x !== 'uncategorized') : [...prev, 'uncategorized'])}
                  className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterCategories.includes('uncategorized') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                >
                  بدون دسته
                </button>
              </div>
            </div>

            {/* Priority & Effort */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E5E5]">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">اولویت</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(priorityLabels).map(([k, v]) => {
                    if (k === 'none') return null;
                    const isActive = filterPriorities.includes(k);
                    let activeClass = "bg-black text-white border-black";
                    if (k === 'high') activeClass = "bg-red-600 text-white border-red-600";
                    if (k === 'medium') activeClass = "bg-orange-500 text-white border-orange-500";
                    if (k === 'low') activeClass = "bg-blue-500 text-white border-blue-500";
                    
                    return (
                      <button key={k}
                        onClick={() => setFilterPriorities(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? activeClass : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {v}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setFilterPriorities(prev => prev.includes('none') ? prev.filter(x => x !== 'none') : [...prev, 'none'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterPriorities.includes('none') ? "bg-gray-600 text-white border-gray-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    بدون اولویت
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">جنس تسک</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries({ focused: 'متمرکز', light: 'سبک', short: 'کوتاه', none: 'نامشخص' }).map(([k, v]) => {
                    const isActive = filterEfforts.includes(k);
                    return (
                      <button key={k}
                        onClick={() => setFilterEfforts(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "bg-purple-600 text-white border-purple-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {k === 'focused' && <Brain className="w-3.5 h-3.5" />}
                        {k === 'light' && <Feather className="w-3.5 h-3.5" />}
                        {k === 'short' && <Hourglass className="w-3.5 h-3.5" />}
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Estimated Time & Status & Archive */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#E5E5E5]">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">تخمین زمانی</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: '<10', label: 'زیر ۱۰ د' },
                    { id: '10-30', label: '۱۰ تا ۳۰ د' },
                    { id: '30-60', label: '۳۰ تا ۱ س' },
                    { id: '60-120', label: '۱ تا ۲ س' },
                    { id: '120-240', label: '۲ تا ۴ س' },
                    { id: '240-600', label: '۴ تا ۱۰ س' },
                    { id: '>600', label: 'بالای ۱۰ س' }
                  ].map(r => {
                    const isActive = filterEstRanges.includes(r.id);
                    return (
                      <button key={r.id}
                        onClick={() => setFilterEstRanges(prev => isActive ? prev.filter(x => x !== r.id) : [...prev, r.id])}
                        className={cn("px-2.5 py-1 rounded text-[10px] font-bold border transition-colors", isActive ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {r.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت انجام</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'todo', label: 'برای انجام' },
                    { id: 'in_progress', label: 'در حال انجام' },
                    { id: 'completed', label: 'انجام شده' }
                  ].map(s => {
                    const isActive = filterStatuses.includes(s.id);
                    return (
                      <button key={s.id}
                        onClick={() => setFilterStatuses(prev => isActive ? prev.filter(x => x !== s.id) : [...prev, s.id])}
                        className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? "bg-teal-600 text-white border-teal-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت بایگانی</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFilterArchivedStatuses(prev => prev.includes('active') ? prev.filter(x => x !== 'active') : [...prev, 'active'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterArchivedStatuses.includes('active') ? "bg-green-600 text-white border-green-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    فعال
                  </button>
                  <button
                    onClick={() => setFilterArchivedStatuses(prev => prev.includes('archived') ? prev.filter(x => x !== 'archived') : [...prev, 'archived'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterArchivedStatuses.includes('archived') ? "bg-gray-600 text-white border-gray-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    آرشیوی (کنار گذاشته شده)
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}
        """

    content = content[:start_idx] + new_ui + content[end_idx:]
    with open('src/pages/TasksPage.tsx', 'w') as f:
        f.write(content)
    print("UI replaced")
else:
    print("UI markers not found")

