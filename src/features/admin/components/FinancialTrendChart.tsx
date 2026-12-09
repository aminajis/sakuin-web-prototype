import { useMemo } from 'react';
import { Transaction } from '@/types';
import { formatRupiah } from '@/utils/format';

interface FinancialTrendChartProps {
  transactions: Transaction[];
}

export function FinancialTrendChart({
  transactions,
}: FinancialTrendChartProps) {
  const daysData = useMemo(() => {
    const result: {
      dateKey: string;
      label: string;
      topUp: number;
      belanja: number;
    }[] = [];

    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateKey = d.toLocaleDateString('en-CA');
      const label = d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      result.push({ dateKey, label, topUp: 0, belanja: 0 });
    }

    for (const tx of transactions) {
      if (!tx.created_at) continue;
      const key = new Date(tx.created_at).toLocaleDateString('en-CA');
      const bucket = result.find((r) => r.dateKey === key);
      if (!bucket) continue;

      const amount = Number(tx.total_amount ?? tx.amount ?? 0);
      if (tx.type === 'Top-Up') {
        bucket.topUp += amount;
      } else {
        bucket.belanja += amount;
      }
    }

    return result;
  }, [transactions]);

  const maxVal = useMemo(() => {
    const highest = daysData.reduce(
      (max, d) => Math.max(max, d.topUp, d.belanja),
      0
    );
    if (highest <= 0) return 100000;
    const step = 50000;
    return Math.ceil(highest / step) * step;
  }, [daysData]);

  // Koordinat SVG
  const width = 560;
  const height = 220;
  const padLeft = 72;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (idx / Math.max(1, daysData.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const buildSmoothPath = (values: number[]) => {
    if (values.length === 0) return '';
    const points = values.map((v, i) => ({ x: getX(i), y: getY(v) }));
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const topUpValues = daysData.map((d) => d.topUp);
  const belanjaValues = daysData.map((d) => d.belanja);

  const topUpPath = buildSmoothPath(topUpValues);
  const belanjaPath = buildSmoothPath(belanjaValues);
  const topUpArea = `${topUpPath} L ${getX(daysData.length - 1)} ${padTop + plotH} L ${getX(0)} ${padTop + plotH} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="font-bold text-slate-900 text-sm">
          Tren Keuangan 7 Hari Terakhir
        </h3>
        <div className="flex items-center space-x-4 text-xs font-semibold">
          <span className="flex items-center space-x-1.5 text-slate-600">
            <span className="w-3 h-1 rounded-full bg-[#F3A81D] inline-block" />
            <span>Top-Up</span>
          </span>
          <span className="flex items-center space-x-1.5 text-slate-600">
            <span className="w-3 h-1 rounded-full bg-[#16325B] inline-block" />
            <span>Belanja Kantin</span>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-52 min-w-[380px]"
          role="img"
          aria-label="Grafik Tren Keuangan 7 Hari Terakhir"
        >
          {/* Grid horizontal */}
          {yTicks.map((ratio) => {
            const val = maxVal * ratio;
            const y = getY(val);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {formatRupiah(val)}
                </text>
              </g>
            );
          })}

          {/* Area Top-Up */}
          <path d={topUpArea} fill="#F3A81D" fillOpacity="0.12" />

          {/* Garis Belanja Kantin */}
          <path
            d={belanjaPath}
            fill="none"
            stroke="#16325B"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Garis Top-Up */}
          <path
            d={topUpPath}
            fill="none"
            stroke="#F3A81D"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Titik & Label X */}
          {daysData.map((d, idx) => {
            const x = getX(idx);
            return (
              <g key={d.dateKey}>
                <circle
                  cx={x}
                  cy={getY(d.topUp)}
                  r="3"
                  fill="#F3A81D"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy={getY(d.belanja)}
                  r="3"
                  fill="#16325B"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px]"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
