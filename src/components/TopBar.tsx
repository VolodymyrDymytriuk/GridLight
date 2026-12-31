import { Download } from 'lucide-react';
import { ActiveTab } from '../types/electrical';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onExportCsv: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'plan', label: 'План і сітка' },
  { id: 'circuits', label: 'Лінії та перерізи' },
  { id: 'materials', label: 'Відомість матеріалів' },
  { id: 'settings', label: 'Параметри мережі' },
];

export function TopBar({ activeTab, onTabChange, onExportCsv }: TopBarProps) {
  return (
    <header className="h-14 shrink-0 bg-[#0d1b32] border-b border-[#1e3a5f] px-6 flex items-center justify-between gap-8 no-print">
      <button
        type="button"
        onClick={() => onTabChange('plan')}
        className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
      >
        <img
          src="/assets/logo-02-icon.png"
          alt="Логотип СіткаСвітло"
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-md object-contain shrink-0"
        />
        <span>СіткаСвітло</span>
      </button>

      <nav className="flex items-center gap-6 h-full overflow-x-auto" aria-label="Основна навігація">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative h-full inline-flex items-center text-sm font-medium tracking-[0.01em] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isActive
                  ? 'text-slate-50'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1b32]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Експорт CSV</span>
        </button>
      </div>
    </header>
  );
}
