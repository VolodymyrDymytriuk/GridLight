import { ArrowRight, Trash2 } from 'lucide-react';
import {
  CalculatedRoute,
  ElectricalPoint,
  ManhattanOrder,
  ProjectSettings,
  ProjectSummary,
  RoomRect,
  SwitchVariant,
} from '../types/electrical';

interface InspectorPanelProps {
  selectedPoint: ElectricalPoint | null;
  selectedRoute: CalculatedRoute | null;
  selectedRoom: RoomRect | null;
  settings: ProjectSettings;
  summary: ProjectSummary;
  onUpdatePoint: (id: string, patch: Partial<ElectricalPoint>) => void;
  onDeletePoint: (id: string) => void;
  onUpdateRoom: (id: string, patch: Partial<RoomRect>) => void;
  onDeleteRoom: (id: string) => void;
  onOpenMaterials: () => void;
}

const KIND_LABELS: Record<ElectricalPoint['kind'], string> = {
  panel: 'Розподільчий щиток ЩР',
  socket: 'Силова розетка',
  switch: 'Вимикач освітлення',
  light: 'Світильник / люстра',
  appliance: 'Прямий силовий вивід',
};

const INPUT_CLASS =
  'w-full px-2.5 py-1.5 text-xs bg-[#091426] text-slate-100 border border-[#24456e] rounded-md focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400';

export function InspectorPanel({
  selectedPoint,
  selectedRoute,
  selectedRoom,
  settings,
  summary,
  onUpdatePoint,
  onDeletePoint,
  onUpdateRoom,
  onDeleteRoom,
  onOpenMaterials,
}: InspectorPanelProps) {
  return (
    <aside className="w-80 shrink-0 bg-[#0d1b32] border-l border-[#1e3a5f] flex flex-col h-full overflow-hidden no-print">
      {/* Upper contextual property editor */}
      <div className="flex-1 overflow-y-auto p-4 border-b border-[#1e3a5f]">
        {selectedPoint ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-50">
                  Властивості точки
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {KIND_LABELS[selectedPoint.kind]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeletePoint(selectedPoint.id)}
                title="Видалити точку"
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/15 rounded transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Назва / призначення
                </label>
                <input
                  type="text"
                  value={selectedPoint.label}
                  onChange={(e) =>
                    onUpdatePoint(selectedPoint.id, { label: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>

              {selectedPoint.kind !== 'panel' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Потужність (Вт)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25000}
                      step={50}
                      value={selectedPoint.powerW}
                      onChange={(e) =>
                        onUpdatePoint(selectedPoint.id, {
                          powerW: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Висота монтажу (м)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={settings.ceilingHeightM}
                      step={0.1}
                      value={selectedPoint.mountHeightM}
                      onChange={(e) =>
                        onUpdatePoint(selectedPoint.id, {
                          mountHeightM: Math.max(
                            0,
                            Math.min(
                              settings.ceilingHeightM,
                              Number(e.target.value) || 0
                            )
                          ),
                        })
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>
              )}

              {selectedPoint.kind === 'panel' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Висота щитка від підлоги (м)
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={settings.ceilingHeightM}
                    step={0.1}
                    value={selectedPoint.mountHeightM}
                    onChange={(e) =>
                      onUpdatePoint(selectedPoint.id, {
                        mountHeightM: Math.max(
                          0.5,
                          Number(e.target.value) || 1.5
                        ),
                      })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              )}

              {selectedPoint.kind === 'socket' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Кількість розеток у блоці (постів)
                  </label>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#091426] border border-[#1e3a5f] rounded-md">
                    {[1, 2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          onUpdatePoint(selectedPoint.id, { posts: n })
                        }
                        className={`py-1 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                          selectedPoint.posts === n
                            ? 'bg-[#1a3358] text-sky-200 font-semibold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedPoint.kind === 'switch' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Тип вимикача
                  </label>
                  <select
                    value={selectedPoint.switchVariant ?? '1-key'}
                    onChange={(e) =>
                      onUpdatePoint(selectedPoint.id, {
                        switchVariant: e.target.value as SwitchVariant,
                      })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="1-key">1-клавішний</option>
                    <option value="2-key">2-клавішний</option>
                    <option value="pass-through">Прохідний</option>
                  </select>
                </div>
              )}

              {selectedPoint.kind !== 'panel' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Фазність
                    </label>
                    <select
                      value={selectedPoint.phases}
                      onChange={(e) =>
                        onUpdatePoint(selectedPoint.id, {
                          phases: Number(e.target.value) as 1 | 3,
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      <option value={1}>1-фазна (230 В)</option>
                      <option value={3}>3-фазна (400 В)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Траса Манхеттена
                    </label>
                    <select
                      value={selectedPoint.manhattanOrder ?? 'default'}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdatePoint(selectedPoint.id, {
                          manhattanOrder:
                            val === 'default'
                              ? undefined
                              : (val as ManhattanOrder),
                        });
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="default">За замовчуванням</option>
                      <option value="x-first">Спершу по X</option>
                      <option value="y-first">Спершу по Y</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Координата X (м)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={settings.planWidthM}
                    step={settings.gridStepM}
                    value={selectedPoint.x}
                    onChange={(e) =>
                      onUpdatePoint(selectedPoint.id, {
                        x: Math.max(
                          0,
                          Math.min(
                            settings.planWidthM,
                            Number(e.target.value) || 0
                          )
                        ),
                      })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Координата Y (м)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={settings.planHeightM}
                    step={settings.gridStepM}
                    value={selectedPoint.y}
                    onChange={(e) =>
                      onUpdatePoint(selectedPoint.id, {
                        y: Math.max(
                          0,
                          Math.min(
                            settings.planHeightM,
                            Number(e.target.value) || 0
                          )
                        ),
                      })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Live Engineering Calculation for selected point */}
            {selectedRoute && (
              <div className="pt-3 border-t border-[#1e3a5f] space-y-2">
                <h3 className="text-xs font-semibold text-slate-300">
                  Розрахунок лінії до щитка
                </h3>
                <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
                  <dt className="text-slate-400">Приміщення</dt>
                  <dd className="text-right font-medium text-slate-100 truncate">
                    {selectedRoute.roomName}
                  </dd>
                  <dt className="text-slate-400">Кабель</dt>
                  <dd className="text-right font-mono font-semibold text-slate-100">
                    {selectedRoute.cores}×{selectedRoute.sectionMm2} мм²
                  </dd>
                  <dt className="text-slate-400">Діаметр жили</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    Ø {selectedRoute.diameterMm} мм
                  </dd>
                  <dt className="text-slate-400">Струм навантаження</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    {selectedRoute.currentA} А
                  </dd>
                  <dt className="text-slate-400">Траса по плану</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    {selectedRoute.horizontalLengthM.toFixed(1)} м
                  </dd>
                  <dt className="text-slate-400">Опуски / штроби</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    {selectedRoute.verticalLengthM.toFixed(1)} м
                  </dd>
                  <dt className="text-slate-400">Кабелю з запасом</dt>
                  <dd className="text-right font-mono font-semibold tabular-nums text-amber-300">
                    {selectedRoute.totalCableLengthM.toFixed(1)} м
                  </dd>
                  <dt className="text-slate-400">Падіння напруги</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    {selectedRoute.voltageDropPct.toFixed(2)}%
                  </dd>
                  <dt className="text-slate-400">Автомат захисту</dt>
                  <dd className="text-right font-mono font-medium text-sky-300">
                    {selectedRoute.breakerSpec}
                    {selectedRoute.needsRcd ? ' + ПЗВ' : ''}
                  </dd>
                </dl>
              </div>
            )}
          </div>
        ) : selectedRoom ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-50">
                  Параметри кімнати
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                  Площа: {(selectedRoom.width * selectedRoom.height).toFixed(1)}{' '}
                  м²
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteRoom(selectedRoom.id)}
                title="Видалити кімнату"
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/15 rounded transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Назва приміщення
                </label>
                <input
                  type="text"
                  value={selectedRoom.name}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, { name: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Ширина (м)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={settings.planWidthM}
                    step={0.5}
                    value={selectedRoom.width}
                    onChange={(e) =>
                      onUpdateRoom(selectedRoom.id, {
                        width: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Довжина (м)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={settings.planHeightM}
                    step={0.5}
                    value={selectedRoom.height}
                    onChange={(e) =>
                      onUpdateRoom(selectedRoom.id, {
                        height: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedRoom.isWetZone)}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, {
                      isWetZone: e.target.checked,
                    })
                  }
                  className="rounded border-[#294c7a] bg-[#091426] text-sky-400 focus:ring-sky-400"
                />
                <span>Волога зона (обовʼязковий захист ПЗВ)</span>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-50">
                Огляд обʼєкта
              </h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Оберіть будь-яку точку або кімнату на сітці для редагування
                потужності, висоти монтажу та траси.
              </p>
            </div>

            {!summary.panelExists && (
              <div className="p-3 bg-amber-400/10 border border-amber-400/30 rounded-md text-xs text-amber-200">
                На плані відсутній розподільчий щиток ЩР. Оберіть інструмент
                «Щиток ЩР» ліворуч та встановіть його для розрахунку трас.
              </div>
            )}

            <dl className="grid grid-cols-2 gap-y-2 text-xs pt-2 border-t border-[#1e3a5f]">
              <dt className="text-slate-400">Загальна площа</dt>
              <dd className="text-right font-mono tabular-nums font-medium text-slate-100">
                {summary.totalAreaM2.toFixed(1)} м²
              </dd>
              <dt className="text-slate-400">Висота стелі</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {settings.ceilingHeightM.toFixed(1)} м
              </dd>
              <dt className="text-slate-400">Сумарна потужність</dt>
              <dd className="text-right font-mono tabular-nums font-medium text-slate-100">
                {(summary.totalPowerW / 1000).toFixed(2)} кВт
              </dd>
              <dt className="text-slate-400">Розеток (постів)</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {summary.totalSocketPosts} шт ({summary.totalSocketPoints} точ.)
              </dd>
              <dt className="text-slate-400">Вимикачів</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {summary.totalSwitches} шт
              </dd>
              <dt className="text-slate-400">Світильників</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {summary.totalLights} шт
              </dd>
              <dt className="text-slate-400">Силових виводів</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {summary.totalAppliances} шт
              </dd>
              <dt className="text-slate-400">Вертикальні штроби</dt>
              <dd className="text-right font-mono tabular-nums text-slate-200">
                {summary.totalChaseM.toFixed(1)} м
              </dd>
            </dl>
          </div>
        )}
      </div>

      {/* Bottom Live Summary by Cross-Section */}
      <div className="p-4 bg-[#0a162a] shrink-0 space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-semibold text-slate-300">
            Підсумок кабелю по перерізах
          </h3>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-50">
            {summary.totalCableM.toFixed(1)} м
          </span>
        </div>

        {summary.cablesBySection.length > 0 ? (
          <div className="space-y-1.5">
            {summary.cablesBySection.map((c) => (
              <div
                key={c.cableKey}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="font-mono text-slate-200 truncate">
                    {c.cores}×{c.sectionMm2} мм²
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Ø{c.diameterMm}
                  </span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-50 shrink-0">
                  {Math.ceil(c.totalLengthM)} м
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Додайте точки на план для автоматичного підрахунку.
          </p>
        )}

        <div className="pt-2 border-t border-[#1e3a5f] flex items-center justify-between text-xs">
          <span className="text-slate-400">Орієнтовний бюджет</span>
          <span className="font-mono tabular-nums font-bold text-amber-300">
            {summary.estimatedCostUah.toLocaleString('uk-UA')} ₴
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenMaterials}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-sky-200 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 rounded-md transition-colors cursor-pointer"
        >
          <span>Повна відомість матеріалів</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
