import { useMemo } from 'react';
import { addDays, differenceInCalendarDays, endOfDay, format, parseISO, startOfDay } from 'date-fns';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CATEGORY_META, classify } from '../lib/classify';
import type { Reading } from '../lib/db';

const SYS_COLOR = '#dc2626';
const DIA_COLOR = '#2563eb';

interface Point {
  t: number;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  period: 'morning' | 'evening';
  datetime: string;
}

interface Props {
  readings: Reading[];
  start: Date;
  end: Date;
  showMorning?: boolean;
  showEvening?: boolean;
  height?: number;
  /** 列印時要關閉動畫，否則圖表可能空白 */
  animate?: boolean;
}

interface DotProps {
  cx?: number;
  cy?: number;
  payload?: Point;
}

function makeDot(color: string) {
  return function PeriodDot({ cx, cy, payload }: DotProps) {
    if (cx === undefined || cy === undefined || !payload) return <g />;
    return payload.period === 'morning' ? (
      <circle cx={cx} cy={cy} r={5} fill={color} stroke="#fff" strokeWidth={1.5} />
    ) : (
      <rect x={cx - 5} y={cy - 5} width={10} height={10} rx={2} fill={color} stroke="#fff" strokeWidth={1.5} />
    );
  };
}

const SysDot = makeDot(SYS_COLOR);
const DiaDot = makeDot(DIA_COLOR);

interface TooltipProps {
  active?: boolean;
  payload?: { payload: Point }[];
}

function ChartTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  const meta = CATEGORY_META[classify(p.systolic, p.diastolic)];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-base shadow-lg">
      <p className="text-sm text-slate-600">
        {format(parseISO(p.datetime), 'M月d日 HH:mm')}・{p.period === 'morning' ? '早上' : '夜晚'}
      </p>
      <p className="text-2xl font-extrabold tabular-nums text-slate-900">
        {p.systolic}/{p.diastolic}
      </p>
      {p.pulse !== null && <p className="text-sm text-slate-600">脈搏 {p.pulse}</p>}
      <p className="mt-0.5 text-sm font-bold" style={{ color: meta.ink }}>
        {meta.label}
      </p>
    </div>
  );
}

export default function BPChart({
  readings,
  start,
  end,
  showMorning = true,
  showEvening = true,
  height = 300,
  animate = true,
}: Props) {
  const { data, domainStart, domainEnd, ticks, yMax } = useMemo(() => {
    const s = startOfDay(start);
    const e = endOfDay(end);
    const points: Point[] = readings
      .filter((r) => (r.period === 'morning' ? showMorning : showEvening))
      .map((r) => ({
        t: parseISO(r.datetime).getTime(),
        systolic: r.systolic,
        diastolic: r.diastolic,
        pulse: r.pulse,
        period: r.period,
        datetime: r.datetime,
      }))
      .filter((p) => p.t >= s.getTime() && p.t <= e.getTime())
      .sort((a, b) => a.t - b.t);

    const days = differenceInCalendarDays(e, s) + 1;
    const step = days <= 8 ? 1 : days <= 31 ? 5 : 15;
    const tickList: number[] = [];
    for (let i = 0; i < days; i += step) tickList.push(addDays(s, i).getTime());

    const maxSys = points.reduce((m, p) => Math.max(m, p.systolic), 0);
    return {
      data: points,
      domainStart: s.getTime(),
      domainEnd: e.getTime(),
      ticks: tickList,
      yMax: Math.max(180, Math.ceil((maxSys + 10) / 20) * 20),
    };
  }, [readings, start, end, showMorning, showEvening]);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl border-2 border-dashed border-teal-200 bg-white px-4 text-center text-lg font-semibold text-slate-600"
        style={{ height }}
      >
        呢段時間未有記錄
      </div>
    );
  }

  return (
    <div>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 30, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={[domainStart, domainEnd]}
              ticks={ticks}
              tickFormatter={(v: number) => format(new Date(v), 'M/d')}
              tick={{ fontSize: 13, fill: '#334155' }}
              allowDataOverflow
            />
            <YAxis
              domain={[40, yMax]}
              tick={{ fontSize: 13, fill: '#334155' }}
              width={36}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTooltip />} />
            <ReferenceLine
              y={140}
              stroke={SYS_COLOR}
              strokeDasharray="6 4"
              label={{ value: '140', position: 'right', fill: SYS_COLOR, fontSize: 12 }}
            />
            <ReferenceLine
              y={90}
              stroke={DIA_COLOR}
              strokeDasharray="6 4"
              label={{ value: '90', position: 'right', fill: DIA_COLOR, fontSize: 12 }}
            />
            <Line
              type="monotone"
              dataKey="systolic"
              name="收縮壓"
              stroke={SYS_COLOR}
              strokeWidth={2.5}
              dot={SysDot}
              activeDot={{ r: 7 }}
              isAnimationActive={animate}
            />
            <Line
              type="monotone"
              dataKey="diastolic"
              name="舒張壓"
              stroke={DIA_COLOR}
              strokeWidth={2.5}
              dot={DiaDot}
              activeDot={{ r: 7 }}
              isAnimationActive={animate}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-slate-700">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-5 rounded" style={{ background: SYS_COLOR }} /> 收縮壓（上壓）
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-5 rounded" style={{ background: DIA_COLOR }} /> 舒張壓（下壓）
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-slate-600" /> 早上
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-slate-600" /> 夜晚
        </li>
        <li>虛線：140／90 參考線</li>
      </ul>
    </div>
  );
}
