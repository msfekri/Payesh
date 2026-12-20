import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

old_click = """onClick={(e) => {
                                      e.stopPropagation();
                                      if (hoverText) {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        setWeeklyTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: hoverText });
                                      } else {
                                        setWeeklyTooltip(null);
                                      }
                                    }}"""

new_click = """onClick={(e) => {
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

content = content.replace(old_click, new_click)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
