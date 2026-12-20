import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# 1. Add state for Routine modal
content = content.replace("  const [qualityModal, setQualityModal] = useState<{isOpen: boolean, sectionId?: string, slotId?: string}>({ isOpen: false });", 
"  const [qualityModal, setQualityModal] = useState<{isOpen: boolean, sectionId?: string, slotId?: string}>({ isOpen: false });\n  const [routineModalOpen, setRoutineModalOpen] = useState(false);")


# 2. Define handler for saving
save_handler = """  const handleSaveRoutine = () => {
    const name = window.prompt("نام این روتین را وارد کنید (مثلا: برنامه درسی):");
    if (!name) return;
    const routineDays: Record<number, { hour: number, slots: { plannedTaskId?: string }[] }[]> = {};
    weekDays.forEach((d, i) => {
      const dateStr = format(d, 'yyyy-MM-dd');
      const plan = dayPlans[dateStr];
      const hoursData = [];
      for(let h=0; h<24; h++) {
        if (plan) {
          const secIdx = Math.floor(h / 6);
          const section = plan.sections[secIdx];
          if (section) {
            const slots = section.slots.filter(s => s.hour === h).map(s => ({ plannedTaskId: s.plannedTaskId }));
            hoursData.push({ hour: h, slots });
          }
        }
      }
      routineDays[i] = hoursData;
    });
    addWeeklyRoutine({ name, days: routineDays });
    alert('روتین با موفقیت ذخیره شد! می‌توانید آن را در هفته‌های دیگر اعمال کنید.');
  };
"""

content = content.replace("  const handleToday = () => {", save_handler + "\n  const handleToday = () => {")

# 3. Add buttons to the weekly view header
old_buttons = """                   <div className="w-8 shrink-0 border-l border-[#EEEEEE] flex items-center justify-center bg-gray-100/50">
                     <button onClick={() => setIsWeeklyFullScreen(!isWeeklyFullScreen)} className="p-1 text-gray-500 hover:text-black transition-colors" title={isWeeklyFullScreen ? "خروج از تمام صفحه" : "تمام صفحه"}>
                       {isWeeklyFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                     </button>
                   </div>"""

new_buttons = """                   <div className="w-8 shrink-0 border-l border-[#EEEEEE] flex flex-col items-center justify-center bg-gray-100/50 gap-1 py-1">
                     <button onClick={() => setIsWeeklyFullScreen(!isWeeklyFullScreen)} className="p-1 text-gray-500 hover:text-black transition-colors" title={isWeeklyFullScreen ? "خروج از تمام صفحه" : "تمام صفحه"}>
                       {isWeeklyFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                     </button>
                     {glanceMode === 'planned' && (
                       <>
                         <button onClick={handleSaveRoutine} className="p-1 text-gray-500 hover:text-blue-600 transition-colors" title="ذخیره این هفته به عنوان روتین">
                           <Save className="w-3.5 h-3.5" />
                         </button>
                         <button onClick={() => setRoutineModalOpen(true)} className="p-1 text-gray-500 hover:text-green-600 transition-colors" title="اعمال یک روتین">
                           <Download className="w-3.5 h-3.5" />
                         </button>
                       </>
                     )}
                   </div>"""

content = content.replace(old_buttons, new_buttons)

# 4. Add the RoutineModal down below DatePickerModal
routine_modal = """      {routineModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex flex-col items-center justify-center p-4" onClick={() => setRoutineModalOpen(false)}>
           <div className="bg-white rounded-lg shadow-xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-3 border-b border-gray-100 font-bold text-sm text-center">انتخاب روتین</div>
              <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
                 {(!weeklyRoutines || weeklyRoutines.length === 0) ? (
                    <div className="text-center text-xs text-gray-500 py-4">هیچ روتینی ذخیره نشده است. ابتدا یک هفته را برنامه‌ریزی کرده و سپس دکمه ذخیره روتین را بزنید.</div>
                 ) : (
                    weeklyRoutines.map(r => (
                       <button 
                         key={r.id} 
                         className="w-full text-right p-3 rounded border border-gray-200 hover:bg-gray-50 text-sm font-bold flex justify-between items-center"
                         onClick={() => {
                            if (window.confirm(`آیا از اعمال روتین "${r.name}" در این هفته اطمینان دارید؟ برنامه‌های فعلی بازنویسی خواهند شد.`)) {
                               weekDays.forEach((d, i) => {
                                  const dateStr = format(d, 'yyyy-MM-dd');
                                  const dayData = r.days[i];
                                  if (dayData) {
                                     // Ensure plan exists
                                     updateSlot(dateStr, 'sec-0', 'dummy', {});
                                     setTimeout(() => {
                                        const plan = useAppStore.getState().dayPlans[dateStr];
                                        if (plan) {
                                           dayData.forEach(hd => {
                                              const secIdx = Math.floor(hd.hour / 6);
                                              const section = plan.sections[secIdx];
                                              if (section) {
                                                 const slots = section.slots.filter(s => s.hour === hd.hour);
                                                 slots.forEach((s, sIdx) => {
                                                    const savedSlot = hd.slots[sIdx];
                                                    if (savedSlot) {
                                                       updateSlot(dateStr, section.id, s.id, { plannedTaskId: savedSlot.plannedTaskId });
                                                    }
                                                 });
                                              }
                                           });
                                        }
                                     }, 100);
                                  }
                               });
                               setRoutineModalOpen(false);
                            }
                         }}
                       >
                         <span>{r.name}</span>
                         <Download className="w-4 h-4 text-gray-400" />
                       </button>
                    ))
                 )}
              </div>
              <div className="p-3 border-t border-gray-100 bg-gray-50 text-center">
                 <button className="text-xs font-bold text-gray-500 hover:text-black" onClick={() => setRoutineModalOpen(false)}>بستن</button>
              </div>
           </div>
        </div>
      )}"""

content = content.replace("      <DatePickerModal", routine_modal + "\n      <DatePickerModal")

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
