with open('src/pages/PlannerPage.tsx', 'r') as f:
    lines = f.readlines()

# 1. Change line 1157 (0-indexed 1156) to `</div>\n)}`
# First let's find the `)}` that we want to replace
for i in range(1150, 1170):
    if lines[i].strip() == ")}":
        lines[i] = "</div>\n)}\n"
        break

# 2. Remove one `</div>` from around 1312
for i in range(1300, 1320):
    if lines[i].strip() == "</div>" and lines[i+1].strip() == "</div>":
        lines.pop(i)
        break

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.writelines(lines)
