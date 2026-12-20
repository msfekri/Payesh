import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Make sure TasksMindMap is imported
if "import { TasksMindMap } from '../components/TasksMindMap';" not in content:
    content = content.replace(
        "import { cn, formatJalaali, toPersianDigits } from '../lib/utils';",
        "import { cn, formatJalaali, toPersianDigits } from '../lib/utils';\nimport { TasksMindMap } from '../components/TasksMindMap';"
    )

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
