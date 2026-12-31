import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import {
  ConductorMaterial,
  FloorPlanProject,
  ProjectSettings,
} from '../types/electrical';

interface SettingsViewProps {
  project: FloorPlanProject;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
  onImportProject: (project: FloorPlanProject) => void;
  onResetDefault: () => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm bg-[#091426] text-slate-100 border border-[#24456e] rounded-md focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400';

export function SettingsView({
  project,
  onUpdateSettings,
  onImportProject,
  onResetDefault,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const { settings } = project;

  const handleExportJson = () => {
    const json = JSON.stringify(project, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sitkasvitlo_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FloorPlanProject;
        if (
          !parsed ||
          !Array.isArray(parsed.rooms) ||
          !Array.isArray(parsed.points) ||
          !parsed.settings
        ) {
          setImportStatus('Невірний формат файлу проєкту.');
          return;
        }
        onImportProject(parsed);
        setImportStatus('Проєкт успішно завантажено з файлу.');
      } catch {
        setImportStatus('Не вдалося прочитати JSON-файл.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#091426]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-50">
            Параметри електромережі та обʼєкта
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Усі зміни автоматично зберігаються локально в браузері (офлайн-режим) та миттєво перераховують перерізи кабелів і відомість.
          </p>
        </div>

        {/* Section 1: Plan geometry */}
        <section className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Геометрія плану та будівельні висоти
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Назва проєкту
              </label>
              <input
                type="text"
                value={settings.projectName}
                onChange={(e) =>
                  onUpdateSettings({ projectName: e.target.value })
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Ширина робочого поля плану (м)
              </label>
              <input
                type="number"
                min={4}
                max={30}
                step={0.5}
                value={settings.planWidthM}
                onChange={(e) =>
                  onUpdateSettings({
                    planWidthM: Math.max(
                      4,
                      Math.min(30, Number(e.target.value) || 10)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Довжина робочого поля плану (м)
              </label>
              <input
                type="number"
                min={4}
                max={30}
                step={0.5}
                value={settings.planHeightM}
                onChange={(e) =>
                  onUpdateSettings({
                    planHeightM: Math.max(
                      4,
                      Math.min(30, Number(e.target.value) || 7)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Висота стелі (м)
              </label>
              <input
                type="number"
                min={2.1}
                max={5.0}
                step={0.1}
                value={settings.ceilingHeightM}
                onChange={(e) =>
                  onUpdateSettings({
                    ceilingHeightM: Math.max(
                      2.1,
                      Math.min(5.0, Number(e.target.value) || 2.7)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Запас кабелю на різання (%)
              </label>
              <input
                type="number"
                min={0}
                max={35}
                step={1}
                value={settings.reservePct}
                onChange={(e) =>
                  onUpdateSettings({
                    reservePct: Math.max(
                      0,
                      Math.min(35, Number(e.target.value) || 0)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Electrical Standards (ПУЕ) */}
        <section className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Електротехнічні параметри розрахунку (ПУЕ)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Матеріал струмопровідних жил
              </label>
              <select
                value={settings.material}
                onChange={(e) =>
                  onUpdateSettings({
                    material: e.target.value as ConductorMaterial,
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="copper">Мідь (ВВГнг-LS) — рекомендовано</option>
                <option value="aluminum">Алюміній (АВВГнг)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Номінальна напруга однофазної мережі (В)
              </label>
              <select
                value={settings.voltageV}
                onChange={(e) =>
                  onUpdateSettings({
                    voltageV: Number(e.target.value) as 230 | 400,
                  })
                }
                className={`${INPUT_CLASS} font-mono`}
              >
                <option value={230}>230 В (стандарт ДСТУ EN 50160)</option>
                <option value={400}>400 В</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Коефіцієнт потужності (cos φ)
              </label>
              <input
                type="number"
                min={0.7}
                max={1.0}
                step={0.01}
                value={settings.powerFactor}
                onChange={(e) =>
                  onUpdateSettings({
                    powerFactor: Math.max(
                      0.7,
                      Math.min(1, Number(e.target.value) || 0.95)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Допустиме падіння напруги ΔU (%)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                step={0.5}
                value={settings.maxVoltageDropPct}
                onChange={(e) =>
                  onUpdateSettings({
                    maxVoltageDropPct: Math.max(
                      1,
                      Math.min(10, Number(e.target.value) || 4)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Запас на комутацію в щитку та підрозетнику (м/лінія)
              </label>
              <input
                type="number"
                min={0}
                max={3}
                step={0.1}
                value={settings.terminationExtraM}
                onChange={(e) =>
                  onUpdateSettings({
                    terminationExtraM: Math.max(
                      0,
                      Math.min(3, Number(e.target.value) || 0.8)
                    ),
                  })
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Offline File Backup */}
        <section className="bg-[#0f1f38] border border-[#1e3a5f] rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Офлайн-збереження та резервні копії
          </h2>
          <p className="text-xs text-slate-400">
            Збережіть план квартири у файл JSON для передачі на інший пристрій
            або архівування, чи завантажте збережений раніше проєкт.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-100 bg-[#10223d] border border-[#24456e] hover:bg-[#162d50] rounded-md transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Зберегти проєкт (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-100 bg-[#10223d] border border-[#24456e] hover:bg-[#162d50] rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Завантажити проєкт (.json)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={onResetDefault}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-300 bg-red-500/15 border border-red-400/30 hover:bg-red-500/25 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Скинути до базового шаблону</span>
            </button>
          </div>

          {importStatus && (
            <p className="text-xs text-sky-300 pt-1">{importStatus}</p>
          )}
        </section>
      </div>
    </div>
  );
}
