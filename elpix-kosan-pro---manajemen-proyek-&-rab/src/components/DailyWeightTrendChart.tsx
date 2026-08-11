import React from 'react';
import { TrendingUp, Calendar, Info } from 'lucide-react';
import { DailyTrendPoint, formatShortDateIndo } from '../utils/format';

interface DailyWeightTrendChartProps {
  trendData: DailyTrendPoint[];
  totalBobotRealisasi: number;
}

export const DailyWeightTrendChart: React.FC<DailyWeightTrendChartProps> = ({
  trendData,
  totalBobotRealisasi
}) => {
  if (!trendData || trendData.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] font-extrabold tracking-widest text-emerald-600 dark:text-emerald-400 uppercase block">
              BOBOT PROGRES HARIAN
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Perkembangan pekerjaan berdasarkan tanggal
            </h3>
          </div>
          <span className="text-xs font-mono font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
            {totalBobotRealisasi.toFixed(2)}% tercatat
          </span>
        </div>
        <div className="text-center py-12 text-slate-400 text-xs font-medium border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-xl">
          Belum ada catatan progres harian bertanggal. Catat Qty Harian pada item RAB untuk melihat grafik perkembangan.
        </div>
      </div>
    );
  }

  const W = 760;
  const H = 245;
  const L = 55;
  const R = 30;
  const T = 35;
  const B = 45;
  const IW = W - L - R;
  const IH = H - T - B;

  const maxVal = Math.max(...trendData.map(d => d.weight), 0.1);
  const topVal = Math.ceil(maxVal * 1.25 * 100) / 100;
  
  const getX = (index: number) => {
    if (trendData.length === 1) return L + IW / 2;
    return L + (index * IW) / (trendData.length - 1);
  };

  const getY = (val: number) => {
    if (topVal <= 0) return T + IH;
    return T + IH - (val / topVal) * IH;
  };

  const points = trendData.map((d, i) => `${getX(i)},${getY(d.weight)}`).join(' ');
  const areaPoints = `${L},${T + IH} ${points} ${W - R},${T + IH}`;

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }).map((_, i) => (topVal * i) / ticks);

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[10px] font-extrabold tracking-widest text-emerald-600 dark:text-emerald-400 uppercase block">
            BOBOT PROGRES HARIAN
          </span>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-500" />
            Perkembangan Pekerjaan Berdasarkan Tanggal
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-extrabold bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-3.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 shadow-sm">
            Total Progres: {totalBobotRealisasi.toFixed(4)}%
          </span>
        </div>
      </div>

      {/* SVG Trend Chart */}
      <div className="w-full overflow-x-auto pt-2 pb-1">
        <svg
          className="w-full min-w-[680px] h-auto select-none"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Grafik bobot progres harian"
        >
          <defs>
            <linearGradient id="dailyTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f695a" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#0f695a" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Y Grid lines and Y labels */}
          {yTicks.map((val, idx) => {
            const yPos = getY(val);
            return (
              <g key={idx}>
                <line
                  x1={L}
                  y1={yPos}
                  x2={W - R}
                  y2={yPos}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? undefined : "3 3"}
                />
                <text
                  x={L - 8}
                  y={yPos + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] font-bold"
                >
                  {val.toFixed(2)}%
                </text>
              </g>
            );
          })}

          {/* Area under line */}
          <polygon points={areaPoints} fill="url(#dailyTrendFill)" />

          {/* Trend Polyline */}
          <polyline
            points={points}
            fill="none"
            stroke="#0f695a"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Dots and Text Labels */}
          {trendData.map((d, i) => {
            const xx = getX(i);
            const yy = getY(d.weight);
            const formattedDate = formatShortDateIndo(d.date);

            return (
              <g key={d.date} className="group cursor-pointer">
                {/* Dot outer halo */}
                <circle
                  cx={xx}
                  cy={yy}
                  r="7"
                  fill="#0f695a"
                  fillOpacity="0.15"
                />
                {/* Dot */}
                <circle
                  cx={xx}
                  cy={yy}
                  r="4.5"
                  fill="#ffffff"
                  stroke="#0f695a"
                  strokeWidth="3"
                />
                {/* Value Text Above Dot */}
                <text
                  x={xx}
                  y={yy - 10}
                  textAnchor="middle"
                  className="fill-emerald-700 dark:fill-emerald-300 font-mono font-extrabold text-[10px]"
                >
                  +{d.weight.toFixed(3)}%
                </text>

                {/* X-axis Date Label */}
                <text
                  x={xx}
                  y={H - 12}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 font-bold text-[10px]"
                >
                  {formattedDate}
                </text>
              </g>
            );
          })}

          {/* Y Axis Title */}
          <text
            x="10"
            y="18"
            className="fill-slate-400 font-bold text-[10px] tracking-wider uppercase"
          >
            Bobot Harian (%)
          </text>
        </svg>
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
        <span className="flex items-center gap-1">
          <Info className="w-3.5 h-3.5 text-emerald-500" />
          Bobot harian dihitung otomatis dari Qty terlaksana dikali harga satuan dibanding total anggaran proyek.
        </span>
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {trendData.length} hari tercatat
        </span>
      </div>
    </div>
  );
};
