const fs = require('fs');

let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const newRenderTree = `  const renderTree = (currentTaskMins: Record<string, number>, totalMins: number) => {
    if (totalMins === 0) {
      return (
        <div className="text-center py-8 text-[#AAA] border border-dashed border-[#CCC] rounded mt-2 text-xs">
          فعالیتی در این بخش ثبت نشده است.
        </div>
      );
    }

    const getCatGroupMins = (types: string[]) => {
      let sum = 0;
      categories.filter(c => types.includes(c.type)).forEach(cat => {
        const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
        sum += catRoots.reduce((s, r) => s + getRecursiveMins(r.id, currentTaskMins), 0);
      });
      return sum;
    };

    const sciMins = getCatGroupMins(['scientific']);
    const workMins = getCatGroupMins(['work']);
    const profMins = sciMins + workMins;
    const genMins = getCatGroupMins(['general']);
    const perMins = getCatGroupMins(['personal']);
    const wasMins = getCatGroupMins(['waste']);

    const uncatRoots = rootTasks.filter(t => !t.categoryId);
    const uncatMins = uncatRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);

    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      return (
        <div className={\`\${isNested ? 'mb-0' : 'mb-6'} border-2 rounded-lg overflow-hidden \${borderClass}\`}>
          <div className={\`px-3 py-2 flex justify-between items-center \${bgClass} border-b \${borderClass}\`}>
            <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
            <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
          </div>
          <div className="p-3 bg-white">
            {categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-6">
        {profMins > 0 && (
          <div className="mb-6 border-2 border-teal-500 rounded-lg overflow-hidden shadow-sm">
            <div className="px-3 py-2 flex justify-between items-center bg-teal-50 border-b border-teal-200">
              <span className="font-black text-[15px] text-teal-800">حرفه‌ای (مجموع علمی و کاری)</span>
              <span className="font-bold text-sm text-teal-800">{formatTimeBlock(profMins)}</span>
            </div>
            <div className="p-3 bg-white space-y-4">
              {renderGroup("علمی", ['scientific'], sciMins, "text-green-800", "bg-green-50", "border-green-300", true)}
              {renderGroup("کاری", ['work'], workMins, "text-blue-800", "bg-blue-50", "border-blue-300", true)}
            </div>
          </div>
        )}

        {renderGroup("عمومی", ['general'], genMins, "text-red-800", "bg-red-50", "border-red-300")}
        {renderGroup("شخصی", ['personal'], perMins, "text-yellow-800", "bg-yellow-50", "border-yellow-400")}
        {renderGroup("اتلاف", ['waste'], wasMins, "text-purple-800", "bg-purple-50", "border-purple-300")}
        
        {uncatMins > 0 && (
          <div className="mb-6 border-2 border-gray-200 rounded-lg overflow-hidden">
            <div className="px-3 py-2 flex justify-between items-center bg-gray-100 border-b border-gray-200">
              <span className="font-black text-sm text-gray-700">بدون دسته</span>
              <span className="font-bold text-xs text-gray-700">{formatTimeBlock(uncatMins)}</span>
            </div>
            <div className="p-3 bg-white">
              <div className="rounded border border-[#D1D5DB] shadow-sm overflow-hidden mb-3">
                <div className="bg-white p-2">
                  {uncatRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };`;

// Use regex to replace the old renderTree block
const newCode = code.replace(/const renderTree = \([\s\S]*?  const untrackedMins =/, newRenderTree + '\n\n  const untrackedMins =');
fs.writeFileSync('src/pages/ReportsPage.tsx', newCode);
