import React, { useState, useEffect, useMemo } from 'react';
import { PRESET_COLORS, resolveColorHex, getContrastTextColor } from '../lib/colors';
import { Pipette, Check, Palette } from 'lucide-react';
import { cn } from '../lib/utils';

interface ColorPalettePickerProps {
  value: string;
  onChange: (hex: string) => void;
  usedColors?: string[];
  label?: string;
  className?: string;
}

// Full spectrum expanded presets
const SPECTRUM_SWATCHES = [
  // Red / Rose / Crimson
  '#EF4444', '#DC2626', '#E11D48', '#BE123C',
  // Orange / Coral / Amber
  '#F97316', '#EA580C', '#F59E0B', '#D97706',
  // Yellow / Lime
  '#EAB308', '#CA8A04', '#84CC16', '#65A30D',
  // Green / Emerald / Mint
  '#22C55E', '#16A34A', '#10B981', '#059669',
  // Teal / Cyan / Sky
  '#14B8A6', '#0D9488', '#06B6D4', '#0284C7',
  // Blue / Indigo
  '#3B82F6', '#2563EB', '#6366F1', '#4F46E5',
  // Violet / Purple / Magenta
  '#8B5CF6', '#7C3AED', '#A855F7', '#9333EA',
  // Pink / Fuchsia
  '#EC4899', '#DB2777', '#D946EF', '#C026D3',
  // Earth / Warm / Neutrals
  '#8B4513', '#A16207', '#64748B', '#1E293B',
];

function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

function hexToHue(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 210;
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  if (max === min) return 0;
  const d = max - min;
  switch (max) {
    case r: h = (g - b) / d + (g < b ? 6 : 0); break;
    case g: h = (b - r) / d + 2; break;
    case b: h = (r - g) / d + 4; break;
  }
  return Math.round(h * 60);
}

export function ColorPalettePicker({
  value,
  onChange,
  usedColors = [],
  label = 'انتخاب رنگ',
  className
}: ColorPalettePickerProps) {
  const currentHex = resolveColorHex(value);
  const [hexInput, setHexInput] = useState(currentHex);

  useEffect(() => {
    setHexInput(resolveColorHex(value));
  }, [value]);

  const handleHexInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.trim();
    if (!val.startsWith('#') && val.length > 0) {
      val = '#' + val;
    }
    setHexInput(val);
    if (/^#([0-9A-Fa-f]{3}){1,2}$/.test(val)) {
      onChange(val);
    }
  };

  const handleHueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hue = parseInt(e.target.value, 10);
    const newHex = hslToHex(hue, 80, 50);
    onChange(newHex);
  };

  const currentHue = useMemo(() => hexToHue(currentHex), [currentHex]);

  // Unique used colors
  const uniqueUsedColors = Array.from(new Set(usedColors.map(c => resolveColorHex(c))))
    .filter(c => c && c.startsWith('#'));

  const contrast = getContrastTextColor(currentHex);

  return (
    <div className={cn("space-y-3", className)}>
      {label && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-gray-500" />
            <label className="text-xs font-bold text-[#444]">{label}</label>
          </div>
          <div 
            className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono font-bold shadow-2xs border transition-all"
            style={{ 
              backgroundColor: currentHex, 
              color: contrast,
              borderColor: currentHex + '50'
            }}
          >
            <span>{currentHex.toUpperCase()}</span>
          </div>
        </div>
      )}

      {/* Continuous Spectrum Slider (0 - 360) */}
      <div className="space-y-1">
        <div className="flex justify-between items-center text-[10px] text-gray-500 font-medium">
          <span>طیف پیوسته رنگ:</span>
          <span className="font-mono text-[9px] text-gray-400">{currentHue}°</span>
        </div>
        <div className="relative h-4 rounded-full overflow-hidden border border-gray-200 shadow-2xs">
          <div 
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
            }}
          />
          <input
            type="range"
            min="0"
            max="360"
            value={currentHue}
            onChange={handleHueChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            title="تغییر درجه رنگ در طیف"
          />
        </div>
      </div>

      {/* Preset Swatches Matrix */}
      <div>
        <div className="text-[10px] text-gray-500 mb-1">پالت رنگ‌های منتخب:</div>
        <div className="grid grid-cols-8 sm:grid-cols-9 gap-1.5">
          {SPECTRUM_SWATCHES.map((hex, idx) => {
            const isSelected = currentHex.toLowerCase() === hex.toLowerCase();
            return (
              <button
                type="button"
                key={idx}
                onClick={() => onChange(hex)}
                className={cn(
                  "w-6 h-6 rounded-md border flex items-center justify-center transition-all relative group",
                  isSelected 
                    ? "scale-110 shadow-sm ring-2 ring-black/60 ring-offset-1 z-10" 
                    : "hover:scale-105 opacity-90 hover:opacity-100"
                )}
                style={{ backgroundColor: hex, borderColor: 'rgba(0,0,0,0.12)' }}
                title={hex}
              >
                {isSelected && <Check className="w-3.5 h-3.5" style={{ color: getContrastTextColor(hex) }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Previously / Currently Used Colors in Workspace */}
      {uniqueUsedColors.length > 0 && (
        <div>
          <div className="text-[10px] text-gray-500 mb-1">رنگ‌های استفاده‌شده در سیستم:</div>
          <div className="flex flex-wrap gap-1.5">
            {uniqueUsedColors.map((hex, idx) => {
              const isSelected = currentHex.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => onChange(hex)}
                  className={cn(
                    "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                    isSelected ? "scale-115 ring-2 ring-black/50 ring-offset-1 z-10" : "hover:scale-110 opacity-85 hover:opacity-100"
                  )}
                  style={{ backgroundColor: hex, borderColor: 'rgba(0,0,0,0.15)' }}
                  title={hex}
                >
                  {isSelected && <Check className="w-3 h-3" style={{ color: getContrastTextColor(hex) }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Native OS Color Picker + Hex Input */}
      <div className="flex items-center gap-2 pt-1 border-t border-gray-100">
        <div className="relative inline-block">
          <div
            className="flex items-center gap-1.5 text-[11px] font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 px-2.5 py-1.5 rounded cursor-pointer transition-colors shadow-2xs select-none"
            title="باز کردن قطره‌چکان و پالت پیشرفته سیستم"
          >
            <Pipette className="w-3.5 h-3.5 text-gray-600" />
            <span>پالت پیشرفته...</span>
            <div 
              className="w-3.5 h-3.5 rounded border border-black/20" 
              style={{ backgroundColor: currentHex }} 
            />
          </div>
          {/* Overlay input type=color completely over the button so any click reliably opens color picker */}
          <input
            type="color"
            value={currentHex.startsWith('#') && currentHex.length === 7 ? currentHex : '#3B82F6'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            title="انتخاب رنگ سفارشی"
          />
        </div>

        <div className="flex-1 flex items-center bg-white border border-gray-300 rounded px-2 py-1 text-xs focus-within:border-black transition-colors shadow-2xs">
          <span className="text-gray-400 font-mono select-none pl-1">کد:</span>
          <input
            type="text"
            placeholder="#3B82F6"
            value={hexInput}
            onChange={handleHexInputChange}
            className="w-full bg-transparent font-mono outline-none text-xs text-gray-800 uppercase"
            maxLength={7}
            dir="ltr"
          />
        </div>
      </div>
    </div>
  );
}
