const fs = require('fs');
let code = fs.readFileSync('src/pages/TasksPage.tsx', 'utf-8');

const modals = `
      {(() => {
        const dtFrom = new Date(filterDateRange.from || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        const dtTo = new Date(filterDateRange.to || new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' }));
        return (
          <>
            <DatePickerModal
              isOpen={isFilterFromDatePickerOpen}
              onClose={() => setIsFilterFromDatePickerOpen(false)}
              currentGy={dtFrom.getFullYear()}
              currentGm={dtFrom.getMonth() + 1}
              currentGd={dtFrom.getDate()}
              onSelect={(y, m, d) => {
                setFilterDateRange(prev => ({...prev, from: \`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`}));
              }}
            />
            <DatePickerModal
              isOpen={isFilterToDatePickerOpen}
              onClose={() => setIsFilterToDatePickerOpen(false)}
              currentGy={dtTo.getFullYear()}
              currentGm={dtTo.getMonth() + 1}
              currentGd={dtTo.getDate()}
              onSelect={(y, m, d) => {
                setFilterDateRange(prev => ({...prev, to: \`\${y}-\${m.toString().padStart(2, '0')}-\${d.toString().padStart(2, '0')}\`}));
              }}
            />
          </>
        );
      })()}
`;

code = code.replace("    </div>\n  );\n}", modals + "    </div>\n  );\n}");

fs.writeFileSync('src/pages/TasksPage.tsx', code);
