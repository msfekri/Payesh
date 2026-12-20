import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# Add import
old_import = "from 'lucide-react';"
new_import = "CalendarDays, "
if "CalendarDays" not in content:
    content = content.replace(old_import, "CalendarDays, " + old_import)

# Add button
old_btn = '<button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>'
new_btn = """<div className="flex items-center gap-2">
              <button onClick={() => setShowWeeklyView(true)} className="p-1.5 text-black hover:bg-black/5 rounded border border-transparent transition-colors" title="برنامه هفتگی">
                <CalendarDays className="w-5 h-5" />
              </button>
              <button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>
            </div>"""
content = content.replace(old_btn, new_btn)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
