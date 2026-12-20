import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """            onSelect={(y, m, d) => {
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

replace = """            onSelect={(y, m, d) => {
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

if target in content:
    content = content.replace(target, replace)
    print("Exact match replaced!")
else:
    # try relaxing whitespace
    content = re.sub(r'\}\}\s*/>\s*\);\s*\}\)\(\)\}\s*</div>\s*</>\s*\);\s*\}', r'}}\n          />\n        );\n      })()}\n      {moveModalTaskId && (\n        <MoveTaskModal taskId={moveModalTaskId} onClose={() => setMoveModalTaskId(null)} />\n      )}\n    </div>\n    </>\n  );\n}', content)
    print("Regex replacement run")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
