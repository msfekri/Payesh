import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# 1. Update InlineTaskInput
target_inline_input = """  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
    const [val, setVal] = useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useEffect(() => {
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
    }, []);

    return (
      <div className="bg-white p-2 rounded shadow-sm border border-blue-300 flex flex-col gap-1.5 mb-2 relative z-50">
        <input 
          ref={inputRef}
          autoFocus
          className="w-full font-bold text-xs bg-transparent border-none outline-none focus:ring-0"
          placeholder={placeholder}
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              onSubmit(val);
              setVal('');
            } else if (e.key === 'Escape') {
              onCancel();
            }
          }}
          onBlur={() => {
             if (val.trim()) onSubmit(val);
             onCancel();
          }}
        />
      </div>
    );
  };"""

replace_inline_input = """  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
    const [val, setVal] = useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useEffect(() => {
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
    }, []);

    const handleSubmit = () => {
      if (val.trim()) {
        onSubmit(val);
        setVal('');
        inputRef.current?.focus();
      }
    };

    return (
      <div className="bg-white p-2 rounded shadow-sm border border-blue-300 flex items-center gap-2 mb-2 relative z-50">
        <input 
          ref={inputRef}
          autoFocus
          className="w-full font-bold text-xs bg-transparent border-none outline-none focus:ring-0 flex-1 min-w-0"
          placeholder={placeholder}
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              handleSubmit();
            } else if (e.key === 'Escape') {
              onCancel();
            }
          }}
          onBlur={(e) => {
             // If clicking the submit button, onMouseDown will prevent blur. So this is safe.
             // If losing focus naturally, just cancel.
             // We don't auto-submit on blur anymore because we want sequential input to not close/duplicate randomly, 
             // but if they wrote something and clicked away, saving it is better.
             if (val.trim()) {
               onSubmit(val);
             }
             onCancel();
          }}
        />
        <button 
          onMouseDown={(e) => {
            e.preventDefault(); // Prevents input from losing focus
            handleSubmit();
          }}
          className="bg-blue-600 text-white rounded p-1.5 hover:bg-blue-700 transition-colors shrink-0"
          title="ثبت (Enter)"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };"""
content = content.replace(target_inline_input, replace_inline_input)


# 2. Prevent setInlineAddState(null) when hitting enter (handled by changing the onSubmit calls)
content = content.replace("onSubmit={(t) => { handleInlineAdd(t, task.id, task.categoryId || null); setInlineAddState(null); }}", "onSubmit={(t) => { handleInlineAdd(t, task.id, task.categoryId || null); }}")
content = content.replace("onSubmit={(t) => { handleInlineAdd(t, null, null); setInlineAddState(null); }}", "onSubmit={(t) => { handleInlineAdd(t, null, null); }}")
content = content.replace("onSubmit={(t) => { handleInlineAdd(t, null, cat.id); setInlineAddState(null); }}", "onSubmit={(t) => { handleInlineAdd(t, null, cat.id); }}")


# 3. Update Progress Bar Render Logic (Only show if task has explicit estimatedMinutes)
# Find the render condition and calculation
target_progress = """          {progressEst > 0 && (
            <div className="w-full bg-black/5 h-1.5 rounded-full overflow-hidden mt-1 mb-1">
              <div className={cn("h-full transition-all", progressColorClass)} style={{ width: `${progressPercent}%` }}></div>
            </div>
          )}"""

replace_progress = """          {task.estimatedMinutes > 0 && (
            <div className="w-full bg-black/5 h-1.5 rounded-full overflow-hidden mt-1 mb-1">
              <div className={cn("h-full transition-all", progressColorClass)} style={{ width: `${progressPercent}%` }}></div>
            </div>
          )}"""
content = content.replace(target_progress, replace_progress)


target_spent_time = """            {spentTime > 0 && (
              <span className={cn(
                "border px-1.5 py-0.5 rounded font-bold",
                isOverEst ? (overEstPercent > 30 ? "bg-red-50 text-red-700 border-red-200" : (overEstPercent > 10 ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-green-50 text-green-700 border-green-200")) : "bg-green-50 text-green-700 border-green-200"
              )}>
                 انجام شده: {formatEstTime(spentTime)}
              </span>
            )}"""

replace_spent_time = """            {spentTime > 0 && task.estimatedMinutes > 0 && (
              <span className={cn(
                "border px-1.5 py-0.5 rounded font-bold",
                isOverEst ? (overEstPercent > 30 ? "bg-red-50 text-red-700 border-red-200" : (overEstPercent > 10 ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-green-50 text-green-700 border-green-200")) : "bg-green-50 text-green-700 border-green-200"
              )}>
                 انجام شده: {formatEstTime(spentTime)}
              </span>
            )}"""
content = content.replace(target_spent_time, replace_spent_time)


with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
