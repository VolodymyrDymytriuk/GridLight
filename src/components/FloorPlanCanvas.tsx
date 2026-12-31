import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppliancePreset,
  CalculatedRoute,
  EditorTool,
  ElectricalPoint,
  ProjectSettings,
  RoomRect,
} from '../types/electrical';
import { getSectionColor } from '../utils/electricalCalc';

interface FloorPlanCanvasProps {
  rooms: RoomRect[];
  points: ElectricalPoint[];
  routes: CalculatedRoute[];
  settings: ProjectSettings;
  tool: EditorTool;
  activePreset: AppliancePreset;
  selectedPointId: string | null;
  selectedRoomId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectPoint: (id: string | null) => void;
  onSelectRoom: (id: string | null) => void;
  onPlacePoint: (x: number, y: number) => void;
  onMovePoint: (id: string, x: number, y: number, commit?: boolean) => void;
  onDeletePoint: (id: string) => void;
  onAddRoom: (room: Omit<RoomRect, 'id'>) => void;
  onUpdateRoom: (id: string, patch: Partial<RoomRect>, commit?: boolean) => void;
  onDeleteRoom: (id: string) => void;
}

type DragState =
  | { kind: 'pan'; startClientX: number; startClientY: number; origOffsetX: number; origOffsetY: number }
  | { kind: 'point'; id: string; moved: boolean }
  | { kind: 'room-move'; id: string; offsetX: number; offsetY: number; moved: boolean }
  | { kind: 'room-resize'; id: string; moved: boolean }
  | { kind: 'room-create'; startX: number; startY: number; curX: number; curY: number };

const MIN_PX_PER_METER = 32;
const MAX_PX_PER_METER = 160;

export function FloorPlanCanvas({
  rooms,
  points,
  routes,
  settings,
  tool,
  activePreset,
  selectedPointId,
  selectedRoomId,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectPoint,
  onSelectRoom,
  onPlacePoint,
  onMovePoint,
  onDeletePoint,
  onAddRoom,
  onUpdateRoom,
  onDeleteRoom,
}: FloorPlanCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState({ width: 800, height: 600 });
  const [pxPerMeter, setPxPerMeter] = useState(68);
  const [offset, setOffset] = useState({ x: 56, y: 52 });
  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const routeMap = useMemo(() => {
    const map = new Map<string, CalculatedRoute>();
    for (const r of routes) map.set(r.pointId, r);
    return map;
  }, [routes]);

  const panelPoint = useMemo(
    () => points.find((p) => p.kind === 'panel') ?? null,
    [points]
  );

  const snap = useCallback(
    (val: number) => {
      const step = settings.gridStepM;
      return Number((Math.round(val / step) * step).toFixed(2));
    },
    [settings.gridStepM]
  );

  const clampX = useCallback(
    (x: number) => Math.max(0, Math.min(settings.planWidthM, x)),
    [settings.planWidthM]
  );

  const clampY = useCallback(
    (y: number) => Math.max(0, Math.min(settings.planHeightM, y)),
    [settings.planHeightM]
  );

  const fitToView = useCallback(() => {
    const padX = 88;
    const padY = 88;
    const availW = Math.max(200, size.width - padX * 2);
    const availH = Math.max(200, size.height - padY * 2);
    const scale = Math.max(
      MIN_PX_PER_METER,
      Math.min(
        110,
        Math.floor(
          Math.min(availW / settings.planWidthM, availH / settings.planHeightM)
        )
      )
    );
    const planPxW = settings.planWidthM * scale;
    const planPxH = settings.planHeightM * scale;
    setPxPerMeter(scale);
    setOffset({
      x: Math.round((size.width - planPxW) / 2),
      y: Math.round((size.height - planPxH) / 2),
    });
  }, [size.width, size.height, settings.planWidthM, settings.planHeightM]);

  // Observe container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      setSize({
        width: Math.max(300, Math.floor(rect.width)),
        height: Math.max(300, Math.floor(rect.height)),
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto fit when canvas first mounts or plan dimensions change
  const initializedRef = useRef(false);
  useEffect(() => {
    if (size.width > 300 && size.height > 300) {
      if (!initializedRef.current) {
        initializedRef.current = true;
        fitToView();
      }
    }
  }, [size.width, size.height, fitToView]);

  useEffect(() => {
    fitToView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.planWidthM, settings.planHeightM]);

  // Spacebar panning & Delete shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isInput) {
        if (selectedPointId) {
          e.preventDefault();
          onDeletePoint(selectedPointId);
        } else if (selectedRoomId) {
          e.preventDefault();
          onDeleteRoom(selectedRoomId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (canRedo) onRedo();
        } else {
          if (canUndo) onUndo();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    selectedPointId,
    selectedRoomId,
    onDeletePoint,
    onDeleteRoom,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
  ]);

  const toScreen = useCallback(
    (wx: number, wy: number) => ({
      sx: offset.x + wx * pxPerMeter,
      sy: offset.y + wy * pxPerMeter,
    }),
    [offset.x, offset.y, pxPerMeter]
  );

  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { wx: 0, wy: 0, sx: 0, sy: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        wx: (sx - offset.x) / pxPerMeter,
        wy: (sy - offset.y) / pxPerMeter,
        sx,
        sy,
      };
    },
    [offset.x, offset.y, pxPerMeter]
  );

  // Hit-testing helpers
  const hitTestPoint = useCallback(
    (sx: number, sy: number): ElectricalPoint | null => {
      const hitRadius = 16;
      for (let i = points.length - 1; i >= 0; i--) {
        const pt = points[i];
        const pos = toScreen(pt.x, pt.y);
        const dist = Math.hypot(sx - pos.sx, sy - pos.sy);
        if (dist <= hitRadius) return pt;
      }
      return null;
    },
    [points, toScreen]
  );

  const hitTestRoomResize = useCallback(
    (sx: number, sy: number): RoomRect | null => {
      if (!selectedRoomId) return null;
      const room = rooms.find((r) => r.id === selectedRoomId);
      if (!room) return null;
      const br = toScreen(room.x + room.width, room.y + room.height);
      if (Math.hypot(sx - br.sx, sy - br.sy) <= 12) return room;
      return null;
    },
    [rooms, selectedRoomId, toScreen]
  );

  const hitTestRoom = useCallback(
    (wx: number, wy: number): RoomRect | null => {
      for (let i = rooms.length - 1; i >= 0; i--) {
        const r = rooms[i];
        if (wx >= r.x && wx <= r.x + r.width && wy >= r.y && wy <= r.y + r.height) {
          return r;
        }
      }
      return null;
    },
    [rooms]
  );

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { sx, sy } = toWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    const nextScale = Math.max(
      MIN_PX_PER_METER,
      Math.min(MAX_PX_PER_METER, Math.round(pxPerMeter * factor))
    );
    if (nextScale === pxPerMeter) return;

    const worldXBefore = (sx - offset.x) / pxPerMeter;
    const worldYBefore = (sy - offset.y) / pxPerMeter;
    setPxPerMeter(nextScale);
    setOffset({
      x: Math.round(sx - worldXBefore * nextScale),
      y: Math.round(sy - worldYBefore * nextScale),
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { wx, wy, sx, sy } = toWorld(e.clientX, e.clientY);

    // Middle click, right click, or spacebar -> pan
    if (e.button === 1 || e.button === 2 || spacePressed) {
      e.preventDefault();
      setDrag({
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origOffsetX: offset.x,
        origOffsetY: offset.y,
      });
      return;
    }

    if (e.button !== 0) return;

    if (tool === 'erase') {
      const hitPt = hitTestPoint(sx, sy);
      if (hitPt) {
        onDeletePoint(hitPt.id);
        return;
      }
      const hitRm = hitTestRoom(wx, wy);
      if (hitRm) {
        onDeleteRoom(hitRm.id);
      }
      return;
    }

    if (tool === 'room') {
      const startX = clampX(snap(wx));
      const startY = clampY(snap(wy));
      setDrag({
        kind: 'room-create',
        startX,
        startY,
        curX: startX,
        curY: startY,
      });
      return;
    }

    if (
      tool === 'socket' ||
      tool === 'switch' ||
      tool === 'light' ||
      tool === 'appliance' ||
      tool === 'panel'
    ) {
      const px = clampX(snap(wx));
      const py = clampY(snap(wy));
      onPlacePoint(px, py);
      return;
    }

    // Select / Move mode
    const resizeRoom = hitTestRoomResize(sx, sy);
    if (resizeRoom) {
      setDrag({ kind: 'room-resize', id: resizeRoom.id, moved: false });
      return;
    }

    const hitPt = hitTestPoint(sx, sy);
    if (hitPt) {
      onSelectRoom(null);
      onSelectPoint(hitPt.id);
      setDrag({ kind: 'point', id: hitPt.id, moved: false });
      return;
    }

    const hitRm = hitTestRoom(wx, wy);
    if (hitRm) {
      onSelectPoint(null);
      onSelectRoom(hitRm.id);
      setDrag({
        kind: 'room-move',
        id: hitRm.id,
        offsetX: wx - hitRm.x,
        offsetY: wy - hitRm.y,
        moved: false,
      });
      return;
    }

    // Clicked empty canvas -> deselect and allow pan
    onSelectPoint(null);
    onSelectRoom(null);
    setDrag({
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origOffsetX: offset.x,
      origOffsetY: offset.y,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { wx, wy, sx, sy } = toWorld(e.clientX, e.clientY);
    const snappedX = clampX(snap(wx));
    const snappedY = clampY(snap(wy));
    setHoverWorld({ x: snappedX, y: snappedY });

    if (!drag) {
      const hitPt = hitTestPoint(sx, sy);
      setHoveredPointId(hitPt ? hitPt.id : null);
      return;
    }

    if (drag.kind === 'pan') {
      setOffset({
        x: Math.round(drag.origOffsetX + (e.clientX - drag.startClientX)),
        y: Math.round(drag.origOffsetY + (e.clientY - drag.startClientY)),
      });
      return;
    }

    if (drag.kind === 'point') {
      onMovePoint(drag.id, snappedX, snappedY, false);
      if (!drag.moved) setDrag({ ...drag, moved: true });
      return;
    }

    if (drag.kind === 'room-move') {
      const room = rooms.find((r) => r.id === drag.id);
      if (!room) return;
      const nx = Math.max(
        0,
        Math.min(settings.planWidthM - room.width, snap(wx - drag.offsetX))
      );
      const ny = Math.max(
        0,
        Math.min(settings.planHeightM - room.height, snap(wy - drag.offsetY))
      );
      onUpdateRoom(room.id, { x: nx, y: ny }, false);
      if (!drag.moved) setDrag({ ...drag, moved: true });
      return;
    }

    if (drag.kind === 'room-resize') {
      const room = rooms.find((r) => r.id === drag.id);
      if (!room) return;
      const minDim = Math.max(1.0, settings.gridStepM * 2);
      const newW = Math.max(
        minDim,
        Math.min(settings.planWidthM - room.x, snap(wx - room.x))
      );
      const newH = Math.max(
        minDim,
        Math.min(settings.planHeightM - room.y, snap(wy - room.y))
      );
      onUpdateRoom(room.id, { width: newW, height: newH }, false);
      if (!drag.moved) setDrag({ ...drag, moved: true });
      return;
    }

    if (drag.kind === 'room-create') {
      setDrag({ ...drag, curX: snappedX, curY: snappedY });
    }
  };

  const handleMouseUp = () => {
    if (!drag) return;

    if (drag.kind === 'point' && drag.moved) {
      const pt = points.find((p) => p.id === drag.id);
      if (pt) onMovePoint(pt.id, pt.x, pt.y, true);
    } else if (
      (drag.kind === 'room-move' || drag.kind === 'room-resize') &&
      drag.moved
    ) {
      const rm = rooms.find((r) => r.id === drag.id);
      if (rm) onUpdateRoom(rm.id, {}, true);
    } else if (drag.kind === 'room-create') {
      const x = Math.min(drag.startX, drag.curX);
      const y = Math.min(drag.startY, drag.curY);
      const w = Number(Math.abs(drag.curX - drag.startX).toFixed(2));
      const h = Number(Math.abs(drag.curY - drag.startY).toFixed(2));
      if (w >= 1.0 && h >= 1.0) {
        onAddRoom({
          name: `Кімната ${rooms.length + 1}`,
          x,
          y,
          width: w,
          height: h,
        });
      }
    }

    setDrag(null);
  };

  // Render full 2D architectural plan onto Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep midnight drafting background
    ctx.fillStyle = '#071120';
    ctx.fillRect(0, 0, size.width, size.height);

    const planLeft = offset.x;
    const planTop = offset.y;
    const planW = settings.planWidthM * pxPerMeter;
    const planH = settings.planHeightM * pxPerMeter;

    // Architectural dark navy blueprint sheet
    ctx.fillStyle = '#0c1b33';
    ctx.fillRect(planLeft, planTop, planW, planH);

    // Minor grid lines
    const step = settings.gridStepM;
    ctx.beginPath();
    ctx.strokeStyle = '#132746';
    ctx.lineWidth = 1;
    for (let x = 0; x <= settings.planWidthM + 0.001; x += step) {
      const sx = Math.round(planLeft + x * pxPerMeter) + 0.5;
      ctx.moveTo(sx, planTop);
      ctx.lineTo(sx, planTop + planH);
    }
    for (let y = 0; y <= settings.planHeightM + 0.001; y += step) {
      const sy = Math.round(planTop + y * pxPerMeter) + 0.5;
      ctx.moveTo(planLeft, sy);
      ctx.lineTo(planLeft + planW, sy);
    }
    ctx.stroke();

    // Major 1-meter grid lines
    ctx.beginPath();
    ctx.strokeStyle = '#1b3760';
    ctx.lineWidth = 1;
    for (let x = 0; x <= settings.planWidthM + 0.001; x += 1) {
      const sx = Math.round(planLeft + x * pxPerMeter) + 0.5;
      ctx.moveTo(sx, planTop);
      ctx.lineTo(sx, planTop + planH);
    }
    for (let y = 0; y <= settings.planHeightM + 0.001; y += 1) {
      const sy = Math.round(planTop + y * pxPerMeter) + 0.5;
      ctx.moveTo(planLeft, sy);
      ctx.lineTo(planLeft + planW, sy);
    }
    ctx.stroke();

    // Plan border frame
    ctx.strokeStyle = '#335c91';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(planLeft, planTop, planW, planH);

    // Metric perimeter rulers
    ctx.fillStyle = '#7ea3cc';
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let x = 0; x <= settings.planWidthM + 0.001; x += 1) {
      const sx = planLeft + x * pxPerMeter;
      ctx.fillText(`${x}м`, sx, planTop - 6);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = 0; y <= settings.planHeightM + 0.001; y += 1) {
      const sy = planTop + y * pxPerMeter;
      ctx.fillText(`${y}м`, planLeft - 8, sy);
    }

    // Draw Rooms
    for (const room of rooms) {
      const rx = planLeft + room.x * pxPerMeter;
      const ry = planTop + room.y * pxPerMeter;
      const rw = room.width * pxPerMeter;
      const rh = room.height * pxPerMeter;
      const isSelected = room.id === selectedRoomId;

      ctx.fillStyle = room.isWetZone
        ? 'rgba(56, 189, 248, 0.12)'
        : 'rgba(18, 41, 74, 0.55)';
      ctx.fillRect(rx, ry, rw, rh);

      // Architectural walls matching Logo #2 cyan-blue blueprint walls
      ctx.strokeStyle = isSelected ? '#fbbf24' : '#5bc6de';
      ctx.lineWidth = isSelected ? 2.6 : 2.1;
      ctx.strokeRect(rx, ry, rw, rh);

      // Room name & dimensions centered quietly
      const area = (room.width * room.height).toFixed(1);
      ctx.fillStyle = isSelected ? '#fde68a' : '#cbd5e1';
      ctx.font = '600 12px "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(room.name, rx + rw / 2, ry + rh / 2 - 7);

      if (settings.showDimensions) {
        ctx.fillStyle = '#7ea3cc';
        ctx.font = '400 10px "IBM Plex Mono", monospace';
        ctx.fillText(
          `${room.width.toFixed(1)}×${room.height.toFixed(1)} м (${area} м²)`,
          rx + rw / 2,
          ry + rh / 2 + 8
        );
      }

      // Corner resize handle when room is selected
      if (isSelected) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(rx + rw - 5, ry + rh - 5, 10, 10);
        ctx.strokeStyle = '#091426';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx + rw - 5, ry + rh - 5, 10, 10);
      }
    }

    // Room creation drag preview
    if (drag?.kind === 'room-create') {
      const x = Math.min(drag.startX, drag.curX);
      const y = Math.min(drag.startY, drag.curY);
      const w = Math.abs(drag.curX - drag.startX);
      const h = Math.abs(drag.curY - drag.startY);
      const rx = planLeft + x * pxPerMeter;
      const ry = planTop + y * pxPerMeter;
      const rw = w * pxPerMeter;
      const rh = h * pxPerMeter;

      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#38bdf8';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);

      if (w > 0 && h > 0) {
        ctx.fillStyle = '#bae6fd';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${w.toFixed(1)} × ${h.toFixed(1)} м`,
          rx + rw / 2,
          ry + rh / 2
        );
      }
    }

    // Draw Manhattan cable traces (штроби / лінії до щитка)
    if (settings.showRoutes && panelPoint) {
      const activeId = selectedPointId ?? hoveredPointId;

      const sortedRoutes = [...routes].sort((a, b) => {
        if (a.pointId === activeId) return 1;
        if (b.pointId === activeId) return -1;
        return 0;
      });

      sortedRoutes.forEach((route, idx) => {
        if (route.polyline.length < 2) return;
        const isActive = route.pointId === activeId;
        const color = getSectionColor(route.sectionMm2);

        const spread = ((idx % 5) - 2) * 2.2;

        ctx.save();
        ctx.beginPath();
        route.polyline.forEach((node, nIdx) => {
          const pos = toScreen(node.x, node.y);
          const ox = nIdx === 0 || nIdx === route.polyline.length - 1 ? 0 : spread;
          const oy = nIdx === 0 || nIdx === route.polyline.length - 1 ? 0 : spread;
          if (nIdx === 0) {
            ctx.moveTo(pos.sx + ox, pos.sy + oy);
          } else {
            ctx.lineTo(pos.sx + ox, pos.sy + oy);
          }
        });

        ctx.strokeStyle = color;
        ctx.globalAlpha = activeId ? (isActive ? 1 : 0.35) : 0.88;
        ctx.lineWidth = isActive ? 3.2 : route.sectionMm2 >= 4 ? 2.4 : 1.9;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (settings.routingPlane === 'floor' && !isActive) {
          ctx.setLineDash([6, 4]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Corner bend dot on 90° Manhattan turn
        if (route.polyline.length === 3) {
          const bend = toScreen(route.polyline[1].x, route.polyline[1].y);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(bend.sx + spread, bend.sy + spread, isActive ? 3.5 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Route length callout when active/hovered
        if (isActive) {
          const last = route.polyline[route.polyline.length - 1];
          const prev = route.polyline[route.polyline.length - 2];
          const midX = (last.x + prev.x) / 2;
          const midY = (last.y + prev.y) / 2;
          const midPos = toScreen(midX, midY);
          const badgeText = `${route.totalCableLengthM.toFixed(1)} м · ${route.cores}×${route.sectionMm2} мм²`;
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          const tw = ctx.measureText(badgeText).width + 12;
          const th = 19;
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#071120';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(midPos.sx - tw / 2, midPos.sy - th / 2 - 12, tw, th, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, midPos.sx, midPos.sy - 12);
        }

        ctx.restore();
      });
    }

    // Placement ghost preview with live Manhattan trace
    const isPlacementTool =
      tool === 'socket' ||
      tool === 'switch' ||
      tool === 'light' ||
      tool === 'appliance' ||
      tool === 'panel';

    if (isPlacementTool && hoverWorld && !drag) {
      const ghostPos = toScreen(hoverWorld.x, hoverWorld.y);

      if (panelPoint && tool !== 'panel') {
        const panelPos = toScreen(panelPoint.x, panelPoint.y);
        const corner =
          settings.defaultManhattanOrder === 'x-first'
            ? toScreen(hoverWorld.x, panelPoint.y)
            : toScreen(panelPoint.x, hoverWorld.y);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(panelPos.sx, panelPos.sy);
        ctx.lineTo(corner.sx, corner.sy);
        ctx.lineTo(ghostPos.sx, ghostPos.sy);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const distPlan = (
          Math.abs(hoverWorld.x - panelPoint.x) +
          Math.abs(hoverWorld.y - panelPoint.y)
        ).toFixed(1);
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#fde68a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Траса: ${distPlan} м`, ghostPos.sx + 14, ghostPos.sy - 8);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ghostPos.sx, ghostPos.sy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw Electrical Points (ISO / ГОСТ symbols on dark blueprint)
    for (const pt of points) {
      const { sx, sy } = toScreen(pt.x, pt.y);
      const isSelected = pt.id === selectedPointId;
      const isHovered = pt.id === hoveredPointId;
      const route = routeMap.get(pt.id);
      const accent =
        pt.kind === 'panel'
          ? '#fbbf24'
          : route
            ? getSectionColor(route.sectionMm2)
            : '#38bdf8';

      ctx.save();

      // Selection halo
      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(sx, sy, 16, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? 'rgba(251, 191, 36, 0.2)'
          : 'rgba(56, 189, 248, 0.15)';
        ctx.fill();
        if (isSelected) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      if (pt.kind === 'panel') {
        // Distribution Panel (ЩР)
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#091426';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(sx - 14, sy - 10, 28, 20, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#091426';
        ctx.font = '700 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ЩР', sx, sy + 0.5);
      } else if (pt.kind === 'socket') {
        // Socket schematic symbol
        ctx.fillStyle = '#0c1b33';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner semicircle + prong
        ctx.beginPath();
        ctx.arc(sx, sy + 2, 5, Math.PI, 0);
        ctx.moveTo(sx, sy - 3);
        ctx.lineTo(sx, sy - 7);
        ctx.stroke();

        if (pt.posts > 1) {
          ctx.fillStyle = '#f1f5f9';
          ctx.font = '600 9px "IBM Plex Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`×${pt.posts}`, sx + 12, sy - 6);
        }
      } else if (pt.kind === 'switch') {
        // Switch symbol
        ctx.fillStyle = '#0c1b33';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(sx - 2, sy + 2);
        ctx.lineTo(sx + 6, sy - 6);
        ctx.lineTo(sx + 9, sy - 3);
        ctx.stroke();

        if (pt.switchVariant === '2-key') {
          ctx.beginPath();
          ctx.moveTo(sx + 3, sy - 3);
          ctx.lineTo(sx + 6, sy);
          ctx.stroke();
        }
      } else if (pt.kind === 'light') {
        // Light fixture symbol (circle with X)
        ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(sx - 5.5, sy - 5.5);
        ctx.lineTo(sx + 5.5, sy + 5.5);
        ctx.moveTo(sx + 5.5, sy - 5.5);
        ctx.lineTo(sx - 5.5, sy + 5.5);
        ctx.stroke();
      } else if (pt.kind === 'appliance') {
        // Direct power outlet
        ctx.fillStyle = '#0c1b33';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(sx - 10, sy - 10, 20, 20, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(sx + 1, sy - 6);
        ctx.lineTo(sx - 4, sy + 1);
        ctx.lineTo(sx, sy + 1);
        ctx.lineTo(sx - 1, sy + 6);
        ctx.lineTo(sx + 4, sy - 1);
        ctx.lineTo(sx, sy - 1);
        ctx.closePath();
        ctx.fill();
      }

      // Label under point
      if (settings.showLabels || isSelected || isHovered) {
        ctx.font = isSelected
          ? '600 10px "Manrope", sans-serif'
          : '500 9.5px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const text = pt.label;
        const tw = ctx.measureText(text).width + 8;
        ctx.fillStyle = 'rgba(9, 20, 38, 0.88)';
        ctx.fillRect(sx - tw / 2, sy + 12, tw, 14);
        ctx.fillStyle = isSelected ? '#fde68a' : '#e2e8f0';
        ctx.fillText(text, sx, sy + 13.5);
      }

      ctx.restore();
    }
  }, [
    size,
    offset,
    pxPerMeter,
    rooms,
    points,
    routes,
    routeMap,
    panelPoint,
    settings,
    selectedPointId,
    selectedRoomId,
    hoveredPointId,
    hoverWorld,
    tool,
    drag,
    toScreen,
  ]);

  const cursorClass = spacePressed || drag?.kind === 'pan'
    ? 'cursor-grabbing'
    : tool === 'select'
      ? 'cursor-default'
      : tool === 'erase'
        ? 'cursor-not-allowed'
        : 'cursor-crosshair';

  const toolHint = useMemo(() => {
    switch (tool) {
      case 'select':
        return 'Клік — обрати · Перетягування — перемістити точку або кімнату · Space+перетягування — навігація';
      case 'room':
        return 'Протягніть по сітці, щоб окреслити нову кімнату';
      case 'panel':
        return 'Клікніть по сітці, щоб встановити або перемістити розподільчий щиток ЩР';
      case 'erase':
        return 'Клікніть по точці або кімнаті для видалення';
      default:
        return `Клікніть по сітці, щоб додати: ${activePreset.name} (${activePreset.powerW} Вт)`;
    }
  }, [tool, activePreset]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full overflow-hidden bg-[#071120] select-none"
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${cursorClass}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setHoverWorld(null);
          setHoveredPointId(null);
          if (drag) handleMouseUp();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Top-left subtle tool guidance */}
      <div className="pointer-events-none absolute top-3 left-3 bg-[#0d1b32]/95 border border-[#1e3a5f] rounded-md px-3 py-1.5 text-xs text-slate-300 max-w-xl truncate">
        {toolHint}
      </div>

      {/* Top-right compact undo/redo & zoom controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1 bg-[#0d1b32]/95 border border-[#1e3a5f] rounded-md p-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Скасувати (Ctrl+Z)"
          className="p-1.5 text-slate-300 hover:text-slate-50 hover:bg-[#1a3358] rounded disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Повторити (Ctrl+Shift+Z)"
          className="p-1.5 text-slate-300 hover:text-slate-50 hover:bg-[#1a3358] rounded disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-[#1e3a5f] mx-0.5" />
        <button
          type="button"
          onClick={() =>
            setPxPerMeter((p) => Math.max(MIN_PX_PER_METER, p - 10))
          }
          title="Зменшити"
          className="p-1.5 text-slate-300 hover:text-slate-50 hover:bg-[#1a3358] rounded cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-xs font-mono tabular-nums text-slate-300 min-w-[44px] text-center">
          {Math.round((pxPerMeter / 68) * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            setPxPerMeter((p) => Math.min(MAX_PX_PER_METER, p + 10))
          }
          title="Збільшити"
          className="p-1.5 text-slate-300 hover:text-slate-50 hover:bg-[#1a3358] rounded cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={fitToView}
          title="Вмістити план"
          className="p-1.5 text-slate-300 hover:text-slate-50 hover:bg-[#1a3358] rounded cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom bar: Cross-section color legend + live coordinates */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-4">
        <div className="bg-[#0d1b32]/95 border border-[#1e3a5f] rounded-md px-3 py-1.5 flex items-center gap-4 text-xs text-slate-200 overflow-x-auto">
          <span className="font-medium text-slate-400 whitespace-nowrap">
            Переріз штроб:
          </span>
          {[
            { sec: 1.5, label: '1.5 мм² (світло)' },
            { sec: 2.5, label: '2.5 мм² (розетки)' },
            { sec: 4, label: '4.0 мм² (до 5.5 кВт)' },
            { sec: 6, label: '6.0 мм² (плита)' },
          ].map((item) => (
            <span
              key={item.sec}
              className="inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px]"
            >
              <span
                className="inline-block w-3.5 h-0.5 rounded-full"
                style={{ backgroundColor: getSectionColor(item.sec) }}
              />
              {item.label}
            </span>
          ))}
        </div>

        <div className="bg-[#0d1b32]/95 border border-[#1e3a5f] rounded-md px-3 py-1.5 text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap">
          {hoverWorld
            ? `X: ${hoverWorld.x.toFixed(2)} м  ·  Y: ${hoverWorld.y.toFixed(2)} м`
            : `Сітка: ${settings.gridStepM} м · ${settings.planWidthM}×${settings.planHeightM} м`}
        </div>
      </div>
    </div>
  );
}
