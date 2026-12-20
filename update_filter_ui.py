import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Add states for filter saving
if "const [showSaveFilterModal, setShowSaveFilterModal]" not in content:
    content = content.replace(
        "const [showMindMap, setShowMindMap] = useState(false);",
        "const [showMindMap, setShowMindMap] = useState(false);\n  const [showSaveFilterModal, setShowSaveFilterModal] = useState(false);\n  const [newFilterName, setNewFilterName] = useState('');"
    )

# Replace FILTER UI
filter_ui_old = """        {/* FILTER UI */}
        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (<>
          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4 grid grid-cols-2 md:grid-cols-4 gap-4">"""

filter_ui_new = """        {/* FILTER UI */}
        {showFilters && !isFormOpen && (activeTab === 'tasks' || activeTab === 'routines') && (<>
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
                        setFilterCategory(sf.filters.category);
                        setFilterArchived(sf.filters.archived);
                        setFilterPriority(sf.filters.priority);
                        setFilterEffort(sf.filters.effort);
                        setFilterDateRange(sf.filters.dateRange);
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
                  setFilterCategory('all');
                  setFilterArchived(false);
                  setFilterPriority('all');
                  setFilterEffort('all');
                  setFilterDateRange({ from: '', to: '' });
                }}
                className="text-xs text-[#888] hover:text-black transition-colors"
              >
                پاک کردن فیلترها
              </button>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">"""

if filter_ui_old in content:
    content = content.replace(filter_ui_old, filter_ui_new)

# Add SaveFilterModal at the end of the return statement
modal_comp = """      {infoTaskId && ("""

save_modal = """      {showSaveFilterModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-lg p-5 shadow-2xl border border-[#EEEEEE]">
            <h3 className="font-bold text-[#1A1A1A] mb-4">ذخیره فیلتر</h3>
            <div className="mb-4">
              <label className="block text-xs font-bold text-[#888] mb-1">نام فیلتر</label>
              <input 
                type="text" 
                value={newFilterName}
                onChange={e => setNewFilterName(e.target.value)}
                placeholder="مثلا: تسک‌های مهم کاری"
                className="w-full bg-white border border-[#EEEEEE] rounded px-3 py-2 text-sm outline-none focus:border-blue-400"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setShowSaveFilterModal(false); setNewFilterName(''); }} className="px-4 py-2 text-xs font-bold text-[#888] hover:bg-gray-100 rounded">
                انصراف
              </button>
              <button 
                disabled={!newFilterName.trim()}
                onClick={() => {
                  if (newFilterName.trim()) {
                    addSavedFilter({
                      name: newFilterName.trim(),
                      filters: {
                        searchQuery,
                        category: filterCategory,
                        archived: filterArchived,
                        priority: filterPriority,
                        effort: filterEffort,
                        dateRange: filterDateRange
                      }
                    });
                    setNewFilterName('');
                    setShowSaveFilterModal(false);
                  }
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded"
              >
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}
      
      {infoTaskId && ("""

if modal_comp in content:
    content = content.replace(modal_comp, save_modal)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done ui")
