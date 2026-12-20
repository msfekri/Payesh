with open('src/pages/PlannerPage.tsx', 'r') as f:
    content = f.read()

old_str = "return <div key={tid} style={{ flexBasis: fb, minHeight: '4px' }} className={`w-full border-b border-white/20 last:border-b-0 ${vis.bgClass}`}></div>;"
new_str = """return (
    <div key={tid} style={{ flexBasis: fb, minHeight: '4px' }} className={`w-full overflow-hidden flex items-center justify-center border-b border-white/20 last:border-b-0 ${vis.bgClass}`}>
        {showTaskNames && <span className={cn("text-[5px] font-bold text-center leading-tight truncate px-0.5 max-w-full", vis.textClass)}>{vis.title}</span>}
    </div>
);"""

if old_str in content:
    content = content.replace(old_str, new_str)
    with open('src/pages/PlannerPage.tsx', 'w') as f:
        f.write(content)
    print("Success")
else:
    print("Not found")

