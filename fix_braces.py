with open('src/pages/PlannerPage.tsx', 'r') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if "})})}" in line:
        print(f"Found on line {i+1}: {line.strip()}")
        lines[i] = line.replace("})})}", "})}") + "          )}\n"
        
with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.writelines(lines)
