import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

target = """  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
    const [val, setVal] = useState('');
    return (
      <div className="bg-white p-2 rounded shadow-sm border border-blue-300 flex flex-col gap-1.5 mb-2 relative z-50">
        <input 
          autoFocus"""

replace = """  const InlineTaskInput = ({ onSubmit, onCancel, placeholder = "عنوان تسک جدید..." }: { onSubmit: (t: string) => void, onCancel: () => void, placeholder?: string }) => {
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
          autoFocus"""

if target in content:
    content = content.replace(target, replace)
    print("Replaced InlineTaskInput")
else:
    print("Not found InlineTaskInput")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
