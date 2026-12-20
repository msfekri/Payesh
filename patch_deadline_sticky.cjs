const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

// 1. Remove isDeadlineModalOpen state
code = code.replace(
  "  const [isDeadlineModalOpen, setIsDeadlineModalOpen] = useState(false);\n",
  ""
);

// 2. Revert Header
const headerTarget = `        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-serif italic font-light text-[#1A1A1A]">پایش</h1>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setIsDeadlineModalOpen(true)} 
                className={cn("flex items-center gap-1.5 text-[10px] font-bold transition-colors px-2 py-1.5 rounded border", todayDeadlineTasks.length > 0 ? "text-red-700 bg-red-50 border-red-200 hover:bg-red-100" : "text-gray-600 bg-gray-50 border-gray-200 hover:bg-gray-100")}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>سررسیدها</span>
                {todayDeadlineTasks.length > 0 && (
                  <span className="bg-red-200 text-red-800 rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center text-[9px]">{todayDeadlineTasks.length}</span>
                )}
              </button>
              <button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>
            </div>
          </div>`;

const headerNew = `        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-serif italic font-light text-[#1A1A1A]">پایش</h1>
            <button onClick={handleToday} className="text-[10px] font-bold text-black uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors px-3 py-1.5 rounded">الان</button>
          </div>`;
          
code = code.replace(headerTarget, headerNew);

// 3. Remove the modal JSX
// Find the index of "{isDeadlineModalOpen && ("
const modalStartIndex = code.indexOf("{isDeadlineModalOpen && (");
if (modalStartIndex !== -1) {
  // Find the end of this block by finding the next element
  // which is "      <DatePickerModal"
  const modalEndIndex = code.indexOf("      <DatePickerModal", modalStartIndex);
  if (modalEndIndex !== -1) {
    code = code.slice(0, modalStartIndex) + code.slice(modalEndIndex);
  }
}

// 4. Increase padding bottom of the main container and add sticky footer
const mainDivTarget = `<div className="pb-24">`;
const stickyFooterJSX = `      {activeSection === 'all' && (
        <div className="fixed bottom-[71px] left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EEEEEE] shadow-[0_-10px_20px_rgba(0,0,0,0.04)] z-40 p-2.5 max-h-[160px] overflow-y-auto">
           <div className="text-[10px] font-bold text-[#1A1A1A] mb-2 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-500" /> سررسیدهای امروز
           </div>
           {todayDeadlineTasks.length === 0 ? (
              <p className="text-[9px] text-[#717171] font-medium px-1 pb-1">امروز هیچ تسکی سررسید نمی‌شود.</p>
           ) : (
             <div className="flex flex-col gap-1.5">
                {todayDeadlineTasks.map(task => {
                    const est = task.estimatedMinutes || 60;
                    const scheduled = scheduledMinsForTasks[task.id] || 0;
                    const percent = Math.min(100, Math.round((scheduled / est) * 100));
                    const isHard = task.isHardDeadline;
                    const parentPath = getParentPath(task.id);
                    return (
                       <div key={task.id} className="flex items-center justify-between text-[10px] bg-[#FAFAFA] border border-[#E5E5E5] rounded p-1.5">
                          <div className="flex items-center gap-2 overflow-hidden flex-1">
                             <div className={cn("w-1 h-4 rounded-full shrink-0", isHard ? "bg-red-500" : "bg-orange-400")} title={isHard ? 'ددلاین سخت' : 'ددلاین نرم'}></div>
                             <div className="flex flex-col min-w-0">
                               <span className="truncate font-medium text-[#1A1A1A]">{task.title}</span>
                               {parentPath && <span className="text-[8px] text-[#717171] truncate">{parentPath}</span>}
                             </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 pl-1">
                             <div className="flex flex-col items-end gap-1">
                               <span className="text-[8px] text-[#717171]">{est} دقیقه</span>
                               <div className="w-12 h-1.5 bg-[#EEEEEE] rounded-full overflow-hidden shrink-0">
                                  <div className={cn("h-full", isHard ? "bg-red-500" : "bg-orange-500")} style={{ width: \`\${percent}%\` }}></div>
                               </div>
                             </div>
                             <span className={cn("text-[9px] font-bold w-6 text-left", isHard ? "text-red-700" : "text-orange-700")}>{percent}%</span>
                          </div>
                       </div>
                    )
                })}
             </div>
           )}
        </div>
      )}
`;

code = code.replace(mainDivTarget, `<div className="pb-40">\n` + stickyFooterJSX);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log('Success');
