const fs = require('fs');
let code = fs.readFileSync('src/pages/PlannerPage.tsx', 'utf-8');

const activeSectionRegex = /const activeSectionData = dayPlan\.sections\.find\(s => s\.id === activeSection\);\n\s*const slotsByHour = activeSectionData\?\.slots\.reduce\(\(acc, slot\) => \{\n\s*const h = slot\.hour \?\? 0;\n\s*if \(\!acc\[h\]\) acc\[h\] = \[\];\n\s*acc\[h\]\.push\(slot\);\n\s*return acc;\n\s*\}, \{\} as Record<number, typeof activeSectionData\.slots>\) \|\| \{\};/m;

const activeSectionNew = `  const activeSections = activeSection === 'all' ? dayPlan.sections : dayPlan.sections.filter(s => s.id === activeSection);
  const slotsByHour = activeSections.reduce((acc, sec) => {
    sec.slots.forEach(slot => {
      const h = slot.hour ?? 0;
      if (!acc[h]) acc[h] = [];
      acc[h].push(slot);
    });
    return acc;
  }, {} as Record<number, typeof dayPlan.sections[0]['slots']>);`;

code = code.replace(activeSectionRegex, activeSectionNew);

const tabsRegex = /\{\/\* Sections Tabs \*\/\}\n\s*<div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 justify-center">\n\s*\{dayPlan\.sections\.map\(\(section, idx\) => \{/m;
const tabsNew = `{/* Sections Tabs */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 justify-center">
          <button
            onClick={() => setActiveSection('all')}
            className={cn(
              "relative flex-1 max-w-[80px] min-w-0 px-2 py-2 rounded text-[11px] font-bold whitespace-nowrap transition-colors border text-center overflow-hidden",
              activeSection === 'all' ? "bg-black text-white border-black shadow-sm" : "border-[#E5E5E5] bg-white text-[#717171] hover:bg-[#FAFAFA]"
            )}
          >
            کل روز
          </button>
          {dayPlan.sections.map((section, idx) => {`;

code = code.replace(tabsRegex, tabsNew);

// Replace activeSection with computedSectionId in the hour block
// But wait! We can just define `computedSectionId` inside `Object.entries(slotsByHour).map(([hourStr, slots]) => {`
// and then use it.
const mapRegex = /\{Object\.entries\(slotsByHour\)\.map\(\(\[hourStr, slots\]\) => \{\n\s*const hourNum = Number\(hourStr\);/m;
const mapNew = `{Object.entries(slotsByHour).map(([hourStr, slots]) => {
              const hourNum = Number(hourStr);
              const computedSectionId = \`sec-\${Math.floor(hourNum / 6)}\`;`;
code = code.replace(mapRegex, mapNew);

// Replace activeSection with computedSectionId in addSlot
code = code.replace(/addSlot\(dateStr, activeSection, Number\(hourStr\)\)/g, "addSlot(dateStr, computedSectionId, Number(hourStr))");

// Replace activeSection with computedSectionId in setTaskModal, setTimeModal, setQualityModal, updateSlot, removeSlot, clearSlot
code = code.replace(/setTaskModal\(\{ isOpen: true, sectionId: activeSection, slotId: slot\.id, type: 'planned' \}\)/g, "setTaskModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id, type: 'planned' })");
code = code.replace(/setTaskModal\(\{ isOpen: true, sectionId: activeSection, slotId: slot\.id, type: 'executed' \}\)/g, "setTaskModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id, type: 'executed' })");
code = code.replace(/setTimeModal\(\{ isOpen: true, sectionId: activeSection, slotId: slot\.id \}\)/g, "setTimeModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id })");
code = code.replace(/setQualityModal\(\{ isOpen: true, sectionId: activeSection, slotId: slot\.id \}\)/g, "setQualityModal({ isOpen: true, sectionId: computedSectionId, slotId: slot.id })");
code = code.replace(/updateSlot\(dateStr, activeSection, slot\.id/g, "updateSlot(dateStr, computedSectionId, slot.id");
code = code.replace(/removeSlot\(dateStr, activeSection, slot\.id\)/g, "removeSlot(dateStr, computedSectionId, slot.id)");
code = code.replace(/clearSlot\(dateStr, activeSection, slot\.id\)/g, "clearSlot(dateStr, computedSectionId, slot.id)");

fs.writeFileSync('src/pages/PlannerPage.tsx', code);
console.log("Patched!");
