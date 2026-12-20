import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# PRIORITY
old_priority = """              <div className="space-y-2">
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
              </div>"""

new_priority = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">اولویت</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(priorityLabels).map(([k, v]) => {
                    if (k === 'none') return null;
                    const isActive = filterPriorities.includes(k);
                    let activeClass = "bg-black text-white border-black";
                    if (k === 'high') activeClass = "bg-red-600 text-white border-red-600";
                    if (k === 'medium') activeClass = "bg-orange-500 text-white border-orange-500";
                    if (k === 'low') activeClass = "bg-blue-500 text-white border-blue-500";
                    
                    let badgeClass = "";
                    let badgeLabel = "";
                    if (k === 'high') { badgeClass = "bg-red-200 text-red-800"; badgeLabel = "۱"; }
                    if (k === 'medium') { badgeClass = "bg-orange-200 text-orange-800"; badgeLabel = "۲"; }
                    if (k === 'low') { badgeClass = "bg-blue-200 text-blue-800"; badgeLabel = "۳"; }

                    return (
                      <button key={k}
                        onClick={() => setFilterPriorities(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? activeClass : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", isActive ? "bg-white text-black" : badgeClass)}>
                          {badgeLabel}
                        </div>
                        {v}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setFilterPriorities(prev => prev.includes('none') ? prev.filter(x => x !== 'none') : [...prev, 'none'])}
                    className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterPriorities.includes('none') ? "bg-gray-600 text-white border-gray-600" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", filterPriorities.includes('none') ? "bg-white text-black" : "border border-dashed border-[#CCC] text-[#AAA]")}>
                          -
                    </div>
                    بدون اولویت
                  </button>
                </div>
              </div>"""

if old_priority in content:
    content = content.replace(old_priority, new_priority)
    print("Priority replaced")
else:
    print("Priority not found")

# EFFORT
old_effort = """              <div className="space-y-2">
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
              </div>"""

new_effort = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">جنس تسک</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries({ focused: 'متمرکز', light: 'سبک', short: 'کوتاه', none: 'نامشخص' }).map(([k, v]) => {
                    const isActive = filterEfforts.includes(k);
                    
                    let activeClass = "bg-gray-600 text-white border-gray-600";
                    if (k === 'focused') activeClass = "bg-purple-600 text-white border-purple-600";
                    if (k === 'light') activeClass = "bg-emerald-600 text-white border-emerald-600";
                    if (k === 'short') activeClass = "bg-amber-500 text-white border-amber-500";
                    
                    let badgeClass = "border border-dashed border-[#CCC] text-[#AAA]";
                    if (k === 'focused') badgeClass = "bg-purple-200 text-purple-800";
                    if (k === 'light') badgeClass = "bg-emerald-200 text-emerald-800";
                    if (k === 'short') badgeClass = "bg-amber-200 text-amber-800";
                    
                    return (
                      <button key={k}
                        onClick={() => setFilterEfforts(prev => isActive ? prev.filter(x => x !== k) : [...prev, k])}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", isActive ? activeClass : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                      >
                        <div className={cn("w-4 h-4 flex items-center justify-center rounded-[3px]", isActive ? "bg-white/20 text-white" : badgeClass)}>
                          {k === 'focused' && <Brain className="w-3 h-3" />}
                          {k === 'light' && <Feather className="w-3 h-3" />}
                          {k === 'short' && <Timer className="w-3 h-3" />}
                          {k === 'none' && <span className="text-[10px] leading-none mb-[2px] font-bold">-</span>}
                        </div>
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>"""

if old_effort in content:
    content = content.replace(old_effort, new_effort)
    print("Effort replaced")
else:
    print("Effort not found")

# ESTIMATES & SIDE TASKS
old_est = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">تخمین زمانی</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: '<10', label: 'زیر ۱۰ د' },"""
new_est = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">تخمین زمانی</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: '0', label: 'ندارد' },
                    { id: '<10', label: 'زیر ۱۰ د' },"""
                    
if old_est in content:
    content = content.replace(old_est, new_est)
    print("Est replaced")
else:
    print("Est not found")

# ADD SIDE TASKS FILTER
target_archive = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت بایگانی</label>"""
                
new_side_tasks = """              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت کار (اصلی / کناره)</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFilterSideTasks(prev => prev.includes('main') ? prev.filter(x => x !== 'main') : [...prev, 'main'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterSideTasks.includes('main') ? "bg-black text-white border-black" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    اصلی
                  </button>
                  <button
                    onClick={() => setFilterSideTasks(prev => prev.includes('side') ? prev.filter(x => x !== 'side') : [...prev, 'side'])}
                    className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filterSideTasks.includes('side') ? "bg-orange-500 text-white border-orange-500" : "bg-white text-[#555] border-[#E5E5E5] hover:bg-gray-50")}
                  >
                    کناره (مشمول ضریب)
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase">وضعیت بایگانی</label>"""

if target_archive in content and "وضعیت کار (اصلی / کناره)" not in content:
    content = content.replace(target_archive, new_side_tasks)
    print("Side tasks filter added")
else:
    print("Archive not found or side tasks already added")

# Change grid layout to accommodate the new column (from grid-cols-3 to grid-cols-4)
target_grid = '<div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#E5E5E5]">'
new_grid = '<div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4 border-t border-[#E5E5E5]">'
if target_grid in content:
    content = content.replace(target_grid, new_grid)
    print("Grid layout updated")
else:
    # try looking for it generally
    pass
    

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
