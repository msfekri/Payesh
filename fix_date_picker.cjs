const fs = require('fs');
let code = fs.readFileSync('src/components/Modals.tsx', 'utf-8');

const oldModalRegex = /export function DatePickerModal.*?return \(.*?\n\s+<\/div>\n\s+<\/div>\n\s+\);\n\}/s;

const newModal = `export function DatePickerModal({ isOpen, onClose, currentGy, currentGm, currentGd, onSelect }: DatePickerModalProps) {
  const [jy, setJy] = useState(1402);
  const [jm, setJm] = useState(1);
  const [jd, setJd] = useState(1);

  useEffect(() => {
    if (isOpen) {
      const j = jalaali.toJalaali(currentGy, currentGm, currentGd);
      setJy(j.jy);
      setJm(j.jm);
      setJd(j.jd);
    }
  }, [isOpen, currentGy, currentGm, currentGd]);

  if (!isOpen) return null;

  const months = [
    'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
  ];
  
  const weekDays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

  const daysInMonth = jalaali.jalaaliMonthLength(jy, jm);
  const firstDayGregorian = jalaali.toGregorian(jy, jm, 1);
  const firstDayDate = new Date(firstDayGregorian.gy, firstDayGregorian.gm - 1, firstDayGregorian.gd);
  const startDayIndex = (firstDayDate.getDay() + 1) % 7;

  const handlePrevMonth = () => {
    if (jm === 1) {
      setJm(12);
      setJy(jy - 1);
    } else {
      setJm(jm - 1);
    }
  };

  const handleNextMonth = () => {
    if (jm === 12) {
      setJm(1);
      setJy(jy + 1);
    } else {
      setJm(jm + 1);
    }
  };

  const blanks = Array.from({ length: startDayIndex }).map((_, i) => <div key={\`blank-\${i}\`} className="p-2"></div>);
  const days = Array.from({ length: daysInMonth }).map((_, i) => {
    const day = i + 1;
    const isSelected = day === jd;
    return (
      <button
        key={day}
        onClick={() => {
          const g = jalaali.toGregorian(jy, jm, day);
          onSelect(g.gy, g.gm, g.gd);
          onClose();
        }}
        className={cn(
          "w-8 h-8 flex items-center justify-center rounded-full text-sm mx-auto transition-colors",
          isSelected ? "bg-black text-white font-bold" : "hover:bg-gray-200 text-gray-700"
        )}
      >
        {day}
      </button>
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-[#FDFDFD] rounded-xl p-5 shadow-2xl border border-[#EEEEEE]" dir="rtl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A]">انتخاب تاریخ</h2>
          <button onClick={onClose} className="p-1.5 text-[#AAA] hover:bg-[#F0F0F0] rounded-full">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="flex justify-between items-center mb-4 px-2">
          <button onClick={handlePrevMonth} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="font-bold text-sm">
            {months[jm - 1]} {jy}
          </div>
          <button onClick={handleNextMonth} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-y-2 mb-2 text-center">
          {weekDays.map(wd => (
            <div key={wd} className="text-[10px] font-bold text-gray-400 uppercase">{wd}</div>
          ))}
          {blanks}
          {days}
        </div>
        
        <button
          onClick={() => {
            const todayStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' });
            const td = new Date(todayStr);
            onSelect(td.getFullYear(), td.getMonth() + 1, td.getDate());
            onClose();
          }}
          className="w-full mt-4 bg-gray-100 text-gray-800 text-xs font-bold py-3 rounded-lg hover:bg-gray-200 transition-colors"
        >
          امروز
        </button>
      </div>
    </div>
  );
}`;

code = code.replace(oldModalRegex, newModal);
code = code.replace("import { Search, X } from 'lucide-react';", "import { Search, X, ChevronRight, ChevronLeft } from 'lucide-react';");

fs.writeFileSync('src/components/Modals.tsx', code);
