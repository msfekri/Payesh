import { TimeSegment, Category, WorkDomain, DomainWrapper, SegmentTargetType } from '../store';
import { toPersianDigits } from './utils';
import { getContrastTextColor } from './colors';

export interface ResolvedSegmentVisuals {
  title: string;
  subtitle: string;
  color: string;
  textColor: string;
  badgeLabel: string;
  badgeType: SegmentTargetType;
}

export function formatSegmentTime(hour: number, minute: number = 0): string {
  const hStr = Math.floor(hour).toString().padStart(2, '0');
  const mStr = Math.round(minute || 0).toString().padStart(2, '0');
  return toPersianDigits(`${hStr}:${mStr}`);
}

export function formatSegmentRange(seg: { startHour: number; startMinute?: number; endHour: number; endMinute?: number }): string {
  const start = formatSegmentTime(seg.startHour, seg.startMinute);
  const end = formatSegmentTime(seg.endHour, seg.endMinute);
  return `${start} تا ${end}`;
}

export function getSegmentDurationMinutes(seg: { startHour: number; startMinute?: number; endHour: number; endMinute?: number }): number {
  const startMins = seg.startHour * 60 + (seg.startMinute || 0);
  const endMins = seg.endHour * 60 + (seg.endMinute || 0);
  return Math.max(0, endMins - startMins);
}

export function formatDurationHours(mins: number): string {
  const h = Math.round((mins / 60) * 10) / 10;
  return `${toPersianDigits(h)} ساعت`;
}

export function resolveSegmentVisuals(
  seg: TimeSegment,
  categories: Category[],
  workDomains: WorkDomain[],
  domainWrappers: DomainWrapper[]
): ResolvedSegmentVisuals {
  let defaultColor = '#6366F1'; // Indigo
  let autoTitle = 'سگمنت بدون عنوان';
  let badgeLabel = 'سفارشی';

  if (seg.targetType === 'category') {
    const cat = categories.find(c => c.id === seg.targetId);
    if (cat) {
      defaultColor = cat.color || '#3B82F6';
      autoTitle = cat.name;
      badgeLabel = 'دسته‌بندی';
    } else {
      autoTitle = 'دسته‌بندی نامشخص';
      badgeLabel = 'دسته‌بندی';
    }
  } else if (seg.targetType === 'domain') {
    const dom = workDomains.find(d => d.id === seg.targetId);
    if (dom) {
      defaultColor = dom.color || '#10B981';
      autoTitle = dom.name;
      badgeLabel = 'حوزه کاری';
    } else {
      autoTitle = 'حوزه کاری نامشخص';
      badgeLabel = 'حوزه کاری';
    }
  } else if (seg.targetType === 'wrapper') {
    const wrap = domainWrappers.find(w => w.id === seg.targetId);
    if (wrap) {
      defaultColor = wrap.color || '#8B5CF6';
      autoTitle = wrap.name;
      badgeLabel = 'رپر کلان';
    } else {
      autoTitle = 'رپر نامشخص';
      badgeLabel = 'رپر';
    }
  } else {
    autoTitle = seg.title || 'سگمنت دلخواه';
    badgeLabel = 'سفارشی';
  }

  const finalColor = seg.customColor || defaultColor;
  const textColor = getContrastTextColor(finalColor);
  const finalTitle = seg.title && seg.title.trim() ? seg.title.trim() : autoTitle;
  const subtitle = (seg.title && seg.title.trim() && autoTitle !== finalTitle) ? autoTitle : badgeLabel;

  return {
    title: finalTitle,
    subtitle,
    color: finalColor,
    textColor,
    badgeLabel,
    badgeType: seg.targetType
  };
}

/**
 * Calculates multi-lane layout coordinates for overlapping segments.
 * Segments that overlap in time will be placed in parallel lanes (0..totalLanes-1)
 * so they render side-by-side without covering each other completely.
 */
export interface SegmentLayoutItem {
  segment: TimeSegment;
  startMinutes: number;
  endMinutes: number;
  lane: number;
  totalLanes: number;
}

export function computeSegmentLanes(segments: TimeSegment[]): SegmentLayoutItem[] {
  if (!segments || segments.length === 0) return [];

  // Sort by startMinutes ascending, then by duration descending
  const items = segments.map(seg => {
    const startMinutes = (seg.startHour ?? 0) * 60 + (seg.startMinute || 0);
    const endMinutes = Math.max(startMinutes + 15, (seg.endHour ?? 1) * 60 + (seg.endMinute || 0));
    return {
      segment: seg,
      startMinutes,
      endMinutes,
      lane: 0,
      totalLanes: 1
    };
  }).sort((a, b) => a.startMinutes - b.startMinutes || (b.endMinutes - b.startMinutes) - (a.endMinutes - a.startMinutes));

  // Find overlapping clusters
  const clusters: typeof items[] = [];
  let currentCluster: typeof items = [];
  let clusterEnd = -1;

  for (const item of items) {
    if (currentCluster.length === 0) {
      currentCluster.push(item);
      clusterEnd = item.endMinutes;
    } else {
      if (item.startMinutes < clusterEnd) {
        currentCluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.endMinutes);
      } else {
        clusters.push(currentCluster);
        currentCluster = [item];
        clusterEnd = item.endMinutes;
      }
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  // Assign lanes within each cluster
  const result: SegmentLayoutItem[] = [];

  for (const cluster of clusters) {
    const lanes: { endMinutes: number }[] = [];

    for (const item of cluster) {
      // Find the first lane where item does not overlap
      let assignedLane = -1;
      for (let i = 0; i < lanes.length; i++) {
        if (item.startMinutes >= lanes[i].endMinutes) {
          assignedLane = i;
          lanes[i].endMinutes = item.endMinutes;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = lanes.length;
        lanes.push({ endMinutes: item.endMinutes });
      }
      item.lane = assignedLane;
    }

    const totalLanes = Math.max(1, lanes.length);
    for (const item of cluster) {
      item.totalLanes = totalLanes;
      result.push(item);
    }
  }

  return result;
}

/**
 * Checks if a time segment overlaps with a specific hour [hour:00, (hour+1):00)
 */
export function isSegmentInHour(
  seg: { startHour: number; startMinute?: number; endHour: number; endMinute?: number },
  hour: number
): boolean {
  const segStart = (seg.startHour ?? 0) * 60 + (seg.startMinute || 0);
  const segEnd = Math.max(segStart + 1, (seg.endHour ?? 1) * 60 + (seg.endMinute || 0));
  const hourStart = hour * 60;
  const hourEnd = (hour + 1) * 60;
  return segStart < hourEnd && segEnd > hourStart;
}

export interface SegmentHourOverlap {
  overlapStart: number;
  overlapEnd: number;
  overlapMinutes: number;
  topPct: number;
  heightPct: number;
  isStartOfSegment: boolean;
  isEndOfSegment: boolean;
}

/**
 * Calculates the exact vertical offset (topPct) and height (heightPct)
 * for a segment within an hour box [hour:00, (hour+1):00).
 * Handles 15m, 30m, 45m sub-hour intervals proportionally.
 */
export function getSegmentHourOverlap(
  seg: { startHour: number; startMinute?: number; endHour: number; endMinute?: number },
  hour: number
): SegmentHourOverlap | null {
  const segStart = (seg.startHour ?? 0) * 60 + (seg.startMinute || 0);
  const segEnd = Math.max(segStart + 1, (seg.endHour ?? 1) * 60 + (seg.endMinute || 0));
  const hourStart = hour * 60;
  const hourEnd = (hour + 1) * 60;

  const overlapStart = Math.max(hourStart, segStart);
  const overlapEnd = Math.min(hourEnd, segEnd);

  if (overlapStart >= overlapEnd) return null;

  const overlapMinutes = overlapEnd - overlapStart;
  const topPct = Math.max(0, Math.min(100, ((overlapStart - hourStart) / 60) * 100));
  const heightPct = Math.max(0, Math.min(100, (overlapMinutes / 60) * 100));

  const isStartOfSegment = segStart >= hourStart && segStart < hourEnd;
  const isEndOfSegment = segEnd > hourStart && segEnd <= hourEnd;

  return {
    overlapStart,
    overlapEnd,
    overlapMinutes,
    topPct,
    heightPct,
    isStartOfSegment,
    isEndOfSegment
  };
}

/**
 * Checks whether a segment applies to a specific date or recurring day of the week.
 */
export function isSegmentMatchingDateOrDay(
  seg: TimeSegment,
  targetDate?: string,
  dayOfWeekIndex?: number
): boolean {
  if (targetDate && seg.date === targetDate) return true;
  if (!seg.date && seg.dayOfWeek !== undefined && dayOfWeekIndex !== undefined && seg.dayOfWeek === dayOfWeekIndex) {
    return true;
  }
  return false;
}

export interface HourSegmentRenderItem {
  segment: TimeSegment;
  overlap: SegmentHourOverlap;
  lane: number;
  totalLanes: number;
  leftPct: number;
  widthPct: number;
}

/**
 * Calculates layout for all segments active in a specific hour cell.
 * Sequential segments in the same hour (e.g. 14:00-14:30 and 14:30-15:00) share lane 0 (width 100%)
 * and stack top-to-bottom without overlapping or leaving incorrect gaps.
 * Parallel/simultaneous segments receive side-by-side lanes.
 */
export function getHourSegmentsLayout(
  segmentsInHour: TimeSegment[],
  hour: number
): HourSegmentRenderItem[] {
  if (!segmentsInHour || segmentsInHour.length === 0) return [];

  const items = segmentsInHour
    .map(seg => {
      const overlap = getSegmentHourOverlap(seg, hour);
      return overlap ? { seg, overlap } : null;
    })
    .filter((item): item is { seg: TimeSegment; overlap: SegmentHourOverlap } => item !== null);

  if (items.length === 0) return [];

  // Sort by overlapStart ascending, then overlapEnd descending
  items.sort((a, b) => 
    a.overlap.overlapStart - b.overlap.overlapStart || 
    b.overlap.overlapEnd - a.overlap.overlapEnd
  );

  const lanes: { end: number }[] = [];
  const assigned = items.map(item => {
    let assignedLane = -1;
    for (let i = 0; i < lanes.length; i++) {
      if (item.overlap.overlapStart >= lanes[i].end) {
        assignedLane = i;
        lanes[i].end = item.overlap.overlapEnd;
        break;
      }
    }
    if (assignedLane === -1) {
      assignedLane = lanes.length;
      lanes.push({ end: item.overlap.overlapEnd });
    }
    return { ...item, lane: assignedLane };
  });

  const totalLanes = Math.max(1, lanes.length);
  return assigned.map(item => ({
    segment: item.seg,
    overlap: item.overlap,
    lane: item.lane,
    totalLanes,
    leftPct: (item.lane / totalLanes) * 100,
    widthPct: (1 / totalLanes) * 100
  }));
}

