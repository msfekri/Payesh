import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Add showTaskNames state
content = content.replace(
    "const [glanceDetail, setGlanceDetail] = useState<'dominant' | 'proportional'>('dominant');",
    "const [glanceDetail, setGlanceDetail] = useState<'dominant' | 'proportional'>('dominant');\n  const [showTaskNames, setShowTaskNames] = useState(false);"
)

# 2. Add toggle UI
new_toggles = """              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-600">میزان جزئیات:</span>
                <div className="flex bg-white rounded border border-gray-200 overflow-hidden">
                  <button onClick={() => setGlanceDetail('dominant')} className={`px-3 py-1 text-[9px] font-bold transition-colors ${glanceDetail === 'dominant' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>کار غالب</button>
                  <button onClick={() => setGlanceDetail('proportional')} className={`px-3 py-1 text-[9px] font-bold transition-colors border-r border-gray-200 ${glanceDetail === 'proportional' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>تناسبی (همه)</button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-600">نمایش نام کارها:</span>
                <div className="flex bg-white rounded border border-gray-200 overflow-hidden">
                  <button onClick={() => setShowTaskNames(true)} className={`px-3 py-1 text-[9px] font-bold transition-colors ${showTaskNames ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>بلی</button>
                  <button onClick={() => setShowTaskNames(false)} className={`px-3 py-1 text-[9px] font-bold transition-colors border-r border-gray-200 ${!showTaskNames ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'}`}>خیر</button>
                </div>
              </div>"""

content = re.sub(
    r'<div className="flex items-center justify-between">\s*<span className="text-\[10px\] font-bold text-gray-600">میزان جزئیات:</span>.*?</div>\s*</div>',
    new_toggles.replace('\\', '\\\\'),
    content,
    flags=re.DOTALL
)

# 3. Modify daily view glance
content = content.replace(
    '<span className={cn("text-[8px] font-bold text-center leading-tight line-clamp-2", vis.textClass)}>{vis.title}</span>',
    '{showTaskNames && <span className={cn("text-[8px] font-bold text-center leading-tight line-clamp-2", vis.textClass)}>{vis.title}</span>}'
)

content = content.replace(
    '<span className={cn("text-[7px] font-bold text-center leading-tight truncate px-0.5 max-w-full", vis.textClass)}>{vis.title}</span>',
    '{showTaskNames && <span className={cn("text-[7px] font-bold text-center leading-tight truncate px-0.5 max-w-full", vis.textClass)}>{vis.title}</span>}'
)

# 4. Modify weekly view rendering
weekly_dom = """                                      hoverText = vis.title;
                                      renderContent = (
                                          <div className={`flex-1 w-full h-full flex items-center justify-center overflow-hidden p-0.5 ${vis.bgClass}`}>
                                              {showTaskNames && <span className={cn("text-[6px] font-bold text-center leading-tight line-clamp-2", vis.textClass)}>{vis.title}</span>}
                                          </div>
                                      );"""
content = content.replace(
    "hoverText = vis.title;\n                                      renderContent = <div className={`flex-1 w-full h-full ${vis.bgClass}`}></div>;",
    weekly_dom
)

weekly_prop_old = """                                             return (
                                               <div key={tid} style={{ flexBasis: fb, minHeight: '4px' }} className={`w-full border-b border-white/20 last:border-0 shrink-0 ${vis.bgClass}`}></div>
                                             );"""
weekly_prop_new = """                                             return (
                                               <div key={tid} style={{ flexBasis: fb, minHeight: '4px' }} className={`w-full overflow-hidden flex items-center justify-center border-b border-white/20 last:border-0 shrink-0 ${vis.bgClass}`}>
                                                  {showTaskNames && <span className={cn("text-[5px] font-bold text-center leading-tight truncate px-0.5 max-w-full", vis.textClass)}>{vis.title}</span>}
                                               </div>
                                             );"""
content = content.replace(weekly_prop_old, weekly_prop_new)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

