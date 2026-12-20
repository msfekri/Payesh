const fs = require('fs');
let code = fs.readFileSync('src/components/Modals.tsx', 'utf-8');

// Add import
if (!code.includes('toPersianDigits')) {
  code = code.replace("import { cn } from '../lib/utils';", "import { cn, toPersianDigits } from '../lib/utils';");
}

// Update DatePickerModal year
code = code.replace("{jy}", "{toPersianDigits(jy)}");

// Update DatePickerModal day
code = code.replace(/>\s*\{day\}\s*<\/button>/, ">{toPersianDigits(day)}</button>");
// Since replace only does first occurrence, wait, it's inside a map.
code = code.replace("        {day}\n      </button>", "        {toPersianDigits(day)}\n      </button>");

fs.writeFileSync('src/components/Modals.tsx', code);
