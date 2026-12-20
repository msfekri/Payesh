const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

const oldRenderCategoryBlock = `  const renderCategoryBlock = (cat: any, currentTaskMins: Record<string, number>) => {
    const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
    const catMins = catRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    if (catMins === 0) return null;
    const theme = categoryColors.find(c => c.id === cat.color) || categoryColors[6];
    const catTypeStr = categoryTypeLabels[cat.type as CategoryType];
    return (
      <div key={cat.id} className="rounded border shadow-sm overflow-hidden mb-3" style={{ borderColor: theme.border }}>
        <div className="p-2 flex justify-between items-center" style={{ backgroundColor: theme.bg }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.hex }}></div>
            <h4 className="font-bold text-xs" style={{ color: theme.hex }}>{cat.name} <span className="text-[9px] opacity-70">({catTypeStr})</span></h4>
          </div>
          <div className="font-bold text-xs bg-white/50 px-2 py-0.5 rounded" style={{ color: theme.hex }}>
            {formatTimeBlock(catMins)}
          </div>
        </div>
        <div className="bg-white p-2">
          {catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}
        </div>
      </div>
    );
  };`;

const newRenderCategoryBlock = `  const renderCategoryBlock = (cat: any, currentTaskMins: Record<string, number>) => {
    const catRoots = rootTasks.filter(t => t.categoryId === cat.id);
    const catMins = catRoots.reduce((sum, r) => sum + getRecursiveMins(r.id, currentTaskMins), 0);
    if (catMins === 0) return null;
    const theme = categoryColors.find(c => c.id === cat.color) || categoryColors[6];
    const catTypeStr = categoryTypeLabels[cat.type as CategoryType];
    const isExpanded = expandedNodes[\`cat-\${cat.id}\`];
    
    return (
      <div key={cat.id} className="rounded border shadow-sm overflow-hidden mb-3" style={{ borderColor: theme.border }}>
        <div 
          className="p-2 flex justify-between items-center cursor-pointer hover:opacity-80 transition-opacity" 
          style={{ backgroundColor: theme.bg }}
          onClick={() => setExpandedNodes(prev => ({ ...prev, [\`cat-\${cat.id}\`]: !prev[\`cat-\${cat.id}\`] }))}
        >
          <div className="flex items-center gap-2">
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" style={{ color: theme.hex }} /> : <ChevronLeft className="w-3.5 h-3.5" style={{ color: theme.hex }} />}
            <h4 className="font-bold text-xs flex items-center gap-1.5" style={{ color: theme.hex }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.hex }}></div>
              {cat.name} <span className="text-[9px] opacity-70">({catTypeStr})</span>
            </h4>
          </div>
          <div className="font-bold text-xs bg-white/50 px-2 py-0.5 rounded" style={{ color: theme.hex }}>
            {formatTimeBlock(catMins)}
          </div>
        </div>
        {isExpanded && (
          <div className="bg-white p-2">
            {catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}
          </div>
        )}
      </div>
    );
  };`;

code = code.replace(oldRenderCategoryBlock, newRenderCategoryBlock);
fs.writeFileSync('src/pages/ReportsPage.tsx', code);
