const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Add ChevronDown to imports
code = code.replace(
  "import { BarChart3, Clock, CheckCircle2, RotateCcw, Calendar as CalIcon, ChevronLeft, ChevronRight, CheckSquare, Layers, Clock4 } from 'lucide-react';",
  "import { BarChart3, Clock, CheckCircle2, RotateCcw, Calendar as CalIcon, ChevronLeft, ChevronRight, ChevronDown, CheckSquare, Layers, Clock4, Maximize2, Minimize2 } from 'lucide-react';"
);

// 2. Add expandedNodes state
code = code.replace(
  "const [roundTo15, setRoundTo15] = useState(false);",
  "const [roundTo15, setRoundTo15] = useState(false);\n  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});"
);

// 3. Add expand/collapse all functionality
const stateInitCode = `const [roundTo15, setRoundTo15] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  
  const toggleAllNodes = () => {
    const hasAnyExpanded = Object.values(expandedNodes).some(v => v);
    if (hasAnyExpanded) {
      setExpandedNodes({});
    } else {
      const allWithChildren: Record<string, boolean> = {};
      tasks.forEach(t => {
        if (tasks.some(child => child.parentId === t.id)) {
          allWithChildren[t.id] = true;
        }
      });
      setExpandedNodes(allWithChildren);
    }
  };
  const isAnyExpanded = Object.values(expandedNodes).some(v => v);`;

code = code.replace("const [roundTo15, setRoundTo15] = useState(false);\n  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});", stateInitCode);

// 4. Modify renderTaskRow to handle expansion
const oldRenderTaskRow = `  const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>(), colorTheme?: any) => {
    if (visited.size > 50) return null;
    if (visited.has(taskId)) return null;
    visited.add(taskId);
    const t = tasks.find(x => x.id === taskId);
    if (!t) return null;
    const selfMins = currentTaskMins[taskId] || 0;
    const branchMins = getRecursiveMins(taskId, currentTaskMins);
    
    if (branchMins === 0) return null;
    return (
      <div key={taskId} className="text-[11px] border-b border-dashed border-[#EEE] last:border-0">
        <div className="flex justify-between items-center py-1.5 hover:bg-[#F9FAFB] px-1 rounded transition-colors" style={{ paddingRight: \`\${depth * 12 + 4}px\` }}>
          <div className="flex items-center gap-1.5">
            {depth === 0 ? <CheckSquare className="w-3 h-3" style={{ color: colorTheme ? colorTheme.hex : '#AAA' }} /> : <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colorTheme ? colorTheme.hex : '#CCC' }}></div>}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")} style={{ color: (depth === 0 && colorTheme) ? colorTheme.hex : undefined }}>
              {t.title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selfMins > 0 && depth > 0 && <span className="text-[9px] text-[#888] bg-[#F0F0F0] px-1 rounded" title="زمان اختصاصی همین تسک">{formatTimeBlock(selfMins)}</span>}
            <span className="font-bold text-[#1A1A1A]">{formatTimeBlock(branchMins)}</span>
          </div>
        </div>
        {(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited), colorTheme))}
      </div>
    );
  };`;

const newRenderTaskRow = `  const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>(), colorTheme?: any) => {
    if (visited.size > 50) return null;
    if (visited.has(taskId)) return null;
    visited.add(taskId);
    const t = tasks.find(x => x.id === taskId);
    if (!t) return null;
    const selfMins = currentTaskMins[taskId] || 0;
    const branchMins = getRecursiveMins(taskId, currentTaskMins);
    
    if (branchMins === 0) return null;
    
    const children = childrenMap[taskId] || [];
    const hasChildren = children.length > 0;
    const isExpanded = expandedNodes[taskId];
    
    return (
      <div key={taskId} className="text-[11px] border-b border-dashed border-[#EEE] last:border-0">
        <div 
          className={cn("flex justify-between items-center py-1.5 hover:bg-[#F9FAFB] px-1 rounded transition-colors", hasChildren ? "cursor-pointer" : "")} 
          style={{ paddingRight: \`\${depth * 12 + 4}px\` }}
          onClick={() => {
            if (hasChildren) {
              setExpandedNodes(prev => ({ ...prev, [taskId]: !prev[taskId] }));
            }
          }}
        >
          <div className="flex items-center gap-1.5">
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="w-3 h-3 text-[#AAA]" />
              ) : (
                <ChevronLeft className="w-3 h-3 text-[#AAA]" />
              )
            ) : (
              depth === 0 ? <CheckSquare className="w-3 h-3" style={{ color: colorTheme ? colorTheme.hex : '#AAA' }} /> : <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colorTheme ? colorTheme.hex : '#CCC' }}></div>
            )}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")} style={{ color: (depth === 0 && colorTheme) ? colorTheme.hex : undefined }}>
              {t.title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selfMins > 0 && depth > 0 && <span className="text-[9px] text-[#888] bg-[#F0F0F0] px-1 rounded" title="زمان اختصاصی همین تسک">{formatTimeBlock(selfMins)}</span>}
            <span className="font-bold text-[#1A1A1A]">{formatTimeBlock(branchMins)}</span>
          </div>
        </div>
        {isExpanded && children.map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited), colorTheme))}
      </div>
    );
  };`;

code = code.replace(oldRenderTaskRow, newRenderTaskRow);

// 5. Add toggle button to the UI header area
const oldHeaderRight = `<button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵ دقیقه‌ای
            </button>
            <div className="w-[1px] h-4 bg-[#EEE] mx-1"></div>
            <button 
              onClick={() => {
                setReportMode('daily');
              }}`;

const newHeaderRight = `<button
              onClick={toggleAllNodes}
              className="text-[9px] font-bold px-2 py-1 rounded transition-colors border bg-white text-[#AAA] border-[#EEE] flex items-center gap-1 hover:bg-[#F5F5F5]"
              title={isAnyExpanded ? "بستن همه" : "باز کردن همه"}
            >
              {isAnyExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>
            <div className="w-[1px] h-4 bg-[#EEE] mx-1"></div>
            <button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵ دقیقه‌ای
            </button>
            <div className="w-[1px] h-4 bg-[#EEE] mx-1"></div>
            <button 
              onClick={() => {
                setReportMode('daily');
              }}`;
code = code.replace(oldHeaderRight, newHeaderRight);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
