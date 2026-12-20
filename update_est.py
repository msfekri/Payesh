import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """            {task.estimatedMinutes > 0 && (
              <span className={cn(
                "bg-white/50 border px-1.5 py-0.5 rounded",
                hasEstimationWarning ? "border-red-300 text-red-700 font-bold" : "border-black/5"
              )}>
                 تخمین: {task.estimatedMinutes} د {children.length > 0 && `(کل: ${totalEst} د)`}
              </span>
            )}"""

replacement = """            {/* Estimation Display & Popover */}
            <div className="relative">
              <div 
                className={cn("flex items-center gap-1 bg-white/50 border px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:border-gray-300", 
                  task.estimatedMinutes > 0 ? (hasEstimationWarning ? "border-red-300 text-red-700 font-bold bg-red-50" : "border-black/5") : "border-dashed border-gray-300 text-gray-400"
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  setEstPopoverTaskId(estPopoverTaskId === task.id ? null : task.id);
                  setPropPopoverTaskId(null);
                  setDeadlinePopoverTaskId(null);
                  setDatePickerTaskId(null);
                }}
              >
                {task.estimatedMinutes > 0 ? (
                  <>تخمین: {task.estimatedMinutes} د {children.length > 0 && `(کل: ${totalEst} د)`}</>
                ) : (
                  <Hourglass className="w-3 h-3 opacity-60" title="بدون تخمین زمانی" />
                )}
              </div>
              
              {estPopoverTaskId === task.id && (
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
              )}
            </div>"""

content = content.replace(target, replacement)
with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
