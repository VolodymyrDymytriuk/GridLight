import {
  Cpu,
  Eraser,
  Lightbulb,
  MousePointer2,
  Plug,
  Square,
  ToggleLeft,
  Zap,
} from 'lucide-react';
import { APPLIANCE_PRESETS, PLAN_TEMPLATES } from '../data/presets';
import {
  AppliancePreset,
  EditorTool,
  ProjectSettings,
} from '../types/electrical';

interface ToolRailProps {
  tool: EditorTool;
  activePreset: AppliancePreset;
  settings: ProjectSettings;
  onToolChange: (tool: EditorTool) => void;
  onSelectPreset: (preset: AppliancePreset) => void;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
  onLoadTemplate: (templateId: string) => void;
}

const TOOLS: Array<{
  id: EditorTool;
  label: string;
  icon: typeof MousePointer2;
}> = [
  { id: 'select', label: 'Вибір', icon: MousePointer2 },
  { id: 'room', label: 'Кімната', icon: Square },
  { id: 'socket', label: 'Розетка', icon: Plug },
  { id: 'switch', label: 'Вимикач', icon: ToggleLeft },
  { id: 'light', label: 'Світло', icon: Lightbulb },
  { id: 'appliance', label: 'Прилад', icon: Zap },
  { id: 'panel', label: 'Щиток ЩР', icon: Cpu },
  { id: 'erase', label: 'Гумка', icon: Eraser },
];

export function ToolRail({
  tool,
  activePreset,
  settings,
  onToolChange,
  onSelectPreset,
  onUpdateSettings,
  onLoadTemplate,
}: ToolRailProps) {
  return (
    <aside className="w-64 shrink-0 bg-[#0d1b32] border-r border-[#1e3a5f] flex flex-col h-full overflow-y-auto no-print">
      {/* Section 1: Tools */}
      <div className="p-4 border-b border-[#1e3a5f]">
        <h2 className="text-xs font-semibold text-slate-400 mb-3">
          Інструменти плану
        </h2>
        <div className="grid grid-cols-2 gap-1.5">
          {TOOLS.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToolChange(item.id)}
                className={`flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                    : 'bg-[#10223d] text-slate-300 border-[#1e3a5f] hover:bg-[#162d50] hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Quick Appliance Presets */}
      <div className="p-4 border-b border-[#1e3a5f]">
        <h2 className="text-xs font-semibold text-slate-400 mb-2.5">
          Швидке додавання приладу
        </h2>
        <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
          {APPLIANCE_PRESETS.map((preset) => {
            const isSelected =
              activePreset.id === preset.id && tool === preset.kind;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left rounded-md text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400/15 text-amber-200 font-medium'
                    : 'text-slate-300 hover:bg-[#162d50] hover:text-slate-100'
                }`}
              >
                <span className="truncate">{preset.name}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                  {preset.powerW >= 1000
                    ? `${(preset.powerW / 1000).toFixed(1)} кВт`
                    : `${preset.powerW} Вт`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Manhattan Routing & Grid */}
      <div className="p-4 border-b border-[#1e3a5f] space-y-3.5">
        <h2 className="text-xs font-semibold text-slate-400">
          Трасування та сітка
        </h2>

        <div>
          <span className="block text-xs text-slate-400 mb-1.5">
            Спосіб прокладання
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#091426] border border-[#1e3a5f] rounded-md">
            <button
              type="button"
              onClick={() => onUpdateSettings({ routingPlane: 'ceiling' })}
              className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                settings.routingPlane === 'ceiling'
                  ? 'bg-[#1a3358] text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              По стелі
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ routingPlane: 'floor' })}
              className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                settings.routingPlane === 'floor'
                  ? 'bg-[#1a3358] text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              По підлозі
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs text-slate-400 mb-1.5">
            Порядок Манхеттена
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#091426] border border-[#1e3a5f] rounded-md">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ defaultManhattanOrder: 'x-first' })
              }
              className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                settings.defaultManhattanOrder === 'x-first'
                  ? 'bg-[#1a3358] text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Спершу X
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ defaultManhattanOrder: 'y-first' })
              }
              className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                settings.defaultManhattanOrder === 'y-first'
                  ? 'bg-[#1a3358] text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Спершу Y
            </button>
          </div>
        </div>

        <div>
          <span className="block text-xs text-slate-400 mb-1.5">
            Крок сітки
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#091426] border border-[#1e3a5f] rounded-md">
            {([0.25, 0.5, 1] as const).map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => onUpdateSettings({ gridStepM: step })}
                className={`py-1 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                  settings.gridStepM === step
                    ? 'bg-[#1a3358] text-sky-200 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {step} м
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showRoutes}
              onChange={(e) =>
                onUpdateSettings({ showRoutes: e.target.checked })
              }
              className="rounded border-[#294c7a] bg-[#091426] text-sky-400 focus:ring-sky-400"
            />
            <span>Показати траси Манхеттена</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showDimensions}
              onChange={(e) =>
                onUpdateSettings({ showDimensions: e.target.checked })
              }
              className="rounded border-[#294c7a] bg-[#091426] text-sky-400 focus:ring-sky-400"
            />
            <span>Показати розміри кімнат</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showLabels}
              onChange={(e) =>
                onUpdateSettings({ showLabels: e.target.checked })
              }
              className="rounded border-[#294c7a] bg-[#091426] text-sky-400 focus:ring-sky-400"
            />
            <span>Підписи точок на плані</span>
          </label>
        </div>
      </div>

      {/* Section 4: Templates */}
      <div className="p-4">
        <h2 className="text-xs font-semibold text-slate-400 mb-2.5">
          Шаблони квартир
        </h2>
        <div className="space-y-1.5">
          {PLAN_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onLoadTemplate(tpl.id)}
              className="w-full text-left px-2.5 py-2 rounded-md bg-[#10223d] border border-[#1e3a5f] hover:border-sky-400/60 hover:bg-[#162d50] transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-100">
                {tpl.name}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {tpl.subtitle}
              </div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
