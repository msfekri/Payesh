import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

# Add state
states = """  const [weeklyHourModal, setWeeklyHourModal] = useState<{isOpen: boolean, dateStr?: string, sectionId?: string, hour?: number}>({ isOpen: false });"""
content = content.replace("  const [saveRoutineModalOpen, setSaveRoutineModalOpen] = useState(false);", "  const [saveRoutineModalOpen, setSaveRoutineModalOpen] = useState(false);\n" + states)

# Modify the onClick for the weekly grid cell
old_click = """onClick={(e) => {
                                      e.stopPropagation();
                                      if (glanceMode === 'planned') {
                                        const secIdx = Math.floor(h / 6);
                                        setTaskModal({
                                          isOpen: true,
                                          dateStr: dateStr,
                                          sectionId: `sec-${secIdx}`,
                                          hour: h,
                                          type: 'planned'
                                        });
                                      } else {
                                        if (hoverText) {
                                          const rect = e.currentTarget.getBoundingClientRect();
                                          setWeeklyTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: hoverText });
                                        } else {
                                          setWeeklyTooltip(null);
                                        }
                                      }
                                    }}"""

new_click = """onClick={(e) => {
                                      e.stopPropagation();
                                      if (glanceMode === 'planned') {
                                        const secIdx = Math.floor(h / 6);
                                        // Open the detail modal instead of direct task assignment
                                        setWeeklyHourModal({
                                          isOpen: true,
                                          dateStr: dateStr,
                                          sectionId: `sec-${secIdx}`,
                                          hour: h
                                        });
                                      } else {
                                        if (hoverText) {
                                          const rect = e.currentTarget.getBoundingClientRect();
                                          setWeeklyTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: hoverText });
                                        } else {
                                          setWeeklyTooltip(null);
                                        }
                                      }
                                    }}"""
content = content.replace(old_click, new_click)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)

