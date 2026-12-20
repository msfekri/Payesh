const fs = require('fs');
let code = fs.readFileSync('src/pages/ReportsPage.tsx', 'utf-8');

// 1. Remove untrackedMins definition
const oldUntrackedDef = /  const untrackedMins = reportMode === 'daily' \? \(24 \* 60\) - globalTotalMins : \(7 \* 24 \* 60\) - globalTotalMins;/;
const newUntrackedDef = `  const expectedMins = useMemo(() => {
    let expected = 0;
    const now = new Date();
    const todayDateStr = format(now, 'yyyy-MM-dd');
    const minsSinceMidnight = now.getHours() * 60 + now.getMinutes();

    targetDates.forEach(d => {
      if (d < todayDateStr) {
        expected += 24 * 60;
      } else if (d === todayDateStr) {
        expected += minsSinceMidnight;
      }
    });
    return expected;
  }, [targetDates]);

  const diffMins = expectedMins - globalTotalMins;
  const isPastPeriod = targetDates[targetDates.length - 1] < format(new Date(), 'yyyy-MM-dd');

  let statusText = '';
  let statusColor = 'text-gray-600';
  let bgColor = 'bg-gray-50';
  let borderColor = 'border-gray-200';

  if (expectedMins === 0) {
    statusText = "در آینده";
  } else if (Math.abs(diffMins) <= 10) {
    statusText = isPastPeriod ? "کامل ثبت شده" : "کامل ثبت شده تا الان";
    statusColor = 'text-green-700';
    bgColor = 'bg-green-50';
    borderColor = 'border-green-200';
  } else if (diffMins > 10) {
    statusText = \`\${formatTimeBlock(diffMins)} ثبت نشده\${!isPastPeriod ? ' تا الان' : ''}\`;
    statusColor = 'text-orange-600';
    bgColor = 'bg-orange-50';
    borderColor = 'border-orange-200';
  } else {
    statusText = \`بیش‌ثبت (\${formatTimeBlock(Math.abs(diffMins))})\`;
    statusColor = 'text-blue-600';
    bgColor = 'bg-blue-50';
    borderColor = 'border-blue-200';
  }
`;

code = code.replace(oldUntrackedDef, newUntrackedDef);

// 2. Replace the two boxes with a single small box
const oldBoxes = /        <div className="flex gap-2 text-\[10px\]">[\s\S]*?<\/div>\n        <\/div>/;
const newBoxes = `        <div className={\`flex justify-between items-center px-4 py-2 rounded-lg border shadow-sm \${bgColor} \${borderColor}\`}>
          <div className="flex items-center gap-2">
            <span className={\`text-[10px] font-bold uppercase \${statusColor}\`}>وضعیت پایش:</span>
            <span className={\`text-xs font-black \${statusColor}\`}>{statusText}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-gray-500 font-bold uppercase">کل ثبت شده</span>
            <span className="text-sm font-black text-gray-800">{formatTimeBlock(globalTotalMins)}</span>
          </div>
        </div>`;

code = code.replace(oldBoxes, newBoxes);

fs.writeFileSync('src/pages/ReportsPage.tsx', code);
console.log('Script updated.');
