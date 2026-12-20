import re

with open('src/pages/PlannerPage.tsx', 'r') as f:
    text = f.read()

# We can try to use a simple regex stack for tags, but it's hard.
# Let's just find all <div and </div
lines = text.split('\n')
for i, line in enumerate(lines[1155:1320]):
    div_opens = len(re.findall(r'<div\b', line))
    div_closes = len(re.findall(r'</div\>', line))
    if div_opens != div_closes:
        print(f"Line {1156 + i}: opens {div_opens}, closes {div_closes} -> {line.strip()}")

