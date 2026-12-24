// Столбчатая или линейная диаграмма в SVG. Без состояния и без перевода: подписи приходят готовыми,
// поэтому компонент годится и странице задачи (сервер), и редактору своих данных (браузер).
export type ChartPoint = { label: string; short: string; text: string; value: number };

type ChartProps = {
  type: "bar" | "line";
  points: ChartPoint[];
  xName: string;
  yName: string;
  ariaLabel: string;
};

const MIN_WIDTH = 320;
const MIN_SLOT = 46;
const HEIGHT = 262;
const HEIGHT_NO_NAME = 238;
const TOP = 48;
const BOTTOM = 210;

// Круглый шаг оси: 1, 2 или 5 на степень десяти, около пяти делений.
function niceStep(max: number): number {
  const raw = max / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const lead = raw / power;
  return (lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 5 ? 5 : 10) * power;
}

const tickText = (value: number) => String(Number(value.toFixed(6))).replace(".", ",");

// Показывает только сами значения: ни разниц, ни тренда, ни вывода здесь быть не должно.
// Ось всегда начинается с нуля: иначе малая разница выглядит большой.
export default function Chart({ type, points, xName, yName, ariaLabel }: ChartProps) {
  const max = Math.max(...points.map((point) => point.value));
  const step = max > 0 ? niceStep(max) : 1;
  const axisMax = Math.max(step, Math.ceil(Number((max / step).toFixed(6))) * step);
  const ticks = Array.from({ length: Math.round(axisMax / step) + 1 }, (_, i) => i * step);
  const left = 14 + Math.max(...ticks.map((tick) => tickText(tick).length)) * 9;
  const width = Math.max(MIN_WIDTH, left + points.length * MIN_SLOT);
  const height = xName ? HEIGHT : HEIGHT_NO_NAME;
  const y = (value: number) => BOTTOM - (value / axisMax) * (BOTTOM - TOP);
  const slot = (width - left) / points.length;
  const center = (index: number) => left + slot * (index + 0.5);
  const barWidth = Math.min(slot - 10, 72);

  return (
    <svg role="img" viewBox={`0 0 ${width} ${height}`} aria-label={ariaLabel} style={{ minWidth: width, maxWidth: Math.max(440, width) }}>
      <text x={0} y={16}>
        {yName}
      </text>
      {ticks.map((tick) => (
        <g key={tick}>
          <line className={tick === 0 ? "chart-baseline" : "chart-grid"} x1={left} x2={width} y1={y(tick)} y2={y(tick)} />
          <text x={left - 6} y={y(tick) + 5} textAnchor="end">
            {tickText(tick)}
          </text>
        </g>
      ))}
      {type === "line" && (
        <polyline className="chart-line" points={points.map((point, index) => `${center(index)},${y(point.value)}`).join(" ")} />
      )}
      {points.map((point, index) => (
        <g key={index}>
          {type === "bar" ? (
            <rect
              className="chart-bar"
              x={center(index) - barWidth / 2}
              y={y(point.value)}
              width={barWidth}
              height={BOTTOM - y(point.value)}
              rx={3}
            />
          ) : (
            <circle className="chart-dot" cx={center(index)} cy={y(point.value)} r={4.5} />
          )}
          <text className="chart-value" x={center(index)} y={y(point.value) - 8} textAnchor="middle">
            {point.text}
          </text>
          <text x={center(index)} y={BOTTOM + 20} textAnchor="middle">
            {point.short}
          </text>
        </g>
      ))}
      {xName && (
        <text x={(left + width) / 2} y={HEIGHT - 6} textAnchor="middle">
          {xName}
        </text>
      )}
    </svg>
  );
}
