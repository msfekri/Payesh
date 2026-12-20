with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

old_state = "const [taskModal, setTaskModal] = useState<{isOpen: boolean, sectionId?: string, slotId?: string, type?: 'planned'|'executed'}>({ isOpen: false });"
new_state = "const [taskModal, setTaskModal] = useState<{isOpen: boolean, dateStr?: string, sectionId?: string, slotId?: string, hour?: number, type?: 'planned'|'executed'}>({ isOpen: false });"

content = content.replace(old_state, new_state)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
