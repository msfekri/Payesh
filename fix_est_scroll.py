import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Add formatEstTime and estimationOptions above the component
helper_code = """
const formatEstTime = (mins: number) => {
  if (!mins) return '0 د';
  if (mins < 60) return `${mins} د`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${h} س`;
  return `${h} س و ${m} د`;
};

const estimationOptions = (() => {
  const opts = [];
  for (let i = 5; i <= 60; i += 5) opts.push(i);
  for (let i = 90; i <= 240; i += 30) opts.push(i);
  for (let i = 300; i <= 6000; i += 60) opts.push(i);
  return opts;
})();

export default function TasksPage() {
"""

content = content.replace("export default function TasksPage() {", helper_code)


# 2. Replace the visual display part in the task row
old_display = "<>تخمین: {task.estimatedMinutes} د {children.length > 0 && `(کل: ${totalEst} د)`}</>"
new_display = "<>تخمین: {formatEstTime(task.estimatedMinutes)} {children.length > 0 && `(کل: ${formatEstTime(totalEst)})`}</>"
content = content.replace(old_display, new_display)

# 3. Replace the popover
old_popover = """              {estPopoverTaskId === task.id && (
                <>
                  <div className="fixed inset-0 z-[50]" onClick={(e) => { e.stopPropagation(); setEstPopoverTaskId(null); }} />
                  <div className="absolute top-full right-0 mt-1 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)] border border-[#EEEEEE] rounded-2xl p-3 z-[60] w-[150px] cursor-default" onClick={(e) => e.stopPropagation()}>
                    <div className="text-[10px] font-bold text-[#888] mb-3 text-center uppercase tracking-wider">تخمین زمان (دقیقه)</div>
                    <div className="relative w-28 h-28 mx-auto rounded-full bg-slate-50 border border-slate-100 shadow-inner flex items-center justify-center">
                      <div className="absolute text-[9px] text-slate-400 font-bold flex flex-col items-center">
                         <Hourglass className="w-3.5 h-3.5 mb-0.5 opacity-40" />
                      </div>
                      {[5, 15, 25, 30, 45, 60, 90, 120].map((opt, i, arr) => {
                        const angle = (i / arr.length) * 2 * Math.PI - Math.PI / 2;
                        const radius = 42;
                        const x = Math.cos(angle) * radius;
                        const y = Math.sin(angle) * radius;
                        return (
                          <button 
                            key={opt}
                            onClick={() => { updateTask(task.id, { estimatedMinutes: opt }); setEstPopoverTaskId(null); }}
                            className={cn("absolute w-7 h-7 flex items-center justify-center rounded-full text-[9px] font-black transition-all hover:scale-110 shadow-sm border", task.estimatedMinutes === opt ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white text-slate-600 border-gray-200 hover:bg-gray-100")}
                            style={{ transform: `translate(${x}px, ${y}px)` }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-center mt-3 pt-2 border-t border-gray-100">
                      <button onClick={() => { updateTask(task.id, { estimatedMinutes: 0 }); setEstPopoverTaskId(null); }} className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-3 py-1.5 rounded-lg transition-colors w-full text-center">
                        حذف تخمین
                      </button>
                    </div>
                  </div>
                </>
              )}"""

new_popover = """              {estPopoverTaskId === task.id && (
                <>
                  <div className="fixed inset-0 z-[50]" onClick={(e) => { e.stopPropagation(); setEstPopoverTaskId(null); }} />
                  <div className="absolute top-full right-0 mt-1 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)] border border-[#EEEEEE] rounded-2xl p-2 z-[60] w-[140px] cursor-default" onClick={(e) => e.stopPropagation()}>
                    <div className="text-[10px] font-bold text-[#888] mb-2 text-center uppercase tracking-wider">تخمین زمان</div>
                    
                    <div className="relative w-full h-[160px] overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
                      {/* Highlight band in the middle */}
                      <div className="absolute top-1/2 left-0 right-0 h-8 -mt-4 bg-black/5 pointer-events-none border-y border-black/10" />
                      
                      <div 
                        className="w-full h-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
                        style={{ scrollbarWidth: 'none' }}
                      >
                        <div className="h-[64px]" /> {/* Top padding */}
                        {estimationOptions.map(opt => (
                          <button
                            key={opt}
                            ref={el => {
                              if (el && task.estimatedMinutes === opt && !el.dataset.scrolled) {
                                el.scrollIntoView({ block: 'center' });
                                el.dataset.scrolled = 'true';
                              }
                            }}
                            onClick={() => { updateTask(task.id, { estimatedMinutes: opt }); setEstPopoverTaskId(null); }}
                            className={cn(
                              "w-full h-8 flex items-center justify-center snap-center transition-all duration-200 relative z-10",
                              task.estimatedMinutes === opt ? "text-[#1A1A1A] font-black text-sm" : "text-slate-400 font-medium text-xs hover:text-slate-600"
                            )}
                          >
                            {formatEstTime(opt)}
                          </button>
                        ))}
                        <div className="h-[64px]" /> {/* Bottom padding */}
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <button onClick={() => { updateTask(task.id, { estimatedMinutes: 0 }); setEstPopoverTaskId(null); }} className="text-[9px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 px-3 py-1.5 rounded-lg transition-colors w-full text-center">
                        حذف تخمین
                      </button>
                    </div>
                  </div>
                </>
              )}"""

if old_popover in content:
    content = content.replace(old_popover, new_popover)
    print("Popover replaced.")
else:
    print("Popover not found!")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
