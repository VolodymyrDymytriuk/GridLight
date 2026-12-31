import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircuitsTable } from './components/CircuitsTable';
import { FloorPlanCanvas } from './components/FloorPlanCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { MaterialsTable } from './components/MaterialsTable';
import { SettingsView } from './components/SettingsView';
import { ToolRail } from './components/ToolRail';
import { TopBar } from './components/TopBar';
import {
  APPLIANCE_PRESETS,
  DEFAULT_SETTINGS,
  PLAN_TEMPLATES,
} from './data/presets';
import {
  ActiveTab,
  AppliancePreset,
  EditorTool,
  ElectricalPoint,
  FloorPlanProject,
  ProjectSettings,
  RoomRect,
} from './types/electrical';
import {
  calculateProject,
  exportMaterialsToCsv,
} from './utils/electricalCalc';

const STORAGE_KEY = 'shtrobaplan_offline_project_v1';

function createInitialProject(): FloorPlanProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FloorPlanProject;
      if (
        parsed &&
        Array.isArray(parsed.rooms) &&
        Array.isArray(parsed.points) &&
        parsed.settings
      ) {
        return {
          rooms: parsed.rooms,
          points: parsed.points,
          settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
          customPrices: parsed.customPrices ?? {},
        };
      }
    }
  } catch {
    // Fallback to default template
  }

  const tpl = PLAN_TEMPLATES[0];
  return {
    rooms: tpl.rooms.map((r) => ({ ...r })),
    points: tpl.points.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS, ...tpl.settings },
    customPrices: {},
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [project, setProject] = useState<FloorPlanProject>(createInitialProject);
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [tool, setTool] = useState<EditorTool>('select');
  const [activePreset, setActivePreset] = useState<AppliancePreset>(
    APPLIANCE_PRESETS[0]
  );
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  // Undo / Redo history snapshots (stores rooms + points)
  const historyRef = useRef<Array<{ rooms: RoomRect[]; points: ElectricalPoint[] }>>([
    { rooms: project.rooms, points: project.points },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const pushHistory = useCallback(
    (rooms: RoomRect[], points: ElectricalPoint[]) => {
      const sliced = historyRef.current.slice(0, historyIndex + 1);
      sliced.push({
        rooms: rooms.map((r) => ({ ...r })),
        points: points.map((p) => ({ ...p })),
      });
      if (sliced.length > 40) sliced.shift();
      historyRef.current = sliced;
      setHistoryIndex(sliced.length - 1);
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const snap = historyRef.current[nextIdx];
    setHistoryIndex(nextIdx);
    setProject((prev) => ({
      ...prev,
      rooms: snap.rooms.map((r) => ({ ...r })),
      points: snap.points.map((p) => ({ ...p })),
    }));
  }, [historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= historyRef.current.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = historyRef.current[nextIdx];
    setHistoryIndex(nextIdx);
    setProject((prev) => ({
      ...prev,
      rooms: snap.rooms.map((r) => ({ ...r })),
      points: snap.points.map((p) => ({ ...p })),
    }));
  }, [historyIndex]);

  // Persist offline to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore quota errors
    }
  }, [project]);

  const summary = useMemo(
    () =>
      calculateProject(
        project.rooms,
        project.points,
        project.settings,
        project.customPrices
      ),
    [project]
  );

  const selectedPoint = useMemo(
    () => project.points.find((p) => p.id === selectedPointId) ?? null,
    [project.points, selectedPointId]
  );

  const selectedRoute = useMemo(
    () =>
      selectedPointId
        ? summary.routes.find((r) => r.pointId === selectedPointId) ?? null
        : null,
    [summary.routes, selectedPointId]
  );

  const selectedRoom = useMemo(
    () => project.rooms.find((r) => r.id === selectedRoomId) ?? null,
    [project.rooms, selectedRoomId]
  );

  const handleToolChange = useCallback((nextTool: EditorTool) => {
    setTool(nextTool);
    if (
      nextTool === 'socket' ||
      nextTool === 'switch' ||
      nextTool === 'light' ||
      nextTool === 'appliance'
    ) {
      const matching = APPLIANCE_PRESETS.find((p) => p.kind === nextTool);
      if (matching) setActivePreset(matching);
    }
  }, []);

  const handleSelectPreset = useCallback((preset: AppliancePreset) => {
    setActivePreset(preset);
    setTool(preset.kind);
  }, []);

  const handlePlacePoint = useCallback(
    (x: number, y: number) => {
      setProject((prev) => {
        if (tool === 'panel') {
          const existing = prev.points.find((p) => p.kind === 'panel');
          let nextPoints: ElectricalPoint[];
          let targetId: string;
          if (existing) {
            targetId = existing.id;
            nextPoints = prev.points.map((p) =>
              p.id === existing.id ? { ...p, x, y } : p
            );
          } else {
            targetId = uid('panel');
            nextPoints = [
              ...prev.points,
              {
                id: targetId,
                kind: 'panel',
                label: 'Щиток ЩР-1',
                x,
                y,
                powerW: 0,
                posts: 1,
                mountHeightM: 1.5,
                phases: 1,
              },
            ];
          }
          pushHistory(prev.rooms, nextPoints);
          setSelectedRoomId(null);
          setSelectedPointId(targetId);
          return { ...prev, points: nextPoints };
        }

        const kind =
          tool === 'socket' ||
          tool === 'switch' ||
          tool === 'light' ||
          tool === 'appliance'
            ? tool
            : activePreset.kind;

        const usePreset = activePreset.kind === kind;
        const countOfKind = prev.points.filter((p) => p.kind === kind).length + 1;
        const defaultLabel = usePreset
          ? activePreset.name
          : kind === 'socket'
            ? `Розетка ${countOfKind}`
            : kind === 'switch'
              ? `Вимикач ${countOfKind}`
              : kind === 'light'
                ? `Світильник ${countOfKind}`
                : `Прилад ${countOfKind}`;

        const newPt: ElectricalPoint = {
          id: uid('pt'),
          kind,
          label: defaultLabel,
          x,
          y,
          powerW: usePreset
            ? activePreset.powerW
            : kind === 'light' || kind === 'switch'
              ? 100
              : 1500,
          posts: usePreset ? activePreset.posts : kind === 'socket' ? 2 : 1,
          switchVariant:
            kind === 'switch'
              ? activePreset.switchVariant ?? '1-key'
              : undefined,
          mountHeightM: usePreset
            ? Math.min(activePreset.mountHeightM, prev.settings.ceilingHeightM)
            : kind === 'light'
              ? prev.settings.ceilingHeightM
              : kind === 'switch'
                ? 0.9
                : 0.3,
          phases: usePreset ? activePreset.phases : 1,
        };

        const nextPoints = [...prev.points, newPt];
        pushHistory(prev.rooms, nextPoints);
        setSelectedRoomId(null);
        setSelectedPointId(newPt.id);
        return { ...prev, points: nextPoints };
      });
    },
    [tool, activePreset, pushHistory]
  );

  const handleMovePoint = useCallback(
    (id: string, x: number, y: number, commit = false) => {
      setProject((prev) => {
        const nextPoints = prev.points.map((p) =>
          p.id === id ? { ...p, x, y } : p
        );
        if (commit) pushHistory(prev.rooms, nextPoints);
        return { ...prev, points: nextPoints };
      });
    },
    [pushHistory]
  );

  const handleUpdatePoint = useCallback(
    (id: string, patch: Partial<ElectricalPoint>) => {
      setProject((prev) => {
        const nextPoints = prev.points.map((p) =>
          p.id === id ? { ...p, ...patch } : p
        );
        return { ...prev, points: nextPoints };
      });
    },
    []
  );

  const handleDeletePoint = useCallback(
    (id: string) => {
      setProject((prev) => {
        const nextPoints = prev.points.filter((p) => p.id !== id);
        pushHistory(prev.rooms, nextPoints);
        return { ...prev, points: nextPoints };
      });
      setSelectedPointId((curr) => (curr === id ? null : curr));
    },
    [pushHistory]
  );

  const handleAddRoom = useCallback(
    (room: Omit<RoomRect, 'id'>) => {
      const created: RoomRect = { ...room, id: uid('room') };
      setProject((prev) => {
        const nextRooms = [...prev.rooms, created];
        pushHistory(nextRooms, prev.points);
        return { ...prev, rooms: nextRooms };
      });
      setSelectedPointId(null);
      setSelectedRoomId(created.id);
      setTool('select');
    },
    [pushHistory]
  );

  const handleUpdateRoom = useCallback(
    (id: string, patch: Partial<RoomRect>, commit = false) => {
      setProject((prev) => {
        const nextRooms = prev.rooms.map((r) =>
          r.id === id ? { ...r, ...patch } : r
        );
        if (commit) pushHistory(nextRooms, prev.points);
        return { ...prev, rooms: nextRooms };
      });
    },
    [pushHistory]
  );

  const handleDeleteRoom = useCallback(
    (id: string) => {
      setProject((prev) => {
        const nextRooms = prev.rooms.filter((r) => r.id !== id);
        pushHistory(nextRooms, prev.points);
        return { ...prev, rooms: nextRooms };
      });
      setSelectedRoomId((curr) => (curr === id ? null : curr));
    },
    [pushHistory]
  );

  const handleUpdateSettings = useCallback((patch: Partial<ProjectSettings>) => {
    setProject((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleUpdatePrice = useCallback((materialId: string, priceUah: number) => {
    setProject((prev) => ({
      ...prev,
      customPrices: { ...prev.customPrices, [materialId]: priceUah },
    }));
  }, []);

  const handleLoadTemplate = useCallback(
    (templateId: string) => {
      const tpl = PLAN_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      const rooms = tpl.rooms.map((r) => ({ ...r }));
      const points = tpl.points.map((p) => ({ ...p }));
      setProject((prev) => ({
        ...prev,
        rooms,
        points,
        settings: { ...prev.settings, ...tpl.settings },
      }));
      pushHistory(rooms, points);
      setSelectedPointId(null);
      setSelectedRoomId(null);
    },
    [pushHistory]
  );

  const handleImportProject = useCallback(
    (imported: FloorPlanProject) => {
      const normalized: FloorPlanProject = {
        rooms: imported.rooms,
        points: imported.points,
        settings: { ...DEFAULT_SETTINGS, ...imported.settings },
        customPrices: imported.customPrices ?? {},
      };
      setProject(normalized);
      pushHistory(normalized.rooms, normalized.points);
      setSelectedPointId(null);
      setSelectedRoomId(null);
    },
    [pushHistory]
  );

  const handleResetDefault = useCallback(() => {
    handleLoadTemplate(PLAN_TEMPLATES[0].id);
    setProject((prev) => ({ ...prev, customPrices: {} }));
  }, [handleLoadTemplate]);

  const handleLocatePoint = useCallback((id: string) => {
    setSelectedRoomId(null);
    setSelectedPointId(id);
    setTool('select');
    setActiveTab('plan');
  }, []);

  const handleExportCsv = useCallback(() => {
    exportMaterialsToCsv(summary, project.settings.projectName);
  }, [summary, project.settings.projectName]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#091426] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onExportCsv={handleExportCsv}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        {activeTab === 'plan' && (
          <>
            <ToolRail
              tool={tool}
              activePreset={activePreset}
              settings={project.settings}
              onToolChange={handleToolChange}
              onSelectPreset={handleSelectPreset}
              onUpdateSettings={handleUpdateSettings}
              onLoadTemplate={handleLoadTemplate}
            />

            <FloorPlanCanvas
              rooms={project.rooms}
              points={project.points}
              routes={summary.routes}
              settings={project.settings}
              tool={tool}
              activePreset={activePreset}
              selectedPointId={selectedPointId}
              selectedRoomId={selectedRoomId}
              canUndo={historyIndex > 0}
              canRedo={historyIndex < historyRef.current.length - 1}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSelectPoint={setSelectedPointId}
              onSelectRoom={setSelectedRoomId}
              onPlacePoint={handlePlacePoint}
              onMovePoint={handleMovePoint}
              onDeletePoint={handleDeletePoint}
              onAddRoom={handleAddRoom}
              onUpdateRoom={handleUpdateRoom}
              onDeleteRoom={handleDeleteRoom}
            />

            <InspectorPanel
              selectedPoint={selectedPoint}
              selectedRoute={selectedRoute}
              selectedRoom={selectedRoom}
              settings={project.settings}
              summary={summary}
              onUpdatePoint={handleUpdatePoint}
              onDeletePoint={handleDeletePoint}
              onUpdateRoom={(id, patch) => handleUpdateRoom(id, patch, false)}
              onDeleteRoom={handleDeleteRoom}
              onOpenMaterials={() => setActiveTab('materials')}
            />
          </>
        )}

        {activeTab === 'circuits' && (
          <CircuitsTable
            summary={summary}
            settings={project.settings}
            onUpdatePoint={handleUpdatePoint}
            onDeletePoint={handleDeletePoint}
            onLocatePoint={handleLocatePoint}
          />
        )}

        {activeTab === 'materials' && (
          <MaterialsTable
            summary={summary}
            settings={project.settings}
            onUpdatePrice={handleUpdatePrice}
            onExportCsv={handleExportCsv}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            project={project}
            onUpdateSettings={handleUpdateSettings}
            onImportProject={handleImportProject}
            onResetDefault={handleResetDefault}
          />
        )}
      </main>
    </div>
  );
}
