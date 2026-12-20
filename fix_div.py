import re
with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

content = re.sub(r'</div\>\n\s*\) \: \(\<div className=\"bg-white rounded border border-\[\#E5E5E5\] shadow-sm overflow-hidden\"\>',
                 '</div>\n</div>\n        ) : (<div className="bg-white rounded border border-[#E5E5E5] shadow-sm overflow-hidden">',
                 content)

with open('src/pages/PlannerPage.tsx', 'w') as f:
    f.write(content)
