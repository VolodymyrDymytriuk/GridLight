export type PointKind = 'panel' | 'socket' | 'switch' | 'light' | 'appliance';

export type SwitchVariant = '1-key' | '2-key' | 'pass-through';

export type ConductorMaterial = 'copper' | 'aluminum';

export type RoutingPlane = 'ceiling' | 'floor';

export type ManhattanOrder = 'x-first' | 'y-first';

export type EditorTool =
  | 'select'
  | 'room'
  | 'socket'
  | 'switch'
  | 'light'
  | 'appliance'
  | 'panel'
  | 'erase';

export type ActiveTab = 'plan' | 'circuits' | 'materials' | 'settings';

export interface RoomRect {
  id: string;
  name: string;
  x: number; // meters
  y: number; // meters
  width: number; // meters
  height: number; // meters
  isWetZone?: boolean;
}

export interface ElectricalPoint {
  id: string;
  kind: PointKind;
  label: string;
  x: number; // meters
  y: number; // meters
  powerW: number;
  posts: number; // gang count for sockets (1-4), 1 for others
  switchVariant?: SwitchVariant;
  mountHeightM: number; // height from floor in meters
  phases: 1 | 3;
  manhattanOrder?: ManhattanOrder;
}

export interface ProjectSettings {
  projectName: string;
  planWidthM: number;
  planHeightM: number;
  gridStepM: 0.25 | 0.5 | 1;
  ceilingHeightM: number;
  voltageV: 230 | 400;
  material: ConductorMaterial;
  powerFactor: number;
  maxVoltageDropPct: number;
  routingPlane: RoutingPlane;
  defaultManhattanOrder: ManhattanOrder;
  reservePct: number;
  terminationExtraM: number;
  showRoutes: boolean;
  showDimensions: boolean;
  showLabels: boolean;
}

export interface AppliancePreset {
  id: string;
  name: string;
  kind: Exclude<PointKind, 'panel'>;
  powerW: number;
  posts: number;
  mountHeightM: number;
  phases: 1 | 3;
  switchVariant?: SwitchVariant;
}

export interface CalculatedRoute {
  pointId: string;
  label: string;
  kind: PointKind;
  roomName: string;
  isWetZone: boolean;
  powerW: number;
  posts: number;
  mountHeightM: number;
  phases: 1 | 3;
  polyline: Array<{ x: number; y: number }>;
  horizontalLengthM: number;
  verticalLengthM: number;
  chaseLengthM: number;
  rawCableLengthM: number;
  totalCableLengthM: number;
  currentA: number;
  cores: number;
  sectionMm2: number;
  diameterMm: number;
  cableKey: string;
  cableSpec: string;
  voltageDropPct: number;
  breakerRatingA: number;
  breakerSpec: string;
  needsRcd: boolean;
  voltageDropBumped: boolean;
}

export interface CableSummaryBySection {
  cableKey: string;
  cableSpec: string;
  cores: number;
  sectionMm2: number;
  diameterMm: number;
  routeCount: number;
  horizontalM: number;
  verticalM: number;
  totalLengthM: number;
  color: string;
}

export type MaterialCategory = 'cable' | 'accessories' | 'panel' | 'chasing';

export interface MaterialRow {
  id: string;
  category: MaterialCategory;
  categoryLabel: string;
  name: string;
  spec: string;
  unit: string;
  quantity: number;
  unitPriceUah: number;
  totalUah: number;
  sectionMm2?: number;
}

export interface ProjectSummary {
  routes: CalculatedRoute[];
  cablesBySection: CableSummaryBySection[];
  materials: MaterialRow[];
  totalCableM: number;
  totalChaseM: number;
  totalPowerW: number;
  totalSocketPoints: number;
  totalSocketPosts: number;
  totalSwitches: number;
  totalLights: number;
  totalAppliances: number;
  totalBackboxes: number;
  totalAreaM2: number;
  estimatedCostUah: number;
  panelExists: boolean;
}

export interface FloorPlanProject {
  rooms: RoomRect[];
  points: ElectricalPoint[];
  settings: ProjectSettings;
  customPrices: Record<string, number>;
}
