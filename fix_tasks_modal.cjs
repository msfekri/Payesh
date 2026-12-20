const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

code = code.replace(
  "import { ChevronDown, ChevronUp, Plus, Pencil, Trash2, Calendar, Target, CheckCircle2, Flame, Circle } from 'lucide-react';",
  "import { ChevronDown, ChevronUp, Plus, Pencil, Trash2, Calendar, Target, CheckCircle2, Flame, Circle, Info, X } from 'lucide-react';"
);

const logModalState = `  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [infoTaskId, setInfoTaskId] = useState<string | null>(null);`;
code = code.replace("  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);", logModalState);

const iconTarget = `{task.description && (
                  <p className="text-[11px] text-[#717171] leading-relaxed mt-2">{task.description}</p>
                )}`;
                
const iconReplacement = `<button onClick={() => setInfoTaskId(task.id)} className="p-1 text-[#AAA] hover:text-[#1A1A1A]">
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                {task.description && (
                  <p className="text-[11px] text-[#717171] leading-relaxed mt-2">{task.description}</p>
                )}`;
code = code.replace(`</div>\n                {task.description && (`, iconReplacement);

// Render modal at the bottom
const modalCode = `
      {infoTaskId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#FDFDFD] rounded p-5 max-h-[80vh] flex flex-col shadow-2xl border border-[#EEEEEE]">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-[#1A1A1A]">اطلاعات و تاریخچه تسک</h2>
              <button onClick={() => setInfoTaskId(null)} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto pr-1">
              {(() => {
                const t = tasks.find(x => x.id === infoTaskId);
                if (!t) return null;
                
                const logs = [];
                Object.values(dayPlans).forEach(plan => {
                  plan.sections.forEach(sec => {
                    sec.slots.forEach(slot => {
                      if (slot.executedTaskId === t.id && slot.timeSpentMinutes) {
                        logs.push({ date: plan.date, section: sec.name, hour: slot.hour, minutes: slot.timeSpentMinutes });
                      }
                    });
                  });
                });
                
                logs.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
                
                return (
                  <div className="space-y-4 text-xs">
                    <div>
                      <span className="font-bold text-[#888] uppercase block mb-1">توضیحات:</span>
                      <p className="text-[#1A1A1A] leading-relaxed">{t.description || 'توضیحاتی ثبت نشده'}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[#888] uppercase block mb-2">لاگ فعالیت‌ها:</span>
                      {logs.length === 0 ? (
                         <div className="text-[#AAA] italic">فعالیتی ثبت نشده است.</div>
                      ) : (
                        <div className="space-y-2 border-t pt-2">
                          {logs.map((l, idx) => (
                            <div key={idx} className="flex justify-between py-1 border-b border-dashed border-[#EEE]">
                              <span className="text-[#717171]">{l.date} - {l.section} (ساعت {l.hour})</span>
                              <span className="font-bold text-[#1A1A1A]">{l.minutes} دقیقه</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      <DatePickerModal`;

code = code.replace("<DatePickerModal", modalCode);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
