with open('src/pages/TasksPage.tsx', 'r') as f:
    lines = f.readlines()

new_block = """                {propPopoverTaskId === task.id && (
                  <>
                    <div className="fixed inset-0 z-[50]" onClick={(e) => { e.stopPropagation(); setPropPopoverTaskId(null); }} />
                    <div className="absolute top-full right-0 mt-1 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)] border border-[#EEEEEE] rounded-lg p-2 z-[60] w-[140px] flex flex-col gap-2 cursor-default" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-between">
                         <div className="text-[9px] font-bold text-[#888] px-1 uppercase tracking-wider">اولویت</div>
                         <div className="flex gap-0.5">
                            <button onClick={() => { updateTask(task.id, { priority: 'none' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.priority === 'none' ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} title="بدون اولویت">
                               <div className="w-2.5 h-[1.5px] bg-current rounded-full" />
                            </button>
                            <button onClick={() => { updateTask(task.id, { priority: 'high' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'high' ? "border-red-300 bg-red-50 text-red-700" : "border-transparent text-red-500 hover:bg-red-50")} title="بالا">۱</button>
                            <button onClick={() => { updateTask(task.id, { priority: 'medium' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'medium' ? "border-orange-300 bg-orange-50 text-orange-700" : "border-transparent text-orange-500 hover:bg-orange-50")} title="متوسط">۲</button>
                            <button onClick={() => { updateTask(task.id, { priority: 'low' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded text-[11px] font-black transition-colors border", task.priority === 'low' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-transparent text-blue-500 hover:bg-blue-50")} title="پایین">۳</button>
                         </div>
                      </div>
                      <div className="border-t border-[#EEEEEE] pt-2 flex items-center justify-between">
                         <div className="text-[9px] font-bold text-[#888] px-1 uppercase tracking-wider">جنس کار</div>
                         <div className="flex gap-0.5">
                            <button onClick={() => { updateTask(task.id, { effortType: 'none' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'none' ? "border-[#1A1A1A] bg-[#FAFAFA] text-[#1A1A1A]" : "border-transparent text-[#AAA] hover:bg-black/5")} title="بدون جنس کار">
                               <div className="w-2.5 h-[1.5px] bg-current rounded-full" />
                            </button>
                            <button onClick={() => { updateTask(task.id, { effortType: 'focused' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'focused' ? "border-purple-300 bg-purple-50 text-purple-700" : "border-transparent text-purple-500 hover:bg-purple-50")} title="متمرکز">
                               <Brain className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => { updateTask(task.id, { effortType: 'light' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'light' ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-transparent text-emerald-500 hover:bg-emerald-50")} title="سبک">
                               <Feather className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => { updateTask(task.id, { effortType: 'short' }); setPropPopoverTaskId(null); }} className={cn("w-6 h-6 flex items-center justify-center rounded transition-colors border", task.effortType === 'short' ? "border-amber-300 bg-amber-50 text-amber-700" : "border-transparent text-amber-500 hover:bg-amber-50")} title="کوتاه">
                               <Timer className="w-3.5 h-3.5" />
                            </button>
                         </div>
                      </div>
                    </div>
                  </>
                )}
"""

lines = lines[:440] + [new_block] + lines[474:]

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.writelines(lines)
