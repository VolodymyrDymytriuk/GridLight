import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, Trash2 } from 'lucide-react';
import {
  CalculatedRoute,
  ElectricalPoint,
  ProjectSettings,
  ProjectSummary,
} from '../types/electrical';
import { getSectionColor } from '../utils/electricalCalc';

interface CircuitsTableProps {
  summary: ProjectSummary;
  settings: ProjectSettings;
  onUpdatePoint: (id: string, patch: Partial<ElectricalPoint>) => void;
  onDeletePoint: (id: string) => void;
  onLocatePoint: (id: string) => void;
}

export function CircuitsTable({
  summary,
  settings,
  onUpdatePoint,
  onDeletePoint,
  onLocatePoint,
}: CircuitsTableProps) {
  const [query, setQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');

  const rooms = useMemo(() => {
    const set = new Set(summary.routes.map((r) => r.roomName));
    return Array.from(set).sort();
  }, [summary.routes]);

  const sections = useMemo(() => {
    const set = new Set(summary.routes.map((r) => r.sectionMm2));
    return Array.from(set).sort((a, b) => a - b);
  }, [summary.routes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summary.routes.filter((r) => {
      if (roomFilter !== 'all' && r.roomName !== roomFilter) return false;
      if (sectionFilter !== 'all' && String(r.sectionMm2) !== sectionFilter)
        return false;
      if (!q) return true;
      return (
        r.label.toLowerCase().includes(q) ||
        r.roomName.toLowerCase().includes(q) ||
        r.cableSpec.toLowerCase().includes(q)
      );
    });
  }, [summary.routes, query, roomFilter, sectionFilter]);

  const filteredTotals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        powerW: acc.powerW + r.powerW,
        horizM: acc.horizM + r.horizontalLengthM,
        vertM: acc.vertM + r.verticalLengthM,
        totalM: acc.totalM + r.totalCableLengthM,
      }),
      { powerW: 0, horizM: 0, vertM: 0, totalM: 0 }
    );
  }, [filtered]);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#091426]">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-50">
              Розрахунок ліній, струмів та перерізу кабелів
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Алгоритм Манхеттена (
              {settings.routingPlane === 'ceiling' ? 'по стелі' : 'по підлозі'},
              висота стелі {settings.ceilingHeightM} м, запас +
              {settings.reservePct}%)
              {' · '}
              Матеріал:{' '}
              {settings.material === 'copper'
                ? 'мідь ВВГнг-LS'
                : 'алюміній АВВГнг'}
            </p>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Всього ліній: {summary.routes.length} · Сумарна довжина:{' '}
            {summary.totalCableM.toFixed(1)} м
          </div>
        </div>

        {/* Summary by Cross-Section strip */}
        {summary.cablesBySection.length > 0 && (
          <div className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#1e3a5f] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {summary.cablesBySection.map((c) => (
              <div key={c.cableKey} className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.cableSpec}
                  </span>
                  <span className="font-mono">Ø {c.diameterMm} мм</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                    {Math.ceil(c.totalLengthM)} м
                  </span>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">
                    {c.routeCount} лін. · план {c.horizontalM.toFixed(0)}м + оп.{' '}
                    {c.verticalM.toFixed(0)}м
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Пошук точки, кімнати або кабелю..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#0f1f38] text-slate-100 placeholder:text-slate-400 border border-[#24456e] rounded-md focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#0f1f38] text-slate-100 border border-[#24456e] rounded-md focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              <option value="all">Усі приміщення</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#0f1f38] text-slate-100 border border-[#24456e] rounded-md focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              <option value="all">Усі перерізи</option>
              {sections.map((s) => (
                <option key={s} value={String(s)}>
                  {s} мм²
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* High-density engineering schedule */}
        <div className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0c192e] border-b border-[#1e3a5f] text-slate-400 font-semibold">
                  <th className="py-3 px-4">Точка / Прилад</th>
                  <th className="py-3 px-3">Кімната</th>
                  <th className="py-3 px-3 text-right">Потужність (Вт)</th>
                  <th className="py-3 px-3 text-right">Струм (А)</th>
                  <th className="py-3 px-3 text-right">Висота (м)</th>
                  <th className="py-3 px-3 text-right">План (м)</th>
                  <th className="py-3 px-3 text-right">Опуски (м)</th>
                  <th className="py-3 px-3 text-right">Разом (м)</th>
                  <th className="py-3 px-3">Переріз · Ø жили</th>
                  <th className="py-3 px-3 text-right">ΔU (%)</th>
                  <th className="py-3 px-3">Автомат</th>
                  <th className="py-3 px-3 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a3356]">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-12 px-4 text-center text-slate-400"
                    >
                      Точок за заданим фільтром не знайдено. Додайте електроточки на вкладці «План і сітка».
                    </td>
                  </tr>
                ) : (
                  filtered.map((r: CalculatedRoute) => (
                    <tr
                      key={r.pointId}
                      className="hover:bg-[#152a4a]/70 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-medium text-slate-100">
                        <div>{r.label}</div>
                        <div className="text-[11px] text-slate-400 font-normal">
                          {r.kind === 'socket'
                            ? `Розетка (${r.posts} пост.)`
                            : r.kind === 'switch'
                              ? 'Вимикач'
                              : r.kind === 'light'
                                ? 'Світильник'
                                : 'Силовий вивід'}
                          {r.phases === 3 ? ' · 3Ф 400В' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {r.roomName}
                        {r.isWetZone && (
                          <span className="block text-[11px] text-sky-400">
                            Волога зона
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={25000}
                          step={50}
                          value={r.powerW}
                          onChange={(e) =>
                            onUpdatePoint(r.pointId, {
                              powerW: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          aria-label={`Потужність ${r.label}`}
                          className="w-20 text-right px-2 py-1 font-mono tabular-nums bg-[#091426] text-slate-100 border border-[#24456e] hover:border-sky-400/60 rounded focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                        {r.currentA.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={settings.ceilingHeightM}
                          step={0.1}
                          value={r.mountHeightM}
                          onChange={(e) =>
                            onUpdatePoint(r.pointId, {
                              mountHeightM: Math.max(
                                0,
                                Math.min(
                                  settings.ceilingHeightM,
                                  Number(e.target.value) || 0
                                )
                              ),
                            })
                          }
                          aria-label={`Висота ${r.label}`}
                          className="w-16 text-right px-2 py-1 font-mono tabular-nums bg-[#091426] text-slate-100 border border-[#24456e] hover:border-sky-400/60 rounded focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                        {r.horizontalLengthM.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                        {r.verticalLengthM.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-50">
                        {r.totalCableLengthM.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{
                              backgroundColor: getSectionColor(r.sectionMm2),
                            }}
                          />
                          {r.cores}×{r.sectionMm2} мм²
                        </span>
                        <span className="text-slate-400 ml-1.5">
                          Ø{r.diameterMm} мм
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                          r.voltageDropPct > settings.maxVoltageDropPct
                            ? 'text-red-400 font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        {r.voltageDropPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono text-sky-300 whitespace-nowrap">
                        {r.breakerSpec}
                        {r.needsRcd ? ' · ПЗВ' : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLocatePoint(r.pointId)}
                          title="Показати на плані"
                          className="p-1.5 text-slate-400 hover:text-sky-300 hover:bg-sky-500/15 rounded cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePoint(r.pointId)}
                          title="Видалити точку"
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/15 rounded cursor-pointer ml-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filtered.length > 0 && (
                <tfoot>
                  <tr className="bg-[#0c192e] border-t border-[#24456e] font-semibold text-slate-100">
                    <td className="py-3 px-4" colSpan={2}>
                      Разом ({filtered.length} ліній)
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {(filteredTotals.powerW / 1000).toFixed(2)} кВт
                    </td>
                    <td className="py-3 px-3" />
                    <td className="py-3 px-3" />
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {filteredTotals.horizM.toFixed(1)} м
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {filteredTotals.vertM.toFixed(1)} м
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                      {filteredTotals.totalM.toFixed(1)} м
                    </td>
                    <td
                      colSpan={4}
                      className="py-3 px-3 text-slate-400 font-normal"
                    >
                      У тому числі +{settings.reservePct}% запасу та{' '}
                      {settings.terminationExtraM} м/лін. на комутацію
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
