import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

content = content.replace("          </div>\n          </div>\n        </>)}", "          </div>\n          </div>\n          </div>\n        </>)}")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
