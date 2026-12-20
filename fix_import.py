import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Make sure Network is imported from lucide-react
lucide_import_pattern = r"import\s+\{([^}]+)\}\s+from\s+'lucide-react';"

def add_network(match):
    imports = match.group(1)
    if 'Network' not in imports:
        return f"import {{{imports}, Network}} from 'lucide-react';"
    return match.group(0)

content = re.sub(lucide_import_pattern, add_network, content, count=1)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
