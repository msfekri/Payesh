import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# Add states
states = """  const [saveRoutineModalOpen, setSaveRoutineModalOpen] = useState(false);
  const [routineNameInput, setRoutineNameInput] = useState('');"""
content = content.replace("  const [routineModalOpen, setRoutineModalOpen] = useState(false);", "  const [routineModalOpen, setRoutineModalOpen] = useState(false);\n" + states)

# Modify save handler
old_save = """  const handleSaveRoutine = () => {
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
  };"""

new_save = """  const handleSaveRoutine = () => {
    setSaveRoutineModalOpen(true);
  };
  
  const executeSaveRoutine = (name: string) => {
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
    setSaveRoutineModalOpen(false);
    setRoutineNameInput('');
  };"""
content = content.replace(old_save, new_save)

# Add save modal UI
save_modal = """      {saveRoutineModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex flex-col items-center justify-center p-4" onClick={() => setSaveRoutineModalOpen(false)}>
           <div className="bg-white rounded-lg shadow-xl w-full max-w-sm overflow-hidden p-4" onClick={e => e.stopPropagation()}>
              <h3 className="font-bold text-sm mb-3">ذخیره به عنوان روتین</h3>
              <input 
                 type="text"
                 autoFocus
                 placeholder="نام این روتین (مثلاً: برنامه درسی)"
                 className="w-full border border-gray-200 rounded px-3 py-2 text-sm mb-4"
                 value={routineNameInput}
                 onChange={e => setRoutineNameInput(e.target.value)}
                 onKeyDown={e => {
                    if (e.key === 'Enter' && routineNameInput.trim()) {
                       executeSaveRoutine(routineNameInput.trim());
                    }
                 }}
              />
              <div className="flex gap-2 justify-end">
                 <button className="px-3 py-1.5 text-xs font-bold text-gray-500 bg-gray-100 rounded hover:bg-gray-200" onClick={() => setSaveRoutineModalOpen(false)}>انصراف</button>
                 <button className="px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded hover:bg-blue-700" onClick={() => {
                    if (routineNameInput.trim()) executeSaveRoutine(routineNameInput.trim());
                 }}>ذخیره روتین</button>
              </div>
           </div>
        </div>
      )}"""

content = content.replace("      {routineModalOpen && (", save_modal + "\n      {routineModalOpen && (")

# Remove window.confirm from routine apply
old_confirm = """if (window.confirm(`آیا از اعمال روتین "${r.name}" در این هفته اطمینان دارید؟ برنامه‌های فعلی بازنویسی خواهند شد.`)) {"""
new_confirm = "if (true) {"
content = content.replace(old_confirm, new_confirm)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

