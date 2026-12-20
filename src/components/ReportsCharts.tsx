import React, { useMemo, useState } from 'react';
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip as RechartsTooltip, 
  Legend, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  BarChart, 
  Bar 
} from 'recharts';
import { formatJalaali, toPersianDigits } from '../lib/utils';
import { getAdjustedDayMins } from '../lib/effectiveTime';
import { YearWeekOption } from '../lib/annualWeeks';
import { resolveColorHex } from '../lib/colors';
import { WorkDomain, DomainWrapper, DEFAULT_WORK_DOMAINS, DEFAULT_DOMAIN_WRAPPERS } from '../store';
import { getSlotDisplayPlannedMinutes } from '../pages/PlannerPage';

interface ReportsChartsProps {
  targetDates: string[];
  dayPlans: Record<string, any>;
  tasks: any[];
  categories: any[];
  isEffectiveTimeMode: boolean;
  activeWeeks?: YearWeekOption[];
  workDomains?: WorkDomain[];
  domainWrappers?: DomainWrapper[];
  dataSource?: 'executed' | 'planned';
}

export function ReportsCharts({ 
  targetDates, 
  dayPlans, 
  tasks, 
  categories, 
  isEffectiveTimeMode,
  activeWeeks = [],
  workDomains = DEFAULT_WORK_DOMAINS,
  domainWrappers = DEFAULT_DOMAIN_WRAPPERS,
  dataSource = 'executed'
}: ReportsChartsProps) {
  const [activeTab, setActiveTab] = useState<'daily' | 'weeklyComparison'>('daily');
  const [pieGrouping, setPieGrouping] = useState<'wrappers' | 'domains' | 'categories'>('wrappers');

  // Compute total minutes per date & categories
  const { pieData, lineData, weekComparisonData } = useMemo(() => {
    const catMins: Record<string, number> = {};
    const trendData: any[] = [];
    const dateToMins: Record<string, number> = {};

    targetDates.forEach((dateStr: string) => {
      const plan = dayPlans[dateStr];
      let dailyTotal = 0;

      if (plan) {
        const { slotAdjustments } = getAdjustedDayMins(plan, tasks, categories);
        plan.sections.forEach((sec: any) => {
          sec.slots.forEach((slot: any) => {
            if (dataSource === 'planned') {
              if (slot.plannedTaskId) {
                const hourSlots = sec.slots.filter((s: any) => s.hour === slot.hour);
                const mins = slot.plannedMinutes || getSlotDisplayPlannedMinutes(hourSlots, slot);
                if (mins > 0) {
                  dailyTotal += mins;
                  const task = tasks.find((t: any) => t.id === slot.plannedTaskId);
                  if (task && task.categoryId) {
                    catMins[task.categoryId] = (catMins[task.categoryId] || 0) + mins;
                  } else {
                    catMins['uncat'] = (catMins['uncat'] || 0) + mins;
                  }
                }
              }
            } else {
              const isDone = slot.isCompleted || !!slot.executedTaskId;
              let mins = slot.timeSpentMinutes || (slot.executedTaskId ? 15 : 0);
              
              if (isDone && mins > 0) {
                if (isEffectiveTimeMode && slot.executedTaskId) {
                  mins = slotAdjustments[slot.id] !== undefined ? slotAdjustments[slot.id] : mins;
                }
                dailyTotal += mins;
                
                if (slot.executedTaskId) {
                  const task = tasks.find((t: any) => t.id === slot.executedTaskId);
                  if (task && task.categoryId) {
                    catMins[task.categoryId] = (catMins[task.categoryId] || 0) + mins;
                  } else {
                    catMins['uncat'] = (catMins['uncat'] || 0) + mins;
                  }
                }
              }
            }
          });
        });
      }

      dateToMins[dateStr] = dailyTotal;

      // Add to line chart data
      trendData.push({
        date: dateStr,
        name: new Intl.DateTimeFormat('fa-IR', { weekday: 'narrow' }).format(new Date(dateStr + 'T12:00:00')),
        fullDate: formatJalaali(dateStr),
        total: Math.round(dailyTotal / 60 * 10) / 10, // in hours
      });
    });

    let pieDataRaw: { name: string; value: number; fill: string }[] = [];

    if (pieGrouping === 'wrappers') {
      const assignedDomainIds = new Set<string>();

      domainWrappers.forEach(wrap => {
        const wrapDomIds = wrap.domainIds || [];
        wrapDomIds.forEach(id => assignedDomainIds.add(id));
        const wrapCats = categories.filter(c => wrapDomIds.includes(c.type));
        const totalMins = wrapCats.reduce((sum, c) => sum + (catMins[c.id] || 0), 0);
        if (totalMins > 0) {
          pieDataRaw.push({
            name: wrap.name,
            value: Math.round(totalMins / 60 * 10) / 10,
            fill: resolveColorHex(wrap.color)
          });
        }
      });

      // Independent domains not in wrappers
      const independentDomains = workDomains.filter(d => !assignedDomainIds.has(d.id));
      independentDomains.forEach(dom => {
        const domCats = categories.filter(c => c.type === dom.id);
        const totalMins = domCats.reduce((sum, c) => sum + (catMins[c.id] || 0), 0);
        if (totalMins > 0) {
          pieDataRaw.push({
            name: dom.name,
            value: Math.round(totalMins / 60 * 10) / 10,
            fill: resolveColorHex(dom.color)
          });
        }
      });
    } else if (pieGrouping === 'domains') {
      workDomains.forEach(dom => {
        const domCats = categories.filter(c => c.type === dom.id);
        const totalMins = domCats.reduce((sum, c) => sum + (catMins[c.id] || 0), 0);
        if (totalMins > 0) {
          pieDataRaw.push({
            name: dom.name,
            value: Math.round(totalMins / 60 * 10) / 10,
            fill: resolveColorHex(dom.color)
          });
        }
      });
    } else {
      // Categories
      pieDataRaw = categories.map((cat: any) => {
        const hex = resolveColorHex(cat.color);
        return {
          name: cat.name,
          value: Math.round((catMins[cat.id] || 0) / 60 * 10) / 10, // in hours
          fill: hex
        };
      }).filter((d: any) => d.value > 0);
    }

    if (catMins['uncat'] > 0) {
      pieDataRaw.push({
        name: 'بدون دسته‌بندی',
        value: Math.round(catMins['uncat'] / 60 * 10) / 10,
        fill: '#9CA3AF'
      });
    }

    // Sort pie data by value
    pieDataRaw.sort((a: any, b: any) => b.value - a.value);

    // Week comparison data
    const weekCompList: any[] = [];
    if (activeWeeks && activeWeeks.length > 0) {
      activeWeeks.forEach(w => {
        let totalWkMins = 0;
        // 7 days from w.startDate
        const start = new Date(w.startDate);
        for (let i = 0; i < 7; i++) {
          const d = new Date(start);
          d.setDate(d.getDate() + i);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          const dtStr = `${y}-${m}-${day}`;
          totalWkMins += (dateToMins[dtStr] || 0);
        }

        weekCompList.push({
          weekNumber: w.weekNumber,
          label: `هفته ${toPersianDigits(w.weekNumber)}`,
          title: w.title,
          dateLabel: w.dateLabel,
          hours: Math.round(totalWkMins / 60 * 10) / 10,
        });
      });
    }

    return { 
      pieData: pieDataRaw, 
      lineData: trendData,
      weekComparisonData: weekCompList
    };
  }, [targetDates, dayPlans, tasks, categories, isEffectiveTimeMode, activeWeeks, pieGrouping, workDomains, domainWrappers]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 shadow-md rounded text-[11px]" dir="rtl">
          <p className="font-bold mb-2">{payload[0].payload.fullDate || payload[0].payload.title || label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }}></div>
              <span className="text-gray-600">{entry.name}:</span>
              <span className="font-bold">{toPersianDigits(entry.value)}س</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const hasMultipleWeeks = activeWeeks && activeWeeks.length > 1;

  return (
    <div className="space-y-4 mt-2">
      {/* Chart views sub-tabs if multiple weeks are selected */}
      {hasMultipleWeeks && (
        <div className="flex bg-[#F0F0F0] rounded p-1 w-full max-w-xs mx-auto text-[10px] font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`flex-1 py-1.5 rounded transition-colors ${
              activeTab === 'daily' ? 'bg-white text-black shadow-xs' : 'text-gray-600 hover:text-black'
            }`}
          >
            روند روزانه
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('weeklyComparison')}
            className={`flex-1 py-1.5 rounded transition-colors ${
              activeTab === 'weeklyComparison' ? 'bg-white text-black shadow-xs' : 'text-gray-600 hover:text-black'
            }`}
          >
            مقایسه هفته‌ها ({toPersianDigits(activeWeeks.length)})
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pie Chart: Share by Wrapper / Domain / Category */}
        <div className="bg-white border border-[#E5E5E5] rounded p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 mb-3">
            <h3 className="text-[12px] font-bold text-gray-800">
              سهم زمان (ساعت)
            </h3>
            <div className="flex bg-[#F3F4F6] p-0.5 rounded text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setPieGrouping('wrappers')}
                className={`px-2 py-1 rounded transition-colors ${
                  pieGrouping === 'wrappers' ? 'bg-white text-black shadow-xs font-black' : 'text-gray-500 hover:text-black'
                }`}
              >
                رپرها
              </button>
              <button
                type="button"
                onClick={() => setPieGrouping('domains')}
                className={`px-2 py-1 rounded transition-colors ${
                  pieGrouping === 'domains' ? 'bg-white text-black shadow-xs font-black' : 'text-gray-500 hover:text-black'
                }`}
              >
                حوزه‌ها
              </button>
              <button
                type="button"
                onClick={() => setPieGrouping('categories')}
                className={`px-2 py-1 rounded transition-colors ${
                  pieGrouping === 'categories' ? 'bg-white text-black shadow-xs font-black' : 'text-gray-500 hover:text-black'
                }`}
              >
                پروژه‌ها
              </button>
            </div>
          </div>
          {pieData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                    style={{ fontSize: '10px' }}
                  >
                    {pieData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <RechartsTooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-[11px] text-gray-400">
              داده‌ای برای نمایش وجود ندارد
            </div>
          )}
        </div>

        {/* Second Chart: Either Daily Trend or Week Comparison */}
        <div className="bg-white border border-[#E5E5E5] rounded p-4">
          {activeTab === 'weeklyComparison' && hasMultipleWeeks ? (
            <>
              <h3 className="text-[12px] font-bold text-gray-800 mb-4 text-center">
                مقایسه کارکرد هفتگی (ساعت در هر هفته)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE" />
                    <XAxis 
                      dataKey="label" 
                      tick={{ fontSize: 10 }} 
                      tickMargin={10} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <YAxis 
                      tick={{ fontSize: 10 }} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <RechartsTooltip 
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          return (
                            <div className="bg-white p-3 border border-gray-200 shadow-md rounded text-[11px]" dir="rtl">
                              <p className="font-bold mb-1">{item.label}: {item.title}</p>
                              <p className="text-[10px] text-gray-400 mb-2">{item.dateLabel}</p>
                              <div className="flex items-center gap-2">
                                <span className="text-gray-600">مجموع کارکرد:</span>
                                <strong className="text-indigo-600 font-bold">{toPersianDigits(item.hours)}س</strong>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }} 
                    />
                    <Bar 
                      dataKey="hours" 
                      name="ساعت کارکرد" 
                      fill="#6366F1" 
                      radius={[4, 4, 0, 0]} 
                      barSize={weekComparisonData.length > 8 ? undefined : 28} 
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-[12px] font-bold text-gray-800 mb-4 text-center">
                روند کارکرد روزانه (ساعت)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  {targetDates.length > 1 ? (
                    <BarChart data={lineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEE" />
                      <XAxis 
                        dataKey={targetDates.length > 14 ? "date" : "name"} 
                        tick={{ fontSize: 10 }} 
                        tickMargin={10} 
                        axisLine={false} 
                        tickLine={false} 
                        minTickGap={20}
                      />
                      <YAxis 
                        tick={{ fontSize: 10 }} 
                        axisLine={false} 
                        tickLine={false} 
                      />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar 
                        dataKey="total" 
                        name="مجموع کارکرد" 
                        fill="#3B82F6" 
                        radius={[4, 4, 0, 0]} 
                        barSize={targetDates.length > 14 ? undefined : 20} 
                      />
                    </BarChart>
                  ) : (
                    <div className="flex items-center justify-center h-full text-[11px] text-gray-400">
                      نمودار روند روزانه برای بازه‌های بیشتر از یک روز نمایش داده می‌شود
                    </div>
                  )}
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
