with open('src/pages/PlannerPage.tsx', 'r') as f:
    lines = f.readlines()

for i in range(1305, 1315):
    print(f"{i}: {lines[i]}", end="")
    
# We want to replace lines 1308 to 1314 (which is indices 1307 to 1313)
# Let's just do it carefully.
lines[1307] = "                </div>\n"
lines[1308] = "              </div>\n"
lines[1309] = "            </div>\n"
lines[1310] = "          )}\n"
lines[1311] = "        </div>\n"
lines[1312] = "\n"  # blank or remove

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.writelines(lines)
