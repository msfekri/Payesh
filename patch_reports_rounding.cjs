const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// Add roundTo15 state
code = code.replace(
  "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);",
  "const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);\n  const [roundTo15, setRoundTo15] = useState(false);"
);

// Update formatTimeBlock
const oldFormat = `const formatTimeBlock = (minutes: number) => {
    const roundedMins = Math.round(minutes / 15) * 15;
    const h = Math.floor(roundedMins / 60);
    const m = roundedMins % 60;`;

const newFormat = `const formatTimeBlock = (minutes: number) => {
    const roundedMins = roundTo15 ? Math.round(minutes / 15) * 15 : Math.round(minutes);
    const h = Math.floor(roundedMins / 60);
    const m = roundedMins % 60;`;
code = code.replace(oldFormat, newFormat);

// Add the toggle in the UI (near the reportMode selectors)
const oldTabs = `<div className="flex gap-2">
            <button 
              onClick={() => {`;

const newTabs = `<div className="flex gap-2 items-center">
            <button
              onClick={() => setRoundTo15(!roundTo15)}
              className={cn("text-[9px] font-bold px-2 py-1 rounded transition-colors border", roundTo15 ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-white text-[#AAA] border-[#EEE]")}
              title="گرد کردن به ۱۵ دقیقه"
            >
              ۱۵ دقیقه‌ای
            </button>
            <div className="w-[1px] h-4 bg-[#EEE] mx-1"></div>
            <button 
              onClick={() => {`;
code = code.replace(oldTabs, newTabs);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
