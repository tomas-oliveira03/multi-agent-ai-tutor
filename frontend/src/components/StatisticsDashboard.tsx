import { useEffect, useState } from "react";
import type { ProfileHistoryEntry } from "../types/profile";
import { Detail, Style, Tone } from "../types/profile";

const API_BASE_URL = "http://localhost:3001";

interface StatisticsDashboardProps {
  userId: string;
  buildHeaders: () => HeadersInit;
  onUnauthorized: () => void;
}

interface TrendChartProps {
  data: ProfileHistoryEntry[];
  dataKey: "globalLevel" | "confidence";
  title: string;
  subtitle: string;
  accentClassName: string;
  valueSuffix?: string;
}

type PreferenceKey = "preferedStyle" | "preferedDetail" | "preferedTone";

type PreferenceValue = ProfileHistoryEntry[PreferenceKey];

const STYLE_OPTIONS = [Style.DIRECT, Style.SOCRATIC] as const;
const DETAIL_OPTIONS = [Detail.SHORT, Detail.MEDIUM, Detail.LONG] as const;
const TONE_OPTIONS = [Tone.ENCOURAGING, Tone.NEUTRAL, Tone.FORMAL] as const;

const PREFERENCE_META = {
  preferedStyle: {
    title: "Estilo",
    options: STYLE_OPTIONS,
    labels: {
      [Style.DIRECT]: "Direto",
      [Style.SOCRATIC]: "Socrático",
    },
    optionClassNames: {
      [Style.DIRECT]: "bg-cyan-400/20 border-cyan-300/40 text-cyan-100",
      [Style.SOCRATIC]: "bg-violet-400/20 border-violet-300/40 text-violet-100",
    },
  },
  preferedDetail: {
    title: "Detalhe",
    options: DETAIL_OPTIONS,
    labels: {
      [Detail.SHORT]: "Curto",
      [Detail.MEDIUM]: "Médio",
      [Detail.LONG]: "Longo",
    },
    optionClassNames: {
      [Detail.SHORT]: "bg-blue-400/20 border-blue-300/40 text-blue-100",
      [Detail.MEDIUM]: "bg-amber-400/20 border-amber-300/40 text-amber-100",
      [Detail.LONG]: "bg-emerald-400/20 border-emerald-300/40 text-emerald-100",
    },
  },
  preferedTone: {
    title: "Tom",
    options: TONE_OPTIONS,
    labels: {
      [Tone.ENCOURAGING]: "Encorajador",
      [Tone.NEUTRAL]: "Neutro",
      [Tone.FORMAL]: "Formal",
    },
    optionClassNames: {
      [Tone.ENCOURAGING]: "bg-sky-400/20 border-sky-300/40 text-sky-100",
      [Tone.NEUTRAL]: "bg-slate-400/20 border-slate-300/40 text-slate-100",
      [Tone.FORMAL]: "bg-amber-400/20 border-amber-300/40 text-amber-100",
    },
  },
} satisfies Record<
  PreferenceKey,
  {
    title: string;
    options: readonly PreferenceValue[];
    labels: Record<string, string>;
    optionClassNames: Record<string, string>;
  }
>;

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toFiniteNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toTopicLevels(value: unknown): Record<string, number> {
  if (!isObjectRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => typeof key === "string" && key.trim().length > 0)
      .map(([key, entryValue]) => [key, toFiniteNumber(entryValue)])
  );
}

function toIsoDateString(value: unknown): string {
  if (typeof value !== "string") {
    return new Date(0).toISOString();
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? new Date(0).toISOString() : new Date(timestamp).toISOString();
}

function toText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function toStyle(value: unknown): ProfileHistoryEntry["preferedStyle"] {
  return value === Style.DIRECT || value === Style.SOCRATIC
    ? value
    : Style.DIRECT;
}

function toDetail(value: unknown): ProfileHistoryEntry["preferedDetail"] {
  return value === Detail.SHORT || value === Detail.MEDIUM || value === Detail.LONG
    ? value
    : Detail.SHORT;
}

function toTone(value: unknown): ProfileHistoryEntry["preferedTone"] {
  return value === Tone.ENCOURAGING || value === Tone.NEUTRAL || value === Tone.FORMAL
    ? value
    : Tone.ENCOURAGING;
}

function normalizeHistoryEntry(value: unknown): ProfileHistoryEntry | null {
  if (!isObjectRecord(value)) {
    return null;
  }

  const fallbackId = `profile-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    id: toText(value.id, fallbackId),
    userId: toText(value.userId, ""),
    globalLevel: toFiniteNumber(value.globalLevel),
    confidence: toFiniteNumber(value.confidence),
    topicLevels: toTopicLevels(value.topicLevels),
    strengths: toStringArray(value.strengths),
    difficulties: toStringArray(value.difficulties),
    preferedStyle: toStyle(value.preferedStyle),
    preferedDetail: toDetail(value.preferedDetail),
    preferedTone: toTone(value.preferedTone),
    summary: toText(value.summary, "Não existe resumo disponível para este registo."),
    createdAt: toIsoDateString(value.createdAt),
  };
}

function formatCompactDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      month: "short",
      day: "numeric",
    }).format(new Date(value));
  } catch {
    return "Data desconhecida";
  }
}

function formatLongDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return "Data desconhecida";
  }
}

function formatDelta(value: number): string {
  if (value === 0) return "Sem alteração";
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

function clampChartMax(values: number[]): number {
  const maxValue = Math.max(...values, 0);
  if (maxValue <= 10) return 10;
  if (maxValue <= 25) return 25;
  if (maxValue <= 50) return 50;
  if (maxValue <= 75) return 75;
  return 100;
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function formatPreferenceLabel(value: PreferenceValue, key: PreferenceKey): string {
  const labels = PREFERENCE_META[key].labels as Record<string, string>;
  return labels[value] ?? value;
}

function getPreferenceOptionClass(
  key: PreferenceKey,
  value: PreferenceValue
): string {
  const optionClassNames = PREFERENCE_META[key].optionClassNames as Record<string, string>;
  return optionClassNames[value] ?? "bg-slate-900/65 border-white/10 text-slate-300";
}

function countPreferenceSwitches(
  data: ProfileHistoryEntry[],
  key: PreferenceKey
): number {
  return data.reduce((count, entry, index) => {
    if (index === 0) return 0;
    return count + (entry[key] !== data[index - 1][key] ? 1 : 0);
  }, 0);
}

function countPreferenceOccurrences(
  data: ProfileHistoryEntry[],
  key: PreferenceKey,
  value: PreferenceValue
): number {
  return data.reduce(
    (count, entry) => count + (entry[key] === value ? 1 : 0),
    0
  );
}

function getAverageStepChange(
  data: ProfileHistoryEntry[],
  key: "globalLevel" | "confidence"
): number {
  if (data.length < 2) {
    return 0;
  }

  let total = 0;
  for (let index = 1; index < data.length; index += 1) {
    total += Math.abs(data[index][key] - data[index - 1][key]);
  }

  return total / (data.length - 1);
}

function getSignalLabel(score: number): string {
  if (score >= 78) return "Em aceleração";
  if (score >= 58) return "Estável";
  if (score >= 38) return "A crescer";
  return "Instável";
}

function getSignalTone(score: number): string {
  if (score >= 78) return "text-cyan-100";
  if (score >= 58) return "text-emerald-100";
  if (score >= 38) return "text-amber-100";
  return "text-rose-100";
}

function getSignalAura(score: number): string {
  if (score >= 78) return "from-cyan-400/25 via-sky-400/10 to-transparent";
  if (score >= 58) return "from-emerald-400/25 via-teal-400/10 to-transparent";
  if (score >= 38) return "from-amber-400/25 via-orange-400/10 to-transparent";
  return "from-rose-400/25 via-fuchsia-400/10 to-transparent";
}

function buildPulseSummary(
  momentumScore: number,
  stabilityScore: number,
  focusScore: number
): string {
  if (momentumScore >= 70 && stabilityScore >= 60) {
    return "O sinal de aprendizagem está a acelerar sem perder consistência. Este é o momento certo para avançar para matéria mais exigente.";
  }

  if (momentumScore >= 55 && focusScore >= 65) {
    return "O sinal está focado e em subida. O aluno está a concentrar a atenção e a convertê-la em progresso real.";
  }

  if (stabilityScore < 40) {
    return "O sinal está instável. As mudanças de preferência e as variações irregulares sugerem que o aluno precisa de um ritmo mais controlado e de uma estrutura mais clara.";
  }

  return "O sinal está a ganhar forma, mas ainda não está totalmente consolidado. Há progresso, mas os próximos ganhos dependem da consistência entre registos.";
}

function TrendChart({
  data,
  dataKey,
  title,
  subtitle,
  accentClassName,
  valueSuffix = "",
}: TrendChartProps) {
  const values = data.map((entry) => entry[dataKey]);
  const chartMax = clampChartMax(values);
  const chartHeight = 220;
  const chartWidth = 680;
  const paddingX = 24;
  const paddingY = 18;
  const graphWidth = chartWidth - paddingX * 2;
  const graphHeight = chartHeight - paddingY * 2;
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const points = data.map((entry, index) => {
    const x =
      paddingX +
      (data.length === 1 ? graphWidth / 2 : (index / (data.length - 1)) * graphWidth);
    const y =
      paddingY + graphHeight - (Math.max(entry[dataKey], 0) / chartMax) * graphHeight;
    return {
      x,
      y,
      entry,
      value: entry[dataKey],
    };
  });
  const areaPoints = [
    `${paddingX},${chartHeight - paddingY}`,
    ...points.map((point) => `${point.x},${point.y}`),
    `${chartWidth - paddingX},${chartHeight - paddingY}`,
  ].join(" ");
  const firstDate = data[0] ? formatCompactDate(data[0].createdAt) : "";
  const lastDate = data[data.length - 1] ? formatCompactDate(data[data.length - 1].createdAt) : "";
  const middleEntry = data[Math.floor(data.length / 2)];
  const middleDate = middleEntry ? formatCompactDate(middleEntry.createdAt) : "";
  const hoveredPoint =
    hoveredPointIndex === null ? null : points[hoveredPointIndex] ?? null;

  return (
    <section className="soft-panel rounded-3xl px-6 py-6">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h3 className="font-display text-2xl font-semibold text-white">
            {title}
          </h3>
          <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-display font-bold ${accentClassName}`}>
            {values.at(-1)?.toFixed(1) ?? "0.0"}
            {valueSuffix}
          </div>
          <div className="text-xs text-slate-500">Leitura mais recente</div>
        </div>
      </div>

      <div
        className="relative"
        onMouseLeave={() => setHoveredPointIndex(null)}
      >
        {hoveredPoint && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-2xl border border-cyan-300/25 bg-slate-950/95 px-4 py-3 shadow-2xl shadow-cyan-950/30 backdrop-blur-xl"
            style={{
              left: `${(hoveredPoint.x / chartWidth) * 100}%`,
              top: `${(hoveredPoint.y / chartHeight) * 100}%`,
            }}
          >
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
              Registo
            </div>
            <div className="mt-2 text-sm font-semibold text-white">
              Valor: {hoveredPoint.value.toFixed(1)}
              {valueSuffix}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {formatLongDate(hoveredPoint.entry.createdAt)}
            </div>
          </div>
        )}
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-56">
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = paddingY + graphHeight - graphHeight * ratio;
            return (
              <line
                key={ratio}
                x1={paddingX}
                y1={y}
                x2={chartWidth - paddingX}
                y2={y}
                stroke="rgba(148, 163, 184, 0.16)"
                strokeDasharray="6 8"
              />
            );
          })}
          <polygon
            points={areaPoints}
            fill="rgba(34, 211, 238, 0.10)"
          />
          <polyline
            points={points.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            stroke="rgb(34, 211, 238)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {hoveredPoint && (
            <line
              x1={hoveredPoint.x}
              y1={paddingY}
              x2={hoveredPoint.x}
              y2={chartHeight - paddingY}
              stroke="rgba(103, 232, 249, 0.35)"
              strokeDasharray="4 6"
            />
          )}
          {points.map((point, index) => {
            const isActive = hoveredPointIndex === index;
            return (
              <g key={`${point.entry.id}-${index}`}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="12"
                  fill="transparent"
                  onMouseEnter={() => setHoveredPointIndex(index)}
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isActive ? "7" : "5"}
                  fill="rgb(34, 211, 238)"
                  stroke="rgb(8, 47, 73)"
                  strokeWidth={isActive ? "3" : "2"}
                />
              </g>
            );
          })}
        </svg>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>{firstDate}</span>
          {data.length > 2 ? <span>{middleDate}</span> : <span>{lastDate}</span>}
          <span>{lastDate}</span>
        </div>
      </div>
    </section>
  );
}

function MetricCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="soft-panel rounded-2xl border border-white/10 px-5 py-5">
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em]">
        {label}
      </div>
      <div className="mt-3 text-3xl font-display font-bold text-white">
        {value}
      </div>
      <div className="mt-2 text-sm text-slate-400">{helper}</div>
    </div>
  );
}

function TopicBars({ topicLevels }: { topicLevels: Record<string, number> }) {
  const entries = Object.entries(topicLevels).sort((a, b) => b[1] - a[1]);
  const maxValue = Math.max(...entries.map(([, value]) => value), 1);

  return (
    <section className="soft-panel rounded-3xl px-6 py-6">
      <div className="mb-6">
        <h3 className="font-display text-2xl font-semibold text-white">
          Níveis atuais por tema
        </h3>
        <p className="text-sm text-slate-400 mt-1">
          Distribuição do registo de perfil mais recente.
        </p>
      </div>

      {entries.length === 0 ? (
        <div className="text-sm text-slate-500">Ainda não existem dados por tema.</div>
      ) : (
        <div className="space-y-4">
          {entries.map(([topic, value]) => (
            <div key={topic}>
              <div className="flex items-center justify-between gap-4 text-sm mb-2">
                <span className="text-slate-200 capitalize">{topic.replace(/[_-]+/g, " ")}</span>
                <span className="text-cyan-200 font-semibold">{value.toFixed(1)}</span>
              </div>
              <div className="h-3 rounded-full bg-slate-900/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#22d3ee,#14b8a6)]"
                  style={{ width: `${Math.max((value / maxValue) * 100, 6)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PillList({
  title,
  items,
  emptyText,
  tone,
}: {
  title: string;
  items: string[];
  emptyText: string;
  tone: "positive" | "negative";
}) {
  const pillClassName =
    tone === "positive"
      ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
      : "border-amber-400/25 bg-amber-400/10 text-amber-100";

  return (
    <section className="soft-panel rounded-3xl px-6 py-6">
      <h3 className="font-display text-2xl font-semibold text-white">{title}</h3>
      <div className="mt-5 flex flex-wrap gap-3">
        {items.length === 0 ? (
          <div className="text-sm text-slate-500">{emptyText}</div>
        ) : (
          items.map((item, index) => (
            <span
              key={`${item}-${index}`}
              className={`rounded-full border px-4 py-2 text-sm ${pillClassName}`}
            >
              {item}
            </span>
          ))
        )}
      </div>
    </section>
  );
}

function PreferenceTimelineRow({
  data,
  preferenceKey,
}: {
  data: ProfileHistoryEntry[];
  preferenceKey: PreferenceKey;
}) {
  const meta = PREFERENCE_META[preferenceKey];
  const currentValue = data[data.length - 1][preferenceKey];
  const switchCount = countPreferenceSwitches(data, preferenceKey);
  const firstDate = formatCompactDate(data[0].createdAt);
  const lastDate = formatCompactDate(data[data.length - 1].createdAt);
  const middleDate = formatCompactDate(data[Math.floor(data.length / 2)].createdAt);

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-950/35 px-5 py-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h3 className="font-display text-xl font-semibold text-white">
            {meta.title}
          </h3>
          <p className="text-sm text-slate-400 mt-1">
            {switchCount} {switchCount === 1 ? "alteração" : "alterações"} em {data.length} registos
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em]">
            Atual
          </span>
          <span className={`inline-flex rounded-full border px-4 py-2 text-sm font-semibold ${getPreferenceOptionClass(preferenceKey, currentValue)}`}>
            {formatPreferenceLabel(currentValue, preferenceKey)}
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {meta.options.map((option) => (
          <div
            key={`${preferenceKey}-${option}`}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${getPreferenceOptionClass(preferenceKey, option)}`}
          >
            <span>{formatPreferenceLabel(option, preferenceKey)}</span>
            <span className="text-xs opacity-80">
              {countPreferenceOccurrences(data, preferenceKey, option)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/55 p-3">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
        >
          {data.map((entry, index) => (
            <div
              key={`${preferenceKey}-${entry.id}-${index}`}
              className={`h-7 min-w-0 rounded-md border ${getPreferenceOptionClass(
                preferenceKey,
                entry[preferenceKey]
              )}`}
              title={`${formatLongDate(entry.createdAt)} - ${formatPreferenceLabel(entry[preferenceKey], preferenceKey)}`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span>{firstDate}</span>
          {data.length > 2 ? <span>{middleDate}</span> : <span>{lastDate}</span>}
          <span>{lastDate}</span>
        </div>
      </div>
    </div>
  );
}

function PreferenceTimelineSection({ data }: { data: ProfileHistoryEntry[] }) {
  return (
    <section className="soft-panel rounded-3xl px-6 py-6">
      <div className="mb-6">
        <h3 className="font-display text-2xl font-semibold text-white">
          Tendências de preferências
        </h3>
        <p className="text-sm text-slate-400 mt-1">
          Linhas temporais compactas para estilo, detalhe e tom em todos os registos.
        </p>
      </div>
      <div className="grid gap-4">
        <PreferenceTimelineRow data={data} preferenceKey="preferedStyle" />
        <PreferenceTimelineRow data={data} preferenceKey="preferedDetail" />
        <PreferenceTimelineRow data={data} preferenceKey="preferedTone" />
      </div>
    </section>
  );
}

function SummaryDeckSection({ data }: { data: ProfileHistoryEntry[] }) {
  const entriesPerPage = 3;
  const totalPages = Math.max(Math.ceil(data.length / entriesPerPage), 1);
  const [currentPage, setCurrentPage] = useState(totalPages - 1);
  const pageStart = currentPage * entriesPerPage;
  const visibleEntries = data.slice(pageStart, pageStart + entriesPerPage);
  const visibleRangeStart = visibleEntries.length === 0 ? 0 : pageStart + 1;
  const visibleRangeEnd = pageStart + visibleEntries.length;
  const visibleSlots = Array.from({ length: entriesPerPage }, (_, index) => visibleEntries[index] ?? null);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages - 1));
  }, [totalPages]);

  return (
    <section className="soft-panel rounded-[2rem] px-6 py-6 overflow-hidden relative">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.12),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(244,114,182,0.1),transparent_28%)]" />
      <div className="relative">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300/90">
              Fluxo de resumos
            </div>
            <h3 className="mt-4 font-display text-3xl font-bold text-white">
              Evolução narrativa
            </h3>
            <p className="mt-3 text-sm leading-7 text-slate-400">
              Consulte cada resumo por ordem cronológica. O arquivo mostra vários resumos ao mesmo tempo para manter a leitura clara à medida que o histórico cresce.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 xl:w-[28rem]">
            <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Registos
              </div>
              <div className="mt-2 text-3xl font-display font-bold text-white">
                {data.length}
              </div>
              <div className="mt-1 text-sm text-slate-400">
                Total de resumos disponíveis
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Em visualização
              </div>
              <div className="mt-2 text-3xl font-display font-bold text-white">
                {visibleRangeStart}-{visibleRangeEnd}
              </div>
              <div className="mt-1 text-sm text-slate-400">
                Resumos nesta janela
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Páginas
              </div>
              <div className="mt-2 text-3xl font-display font-bold text-white">
                {totalPages}
              </div>
              <div className="mt-1 text-sm text-slate-400">
                Janelas de arquivo disponíveis
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-[1.8rem] border border-white/10 bg-slate-950/45 px-5 py-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
                Arquivo de resumos
              </div>
              <div className="mt-2 text-sm text-slate-400">
                Página {currentPage + 1} de {totalPages}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(page - 1, 0))}
                disabled={currentPage === 0}
                className="ghost-button rounded-xl px-4 py-2 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages - 1))}
                disabled={currentPage === totalPages - 1}
                className="ghost-button rounded-xl px-4 py-2 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Seguinte
              </button>
            </div>
          </div>

          <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-900/80">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#22d3ee,#f472b6)]"
              style={{ width: `${((currentPage + 1) / totalPages) * 100}%` }}
            />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-3">
            {visibleSlots.map((entry, index) =>
              entry ? (
                <article
                  key={entry.id}
                  className="flex h-[26rem] flex-col rounded-[1.6rem] border border-white/10 bg-[linear-gradient(145deg,rgba(8,15,28,0.96),rgba(14,23,41,0.92))] px-5 py-5 shadow-[0_18px_40px_rgba(15,23,42,0.22)]"
                  style={{
                    transform: `translateY(${index % 2 === 0 ? "0px" : "6px"}) rotate(${index % 2 === 0 ? "-0.4deg" : "0.4deg"})`,
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
                      Registo {pageStart + index + 1}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatCompactDate(entry.createdAt)}
                    </div>
                  </div>
                  <div className="mt-3 text-sm text-slate-500">
                    {formatLongDate(entry.createdAt)}
                  </div>
                  <div className="mt-5 flex-1 overflow-y-auto pr-1">
                    <p className="text-sm leading-7 text-slate-200">
                      {entry.summary}
                    </p>
                  </div>
                </article>
              ) : (
                <div
                  key={`summary-empty-${currentPage}-${index}`}
                  className="hidden xl:block h-[26rem] rounded-[1.6rem] border border-dashed border-white/8 bg-slate-950/20"
                />
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function LearningPulseSection({ data }: { data: ProfileHistoryEntry[] }) {
  const current = data[data.length - 1];
  const previous = data.length > 1 ? data[data.length - 2] : data[0];
  const recentWindow = data.slice(-Math.min(8, data.length));
  const topicValues = Object.values(current.topicLevels);
  const topicSum = topicValues.reduce((sum, value) => sum + value, 0);
  const topTopicLevel = topicValues.length === 0 ? 0 : Math.max(...topicValues);
  const focusScore = topicSum === 0 ? 0 : clampPercent((topTopicLevel / topicSum) * 100);
  const preferenceTurbulence =
    countPreferenceSwitches(data, "preferedStyle") +
    countPreferenceSwitches(data, "preferedDetail") +
    countPreferenceSwitches(data, "preferedTone");
  const maxPreferenceSwitches = Math.max((data.length - 1) * 3, 1);
  const stabilityScore = clampPercent(
    100 -
      (preferenceTurbulence / maxPreferenceSwitches) * 55 -
      getAverageStepChange(data, "globalLevel") * 6 -
      getAverageStepChange(data, "confidence") * 4
  );
  const recentGlobalDelta = recentWindow[recentWindow.length - 1].globalLevel - recentWindow[0].globalLevel;
  const recentConfidenceDelta =
    recentWindow[recentWindow.length - 1].confidence - recentWindow[0].confidence;
  const momentumScore = clampPercent(
    50 + recentGlobalDelta * 10 + recentConfidenceDelta * 6 + (current.confidence - previous.confidence) * 4
  );
  const pulseScore = Math.round(momentumScore * 0.45 + stabilityScore * 0.3 + focusScore * 0.25);
  const pulseLabel = getSignalLabel(pulseScore);
  const pulseSummary = buildPulseSummary(momentumScore, stabilityScore, focusScore);
  const pulseBars = recentWindow.map((entry) =>
    clampPercent(entry.globalLevel * 10 * 0.6 + entry.confidence * 10 * 0.4)
  );
  const metrics = [
    {
      label: "Impulso",
      value: `${Math.round(momentumScore)}%`,
      hint: `${formatDelta(recentGlobalDelta)} de variação recente no nível`,
      colorClassName: "from-cyan-300 to-sky-400",
    },
    {
      label: "Estabilidade",
      value: `${Math.round(stabilityScore)}%`,
      hint: `${preferenceTurbulence} mudanças de preferência registadas`,
      colorClassName: "from-emerald-300 to-teal-400",
    },
    {
      label: "Foco",
      value: `${Math.round(focusScore)}%`,
      hint:
        topicValues.length === 0
          ? "Ainda não existe ponderação por tema"
          : `${topTopicLevel.toFixed(1)} de intensidade máxima no tema dominante`,
      colorClassName: "from-fuchsia-300 to-rose-400",
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-white/12 bg-[linear-gradient(145deg,rgba(5,10,18,0.98),rgba(7,18,33,0.95))] px-6 py-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${getSignalAura(pulseScore)}`} />
      <div className="pointer-events-none absolute -right-16 top-8 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-fuchsia-400/10 blur-3xl" />

      <div className="relative">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-300/90">
              Pulso de aprendizagem
            </div>
            <div className="mt-4 flex items-end gap-4">
              <div className={`font-display text-5xl font-black tracking-[-0.04em] ${getSignalTone(pulseScore)}`}>
                {pulseLabel}
              </div>
              <div className="mb-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm font-semibold text-slate-200">
                Pulso {pulseScore}
              </div>
            </div>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">
              {pulseSummary}
            </p>

            <div className="mt-6 rounded-3xl border border-white/10 bg-black/25 p-4">
              <div className="flex items-end gap-2 h-28">
                {pulseBars.map((value, index) => (
                  <div key={`${value}-${index}`} className="flex-1 h-full flex items-end">
                    <div
                      className="w-full rounded-t-2xl bg-[linear-gradient(180deg,rgba(103,232,249,0.95),rgba(34,197,94,0.55))] shadow-[0_0_24px_rgba(34,211,238,0.18)]"
                      style={{ height: `${Math.max(value, 14)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-slate-500">
                <span>{formatCompactDate(recentWindow[0].createdAt)}</span>
                <span>Arco recente do sinal</span>
                <span>{formatCompactDate(recentWindow[recentWindow.length - 1].createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 xl:w-[25rem]">
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] px-5 py-5 backdrop-blur-xl"
                style={{
                  transform: `translateX(${index % 2 === 0 ? "0px" : "10px"}) rotate(${index % 2 === 0 ? "-1deg" : "1deg"})`,
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                      {metric.label}
                    </div>
                    <div className="mt-2 text-3xl font-display font-bold text-white">
                      {metric.value}
                    </div>
                    <div className="mt-2 text-sm text-slate-400">
                      {metric.hint}
                    </div>
                  </div>
                  <div className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${metric.colorClassName} opacity-90 shadow-lg`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function StatisticsDashboard({
  userId,
  buildHeaders,
  onUnauthorized,
}: StatisticsDashboardProps) {
  const [history, setHistory] = useState<ProfileHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isDisposed = false;

    const fetchHistory = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const res = await fetch(`${API_BASE_URL}/api/profile/user/${userId}/history`, {
          headers: buildHeaders(),
        });

        if (res.status === 401) {
          onUnauthorized();
          return;
        }

        if (!res.ok) {
          throw new Error(`Failed to fetch profile history: ${res.status}`);
        }

        const payload: unknown = await res.json();
        const historyEntries = Array.isArray(payload)
          ? payload.map(normalizeHistoryEntry).filter((entry): entry is ProfileHistoryEntry => entry !== null)
          : [];
        const sortedData = [...historyEntries].sort(
          (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
        );

        if (!isDisposed) {
          setHistory(sortedData);
        }
      } catch (err) {
        if (!isDisposed) {
          console.error("Failed to fetch profile history:", err);
          setError("Não foi possível carregar as estatísticas neste momento.");
        }
      } finally {
        if (!isDisposed) {
          setIsLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      isDisposed = true;
    };
  }, [userId, buildHeaders, onUnauthorized]);

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="soft-panel rounded-3xl px-8 py-12 text-center">
            <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-cyan-400/10 border border-cyan-300/20 flex items-center justify-center animate-pulse">
              <svg className="h-8 w-8 text-cyan-200" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20V10m5 10V4m5 16v-7" />
              </svg>
            </div>
            <p className="text-slate-400">A carregar estatísticas...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="soft-panel rounded-3xl px-8 py-12 text-center">
            <div className="text-rose-300 font-semibold mb-3">Estatísticas indisponíveis</div>
            <p className="text-slate-400">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="soft-panel rounded-3xl px-8 py-12 text-center">
            <div className="text-cyan-200 font-semibold mb-3">Ainda não existem estatísticas</div>
            <p className="text-slate-400">
              O seu painel vai aparecer assim que existirem registos de perfil disponíveis.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const current = history[history.length - 1];
  const first = history[0];
  const globalDelta = current.globalLevel - first.globalLevel;
  const confidenceDelta = current.confidence - first.confidence;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <section className="soft-panel rounded-3xl px-6 py-6">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-cyan-300 uppercase tracking-[0.2em] mb-3">
                Registo atual do perfil
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                Painel de aprendizagem em tempo real
              </h2>
              <p className="text-slate-400 mt-3 leading-relaxed">
                A mostrar o estado mais recente do perfil de {formatLongDate(current.createdAt)}.
              </p>
              <div className="mt-6 rounded-2xl border border-white/10 bg-slate-950/45 px-5 py-5">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em] mb-3">
                  Resumo mais recente
                </div>
                <p className="text-slate-200 leading-relaxed">
                  {current.summary || "Não existe resumo disponível para este registo."}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:w-[26rem]">
              <MetricCard
                label="Nível global"
                value={current.globalLevel.toFixed(1)}
                helper={`${formatDelta(globalDelta)} desde o primeiro registo`}
              />
              <MetricCard
                label="Confiança"
                value={current.confidence.toFixed(1)}
                helper={`${formatDelta(confidenceDelta)} desde o primeiro registo`}
              />
              <MetricCard
                label="Estilo preferido"
                value={formatPreferenceLabel(current.preferedStyle, "preferedStyle")}
                helper={`Detalhe: ${formatPreferenceLabel(current.preferedDetail, "preferedDetail")}`}
              />
              <MetricCard
                label="Tom preferido"
                value={formatPreferenceLabel(current.preferedTone, "preferedTone")}
                helper={`${history.length} registos acompanhados`}
              />
            </div>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <PillList
            title="Pontos fortes atuais"
            items={current.strengths}
            emptyText="Não existem pontos fortes indicados no registo mais recente."
            tone="positive"
          />
          <PillList
            title="Dificuldades atuais"
            items={current.difficulties}
            emptyText="Não existem dificuldades indicadas no registo mais recente."
            tone="negative"
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <TrendChart
            data={history}
            dataKey="globalLevel"
            title="Nível global ao longo do tempo"
            subtitle="Evolução do nível global de aprendizagem ao longo dos registos do perfil."
            accentClassName="text-cyan-200"
          />
          <TrendChart
            data={history}
            dataKey="confidence"
            title="Confiança ao longo do tempo"
            subtitle="Como a confiança do aluno evolui ao longo do histórico registado."
            accentClassName="text-teal-200"
          />
        </div>

        <PreferenceTimelineSection data={history} />

        <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
          <TopicBars topicLevels={current.topicLevels} />
          <section className="soft-panel rounded-3xl px-6 py-6">
            <h3 className="font-display text-2xl font-semibold text-white">
              Visão geral dos registos
            </h3>
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-5 py-4">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em] mb-2">
                  Intervalo do histórico
                </div>
                <div className="text-slate-200">
                  {formatLongDate(first.createdAt)}
                </div>
                <div className="text-sm text-slate-500 mt-1">
                  Primeiro registo disponível
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-5 py-4">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em] mb-2">
                  Atualização mais recente
                </div>
                <div className="text-slate-200">
                  {formatLongDate(current.createdAt)}
                </div>
                <div className="text-sm text-slate-500 mt-1">
                  Último registo disponível
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-5 py-4">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-[0.18em] mb-2">
                  Pontos de dados
                </div>
                <div className="text-3xl font-display font-bold text-white">
                  {history.length}
                </div>
                <div className="text-sm text-slate-500 mt-1">
                  Registos disponíveis para análise de tendências
                </div>
              </div>
            </div>
          </section>
        </div>

        <SummaryDeckSection data={history} />

        <LearningPulseSection data={history} />
      </div>
    </div>
  );
}
