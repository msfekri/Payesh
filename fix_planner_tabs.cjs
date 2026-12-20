const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const originalTabs = `            const isActive = activeSection === section.id;
            let btnClass = "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]";
            
            if (isActive) {
              if (status === 'past') btnClass = "bg-yellow-100 text-yellow-800 border-yellow-300 shadow-sm";
              else if (status === 'future') btnClass = "bg-blue-100 text-blue-800 border-blue-300 shadow-sm";
              else btnClass = "bg-green-100 text-green-800 border-green-300 shadow-sm";
            }

            return (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  "flex-1 max-w-[100px] min-w-0 px-2 py-2 rounded text-[11px] font-bold whitespace-nowrap transition-colors border text-center",
                  btnClass
                )}
              >
                {section.name}
              </button>
            );`;

const newTabs = `            const isActive = activeSection === section.id;
            let btnClass = "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]";
            
            if (isActive) {
              if (status === 'past') btnClass = "bg-gray-100 text-gray-700 border-gray-300 opacity-80 shadow-sm";
              else if (status === 'future') btnClass = "bg-gray-50 text-gray-600 border-gray-200 opacity-80 shadow-sm";
              else {
                 // Current day semantic colors
                 if (idx === 0) btnClass = "bg-indigo-100 text-indigo-800 border-indigo-300 shadow-sm";
                 else if (idx === 1) btnClass = "bg-amber-100 text-amber-800 border-amber-300 shadow-sm";
                 else if (idx === 2) btnClass = "bg-orange-100 text-orange-800 border-orange-300 shadow-sm";
                 else btnClass = "bg-slate-200 text-slate-800 border-slate-300 shadow-sm";
              }
            }
            
            let progressPercent = 0;
            if (status === 'today') {
               const nowMins = (nowTehran.getHours() - section.startHour) * 60 + nowTehran.getMinutes();
               progressPercent = Math.max(0, Math.min(100, (nowMins / 360) * 100));
            }

            return (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  "relative flex-1 max-w-[100px] min-w-0 px-2 py-2 rounded text-[11px] font-bold whitespace-nowrap transition-colors border text-center overflow-hidden",
                  btnClass
                )}
              >
                {status === 'today' && (
                  <div className="absolute top-0 bottom-0 left-0 bg-red-500/20" style={{ width: \`\${100 - progressPercent}%\` }}></div>
                )}
                {status === 'today' && (
                  <div className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10" style={{ left: \`\${100 - progressPercent}%\` }}></div>
                )}
                <span className="relative z-20">{section.name}</span>
              </button>
            );`;

code = code.replace(originalTabs, newTabs);

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
