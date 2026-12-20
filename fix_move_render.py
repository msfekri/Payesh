import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Remove faulty rendering from MoveTaskModal
faulty = """      {moveModalTaskId && (
        <MoveTaskModal taskId={moveModalTaskId} onClose={() => setMoveModalTaskId(null)} />
      )}"""
content = content.replace(faulty, "")

# Add it to the end of TasksPage return statement
# I will find the bottom of the file which ends with DatePickerModal
bottom_marker = """            onSelect={(y, m, d) => {
              updateTask(datePickerTaskId!, { targetDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}` });
              setDatePickerTaskId(null);
            }}
          />
        );
      })()}
    </div>
    </>
  );
}"""

replace_bottom = """            onSelect={(y, m, d) => {
              updateTask(datePickerTaskId!, { targetDate: `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}` });
              setDatePickerTaskId(null);
            }}
          />
        );
      })()}

      {moveModalTaskId && (
        <MoveTaskModal taskId={moveModalTaskId} onClose={() => setMoveModalTaskId(null)} />
      )}
    </div>
    </>
  );
}"""

if bottom_marker in content:
    content = content.replace(bottom_marker, replace_bottom)
    print("Successfully replaced bottom marker")
else:
    print("Could not find bottom marker. Let's try regex")
    
with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
