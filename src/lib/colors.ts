export interface ColorOption {
  id: string;
  name: string;
  hex: string;
  bg?: string;
  border?: string;
}

export const PRESET_COLORS: ColorOption[] = [
  { id: 'blue', name: 'آبی', hex: '#3B82F6', bg: '#EFF6FF', border: '#93C5FD' },
  { id: 'green', name: 'سبز', hex: '#22C55E', bg: '#F0FDF4', border: '#86EFAC' },
  { id: 'yellow', name: 'زرد', hex: '#EAB308', bg: '#FEFCE8', border: '#FDE047' },
  { id: 'purple', name: 'بنفش', hex: '#9333EA', bg: '#FAF5FF', border: '#D8B4FE' },
  { id: 'red', name: 'قرمز', hex: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
  { id: 'orange', name: 'نارنجی', hex: '#F97316', bg: '#FFF7ED', border: '#FDBA74' },
  { id: 'teal', name: 'سبز آبی', hex: '#14B8A6', bg: '#F0FDFA', border: '#5EEAD4' },
  { id: 'cyan', name: 'فیروزه‌ای', hex: '#06B6D4', bg: '#ECFEFF', border: '#67E8F9' },
  { id: 'indigo', name: 'نیلی', hex: '#6366F1', bg: '#EEF2FF', border: '#A5B4FC' },
  { id: 'pink', name: 'صورتی', hex: '#EC4899', bg: '#FDF2F8', border: '#F472B6' },
  { id: 'rose', name: 'زرشکی', hex: '#F43F5E', bg: '#FFF1F2', border: '#FDA4AF' },
  { id: 'amber', name: 'کهربایی', hex: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
  { id: 'brown', name: 'قهوه‌ای', hex: '#8B4513', bg: '#FDF8F5', border: '#D2B48C' },
  { id: 'cream', name: 'کرم', hex: '#C2A878', bg: '#FDFBF7', border: '#E6DAB9' },
  { id: 'slate', name: 'خاکستری تیره', hex: '#475569', bg: '#F8FAFC', border: '#CBD5E1' },
  { id: 'black', name: 'مشکی', hex: '#111827', bg: '#F3F4F6', border: '#9CA3AF' },
];

export function resolveColorHex(colorKeyOrHex?: string, fallback = '#3B82F6'): string {
  if (!colorKeyOrHex) return fallback;
  if (colorKeyOrHex.startsWith('#')) return colorKeyOrHex;
  const found = PRESET_COLORS.find(c => c.id === colorKeyOrHex);
  if (found) return found.hex;
  return fallback;
}

export function getContrastTextColor(hexColor: string): string {
  const hex = hexColor.replace('#', '');
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 155 ? '#111827' : '#FFFFFF';
  }
  if (hex.length !== 6) return '#FFFFFF';
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 155 ? '#111827' : '#FFFFFF';
}

export function getColorTheme(colorKeyOrHex?: string, fallback = '#3B82F6') {
  const hex = resolveColorHex(colorKeyOrHex, fallback);
  const contrastText = getContrastTextColor(hex);
  
  // Check if it's one of preset colors with handcrafted bg/border
  const preset = PRESET_COLORS.find(p => p.hex.toLowerCase() === hex.toLowerCase() || p.id === colorKeyOrHex);
  if (preset && preset.bg && preset.border) {
    return {
      hex: preset.hex,
      bg: preset.bg,
      border: preset.border,
      text: preset.hex,
      contrastText,
    };
  }

  // Otherwise calculate softly
  return {
    hex,
    bg: hex + '14', // ~8% opacity
    border: hex + '40', // ~25% opacity
    text: hex,
    contrastText,
  };
}

export function resolveTaskColor(
  taskId: string | null | undefined,
  tasks: Array<{ id: string; categoryId: string | null; parentId: string | null }>,
  categories: Array<{ id: string; name: string; color: string; type: string }>,
  workDomains: Array<{ id: string; color: string }>,
  domainWrappers: Array<{ id: string; color: string; domainIds: string[] }>,
  mode: 'category' | 'domain' | 'wrapper' = 'category'
): string | null {
  if (!taskId) return null;
  const initialTask = tasks.find(t => t.id === taskId);
  if (!initialTask) return null;

  let cat: { id: string; name: string; color: string; type: string } | undefined;
  if (initialTask.categoryId) {
    cat = categories.find(c => c.id === initialTask.categoryId);
  }
  if (!cat) {
    let current: { id: string; categoryId: string | null; parentId: string | null } | null = initialTask;
    const visited = new Set<string>();
    while (current && current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      current = tasks.find(t => t.id === current!.parentId) || null;
      if (current?.categoryId) {
        cat = categories.find(c => c.id === current.categoryId);
        if (cat) break;
      }
    }
  }

  if (!cat) return null;

  if (mode === 'category') {
    return resolveColorHex(cat.color, '#3B82F6');
  }

  const domain = workDomains.find(d => d.id === cat!.type);
  if (mode === 'domain') {
    if (domain?.color) return resolveColorHex(domain.color, '#3B82F6');
    return resolveColorHex(cat.color, '#3B82F6');
  }

  if (mode === 'wrapper') {
    const wrapper = domain ? domainWrappers.find(w => w.domainIds && w.domainIds.includes(domain.id)) : undefined;
    if (wrapper?.color) return resolveColorHex(wrapper.color, '#3B82F6');
    if (domain?.color) return resolveColorHex(domain.color, '#3B82F6');
    return resolveColorHex(cat.color, '#3B82F6');
  }

  return resolveColorHex(cat.color, '#3B82F6');
}

