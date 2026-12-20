with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """              {/* Priority and Effort Column */}
              {(task.priority !== 'none' || task.effortType !== 'none') && (
                 <div className="flex flex-col items-center justify-center gap-0.5 shrink-0">
                    {task.priority !== 'none' ? (
                       <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                          task.priority === 'high' ? "bg-red-200 text-red-800" : 
                          task.priority === 'medium' ? "bg-orange-200 text-orange-800" : 
                          "bg-blue-200 text-blue-800"
                       )} title={priorityLabels[task.priority]}>
                          {task.priority === 'high' ? '۱' : task.priority === 'medium' ? '۲' : '۳'}
                       </div>
                    ) : <div className="w-3.5 h-3.5" />}
                    
                    {task.effortType !== 'none' ? (
                       <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                          task.effortType === 'focused' ? "bg-purple-200 text-purple-800" : 
                          task.effortType === 'light' ? "bg-emerald-200 text-emerald-800" : 
                          "bg-amber-200 text-amber-800"
                       )} title={effortLabels[task.effortType]}>
                          {task.effortType === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                            task.effortType === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                            <Timer className="w-2.5 h-2.5" />}
                       </div>
                    ) : <div className="w-3.5 h-3.5" />}
                 </div>
              )}"""

import re
# Normalize line endings and whitespace for easier matching
target_pattern = re.compile(r'\{\/\* Priority and Effort Column \*\/\}.*?<\/div>\s*\}\)\}', re.DOTALL)

replacement = """              {/* Priority and Effort Column */}
              <div 
                className="flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer group relative z-50"
                onClick={(e) => { e.stopPropagation(); setPropPopoverTaskId(propPopoverTaskId === task.id ? null : task.id); }}
              >
                {task.priority !== 'none' ? (
                   <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px] text-[9px] font-black leading-none", 
                      task.priority === 'high' ? "bg-red-200 text-red-800" : 
                      task.priority === 'medium' ? "bg-orange-200 text-orange-800" : 
                      "bg-blue-200 text-blue-800"
                   )} title={priorityLabels[task.priority]}>
                      {task.priority === 'high' ? '۱' : task.priority === 'medium' ? '۲' : '۳'}
                   </div>
                ) : (
                   <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-gray-300 text-gray-400 hover:border-gray-500 transition-colors bg-[#FAFAFA]" title="انتخاب اولویت">
                      <span className="text-[10px] leading-none mb-[2px] font-bold text-gray-400">-</span>
                   </div>
                )}
                
                {task.effortType !== 'none' ? (
                   <div className={cn("w-3.5 h-3.5 flex items-center justify-center rounded-[3px]", 
                      task.effortType === 'focused' ? "bg-purple-200 text-purple-800" : 
                      task.effortType === 'light' ? "bg-emerald-200 text-emerald-800" : 
                      "bg-amber-200 text-amber-800"
                   )} title={effortLabels[task.effortType]}>
                      {task.effortType === 'focused' ? <Brain className="w-2.5 h-2.5" /> : 
                        task.effortType === 'light' ? <Feather className="w-2.5 h-2.5" /> : 
                        <Timer className="w-2.5 h-2.5" />}
                   </div>
                ) : (
                   <div className="w-3.5 h-3.5 flex items-center justify-center rounded-[3px] border border-dashed border-gray-300 text-gray-400 hover:border-gray-500 transition-colors bg-[#FAFAFA]" title="انتخاب جنس کار">
                      <span className="text-[10px] leading-none mb-[2px] font-bold text-gray-400">-</span>
                   </div>
                )}

                {propPopoverTaskId === task.id && (
                  <>
                    <div 
                      className="fixed inset-0 z-[50]" 
                      onClick={(e) => { e.stopPropagation(); setPropPopoverTaskId(null); }}
                    />
                    <div 
                      className="absolute top-0 right-5 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)] border border-[#EEEEEE] rounded-lg p-2.5 z-[60] w-[180px] flex flex-col gap-2.5 cursor-default"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div>
                         <div className="text-[9px] font-bold text-[#888] mb-1.5 px-0.5 uppercase tracking-wider">اولویت</div>
                         <div className="flex gap-1">
                            {(['none', 'low', 'medium', 'high'] as const).map((p) => (
                               <button
                                 key={p}
                                 onClick={() => { updateTask(task.id, { priority: p }); setPropPopoverTaskId(null); }}
                                 className={cn("flex-1 py-1 rounded text-[9px] font-bold transition-colors border",
                                   task.priority === p ? "border-[#1A1A1A] text-[#1A1A1A] bg-[#FAFAFA]" : "border-[#EEEEEE] text-[#888] hover:bg-[#FAFAFA] hover:text-[#1A1A1A]"
                                 )}
                               >
                                 {priorityLabels[p] || 'ندارد'}
                               </button>
                            ))}
                         </div>
                      </div>
                      <div className="border-t border-[#EEEEEE] pt-2">
                         <div className="text-[9px] font-bold text-[#888] mb-1.5 px-0.5 uppercase tracking-wider">جنس کار</div>
                         <div className="flex flex-wrap gap-1">
                            {(['none', 'focused', 'light', 'short'] as const).map((eType) => (
                               <button
                                 key={eType}
                                 onClick={() => { updateTask(task.id, { effortType: eType }); setPropPopoverTaskId(null); }}
                                 className={cn("flex-1 py-1 px-1 rounded text-[9px] font-bold transition-colors border whitespace-nowrap min-w-[30%]",
                                   task.effortType === eType ? "border-[#1A1A1A] text-[#1A1A1A] bg-[#FAFAFA]" : "border-[#EEEEEE] text-[#888] hover:bg-[#FAFAFA] hover:text-[#1A1A1A]"
                                 )}
                               >
                                 {effortLabels[eType] || 'معمولی'}
                               </button>
                            ))}
                         </div>
                      </div>
                    </div>
                  </>
                )}
              </div>"""

content = target_pattern.sub(replacement, content, count=1)
with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
