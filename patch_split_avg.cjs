const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Import icons if needed (let's check if we can just use text or an existing icon like List)
// We already have Layers, Clock4, CheckSquare, ChevronDown, etc. Let's just use text for simplicity, or we can use LayoutList.
code = code.replace("import { ChevronLeft, ChevronDown, ChevronRight, CalIcon, CheckSquare, Layers, Clock4, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';", 
"import { ChevronLeft, ChevronDown, ChevronRight, CalIcon, CheckSquare, Layers, Clock4, RotateCcw, Maximize2, Minimize2, SplitSquareHorizontal } from 'lucide-react';");

// 2. Add state
code = code.replace("const [roundTo15, setRoundTo15] = useState(false);", "const [roundTo15, setRoundTo15] = useState(false);\n  const [isSplitAverageMode, setIsSplitAverageMode] = useState(false);");

// 3. Update renderGroup
const oldRenderGroupUI = /<div className="flex items-center gap-3">\n              \{reportMode === 'weekly' && \(\n                <div className=\{\`flex flex-col items-end gap-0\.5 font-medium text-\[9px\] \$\{colorClass\} opacity-80\`\}>\n                  <span>میانگین \(شنبه تا ۴شنبه\): \{formatTimeBlock\(avgWdMins!\)\}<\/span>\n                  <span>میانگین \(۵شنبه و جمعه\): \{formatTimeBlock\(avgWeMins!\)\}<\/span>\n                <\/div>\n              \)\}\n              <span className=\{\`font-bold text-xs \$\{colorClass\}\`\}>\{formatTimeBlock\(mins\)\}<\/span>\n            <\/div>/;

const newRenderGroupUI = `<div className="font-bold text-xs" style={{ color: "currentColor" }}>{formatTimeBlock(mins)}</div>
            </div>
            {reportMode === 'weekly' && (
              <div className={\`flex justify-between items-center mt-2 pt-2 border-t border-current opacity-70 font-medium text-[9px] \${colorClass}\`}>
                {isSplitAverageMode ? (
                  <>
                    <span>میانگین شنبه-چهارشنبه: {formatTimeBlock(avgWdMins!)}</span>
                    <span>میانگین پنج‌شنبه-جمعه: {formatTimeBlock(avgWeMins!)}</span>
                  </>
                ) : (
                  <span>میانگین کل روزها: {formatTimeBlock(Math.round(elapsedMins / elapsedDays))}</span>
                )}
              </div>
            )}`;

// wait, the outer structure was:
/*
          <div 
            className={`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity ${bgClass} ${isExpanded ? `border-b ${borderClass}` : ''}`}
*/
// It has "flex justify-between items-center". If I just replace the right side, it's still a flex row.
// Let's change the outer div of the title row to just `px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity ${bgClass} ...`

const oldGroupDiv = /          <div \n            className=\{\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity \$\{bgClass\} \$\{isExpanded \? \`border-b \$\{borderClass\}\` : ''\}\`\}\n            onClick=\{\(\) => setExpandedNodes\(prev => \(\{ \.\.\.prev, \[groupId\]: !prev\[groupId\] \}\)\)\}\n          >\n            <div className="flex items-center gap-2">\n              \{isExpanded \? <ChevronDown className=\{\`w-4 h-4 \$\{colorClass\}\`\} \/> : <ChevronLeft className=\{\`w-4 h-4 \$\{colorClass\}\`\} \/>\}\n              <span className=\{\`font-black text-sm \$\{colorClass\}\`\}>\{title\}<\/span>\n            <\/div>\n            <div className="flex items-center gap-3">\n              \{reportMode === 'weekly' && \(\n                <div className=\{\`flex flex-col items-end gap-0\.5 font-medium text-\[9px\] \$\{colorClass\} opacity-80\`\}>\n                  <span>میانگین \(شنبه تا ۴شنبه\): \{formatTimeBlock\(avgWdMins!\)\}<\/span>\n                  <span>میانگین \(۵شنبه و جمعه\): \{formatTimeBlock\(avgWeMins!\)\}<\/span>\n                <\/div>\n              \)\}\n              <span className=\{\`font-bold text-xs \$\{colorClass\}\`\}>\{formatTimeBlock\(mins\)\}<\/span>\n            <\/div>\n          <\/div>/;

const newGroupDiv = `          <div 
            className={\`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity \${bgClass} \${isExpanded ? \`border-b \${borderClass}\` : ''}\`}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [groupId]: !prev[groupId] }))}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                {isExpanded ? <ChevronDown className={\`w-4 h-4 \${colorClass}\`} /> : <ChevronLeft className={\`w-4 h-4 \${colorClass}\`} />}
                <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
              </div>
              <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
            </div>
            {reportMode === 'weekly' && (
              <div className={\`flex justify-between items-center mt-2 pt-2 border-t border-current opacity-70 font-medium text-[9px] \${colorClass}\`}>
                {isSplitAverageMode ? (
                  <>
                    <span>میانگین کاری (ش-۴): {formatTimeBlock(avgWdMins!)}</span>
                    <span>میانگین تعطیل (۵-ج): {formatTimeBlock(avgWeMins!)}</span>
                  </>
                ) : (
                  <span>میانگین روزانه: {formatTimeBlock(Math.round(elapsedMins / elapsedDays))}</span>
                )}
              </div>
            )}
          </div>`;

code = code.replace(oldGroupDiv, newGroupDiv);

// 4. Update group-prof
const oldProfDiv = /            <div \n              className=\{\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity bg-teal-50 \$\{expandedNodes\['group-prof'\] \? 'border-b border-teal-200' : ''\}\`\}\n              onClick=\{\(\) => setExpandedNodes\(prev => \(\{ \.\.\.prev, 'group-prof': !prev\['group-prof'\] \}\)\)\}\n            >\n              <div className="flex items-center gap-2">\n                \{expandedNodes\['group-prof'\] \? <ChevronDown className="w-5 h-5 text-teal-800" \/> : <ChevronLeft className="w-5 h-5 text-teal-800" \/>\}\n                <span className="font-black text-\[15px\] text-teal-800">حرفه‌ای \(مجموع علمی و کاری\)<\/span>\n              <\/div>\n              <div className="flex items-center gap-3">\n                \{reportMode === 'weekly' && \(\n                  <div className="flex flex-col items-end gap-0\.5 font-medium text-\[9px\] text-teal-800 opacity-80">\n                    <span>میانگین \(شنبه تا ۴شنبه\): \{formatTimeBlock\(Math\.round\(elapsedWdProfMins \/ wdCount\)\)\}<\/span>\n                    <span>میانگین \(۵شنبه و جمعه\): \{formatTimeBlock\(Math\.round\(elapsedWeProfMins \/ weCount\)\)\}<\/span>\n                  <\/div>\n                \)\}\n                <span className="font-bold text-sm text-teal-800">\{formatTimeBlock\(profMins\)\}<\/span>\n              <\/div>\n            <\/div>/;

const newProfDiv = `            <div 
              className={\`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity bg-teal-50 \${expandedNodes['group-prof'] ? 'border-b border-teal-200' : ''}\`}
              onClick={() => setExpandedNodes(prev => ({ ...prev, 'group-prof': !prev['group-prof'] }))}
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  {expandedNodes['group-prof'] ? <ChevronDown className="w-5 h-5 text-teal-800" /> : <ChevronLeft className="w-5 h-5 text-teal-800" />}
                  <span className="font-black text-[15px] text-teal-800">حرفه‌ای (مجموع علمی و کاری)</span>
                </div>
                <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
              </div>
              {reportMode === 'weekly' && (
                <div className="flex justify-between items-center mt-2 pt-2 border-t border-teal-200 opacity-80 font-medium text-[9px] text-teal-800">
                  {isSplitAverageMode ? (
                    <>
                      <span>میانگین کاری (ش-۴): {formatTimeBlock(Math.round(elapsedWdProfMins / wdCount))}</span>
                      <span>میانگین تعطیل (۵-ج): {formatTimeBlock(Math.round(elapsedWeProfMins / weCount))}</span>
                    </>
                  ) : (
                    <span>میانگین روزانه: {formatTimeBlock(Math.round(elapsedProfMins / elapsedDays))}</span>
                  )}
                </div>
              )}
            </div>`;

code = code.replace(oldProfDiv, newProfDiv);


// 5. Update group-uncat
const oldUncatDiv = /            <div \n              className=\{\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity bg-gray-50 \$\{expandedNodes\['group-uncat'\] \? 'border-b border-gray-300' : ''\}\`\}\n              onClick=\{\(\) => setExpandedNodes\(prev => \(\{ \.\.\.prev, 'group-uncat': !prev\['group-uncat'\] \}\)\)\}\n            >\n              <div className="flex items-center gap-2">\n                \{expandedNodes\['group-uncat'\] \? <ChevronDown className="w-4 h-4 text-gray-700" \/> : <ChevronLeft className="w-4 h-4 text-gray-700" \/>\}\n                <span className="font-black text-sm text-gray-700">بدون دسته<\/span>\n              <\/div>\n              <div className="flex items-center gap-3">\n                \{reportMode === 'weekly' && \(\n                  <div className="flex flex-col items-end gap-0\.5 font-medium text-\[9px\] text-gray-700 opacity-80">\n                    <span>میانگین \(شنبه تا ۴شنبه\): \{formatTimeBlock\(Math\.round\(elapsedWdUncatMins \/ wdCount\)\)\}<\/span>\n                    <span>میانگین \(۵شنبه و جمعه\): \{formatTimeBlock\(Math\.round\(elapsedWeUncatMins \/ weCount\)\)\}<\/span>\n                  <\/div>\n                \)\}\n                <span className="font-bold text-xs text-gray-700">\{formatTimeBlock\(uncatMins\)\}<\/span>\n              <\/div>\n            <\/div>/;

const newUncatDiv = `            <div 
              className={\`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity bg-gray-50 \${expandedNodes['group-uncat'] ? 'border-b border-gray-300' : ''}\`}
              onClick={() => setExpandedNodes(prev => ({ ...prev, 'group-uncat': !prev['group-uncat'] }))}
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  {expandedNodes['group-uncat'] ? <ChevronDown className="w-4 h-4 text-gray-700" /> : <ChevronLeft className="w-4 h-4 text-gray-700" />}
                  <span className="font-black text-sm text-gray-700">بدون دسته</span>
                </div>
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>
              {reportMode === 'weekly' && (
                <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-300 opacity-80 font-medium text-[9px] text-gray-700">
                  {isSplitAverageMode ? (
                    <>
                      <span>میانگین کاری (ش-۴): {formatTimeBlock(Math.round(elapsedWdUncatMins / wdCount))}</span>
                      <span>میانگین تعطیل (۵-ج): {formatTimeBlock(Math.round(elapsedWeUncatMins / weCount))}</span>
                    </>
                  ) : (
                    <span>میانگین روزانه: {formatTimeBlock(Math.round(elapsedUncatMins / elapsedDays))}</span>
                  )}
                </div>
              )}
            </div>`;

code = code.replace(oldUncatDiv, newUncatDiv);

// 6. Global Totals Updates
const oldGlobalTotalUI = /            \{reportMode === 'weekly' && \(\n              <div className="text-\[#888\] font-medium text-\[9px\] mt-1 border-t border-\[#EEE\] pt-1 flex flex-col gap-0\.5">\n                <span>میانگین ش تا ۴: \{formatTimeBlock\(Math\.round\(elapsedWdGlobalMins \/ wdCount\)\)\}<\/span>\n                <span>میانگین ۵ و ج: \{formatTimeBlock\(Math\.round\(elapsedWeGlobalMins \/ weCount\)\)\}<\/span>\n              <\/div>\n            \)\}/;
const newGlobalTotalUI = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1 flex flex-col gap-0.5">
                {isSplitAverageMode ? (
                  <>
                    <span>میانگین ش تا ۴: {formatTimeBlock(Math.round(elapsedWdGlobalMins / wdCount))}</span>
                    <span>میانگین ۵ و ج: {formatTimeBlock(Math.round(elapsedWeGlobalMins / weCount))}</span>
                  </>
                ) : (
                  <span>میانگین کل: {formatTimeBlock(Math.round(elapsedGlobalTotalMins / elapsedDays))}</span>
                )}
              </div>
            )}`;
code = code.replace(oldGlobalTotalUI, newGlobalTotalUI);

const oldUntrackedUI = /            \{reportMode === 'weekly' && \(\n              <div className="text-\[#888\] font-medium text-\[9px\] mt-1 border-t border-\[#EEE\] pt-1 flex flex-col gap-0\.5">\n                <span>میانگین ش تا ۴: \{formatTimeBlock\(Math\.round\(\(\(wdCount \* 24 \* 60\) - elapsedWdGlobalMins\) \/ wdCount\)\)\}<\/span>\n                <span>میانگین ۵ و ج: \{formatTimeBlock\(Math\.round\(\(\(weCount \* 24 \* 60\) - elapsedWeGlobalMins\) \/ weCount\)\)\}<\/span>\n              <\/div>\n            \)\}/;
const newUntrackedUI = `            {reportMode === 'weekly' && (
              <div className="text-[#888] font-medium text-[9px] mt-1 border-t border-[#EEE] pt-1 flex flex-col gap-0.5">
                {isSplitAverageMode ? (
                  <>
                    <span>میانگین ش تا ۴: {formatTimeBlock(Math.round(((wdCount * 24 * 60) - elapsedWdGlobalMins) / wdCount))}</span>
                    <span>میانگین ۵ و ج: {formatTimeBlock(Math.round(((weCount * 24 * 60) - elapsedWeGlobalMins) / weCount))}</span>
                  </>
                ) : (
                  <span>میانگین کل: {formatTimeBlock(Math.round(((elapsedDays * 24 * 60) - elapsedGlobalTotalMins) / elapsedDays))}</span>
                )}
              </div>
            )}`;
code = code.replace(oldUntrackedUI, newUntrackedUI);


// 7. Add Toggle Button
const oldControlsRow = /          <button\n            onClick=\{\(\) => setIsEffectiveTimeMode\(!isEffectiveTimeMode\)\}\n            className=\{cn\("text-\[10px\] font-bold px-2 py-1\.5 rounded transition-colors border", isEffectiveTimeMode \? "bg-black text-white border-black" : "bg-white text-\[#AAA\] border-\[#EEE\]"\)\}\n            title=\{isEffectiveTimeMode \? "نمایش گزارش واقعی و بدون ضریب" : "محاسبه حرفه‌ای با ضریب \(زمان مفید\)"\}\n          >\n            زمان مفید\n          <\/button>/;

const newControlsRow = `          <button
            onClick={() => setIsEffectiveTimeMode(!isEffectiveTimeMode)}
            className={cn("text-[10px] font-bold px-2 py-1.5 rounded transition-colors border", isEffectiveTimeMode ? "bg-black text-white border-black" : "bg-white text-[#AAA] border-[#EEE]")}
            title={isEffectiveTimeMode ? "نمایش گزارش واقعی و بدون ضریب" : "محاسبه حرفه‌ای با ضریب (زمان مفید)"}
          >
            زمان مفید
          </button>
          
          {reportMode === 'weekly' && (
            <button
              onClick={() => setIsSplitAverageMode(!isSplitAverageMode)}
              className={cn("text-[10px] font-bold px-2 py-1.5 rounded transition-colors border flex items-center gap-1", isSplitAverageMode ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="تفکیک میانگین کاری و تعطیل"
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" /> تفکیک میانگین
            </button>
          )}`;

code = code.replace(oldControlsRow, newControlsRow);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
console.log('Script updated.');
