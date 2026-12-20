import re

with open('src/components/Modals.tsx', 'r') as f:
    content = f.read()

content = content.replace(
    '<div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">',
    '<div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 pt-12 sm:pt-4 bg-black/40 backdrop-blur-sm">'
)

content = content.replace(
    '<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">',
    '<div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">'
)

content = content.replace(
    '<div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm">',
    '<div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm">'
)

with open('src/components/Modals.tsx', 'w') as f:
    f.write(content)

