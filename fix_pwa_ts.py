import re

with open('src/components/PWAReloadPrompt.tsx', 'r') as f:
    content = f.read()

content = content.replace("import { useRegisterSW } from 'virtual:pwa-register/react';", "// @ts-ignore\nimport { useRegisterSW } from 'virtual:pwa-register/react';")

with open('src/components/PWAReloadPrompt.tsx', 'w') as f:
    f.write(content)

print("done")
