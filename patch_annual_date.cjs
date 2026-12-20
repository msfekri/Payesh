const fs = require('fs');
let code = fs.readFileSync('src/components/AnnualProjectsTab.tsx', 'utf-8');

const oldModal = `{isDatePickerOpen && (
        <DatePickerModal 
          isOpen={isDatePickerOpen}
          onClose={() => setIsDatePickerOpen(false)}
          onSelect={(d) => {
            setAnnualStartDate(d);
            setIsDatePickerOpen(false);
          }}
          initialDate={annualStartDate || undefined}
          title="انتخاب تاریخ شروع سال (هفته ۱)"
        />
      )}`;

const newModal = `{(() => {
        const dt = new Date(annualStartDate || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        return (
          <DatePickerModal 
            isOpen={isDatePickerOpen}
            onClose={() => setIsDatePickerOpen(false)}
            currentGy={dt.getFullYear()}
            currentGm={dt.getMonth() + 1}
            currentGd={dt.getDate()}
            onSelect={(y, m, d) => {
              setAnnualStartDate(\`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`);
              setIsDatePickerOpen(false);
            }}
          />
        );
      })()}`;

code = code.replace(oldModal, newModal);
fs.writeFileSync('src/components/AnnualProjectsTab.tsx', code);
