with open('src/pages/SettingsPage.tsx', 'r') as f:
    content = f.read()

# Add store import and Routine rendering
content = content.replace(
"import { useAppStore } from '../store';",
"import { useAppStore } from '../store';\nimport { Layers, Trash2 } from 'lucide-react';"
)

content = content.replace(
"  const { resetStore, tasks, categories, dayPlans } = useAppStore();",
"  const { resetStore, tasks, categories, dayPlans, weeklyRoutines, deleteWeeklyRoutine } = useAppStore();"
)

routines_section = """
        {/* Routines Section */}
        <div className="bg-white border border-[#E5E5E5] rounded shadow-sm overflow-hidden">
          <div className="border-b border-[#EEEEEE] p-4 bg-[#FAFAFA] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#1A1A1A]" />
            <h2 className="font-bold text-sm text-[#1A1A1A]">مدیریت روتین‌های هفتگی</h2>
          </div>
          
          <div className="p-6">
            {(!weeklyRoutines || weeklyRoutines.length === 0) ? (
              <p className="text-sm text-gray-500 text-center py-4">هیچ روتینی ذخیره نشده است.</p>
            ) : (
              <div className="space-y-3">
                {weeklyRoutines.map(r => (
                  <div key={r.id} className="flex justify-between items-center p-4 border border-gray-100 bg-gray-50 rounded">
                    <div>
                      <h3 className="font-bold text-sm text-[#1A1A1A]">{r.name}</h3>
                      <p className="text-xs text-gray-500 mt-1">تعداد روزهای تنظیم‌شده: {Object.keys(r.days).length}</p>
                    </div>
                    <button 
                      onClick={() => {
                        if (window.confirm('آیا از حذف این روتین اطمینان دارید؟')) {
                          deleteWeeklyRoutine(r.id);
                        }
                      }}
                      className="p-2 text-red-500 hover:bg-red-50 rounded transition-colors"
                      title="حذف روتین"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
"""

content = content.replace("        {/* Reset Section */}", routines_section + "\n        {/* Reset Section */}")

with open('src/pages/SettingsPage.tsx', 'w') as f:
    f.write(content)
