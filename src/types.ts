export type HallId =
  | "1.1H"
  | "2.1H"
  | "3H"
  | "4.1H"
  | "5.1H"
  | "6.1H"
  | "7.1H"
  | "8.1H"
  | "NH"
  | "TBD";

export type KnownHall = Exclude<HallId, "TBD">;

export type OriginId = "west" | "north" | "east" | "south" | "central";

/** CP33 官方入场通道：普通票（7.1H 安检检票）/ 特殊着装 COSER 普票（东登录厅）/ VIP（2.1H–1.1H 之间，含特殊着装 VIP） */
export type EntryChannel = "regular" | "coser" | "vip";

/** 离场馆间出口（CP33 官方《游客离场路线》四个馆间出口，约 15:00 分时） */
export type ExitPortalId = "west-4-5" | "sw-5-6" | "north-3-nh" | "east-1-8";

/** 返程离场方式：reference=CP33 官方馆间出口（约 15:00 分时切换）；portal=从入场检票口原路（简化） */
export type ExitMode = "reference" | "portal";

/** 到达方式（头）：地铁 / 公交接驳 / 出租网约车 / 停车场 */
export type ArrivalMode = "metro" | "bus" | "taxi" | "parking";

/** 离场方式（尾）：地铁 / 公交接驳 / 出租网约车 / 停车场 / 闲逛到自然闭馆 */
export type DepartureMode = "metro" | "bus" | "taxi" | "parking" | "wander";

export type Category =
  | "enterprise"
  | "zone"
  | "stage"
  | "special"
  | "service"
  | "custom";

export type Priority = "must" | "high" | "normal" | "low";

export type Verified = "official" | "official-zone" | "official-corp" | "user";

export type BudgetCategory = "book" | "goods" | "food" | "transport" | "other";

export type OrderMode = "distance" | "priority" | "custom";

export type Crowd = "calm" | "normal" | "busy";

export type DayId = "day1" | "day2";

export type AttendMode = "day1" | "day2" | "both";

export type TicketId = "regular" | "vip";

export type TicketStatus = "have" | "waiting";

export interface TimeWindow {
  /** "HH:MM" 24h, Asia/Shanghai */
  start?: string;
  end?: string;
  label?: string;
}

export interface BudgetItem {
  category: BudgetCategory;
  amount: number;
  bought: boolean;
}

export interface Stop {
  uid: string;
  poiId?: string;
  name: string;
  category: Category;
  hall: HallId;
  block?: string;
  boothCode?: string;
  /** 馆内示意坐标：u 沿展馆长轴，v 沿短轴，范围约 [-1, 1] */
  u?: number;
  v?: number;
  /** 像素实测并仿射标定后的全局底图坐标（优先于 u/v，不受 hallToGlobal 钳位影响） */
  gx?: number;
  gy?: number;
  desc?: string;
  sourceUrl?: string;
  sourceLabel?: string;
  verified: Verified;
  priority: Priority;
  dwellMin: number;
  window?: TimeWindow | null;
  note?: string;
  budget?: BudgetItem | null;
  custom?: boolean;
  /** 手动标记为热门 / 易排长队或售罄，「按优先级」排序时置于最前 */
  hot?: boolean;
  /** 展后复盘 / 现场打卡：标记该站点是否已逛 */
  visited?: boolean;
  /** 是否为专区 / 街道巡礼计划（计划在此较长时间停留） */
  isTour?: boolean;
  /** 巡礼所含摊位数（来自 CPP / 终宣统计） */
  tourBoothCount?: number;
  /** 巡礼排号跨度（如 "捌X37–捌Y20"） */
  tourSpan?: string;
}

export interface CatalogPoi {
  id: string;
  name: string;
  subtitle: string;
  aliases: string[];
  category: Category;
  hall: HallId;
  block?: string;
  boothCode?: string;
  desc: string;
  tags: string[];
  verified: Verified;
  sourceLabel: string;
  sourceUrl: string;
  sourceDate?: string;
  defaultPriority: Priority;
  defaultDwell: number;
  featured?: boolean;
  /** 仅用于少数已明确馆内相对位置的条目 */
  u?: number;
  v?: number;
  /** 像素实测并仿射标定后的全局底图坐标（优先于 u/v） */
  gx?: number;
  gy?: number;
}

export interface TripState {
  version: number;
  title: string;
  day: DayId;
  ticket: TicketId;
  /** 是否已拿到票：have=已有票，waiting=等回流/二开（仍按当前票种时间排线） */
  ticketStatus: TicketStatus;
  /** 入场缓冲（排队、安检、找馆），分钟 */
  queueMin: number;
  crowd: Crowd;
  /** 路线起点 / 返程点（参考入口，最终以官方终宣与现场指引为准） */
  origin: OriginId;
  /** 是否启用拥堵避让成本（排队/核验区、入场步行带、中央环道等；默认开启） */
  avoidCrowd: boolean;
  /** 普通票是否走「特殊着装（COSER 普票）」通道（东登录厅），默认否 */
  coser: boolean;
  /** 返程离场方式（默认 reference：参考 CP2025SP 馆间出口并按离场时间切换，示意） */
  exitMode: ExitMode;
  /** 到达交通方式（头，默认 metro） */
  arrivalMode?: ArrivalMode;
  /** 到达落客点 / 地铁出口时间（分钟，Asia/Shanghai；不早于 06:00，地铁按首班到站时间；缺省为按票种开馆时间） */
  arrivalMin?: number;
  /** 离场交通方式（尾，默认 metro；wander 表示闲逛至 17:00 自然闭馆） */
  departureMode?: DepartureMode;
  /** 离场目标方位（可选，默认同 origin） */
  exitOrigin?: OriginId;
  orderMode: OrderMode;
  stops: Stop[];
  isSample: boolean;
}

export interface CustomChecklistItem {
  id: string;
  label: string;
  group: "docs" | "gear";
}

export interface ChecklistState {
  checked: Record<string, boolean>;
  customItems: CustomChecklistItem[];
}

export interface GateRef {
  hall: KnownHall;
  id: string;
  index: number;
  side: string;
  label: string;
}

export interface RouteLeg {
  fromHub: boolean;
  toHub: boolean;
  fromStopUid?: string;
  toStopUid?: string;
  /** 几何估算步行距离（米）：不含拥堵倍率与 14 m 穿门折算，供 UI 展示 */
  distanceM: number;
  /** 寻路总代价（米）：含拥堵权重与 14 m 穿门折算，用于选路、排序与耗时 */
  costM?: number;
  /** 拥堵折算后的预估步行时间（分钟） */
  walkMin: number;
  sameHall: boolean;
  fromHall: HallId;
  toHall: HallId;
  /** 地图坐标点列：已按馆门进出、绕开建筑障碍并简化 */
  points: Array<{ x: number; y: number }>;
  gateOut?: GateRef | null;
  gateIn?: GateRef | null;
  via: "entry" | "corridor" | "same-hall" | "return";
  /** 起点 / 返程段使用的 CP33 游客入场通道（仅 fromHub 段或原路返程段有值） */
  entryChannel?: EntryChannel | null;
  /** 按 CP33 官方馆间出口离场时使用的出口（仅 reference 模式的返程段有值） */
  exitPortal?: ExitPortalId | null;
  /** 其中位于展馆内部的估算步行距离（米） */
  interiorDistanceM?: number;
}

export interface ScheduledStop {
  stop: Stop;
  order: number;
  arriveMin: number;
  startMin: number;
  endMin: number;
  waitMin: number;
  walkBeforeM: number;
  walkBeforeMin: number;
  waitReason?: string;
  windowLate?: boolean;
}

export interface RoutePlan {
  scheduled: ScheduledStop[];
  unplaced: Stop[];
  legs: RouteLeg[];
  returnLeg: RouteLeg | null;
  totalDistanceM: number;
  /** 全程寻路总代价（含拥堵权重与馆门折算，用于排序对比，不直接展示） */
  totalCostM: number;
  totalWalkMin: number;
  totalDwellMin: number;
  totalWaitMin: number;
  entryBufferMin: number;
  /** 有效到场时间（落客点 / 地铁出站，分钟） */
  arrivalMin: number;
  /** 开馆前提前候场排队分钟数（未到开闸时间时 > 0） */
  preGateWaitMin: number;
  /** 当前到达方式 / 起点允许的最早到场时间（分钟） */
  earliestArrivalMin: number;
  finishMin: number | null;
  returnMin: number | null;
  departHubMin: number;
  origin: OriginId;
  originPoint: { x: number; y: number };
  /** 当前票种 / COSER 选项对应的入场通道（中央广场「已入场」起点仍按票种给出参考通道） */
  entryChannel: EntryChannel;
  /** 本次返程采用的离场方式 */
  exitMode: ExitMode;
  warnings: RouteWarning[];
}

export interface RouteWarning {
  id: string;
  severity: "info" | "warning" | "danger";
  title: string;
  detail: string;
  stopUid?: string;
}

export type PageId = "plan" | "map" | "explore" | "intel" | "list";
