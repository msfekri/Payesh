import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

modal_code = """
function WeeklyHourDetailModal({ 
  isOpen, 
  onClose, 
  dateStr, 
  sectionId, 
  hour,
  setTaskModal,
  setTimeModal,
  setQualityModal
}: {
  isOpen: boolean;
  onClose: () => void;
  dateStr?: string;
  sectionId?: string;
  hour?: number;
  setTaskModal: (v: any) => void;
  setTimeModal: (v: any) => void;
  setQualityModal: (v: any) => void;
}) {
  const { dayPlans, tasks, categories, addSlot, removeSlot, clearSlot, updateSlot, isEffectiveTimeMode } = useAppStore();
  
  const getTask = (id?: string) => tasks.find(t => t.id === id);
  
  const dayPlan = dateStr ? (dayPlans[dateStr] || { date: dateStr, sections: generateEmptySections() }) : null;
  const { slotAdjustments } = React.useMemo(() => 
    dayPlan ? getAdjustedDayMins(dayPlan, tasks, categories) : { slotAdjustments: {} }, 
  [dayPlan, tasks, categories]);

  if (!isOpen || !dateStr || !sectionId || hour === undefined || !dayPlan) return null;

  const section = dayPlan.sections.find(s => s.id === sectionId);
  const slots = section ? section.slots.filter(s => s.hour === hour) : [];
  
  const totalTracked = slots.reduce((sum, slot) => sum + (isEffectiveTimeMode && slot.executedTaskId && slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0))), 0);

  return (
    <div className="fixed inset-0 bg-black/50 z-[150] flex flex-col items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-3 border-b border-[#EEEEEE] bg-[#FAFAFA]">
          <h3 className="font-bold text-sm text-[#1A1A1A]">برنامه‌ریزی ساعت {hour.toString().padStart(2, '0')}:00</h3>
          <button onClick={onClose} className="p-1 hover:bg-[#E5E5E5] rounded transition-colors">
            <X className="w-4 h-4 text-[#888]" />
          </button>
        </div>
        
        <div className="p-4 overflow-y-auto bg-white flex flex-col">
          <div className="flex bg-[#FDFDFD] border border-[#EEEEEE] rounded p-2 mb-4 relative">
             <div className="flex flex-col items-center justify-center w-12 border-l border-[#EEEEEE] pl-2 mr-2">
                <span className="text-xl font-bold font-mono text-[#1A1A1A]">{hour.toString().padStart(2, '0')}</span>
                <span className="text-[10px] font-bold text-[#888]">
                   {hour < 12 ? 'AM' : 'PM'}
                </span>
                
                <div className="mt-2 flex flex-col items-center gap-1">
                  {totalTracked > 0 && totalTracked < 60 && (
                    <span className="text-[9px] font-bold text-orange-700 bg-orange-100 px-1 py-0.5 rounded border border-orange-200" title="کسری پایش">-{60 - totalTracked}</span>
                  )}
                  {totalTracked === 60 && (
                    <CheckCircle2 className="w-4 h-4 text-green-500" title="پایش کامل" />
                  )}
                  {totalTracked > 60 && (
                    <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1 py-0.5 rounded border border-red-200" title="بیش از ۶۰ دقیقه!">+{totalTracked - 60}</span>
                  )}
                </div>
                
                {slots.length < 10 && (
                  <button
                    onClick={() => addSlot(dateStr, sectionId, hour)}
                    className="p-1 mt-2 hover:bg-black/5 transition-colors rounded border border-dashed border-gray-300"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#888]" />
                  </button>
                )}
             </div>
             
             <div className="flex-1 flex flex-col divide-y divide-[#F0F0F0]">
                {slots.map((slot, index) => {
                  const plannedTask = getTask(slot.plannedTaskId);
                  const executedTask = getTask(slot.executedTaskId);
                  const isTaller = index < 2;
                  
                  return (
                    <div key={slot.id} className={cn(
                      "grid grid-cols-[16px_1fr_1fr_32px_32px] gap-1 p-1 items-center hover:bg-black/5 transition-colors",
                      isTaller ? "min-h-[36px]" : "min-h-[28px]"
                    )}>
                      {/* Action */}
                      <div className="flex items-center justify-center">
                        {(!plannedTask && !executedTask) ? (
                          slots.length > 2 && (
                            <button 
                              onClick={() => removeSlot(dateStr, sectionId, slot.id)}
                              className="text-red-300 hover:text-red-500 transition-colors p-1"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )
                        ) : (
                          <button 
                            onClick={() => clearSlot(dateStr, sectionId, slot.id)}
                            className="text-[#CCC] hover:text-[#888] transition-colors p-1"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      
                      {/* Planned */}
                      <button 
                        onClick={() => setTaskModal({ isOpen: true, dateStr, sectionId, slotId: slot.id, type: 'planned' })}
                        className={cn(
                          "h-full rounded border flex items-center justify-center px-1 text-[9px] font-medium leading-tight",
                          plannedTask 
                             ? "bg-[#FAFAFA] border-[#EEEEEE] text-[#444]"
                             : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                        )}
                      >
                        {plannedTask ? <span className="line-clamp-2 w-full text-right">{plannedTask.title}</span> : ""}
                      </button>
                      
                      {/* Executed */}
                      <div className="h-full flex flex-col relative min-w-0">
                        <button 
                          onClick={() => setTaskModal({ isOpen: true, dateStr, sectionId, slotId: slot.id, type: 'executed' })}
                          className={cn(
                            "flex-1 rounded border flex items-center justify-center px-1 text-[9px] font-bold leading-tight",
                            executedTask 
                               ? "bg-white border-[#E5E5E5] text-[#1A1A1A] shadow-sm"
                               : "border-dashed border-[#CCC] text-[#AAA] hover:bg-[#FDFDFD]"
                          )}
                        >
                          {executedTask ? <span className="line-clamp-2 w-full text-right">{executedTask.title}</span> : ""}
                        </button>
                        {!executedTask && plannedTask && (
                           <button 
                             onClick={() => updateSlot(dateStr, sectionId, slot.id, { executedTaskId: plannedTask.id })}
                             className="absolute -bottom-1 -left-1 bg-black text-white text-[7px] font-bold px-1 rounded shadow z-10 opacity-80 hover:opacity-100"
                           >
                             همان
                           </button>
                        )}
                      </div>
                      
                      {/* Time */}
                      <div className="relative h-full flex items-stretch">
                        <button
                          onClick={() => executedTask && setTimeModal({ isOpen: true, sectionId, slotId: slot.id })}
                          disabled={!executedTask}
                          className={cn(
                            "w-full h-full rounded border flex items-center justify-center text-[9px] font-mono relative",
                            slot.timeSpentMinutes 
                               ? "bg-green-50 border-green-200 text-green-700 font-bold"
                               : executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                          )}
                        >
                          {slot.timeSpentMinutes ? slot.timeSpentMinutes : executedTask ? '--' : ''}
                        </button>
                        {isEffectiveTimeMode && slotAdjustments[slot.id] !== undefined && slotAdjustments[slot.id] !== (slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0)) && (() => {
                          const rawMins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
                          const adjMins = slotAdjustments[slot.id];
                          const badgeColor = adjMins > rawMins ? 'bg-green-700' : 'bg-rose-800';
                          return (
                            <div className={`absolute -top-1 -right-1.5 ${badgeColor} text-white text-[7px] leading-none px-1 py-0.5 rounded shadow-sm z-10 font-bold`}>
                              {adjMins}
                            </div>
                          );
                        })()}
                      </div>
                      
                      {/* Quality */}
                      <button
                        onClick={() => executedTask && setQualityModal({ isOpen: true, sectionId, slotId: slot.id })}
                        disabled={!executedTask}
                        className={cn(
                          "h-full rounded border flex items-center justify-center text-[9px] font-bold",
                          slot.quality === 'good' ? "bg-green-50 border-green-200 text-green-700" :
                          slot.quality === 'medium' ? "bg-yellow-50 border-yellow-200 text-yellow-700" :
                          slot.quality === 'bad' ? "bg-red-50 border-red-200 text-red-700" :
                          executedTask ? "bg-white border-[#E5E5E5] text-[#888] hover:bg-[#FAFAFA]" : "bg-transparent border-transparent text-transparent"
                        )}
                      >
                        {slot.quality === 'good' ? 'خ' :
                         slot.quality === 'medium' ? 'م' :
                         slot.quality === 'bad' ? 'ب' :
                         executedTask ? '--' : ''}
                      </button>
                    </div>
                  );
                })}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
"""

content = content.replace("export function PlannerPage() {", modal_code + "\nexport function PlannerPage() {")

# Also add React to the import if not there or not needed, we use React.useMemo so we need to ensure it's imported as `import React from 'react';`
if "import React" not in content:
    content = content.replace("import { useState", "import React, { useState")

# Call the modal inside PlannerPage
modal_call = """      {weeklyHourModal.isOpen && (
        <WeeklyHourDetailModal 
           isOpen={weeklyHourModal.isOpen}
           onClose={() => setWeeklyHourModal({ isOpen: false })}
           dateStr={weeklyHourModal.dateStr}
           sectionId={weeklyHourModal.sectionId}
           hour={weeklyHourModal.hour}
           setTaskModal={setTaskModal}
           setTimeModal={setTimeModal}
           setQualityModal={setQualityModal}
        />
      )}"""

content = content.replace("      <TaskSelectModal ", modal_call + "\n      <TaskSelectModal ")

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

