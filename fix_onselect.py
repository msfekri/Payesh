with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

old_onselect = """        onSelect={(taskId) => {
          if (taskModal.sectionId && taskModal.slotId && taskModal.type) {
            updateSlot(dateStr, taskModal.sectionId, taskModal.slotId, {
              [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
            });
          }
        }}"""

new_onselect = """        onSelect={(taskId) => {
          const targetDate = taskModal.dateStr || dateStr;
          if (taskModal.sectionId && taskModal.type) {
            if (taskModal.hour !== undefined) {
              const plan = useStore.getState().dayPlans[targetDate];
              const section = plan?.sections.find(s => s.id === taskModal.sectionId);
              if (section) {
                const slots = section.slots.filter(s => s.hour === taskModal.hour);
                slots.forEach(s => {
                  updateSlot(targetDate, taskModal.sectionId!, s.id, {
                    [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
                  });
                });
              } else {
                 // if plan doesn't exist, calling updateSlot for a dummy slotId will create it. Then we can do it properly.
                 updateSlot(targetDate, taskModal.sectionId, 'dummy', {});
                 setTimeout(() => {
                    const newPlan = useStore.getState().dayPlans[targetDate];
                    const newSec = newPlan?.sections.find(s => s.id === taskModal.sectionId);
                    if (newSec) {
                      const newSlots = newSec.slots.filter(s => s.hour === taskModal.hour);
                      newSlots.forEach(s => {
                        updateSlot(targetDate, taskModal.sectionId!, s.id, {
                          [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
                        });
                      });
                    }
                 }, 0);
              }
            } else if (taskModal.slotId) {
              updateSlot(targetDate, taskModal.sectionId, taskModal.slotId, {
                [taskModal.type === 'planned' ? 'plannedTaskId' : 'executedTaskId']: taskId
              });
            }
          }
        }}"""

content = content.replace(old_onselect, new_onselect)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
