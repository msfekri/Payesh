const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldRenderGroup = `    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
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
    };`;

const newRenderGroup = `    const renderGroup = (title: string, types: string[], mins: number, colorClass: string, bgClass: string, borderClass: string, isNested: boolean = false) => {
      if (mins === 0) return null;
      const groupId = \`group-\${types.join('-')}\`;
      const isExpanded = expandedNodes[groupId];
      
      return (
        <div className={\`\${isNested ? 'mb-0' : 'mb-6'} border-2 rounded-lg overflow-hidden \${borderClass}\`}>
          <div 
            className={\`px-3 py-2 flex justify-between items-center cursor-pointer hover:opacity-90 transition-opacity \${bgClass} \${isExpanded ? \`border-b \${borderClass}\` : ''}\`}
            onClick={() => setExpandedNodes(prev => ({ ...prev, [groupId]: !prev[groupId] }))}
          >
            <div className="flex items-center gap-2">
              {isExpanded ? <ChevronDown className={\`w-4 h-4 \${colorClass}\`} /> : <ChevronLeft className={\`w-4 h-4 \${colorClass}\`} />}
              <span className={\`font-black text-sm \${colorClass}\`}>{title}</span>
            </div>
            <span className={\`font-bold text-xs \${colorClass}\`}>{formatTimeBlock(mins)}</span>
          </div>
          {isExpanded && (
            <div className="p-3 bg-white">
              {categories.filter(c => types.includes(c.type)).map(cat => renderCategoryBlock(cat, currentTaskMins))}
            </div>
          )}
        </div>
      );
    };`;

code = code.replace(oldRenderGroup, newRenderGroup);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
