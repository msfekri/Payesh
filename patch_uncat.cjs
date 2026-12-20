const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const targetStr = `            <div 
              className={\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity bg-gray-100 \${expandedNodes['group-uncat'] ? 'border-b border-gray-200' : ''}\`}
              onClick={() => setExpandedNodes(prev => ({ ...prev, 'group-uncat': !prev['group-uncat'] }))}
            >
              <div className="flex items-center gap-2">
                {expandedNodes['group-uncat'] ? <ChevronDown className="w-4 h-4 text-gray-700" /> : <ChevronLeft className="w-4 h-4 text-gray-700" />}
                <span className="font-black text-sm text-gray-700">بدون دسته</span>
              </div>
              <div className="flex items-center gap-3">
                {reportMode === 'weekly' && (
                  <div className="flex flex-col items-end gap-0.5 font-medium text-[9px] text-gray-700 opacity-80">
                    <span>میانگین (شنبه تا ۴شنبه): {formatTimeBlock(Math.round(elapsedWdUncatMins / wdCount))}</span>
                    <span>میانگین (۵شنبه و جمعه): {formatTimeBlock(Math.round(elapsedWeUncatMins / weCount))}</span>
                  </div>
                )}
                <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
              </div>
            </div>`;

const newStr = `            <div 
              className={\`px-3 py-2 cursor-pointer hover:opacity-90 transition-opacity bg-gray-100 \${expandedNodes['group-uncat'] ? 'border-b border-gray-200' : ''}\`}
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

if(code.indexOf(targetStr) !== -1) {
  code = code.replace(targetStr, newStr);
  fs.writeFileSync('src/pages/ReportsPage.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
