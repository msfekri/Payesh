import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    lines = f.readlines()

# 1. Remove old WeeklyView
# Find "function WeeklyView" and "export function PlannerPage()"
start_idx = -1
end_idx = -1
for i, l in enumerate(lines):
    if l.startswith("function WeeklyView("):
        start_idx = i
    if l.startswith("export function PlannerPage()"):
        end_idx = i

if start_idx != -1 and end_idx != -1:
    lines = lines[:start_idx] + lines[end_idx:]

content = "".join(lines)

# 2. Add Weekly View state & Tooltip state
content = content.replace(
    "const [birdseyeView, setBirdseyeView] = useState<'all_day' | 'glance'>('all_day');",
    "const [birdseyeView, setBirdseyeView] = useState<'all_day' | 'glance' | 'weekly'>('all_day');\n  const [weeklyTooltip, setWeeklyTooltip] = useState<{ x: number, y: number, text: string } | null>(null);"
)

# 3. Remove showWeeklyView state
content = content.replace("const [showWeeklyView, setShowWeeklyView] = useState(false);\n", "")

# 4. Remove old weekly icon
old_icon = """<div className="flex items-center gap-2">
              <button onClick={() => setShowWeeklyView(true)} className="p-1.5 text-black hover:bg-black/5 rounded border border-transparent transition-colors" title="برنامه هفتگی">
                <CalendarDays className="w-5 h-5" />
              </button>
              <button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>
            </div>"""
new_icon = """<div className="flex items-center gap-2">
              <button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>
            </div>"""
content = content.replace(old_icon, new_icon)

# 5. Remove old WeeklyView component at bottom
old_component = """{showWeeklyView && (
        <WeeklyView 
          currentDate={currentDate} 
          onClose={() => setShowWeeklyView(false)} 
        />
      )}"""
content = content.replace(old_component, "")

# 6. Add tab for WeeklyView
old_tab = """            <button
              onClick={() => setBirdseyeView('glance')}
              className={cn(
                "relative flex-1 max-w-[120px] px-2 py-1.5 rounded text-[10px] font-bold transition-colors border text-center",
                birdseyeView === 'glance' ? "bg-gray-800 text-white border-gray-800 shadow-sm" : "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]"
              )}
            >
              در یک نگاه
            </button>"""
new_tab = old_tab + """
            <button
              onClick={() => setBirdseyeView('weekly')}
              className={cn(
                "relative flex-1 max-w-[120px] px-2 py-1.5 rounded text-[10px] font-bold transition-colors border text-center",
                birdseyeView === 'weekly' ? "bg-gray-800 text-white border-gray-800 shadow-sm" : "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]"
              )}
            >
              هفتگی
            </button>"""
content = content.replace(old_tab, new_tab)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
