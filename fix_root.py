with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

if '<>\n    <div className="pb-24">' not in content:
    content = content.replace('  return (\n    <div className="pb-24">', '  return (\n    <>\n    <div className="pb-24">')
    content = content.replace('    </div>\n  );\n}', '    </div>\n    </>\n  );\n}')
    
with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done root")
