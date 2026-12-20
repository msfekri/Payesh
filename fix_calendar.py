import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """            {!task.isRoutine && task.targetDate && (() => {
              const deadlineInfo = getRelativeDeadlineInfo(task.targetDate);
              if (!deadlineInfo) return null;"""

replace = """            {!task.isRoutine && !task.targetDate && (
              <div className="relative">
                <div
                  className="flex items-center gap-1 bg-white/50 border border-dashed border-gray-300 px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:border-gray-400 text-gray-400"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDatePickerTaskId(task.id);
                    setEstPopoverTaskId(null);
                    setPropPopoverTaskId(null);
                  }}
                  title="افزودن تاریخ (ددلاین)"
                >
                  <CalendarDays className="w-3 h-3 opacity-60" />
                </div>
              </div>
            )}
            {!task.isRoutine && task.targetDate && (() => {
              const deadlineInfo = getRelativeDeadlineInfo(task.targetDate);
              if (!deadlineInfo) return null;"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced calendar icon for empty deadline")
else:
    print("Target not found")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
