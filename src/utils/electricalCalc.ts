import { DEFAULT_PRICES_UAH } from '../data/presets';
import {
  CableSummaryBySection,
  CalculatedRoute,
  ConductorMaterial,
  ElectricalPoint,
  MaterialRow,
  ProjectSettings,
  ProjectSummary,
  RoomRect,
} from '../types/electrical';

interface CableStandard {
  sectionMm2: number;
  maxCurrentCu: number; // ПУЕ concealed in wall / conduit (A)
  maxCurrentAl: number;
  breakerCu: number;
  breakerAl: number;
}

const CABLE_STANDARDS: CableStandard[] = [
  { sectionMm2: 1.5, maxCurrentCu: 15, maxCurrentAl: 0, breakerCu: 10, breakerAl: 0 },
  { sectionMm2: 2.5, maxCurrentCu: 21, maxCurrentAl: 16, breakerCu: 16, breakerAl: 10 },
  { sectionMm2: 4.0, maxCurrentCu: 27, maxCurrentAl: 21, breakerCu: 25, breakerAl: 16 },
  { sectionMm2: 6.0, maxCurrentCu: 34, maxCurrentAl: 26, breakerCu: 32, breakerAl: 25 },
  { sectionMm2: 10.0, maxCurrentCu: 50, maxCurrentAl: 38, breakerCu: 40, breakerAl: 32 },
  { sectionMm2: 16.0, maxCurrentCu: 68, maxCurrentAl: 52, breakerCu: 50, breakerAl: 40 },
];

export const SECTION_COLORS: Record<number, string> = {
  1.5: '#fbbf24', // Amber 400 — lighting / switches (matches Logo #2 gold trace)
  2.5: '#38bdf8', // Sky 400 — general sockets (matches Logo #2 blueprint walls)
  4: '#a78bfa', // Violet 400 — high power 3.5–5.5 kW
  6: '#f87171', // Red 400 — heavy cooktop / oven
  10: '#fb7185', // Rose 400
  16: '#94a3b8', // Slate 400
};

export function getSectionColor(sectionMm2: number): string {
  return SECTION_COLORS[sectionMm2] ?? '#38bdf8';
}

/**
 * Nominal conductor core diameter in mm from cross-section area S (mm²):
 * d = 2 * sqrt(S / pi)
 */
export function calcDiameterMm(sectionMm2: number): number {
  return Number((2 * Math.sqrt(sectionMm2 / Math.PI)).toFixed(2));
}

export function findRoomForPoint(
  point: { x: number; y: number },
  rooms: RoomRect[]
): RoomRect | null {
  for (const room of rooms) {
    if (
      point.x >= room.x - 0.01 &&
      point.x <= room.x + room.width + 0.01 &&
      point.y >= room.y - 0.01 &&
      point.y <= room.y + room.height + 0.01
    ) {
      return room;
    }
  }
  return null;
}

function getResistivity(material: ConductorMaterial): number {
  // Ohm * mm² / m at working temp
  return material === 'copper' ? 0.0175 : 0.028;
}

function getCableBrandPrefix(material: ConductorMaterial): string {
  return material === 'copper' ? 'ВВГнг-LS' : 'АВВГнг';
}

function calcVoltageDropPct(
  lengthM: number,
  currentA: number,
  sectionMm2: number,
  voltageV: number,
  phases: 1 | 3,
  material: ConductorMaterial
): number {
  if (currentA <= 0 || lengthM <= 0 || sectionMm2 <= 0) return 0;
  const rho = getResistivity(material);
  // Single-phase: factor 2 (phase + neutral); 3-phase: sqrt(3)
  const factor = phases === 3 ? Math.sqrt(3) : 2;
  const deltaU = (factor * rho * lengthM * currentA) / sectionMm2;
  return (deltaU / voltageV) * 100;
}

export function calculateProject(
  rooms: RoomRect[],
  points: ElectricalPoint[],
  settings: ProjectSettings,
  customPrices: Record<string, number> = {}
): ProjectSummary {
  const panel = points.find((p) => p.kind === 'panel') ?? null;
  const nonPanelPoints = points.filter((p) => p.kind !== 'panel');

  const routes: CalculatedRoute[] = [];

  for (const pt of nonPanelPoints) {
    const room = findRoomForPoint(pt, rooms);
    const roomName = room ? room.name : 'Поза кімнатою';
    const isWetZone = Boolean(room?.isWetZone);

    // Manhattan orthogonal path from panel -> point
    const panelX = panel ? panel.x : 0;
    const panelY = panel ? panel.y : 0;
    const panelHeight = panel ? panel.mountHeightM : 1.5;

    const order = pt.manhattanOrder ?? settings.defaultManhattanOrder;
    const corner =
      order === 'x-first'
        ? { x: pt.x, y: panelY }
        : { x: panelX, y: pt.y };

    const polyline = panel
      ? [
          { x: panelX, y: panelY },
          ...(Math.abs(panelX - pt.x) > 0.001 && Math.abs(panelY - pt.y) > 0.001
            ? [corner]
            : []),
          { x: pt.x, y: pt.y },
        ]
      : [{ x: pt.x, y: pt.y }];

    const dx = Math.abs(pt.x - panelX);
    const dy = Math.abs(pt.y - panelY);
    const horizontalLengthM = panel ? Number((dx + dy).toFixed(2)) : 0;

    // Vertical wall drops/rises based on ceiling or floor routing plane
    const ceil = Math.max(settings.ceilingHeightM, pt.mountHeightM, panelHeight);
    let verticalLengthM = 0;
    if (panel) {
      if (settings.routingPlane === 'ceiling') {
        const panelRise = Math.max(0, ceil - panelHeight);
        const pointDrop = Math.max(0, ceil - pt.mountHeightM);
        verticalLengthM = Number((panelRise + pointDrop).toFixed(2));
      } else {
        const panelDrop = Math.max(0, panelHeight);
        const pointRise = Math.max(0, pt.mountHeightM);
        verticalLengthM = Number((panelDrop + pointRise).toFixed(2));
      }
    }

    // Wall chase length: vertical drops on walls (for ceiling routing, ceiling runs are in corrugated pipe;
    // for floor routing, floor runs are in screed, wall verticals are chased)
    const chaseLengthM = verticalLengthM;

    const rawCableLengthM = panel
      ? Number(
          (horizontalLengthM + verticalLengthM + settings.terminationExtraM).toFixed(2)
        )
      : 0;
    const totalCableLengthM = panel
      ? Number((rawCableLengthM * (1 + settings.reservePct / 100)).toFixed(2))
      : 0;

    // Electrical load & current calculation
    const effectiveVoltage = pt.phases === 3 ? 400 : settings.voltageV;
    const cosPhi = Math.max(0.5, Math.min(1, settings.powerFactor));
    const currentA =
      pt.powerW > 0
        ? pt.phases === 3
          ? pt.powerW / (Math.sqrt(3) * effectiveVoltage * cosPhi)
          : pt.powerW / (effectiveVoltage * cosPhi)
        : 0;

    // Minimum required section by PUE rules:
    // Lighting/switch -> min 1.5 mm² Cu (2.5 mm² Al)
    // Sockets/appliances -> min 2.5 mm² Cu (4.0 mm² Al)
    const minSectionByType =
      pt.kind === 'light' || pt.kind === 'switch'
        ? settings.material === 'copper'
          ? 1.5
          : 2.5
        : settings.material === 'copper'
          ? 2.5
          : 4.0;

    // Choose initial standard based on ampacity & minimum type requirement
    let chosenIdx = CABLE_STANDARDS.findIndex((std) => {
      const ampacity =
        settings.material === 'copper' ? std.maxCurrentCu : std.maxCurrentAl;
      return std.sectionMm2 >= minSectionByType && ampacity >= currentA * 1.1;
    });
    if (chosenIdx === -1) chosenIdx = CABLE_STANDARDS.length - 1;

    // Verify voltage drop and bump section if needed
    const allowedDrop =
      pt.kind === 'light' || pt.kind === 'switch'
        ? Math.min(settings.maxVoltageDropPct, 3.0)
        : settings.maxVoltageDropPct;

    let voltageDropBumped = false;
    let voltageDropPct = calcVoltageDropPct(
      rawCableLengthM,
      currentA,
      CABLE_STANDARDS[chosenIdx].sectionMm2,
      effectiveVoltage,
      pt.phases,
      settings.material
    );

    while (
      voltageDropPct > allowedDrop &&
      chosenIdx < CABLE_STANDARDS.length - 1
    ) {
      chosenIdx++;
      voltageDropBumped = true;
      voltageDropPct = calcVoltageDropPct(
        rawCableLengthM,
        currentA,
        CABLE_STANDARDS[chosenIdx].sectionMm2,
        effectiveVoltage,
        pt.phases,
        settings.material
      );
    }

    const chosen = CABLE_STANDARDS[chosenIdx];
    const cores = pt.phases === 3 ? 5 : 3;
    const brand = getCableBrandPrefix(settings.material);
    const cableKey = `cable-${settings.material}-${cores}x${chosen.sectionMm2}`;
    const cableSpec = `${brand} ${cores}×${chosen.sectionMm2} мм²`;
    const breakerRatingA =
      settings.material === 'copper' ? chosen.breakerCu : chosen.breakerAl;
    const curve = pt.kind === 'light' || pt.kind === 'switch' ? 'B' : 'C';
    const breakerSpec = `${curve}${breakerRatingA}`;
    const needsRcd =
      isWetZone || pt.kind === 'socket' || pt.kind === 'appliance';

    routes.push({
      pointId: pt.id,
      label: pt.label,
      kind: pt.kind,
      roomName,
      isWetZone,
      powerW: pt.powerW,
      posts: pt.posts,
      mountHeightM: pt.mountHeightM,
      phases: pt.phases,
      polyline,
      horizontalLengthM,
      verticalLengthM,
      chaseLengthM,
      rawCableLengthM,
      totalCableLengthM,
      currentA: Number(currentA.toFixed(2)),
      cores,
      sectionMm2: chosen.sectionMm2,
      diameterMm: calcDiameterMm(chosen.sectionMm2),
      cableKey,
      cableSpec,
      voltageDropPct: Number(voltageDropPct.toFixed(2)),
      breakerRatingA,
      breakerSpec,
      needsRcd,
      voltageDropBumped,
    });
  }

  // Group cables by spec / cross-section
  const cableMap = new Map<string, CableSummaryBySection>();
  for (const r of routes) {
    const existing = cableMap.get(r.cableKey);
    if (existing) {
      existing.routeCount += 1;
      existing.horizontalM = Number(
        (existing.horizontalM + r.horizontalLengthM).toFixed(2)
      );
      existing.verticalM = Number(
        (existing.verticalM + r.verticalLengthM).toFixed(2)
      );
      existing.totalLengthM = Number(
        (existing.totalLengthM + r.totalCableLengthM).toFixed(2)
      );
    } else {
      cableMap.set(r.cableKey, {
        cableKey: r.cableKey,
        cableSpec: r.cableSpec,
        cores: r.cores,
        sectionMm2: r.sectionMm2,
        diameterMm: r.diameterMm,
        routeCount: 1,
        horizontalM: r.horizontalLengthM,
        verticalM: r.verticalLengthM,
        totalLengthM: r.totalCableLengthM,
        color: getSectionColor(r.sectionMm2),
      });
    }
  }

  const cablesBySection = Array.from(cableMap.values()).sort(
    (a, b) => a.sectionMm2 - b.sectionMm2 || a.cores - b.cores
  );

  // Build full Bill of Materials (Відомість матеріалів)
  const getPrice = (id: string, fallback: number): number =>
    customPrices[id] !== undefined
      ? customPrices[id]
      : DEFAULT_PRICES_UAH[id] ?? fallback;

  const materials: MaterialRow[] = [];

  // 1. Cables
  for (const c of cablesBySection) {
    const qty = Math.ceil(c.totalLengthM); // round up to whole meters for purchasing
    const price = getPrice(c.cableKey, 50);
    materials.push({
      id: c.cableKey,
      category: 'cable',
      categoryLabel: 'Кабельна продукція',
      name: `Кабель ${c.cableSpec}`,
      spec: `Ø жили ${c.diameterMm} мм · ${c.routeCount} лін. (розрах. ${c.totalLengthM.toFixed(1)} м)`,
      unit: 'м',
      quantity: qty,
      unitPriceUah: price,
      totalUah: Number((qty * price).toFixed(2)),
      sectionMm2: c.sectionMm2,
    });
  }

  // 2. Electrical accessories (sockets, switches, backboxes, junction boxes)
  const socketPoints = nonPanelPoints.filter((p) => p.kind === 'socket');
  const totalSocketPosts = socketPoints.reduce((acc, p) => acc + p.posts, 0);
  const switches1 = nonPanelPoints.filter(
    (p) => p.kind === 'switch' && (p.switchVariant ?? '1-key') === '1-key'
  ).length;
  const switches2 = nonPanelPoints.filter(
    (p) => p.kind === 'switch' && p.switchVariant === '2-key'
  ).length;
  const switchesPass = nonPanelPoints.filter(
    (p) => p.kind === 'switch' && p.switchVariant === 'pass-through'
  ).length;
  const totalSwitches = switches1 + switches2 + switchesPass;
  const totalLights = nonPanelPoints.filter((p) => p.kind === 'light').length;
  const totalAppliances = nonPanelPoints.filter(
    (p) => p.kind === 'appliance'
  ).length;
  const totalBackboxes = totalSocketPosts + totalSwitches;

  if (totalSocketPosts > 0) {
    const price = getPrice('acc-socket', 165);
    materials.push({
      id: 'acc-socket',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Розетка силова із заземленням (16А)',
      spec: `${socketPoints.length} точок встановлення`,
      unit: 'шт',
      quantity: totalSocketPosts,
      unitPriceUah: price,
      totalUah: totalSocketPosts * price,
    });
  }

  if (switches1 > 0) {
    const price = getPrice('acc-switch-1', 145);
    materials.push({
      id: 'acc-switch-1',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Вимикач 1-клавішний (10А)',
      spec: 'Прихований монтаж',
      unit: 'шт',
      quantity: switches1,
      unitPriceUah: price,
      totalUah: switches1 * price,
    });
  }

  if (switches2 > 0) {
    const price = getPrice('acc-switch-2', 185);
    materials.push({
      id: 'acc-switch-2',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Вимикач 2-клавішний (10А)',
      spec: 'Прихований монтаж',
      unit: 'шт',
      quantity: switches2,
      unitPriceUah: price,
      totalUah: switches2 * price,
    });
  }

  if (switchesPass > 0) {
    const price = getPrice('acc-switch-pass', 210);
    materials.push({
      id: 'acc-switch-pass',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Вимикач прохідний (10А)',
      spec: 'Прихований монтаж',
      unit: 'шт',
      quantity: switchesPass,
      unitPriceUah: price,
      totalUah: switchesPass * price,
    });
  }

  if (totalAppliances > 0) {
    const price = getPrice('acc-power-outlet', 420);
    materials.push({
      id: 'acc-power-outlet',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Клемна коробка / силовий вивід',
      spec: 'Пряме підключення потужних приладів',
      unit: 'шт',
      quantity: totalAppliances,
      unitPriceUah: price,
      totalUah: totalAppliances * price,
    });
  }

  if (totalBackboxes > 0) {
    const price = getPrice('acc-backbox', 18);
    materials.push({
      id: 'acc-backbox',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Підрозетник Ø68×45 мм (монтажна коробка)',
      spec: 'По кількості постів розеток і вимикачів',
      unit: 'шт',
      quantity: totalBackboxes,
      unitPriceUah: price,
      totalUah: totalBackboxes * price,
    });
  }

  const junctionBoxes = Math.max(
    0,
    rooms.filter((r) =>
      nonPanelPoints.some((p) => findRoomForPoint(p, [r]) !== null)
    ).length
  );
  if (junctionBoxes > 0) {
    const price = getPrice('acc-junction', 45);
    materials.push({
      id: 'acc-junction',
      category: 'accessories',
      categoryLabel: 'Електрофурнітура',
      name: 'Розподільча коробка 85×85 мм',
      spec: '1 коробка на активне приміщення',
      unit: 'шт',
      quantity: junctionBoxes,
      unitPriceUah: price,
      totalUah: junctionBoxes * price,
    });
  }

  // 3. Distribution panel & breakers
  // Group lighting & regular sockets realistically into circuit breakers,
  // while heavy loads (>= 2000W) each get a dedicated breaker!
  const breakerCounts = new Map<number, number>();
  let lightGroupCount = 0;
  let generalSocketPowerSum = 0;

  for (const r of routes) {
    if (r.kind === 'light' || r.kind === 'switch') {
      lightGroupCount++;
    } else if (r.powerW >= 2000 || r.kind === 'appliance') {
      breakerCounts.set(
        r.breakerRatingA,
        (breakerCounts.get(r.breakerRatingA) ?? 0) + 1
      );
    } else {
      generalSocketPowerSum += r.powerW;
    }
  }

  if (lightGroupCount > 0) {
    const lightBreakers = Math.max(1, Math.ceil(lightGroupCount / 6));
    breakerCounts.set(10, (breakerCounts.get(10) ?? 0) + lightBreakers);
  }
  if (generalSocketPowerSum > 0) {
    const socketBreakers = Math.max(1, Math.ceil(generalSocketPowerSum / 3200));
    breakerCounts.set(16, (breakerCounts.get(16) ?? 0) + socketBreakers);
  }

  const sortedBreakers = Array.from(breakerCounts.entries()).sort(
    (a, b) => a[0] - b[0]
  );
  let totalModules = 0;

  for (const [rating, qty] of sortedBreakers) {
    const id = `panel-breaker-${rating}`;
    const price = getPrice(id, 180);
    const curve = rating <= 10 ? 'B' : 'C';
    totalModules += qty;
    materials.push({
      id,
      category: 'panel',
      categoryLabel: 'Щиток та автоматика',
      name: `Автоматичний вимикач 1P ${curve}${rating} (6 кА)`,
      spec: rating <= 10 ? 'Групи освітлення' : 'Силові та розеткові лінії',
      unit: 'шт',
      quantity: qty,
      unitPriceUah: price,
      totalUah: qty * price,
    });
  }

  if (routes.length > 0) {
    const rcdCount = Math.max(
      1,
      Math.ceil(routes.filter((r) => r.needsRcd).length / 5)
    );
    const rcdPrice = getPrice('panel-rcd', 1250);
    totalModules += rcdCount * 2;
    materials.push({
      id: 'panel-rcd',
      category: 'panel',
      categoryLabel: 'Щиток та автоматика',
      name: 'ПЗВ (УЗО) 40А 30мА тип A (2P)',
      spec: 'Захист розеток та вологих зон',
      unit: 'шт',
      quantity: rcdCount,
      unitPriceUah: rcdPrice,
      totalUah: rcdCount * rcdPrice,
    });

    const relayPrice = getPrice('panel-relay', 1480);
    totalModules += 2;
    materials.push({
      id: 'panel-relay',
      category: 'panel',
      categoryLabel: 'Щиток та автоматика',
      name: 'Реле контролю напруги 40А (2P)',
      spec: 'Захист від перепадів мережі',
      unit: 'шт',
      quantity: 1,
      unitPriceUah: relayPrice,
      totalUah: relayPrice,
    });

    // Main input breaker + 20% spare modules, rounded to standard enclosure sizes (12/18/24/36/48)
    const neededModules = Math.ceil((totalModules + 2) * 1.25);
    const standardSizes = [12, 18, 24, 36, 48, 72];
    const enclosureSize =
      standardSizes.find((s) => s >= neededModules) ?? 72;
    const encPrice = getPrice('panel-enclosure', 1650);
    materials.push({
      id: 'panel-enclosure',
      category: 'panel',
      categoryLabel: 'Щиток та автоматика',
      name: `Корпус розподільчого щитка на ${enclosureSize} модулів`,
      spec: `Вбудований · зайнято ~${totalModules + 2} мод.`,
      unit: 'шт',
      quantity: 1,
      unitPriceUah: encPrice,
      totalUah: encPrice,
    });
  }

  // 4. Chasing & consumables
  const totalCableM = Number(
    routes.reduce((acc, r) => acc + r.totalCableLengthM, 0).toFixed(1)
  );
  const totalChaseM = Number(
    routes.reduce((acc, r) => acc + r.chaseLengthM, 0).toFixed(1)
  );

  if (totalCableM > 0) {
    const corrugatedM = Math.ceil(
      routes.reduce((acc, r) => acc + r.horizontalLengthM, 0) * 1.05
    );
    if (corrugatedM > 0) {
      const price = getPrice('chase-corrugated', 14);
      materials.push({
        id: 'chase-corrugated',
        category: 'chasing',
        categoryLabel: 'Штроблення та витратні',
        name: 'Гофротруба ПВХ Ø20 мм із зондом',
        spec:
          settings.routingPlane === 'ceiling'
            ? 'Прокладання трас по стелі'
            : 'Прокладання трас у стяжці підлоги',
        unit: 'м',
        quantity: corrugatedM,
        unitPriceUah: price,
        totalUah: corrugatedM * price,
      });
    }

    const chaseQty = Math.ceil(totalChaseM);
    if (chaseQty > 0) {
      const chasePrice = getPrice('chase-work', 120);
      materials.push({
        id: 'chase-work',
        category: 'chasing',
        categoryLabel: 'Штроблення та витратні',
        name: 'Штроблення стін під вертикальні опуски',
        spec: `Сумарна висота вертикальних штроб (${totalChaseM.toFixed(1)} м)`,
        unit: 'м.п.',
        quantity: chaseQty,
        unitPriceUah: chasePrice,
        totalUah: chaseQty * chasePrice,
      });
    }

    const plasterBags = Math.max(1, Math.ceil((totalChaseM + totalBackboxes * 0.4) / 25));
    const plasterPrice = getPrice('chase-plaster', 240);
    materials.push({
      id: 'chase-plaster',
      category: 'chasing',
      categoryLabel: 'Штроблення та витратні',
      name: 'Гіпсова суміш / алебастр для фіксації (25 кг)',
      spec: 'Закладання штроб та вмазування підрозетників',
      unit: 'міш.',
      quantity: plasterBags,
      unitPriceUah: plasterPrice,
      totalUah: plasterBags * plasterPrice,
    });
  }

  const totalPowerW = nonPanelPoints.reduce((acc, p) => acc + p.powerW, 0);
  const totalAreaM2 = Number(
    rooms.reduce((acc, r) => acc + r.width * r.height, 0).toFixed(1)
  );
  const estimatedCostUah = Number(
    materials.reduce((acc, m) => acc + m.totalUah, 0).toFixed(2)
  );

  return {
    routes,
    cablesBySection,
    materials,
    totalCableM,
    totalChaseM,
    totalPowerW,
    totalSocketPoints: socketPoints.length,
    totalSocketPosts,
    totalSwitches,
    totalLights,
    totalAppliances,
    totalBackboxes,
    totalAreaM2,
    estimatedCostUah,
    panelExists: Boolean(panel),
  };
}

export function exportMaterialsToCsv(
  summary: ProjectSummary,
  projectName: string
): void {
  const headers = [
    'Категорія',
    'Найменування матеріалу',
    'Характеристики',
    'Од. вим.',
    'Кількість',
    'Ціна за од. (грн)',
    'Сума (грн)',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = summary.materials.map((m) => [
    m.categoryLabel,
    m.name,
    m.spec,
    m.unit,
    m.quantity,
    m.unitPriceUah,
    m.totalUah,
  ]);

  rows.push([
    'РАЗОМ',
    `Орієнтовна вартість проєкту: ${projectName}`,
    `Загальна довжина кабелю: ${summary.totalCableM} м · Точок: ${summary.routes.length}`,
    '',
    '',
    '',
    summary.estimatedCostUah,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = projectName
    .toLowerCase()
    .replace(/[^a-zа-яіїєґ0-9]+/gi, '_')
    .replace(/^_|_$/g, '');
  link.download = `vidomist_${safeName || 'elektromerezha'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
