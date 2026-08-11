export function formatIDR(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
}

/**
 * Capitalizes the first letter of each word consistently for dropdowns and display labels
 */
export function toTitleCase(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/(?:^|\s|\/|-|\(|\)|&)\S/g, (match) => match.toUpperCase())
    .replace(/\bRab\b/g, 'RAB')
    .replace(/\bLt\b/gi, 'Lt.')
    .replace(/\bM2\b/gi, 'M2')
    .replace(/\bM3\b/gi, 'M3')
    .replace(/\bKamar Mandi Lantai Lantai\b/gi, 'Kamar Mandi Lantai')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDateIndo(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  } catch {
    return dateStr;
  }
}

export function formatShortDateIndo(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(date);
  } catch {
    return dateStr;
  }
}

/**
 * Calculates RAB Item Weight (%) relative to total project budget with 4 decimal places precision
 */
export function calculateItemBobot(itemTotalPrice: number, totalProjectBudget: number): number {
  if (!totalProjectBudget || totalProjectBudget <= 0) return 0;
  return Number(((itemTotalPrice / totalProjectBudget) * 100).toFixed(4));
}

/**
 * Calculates Realized Weight (%) for an item based on its progress percentage
 */
export function calculateItemBobotRealisasi(itemTotalPrice: number, totalProjectBudget: number, progressPercentage: number): number {
  if (!totalProjectBudget || totalProjectBudget <= 0) return 0;
  const bobot = (itemTotalPrice / totalProjectBudget) * 100;
  return Number((bobot * (progressPercentage / 100)).toFixed(4));
}

/**
 * Calculates Remaining Weight (%) for an item
 */
export function calculateItemSisaBobot(itemTotalPrice: number, totalProjectBudget: number, progressPercentage: number): number {
  const bobotTotal = calculateItemBobot(itemTotalPrice, totalProjectBudget);
  const bobotTerlaksana = calculateItemBobotRealisasi(itemTotalPrice, totalProjectBudget, progressPercentage);
  return Number(Math.max(0, bobotTotal - bobotTerlaksana).toFixed(4));
}

/**
 * Calculates total weighted physical progress (%) for a set of RAB items
 */
export function calculateWeightedProgress(items: any[], customTotalBudget?: number): number {
  if (!items || items.length === 0) return 0;
  const getItemPrice = (i: any) => i.totalPrice || i.totalHargaJasa || ((i.totalVolume || i.volume || 1) * (i.hargaSatuan || i.unitPrice || 0)) || 0;
  const totalB = customTotalBudget && customTotalBudget > 0 
    ? customTotalBudget 
    : items.reduce((acc, i) => acc + getItemPrice(i), 0);
  
  if (totalB <= 0) return 0;
  
  const totalWeighted = items.reduce((acc, i) => {
    const itemPrice = getItemPrice(i);
    const itemBobot = (itemPrice / totalB) * 100;
    return acc + (itemBobot * ((i.progressPercentage || 0) / 100));
  }, 0);

  return Number(totalWeighted.toFixed(4));
}

/**
 * Aggregates daily progress weights across all RAB items and daily reports by date
 */
export interface DailyTrendPoint {
  date: string;
  weight: number;
  itemCount: number;
}

export function calculateDailyTrendData(
  rabItems: any[],
  dailyReports: any[] = [],
  totalProjectBudget: number = 0
): DailyTrendPoint[] {
  const dateMap = new Map<string, number>();
  const dateItemCountMap = new Map<string, Set<string>>();

  const totalB = totalProjectBudget > 0
    ? totalProjectBudget
    : rabItems.reduce((acc, i) => acc + (i.totalPrice || i.totalHargaJasa || 0), 0);

  // 1. Process dailyLogs or dailyMap on RAB items
  rabItems.forEach(item => {
    const totItemPrice = item.totalPrice || item.totalHargaJasa || 0;
    const itemBobotPct = totalB > 0 ? (totItemPrice / totalB) * 100 : 0;
    const totVol = item.totalVolume || item.volume || 1;

    let logs: any[] = [];
    if (item.dailyLogs && Array.isArray(item.dailyLogs) && item.dailyLogs.length > 0) {
      logs = item.dailyLogs;
    } else if (item.dailyMap && typeof item.dailyMap === 'object' && Object.keys(item.dailyMap).length > 0) {
      logs = Object.entries(item.dailyMap).map(([date, data]: [string, any]) => ({
        date,
        qtyHarian: data.qtyDone || 0,
        bobotHarian: data.bobotDone !== undefined ? (data.bobotDone > 1 ? data.bobotDone : data.bobotDone * 100) : 0
      }));
    }

    logs.forEach((log: any) => {
      if (!log.date) return;
      const qty = log.qtyHarian || 0;
      const logWeight = log.bobotHarian !== undefined && log.bobotHarian > 0
        ? log.bobotHarian
        : (totVol > 0 ? (qty / totVol) * itemBobotPct : 0);

      const current = dateMap.get(log.date) || 0;
      dateMap.set(log.date, current + logWeight);

      if (!dateItemCountMap.has(log.date)) dateItemCountMap.set(log.date, new Set());
      dateItemCountMap.get(log.date)!.add(item.id);
    });
  });

  // 2. Process DailyReports progressItems if date not fully covered in dailyLogs
  dailyReports.forEach(rep => {
    if (!rep.date || !rep.progressItems) return;
    rep.progressItems.forEach((pi: any) => {
      const rabObj = rabItems.find(r => r.id === pi.rabItemId);
      if (!rabObj) return;

      // Check if this item + date was already logged in item.dailyLogs
      const alreadyInLogs = rabObj.dailyLogs?.some((l: any) => l.date === rep.date);
      if (alreadyInLogs) return;

      const totItemPrice = rabObj.totalPrice || rabObj.totalHargaJasa || 0;
      const itemBobotPct = totalB > 0 ? (totItemPrice / totalB) * 100 : 0;
      const totVol = rabObj.totalVolume || rabObj.volume || 1;

      let addedWeight = 0;
      if (pi.volQtyAdded !== undefined && pi.volQtyAdded > 0) {
        addedWeight = (pi.volQtyAdded / totVol) * itemBobotPct;
      } else if (pi.progressAdded !== undefined && pi.progressAdded > 0) {
        addedWeight = (pi.progressAdded / 100) * itemBobotPct;
      }

      const current = dateMap.get(rep.date) || 0;
      dateMap.set(rep.date, current + addedWeight);

      if (!dateItemCountMap.has(rep.date)) dateItemCountMap.set(rep.date, new Set());
      dateItemCountMap.get(rep.date)!.add(rabObj.id);
    });
  });

  // Sort chronologically
  const sortedDates = Array.from(dateMap.keys()).sort();

  return sortedDates.map(d => ({
    date: d,
    weight: Number((dateMap.get(d) || 0).toFixed(4)),
    itemCount: dateItemCountMap.get(d)?.size || 0
  }));
}


