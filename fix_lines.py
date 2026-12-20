with open('src/pages/PlannerPage.tsx', 'r') as f:
    lines = f.read().split('\n')

for i, line in enumerate(lines):
    if ") : (<div className=\"bg-white rounded border border-[#E5E5E5]" in line:
        print("Found at line", i)
        lines.insert(i, "          </div>")
        break
else:
    for i, line in enumerate(lines):
        if ") : (" in line and "bg-white" in lines[i+1] if i+1 < len(lines) else False:
             print("Found split at line", i)
             lines.insert(i, "          </div>")
             break
    else:
        for i, line in enumerate(lines):
             if line.strip() == ") : (":
                 print("Found exact at line", i)
                 lines.insert(i, "          </div>")
                 break

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write('\n'.join(lines))
