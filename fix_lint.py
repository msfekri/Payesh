import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Fix isArchived
content = content.replace("      status: 'todo',\n      isArchived: false,\n    });", "      status: 'todo',\n    });")

# Fix line 1450 routine check. Wait let's just find "routine" comparison.
# We'll just replace 'routine' with whatever it was meant to be, or ignore it if it's not breaking logic.
# Wait, let's see what is on 1450.
