import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

old_ui = """          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4 grid grid-cols-1 md:grid-cols-3 gap-4">"""

new_ui = """          <div className="bg-[#FAFAFA] p-4 rounded border border-[#EEEEEE] shadow-sm mb-4">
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#EEEEEE] pt-4">"""

if old_ui in content:
    content = content.replace(old_ui, new_ui)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
