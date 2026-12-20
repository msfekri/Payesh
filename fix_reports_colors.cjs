const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Replace the categoryColors array
const oldColorsRegex = /const categoryColors = \[\s*\{ id: 'c1'[\s\S]*?\];/;
const newColors = `const categoryColors = [
  { id: 'red', name: 'قرمز', hex: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
  { id: 'green', name: 'سبز', hex: '#22C55E', bg: '#F0FDF4', border: '#86EFAC' },
  { id: 'blue', name: 'آبی', hex: '#3B82F6', bg: '#EFF6FF', border: '#93C5FD' },
  { id: 'yellow', name: 'زرد', hex: '#EAB308', bg: '#FEFCE8', border: '#FDE047' },
  { id: 'orange', name: 'نارنجی', hex: '#F97316', bg: '#FFF7ED', border: '#FDBA74' },
  { id: 'brown', name: 'قهوه‌ای', hex: '#8B4513', bg: '#FDF8F5', border: '#D2B48C' },
  { id: 'gray', name: 'خاکستری', hex: '#6B7280', bg: '#F9FAFB', border: '#D1D5DB' },
  { id: 'black', name: 'مشکی', hex: '#111827', bg: '#F3F4F6', border: '#9CA3AF' },
];`;

code = code.replace(oldColorsRegex, newColors);

// Update renderTaskRow signature
code = code.replace(
  "const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>()) => {",
  "const renderTaskRow = (taskId: string, currentTaskMins: Record<string, number>, depth: number, visited = new Set<string>(), colorTheme?: any) => {"
);

// In renderTaskRow, update the recursive call
code = code.replace(
  "{(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited)))}",
  "{(childrenMap[taskId] || []).map(child => renderTaskRow(child.id, currentTaskMins, depth + 1, new Set(visited), colorTheme))}"
);

// In renderTaskRow, update the icon and text to use colorTheme for depth === 0
const oldTaskUI = `{depth === 0 ? <CheckSquare className="w-3 h-3 text-[#AAA]" /> : <div className="w-1.5 h-1.5 rounded-full bg-[#CCC]"></div>}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")}>`;
const newTaskUI = `{depth === 0 ? <CheckSquare className="w-3 h-3" style={{ color: colorTheme ? colorTheme.hex : '#AAA' }} /> : <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colorTheme ? colorTheme.hex : '#CCC' }}></div>}
            <span className={cn("text-[#1A1A1A]", depth === 0 ? "font-bold" : "font-medium")} style={{ color: (depth === 0 && colorTheme) ? colorTheme.hex : undefined }}>`;
code = code.replace(oldTaskUI, newTaskUI);

// In renderCategoryBlock, pass theme
code = code.replace(
  "{catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}",
  "{catRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0, new Set(), theme))}"
);

// In uncatRoots render, pass undefined for theme
code = code.replace(
  "{uncatRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}",
  "{uncatRoots.map(t => renderTaskRow(t.id, currentTaskMins, 0))}"
);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
