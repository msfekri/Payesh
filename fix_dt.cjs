const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const search = `      const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        currentGy={dt.getFullYear()}
        currentGm={dt.getMonth() + 1}
        currentGd={dt.getDate()}
        onSelect={(y, m, d) => {
          setTargetDate(\`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`);
        }}
      />`;

const replace = `      {(() => {
        const dt = new Date(targetDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        return (
          <DatePickerModal
            isOpen={isDatePickerOpen}
            onClose={() => setIsDatePickerOpen(false)}
            currentGy={dt.getFullYear()}
            currentGm={dt.getMonth() + 1}
            currentGd={dt.getDate()}
            onSelect={(y, m, d) => {
              setTargetDate(\`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`);
            }}
          />
        );
      })()}`;

code = code.replace(search, replace);
fs.writeFileSync('src/pages/TasksPage.tsx', code);
