import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import {
  MaterialCategory,
  ProjectSettings,
  ProjectSummary,
} from '../types/electrical';

interface MaterialsTableProps {
  summary: ProjectSummary;
  settings: ProjectSettings;
  onUpdatePrice: (materialId: string, priceUah: number) => void;
  onExportCsv: () => void;
}

const CATEGORIES: Array<{ id: 'all' | MaterialCategory; label: string }> = [
  { id: 'all', label: 'Усі позиції' },
  { id: 'cable', label: 'Кабель' },
  { id: 'accessories', label: 'Розетки і вимикачі' },
  { id: 'panel', label: 'Щиток та автоматика' },
  { id: 'chasing', label: 'Штроблення і розхідники' },
];

export function MaterialsTable({
  summary,
  settings,
  onUpdatePrice,
  onExportCsv,
}: MaterialsTableProps) {
  const [category, setCategory] = useState<'all' | MaterialCategory>('all');
  const [copied, setCopied] = useState(false);

  const visibleRows = useMemo(() => {
    if (category === 'all') return summary.materials;
    return summary.materials.filter((m) => m.category === category);
  }, [summary.materials, category]);

  const subtotal = useMemo(
    () => visibleRows.reduce((acc, m) => acc + m.totalUah, 0),
    [visibleRows]
  );

  const handleCopyTsv = async () => {
    const header = [
      'Категорія',
      'Найменування',
      'Характеристики',
      'Од.',
      'Кількість',
      'Ціна (грн)',
      'Сума (грн)',
    ].join('\t');
    const lines = visibleRows.map((m) =>
      [
        m.categoryLabel,
        m.name,
        m.spec,
        m.unit,
        m.quantity,
        m.unitPriceUah,
        m.totalUah,
      ].join('\t')
    );
    const tsv = [header, ...lines].join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored safely
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#091426]">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6 print-full">
        {/* Title & Actions */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-50">
              Відомість матеріалів — {settings.projectName}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Площа {summary.totalAreaM2} м² · Встановлена потужність{' '}
              {(summary.totalPowerW / 1000).toFixed(2)} кВт · Метраж кабелю{' '}
              {summary.totalCableM} м (з запасом {settings.reservePct}%)
            </p>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleCopyTsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0f1f38] border border-[#24456e] hover:bg-[#162d50] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Скопійовано' : 'Копіювати для Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0f1f38] border border-[#24456e] hover:bg-[#162d50] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Друк / PDF</span>
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Завантажити CSV</span>
            </button>
          </div>
        </div>

        {/* Clean KPI strip */}
        <div className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#1e3a5f]">
          <div className="p-4">
            <div className="text-xs text-slate-400">Загальний кабель</div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-50">
              {Math.ceil(summary.totalCableM)} м
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {summary.cablesBySection.length} номінали перерізів
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-400">Розетки (механізми)</div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-50">
              {summary.totalSocketPosts} шт
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {summary.totalSocketPoints} точок на плані
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-400">Вимикачі та світло</div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-50">
              {summary.totalSwitches} / {summary.totalLights} шт
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Підрозетників разом: {summary.totalBackboxes} шт
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-400">Вертикальні штроби</div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-50">
              {summary.totalChaseM.toFixed(1)} м
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Висота стелі {settings.ceilingHeightM} м
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-400">Орієнтовна сума</div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-300">
              {summary.estimatedCostUah.toLocaleString('uk-UA')} ₴
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Ціни можна редагувати нижче
            </div>
          </div>
        </div>

        {/* Category segmented filter */}
        <div className="flex items-center gap-1 p-1 bg-[#0d1b32] border border-[#1e3a5f] rounded-lg w-fit overflow-x-auto no-print">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                category === cat.id
                  ? 'bg-[#1a3358] text-sky-200'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Full BOM Table */}
        <div className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0c192e] border-b border-[#1e3a5f] text-slate-400 font-semibold">
                  <th className="py-3 px-4 w-10 text-right">#</th>
                  <th className="py-3 px-3">Категорія</th>
                  <th className="py-3 px-3">Найменування матеріалу</th>
                  <th className="py-3 px-3">Примітка / Параметри</th>
                  <th className="py-3 px-3 text-right">Кількість</th>
                  <th className="py-3 px-3">Од.</th>
                  <th className="py-3 px-3 text-right">Ціна (₴)</th>
                  <th className="py-3 px-4 text-right">Сума (₴)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a3356]">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 px-4 text-center text-slate-400"
                    >
                      У цій категорії поки немає матеріалів. Розташуйте точки та
                      щиток на 2D-плані.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#152a4a]/70 transition-colors"
                    >
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                        {row.categoryLabel}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-100">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{row.spec}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-50">
                        {row.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{row.unit}</td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step={5}
                          value={row.unitPriceUah}
                          onChange={(e) =>
                            onUpdatePrice(
                              row.id,
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          aria-label={`Ціна ${row.name}`}
                          className="w-20 text-right px-2 py-1 font-mono tabular-nums bg-[#091426] text-slate-100 border border-[#24456e] hover:border-sky-400/60 rounded focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-100">
                        {row.totalUah.toLocaleString('uk-UA')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {visibleRows.length > 0 && (
                <tfoot>
                  <tr className="bg-[#0c192e] border-t border-[#24456e] font-bold text-slate-100">
                    <td colSpan={7} className="py-3.5 px-4 text-right">
                      {category === 'all'
                        ? 'Разом по відомості матеріалів:'
                        : 'Підсумок по обраній категорії:'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-sm text-amber-300">
                      {subtotal.toLocaleString('uk-UA')} ₴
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
