import type { DayId, TicketId } from "../types";

export const EVENT = {
  brand: "循火",
  name: "2026 上海动漫文化博览会",
  shortName: "COMICUP 33",
  abbr: "CP33",
  theme: "薪火传承",
  tagline: "冬日暖阳，创作火种",
  dates: "2026.12.26 – 12.27",
  datesLong: "2026 年 12 月 26–27 日（周六–周日）",
  venue: "国家会展中心（上海）",
  venueShort: "国家会展中心（上海）· 虹桥",
  address: "上海市青浦区崧泽大道 333 号",
  startIso: "2026-12-26T10:00:00+08:00",
  endIso: "2026-12-27T17:00:00+08:00",
  startDay: "2026-12-26",
  endDay: "2026-12-27",
  halls: ["1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "7.1H", "8.1H", "NH"] as const,
  stats: {
    booths: "10,148 摊",
    zones: "530+",
    enterpriseHalls: "2",
    area: "7 开放馆 + 7.1H 安检",
    creators: "218 创摊 + 57 原创游戏",
    wantToGo: "215,437"
  },
  archived: true,
  archiveVersion: "0.2.33-final",
  closedDate: "2026-12-27",
  archivedAt: "2026-12-29",
  lastVerified: "2026-12-26",
  routeModelUpdated: "2026-12-25",
  timezoneNote: "所有时间均为北京时间（UTC+8）"
} as const;

export type CountdownState = {
  phase: "before" | "day1" | "day2" | "live" | "ended";
  label: string;
  big: string;
  detail: string;
  days: number;
};

export function getCountdown(now: Date = new Date()): CountdownState {
  const start = new Date(EVENT.startIso);
  const end = new Date(EVENT.endIso);
  const t = now.getTime();
  const day = 24 * 60 * 60 * 1000;
  const midnight = (iso: string) => new Date(`${iso}T00:00:00+08:00`).getTime();
  if (t < start.getTime()) {
    const d0 = midnight(EVENT.startDay);
    let days = Math.ceil((d0 - t) / day);
    if (t >= d0) {
      days = Math.ceil((midnight("2026-12-27") - t) / day);
      return {
        phase: "day1",
        label: "Day 1 今天开展",
        big: "DAY 1",
        detail: "12.26 周六 · 10:00 开展（VIP 9:40）",
        days: 0
      };
    }
    return {
      phase: "before",
      label: "距 CP33 开展",
      big: String(Math.max(days, 1)),
      detail: days <= 1 ? "明天见！" : `还有 ${days} 天 · 12.26 10:00 开展`,
      days
    };
  }
  if (t >= start.getTime() && t < midnight("2026-12-27")) {
    return {
      phase: "day1",
      label: "Day 1 进行中",
      big: "DAY 1",
      detail: "12.26 周六 · 闭馆 17:00 · 最晚入场 16:00",
      days: 0
    };
  }
  if (t >= midnight("2026-12-27") && t < end.getTime()) {
    return {
      phase: "day2",
      label: "Day 2 进行中",
      big: "DAY 2",
      detail: "12.27 周日 · 闭馆 17:00 · 最晚入场 16:00",
      days: 0
    };
  }
  const daysSinceEnd = Math.max(0, Math.floor((t - end.getTime()) / day));
  return {
    phase: "ended",
    label: "已圆满闭幕 · 终版归档",
    big: "终版",
    detail: "2026.12.26–27 · 薪火相传，我们下一届见",
    days: daysSinceEnd
  };
}

export interface TicketOption {
  id: TicketId;
  name: string;
  short: string;
  price: number;
  entry: string;
  entryMin: number;
  perks: string[];
  note: string;
  color: "ember" | "gold";
}

export const TICKETS: Record<TicketId, TicketOption> = {
  regular: {
    id: "regular",
    name: "单日普通票",
    short: "普通票",
    price: 108,
    entry: "10:00",
    entryMin: 600,
    perks: ["CPP 购票专属：3 款专区应援无料任选 2 款", "纪念票根随机 1 张（全 4 款）"],
    note: "随票无料仅 CPP 平台购票可领（3 款任选 2 款）；纪念票根全平台均可领随机 1 款。参考入场 10:00，以票面与官方公告为准。",
    color: "ember"
  },
  vip: {
    id: "vip",
    name: "单日 VIP 票",
    short: "VIP 票",
    price: 188,
    entry: "09:40",
    entryMin: 580,
    perks: [
      "较普通票提前 20 分钟开放最早入场通道",
      "VIP 专属检票口免排队（见现场指示牌）",
      "CPP 购票专属：全套 3 张专区应援无料",
      "纪念票根全套 4 款（CPP / 支付宝蓝花火购票）"
    ],
    note: "限量发售；仅 CPP / 支付宝蓝花火有 VIP 票种。VIP 参考入场 9:40，以票面与官方公告为准。",
    color: "gold"
  }
};

export const ALL_TICKET_TIERS = [
  {
    name: "单日普通票",
    price: 108,
    tag: "CPP 电子票",
    entry: "参考入场 10:00",
    perks: "随票无料仅 CPP 可领（3 选 2）；纪念票根随机 1 张（全平台）",
    pickup: "CPP 特典领取处 · 5.1H CPB-87"
  },
  {
    name: "单日 VIP 票",
    price: 188,
    tag: "限量 · 最早入场",
    entry: "参考入场 09:40",
    perks: "提前 20 分钟通道 + 专属检票口 + CPP 无料全套 3 张；纪念票根全套 4 款（CPP / 蓝花火）",
    pickup: "CPP 特典领取处 · 5.1H CPB-87"
  },
  {
    name: "普通票 · 套票 A",
    price: 156,
    tag: "周边套装",
    entry: "按普通票入场",
    perks: "单日普通票 + 徽章套组 + 拼图亚克力挂件 + 明信片收纳册",
    pickup: "周边领取处 · 5.1H CPS-71"
  },
  {
    name: "普通票 · 套票 B",
    price: 186,
    tag: "周边套装",
    entry: "按普通票入场",
    perks: "单日普通票 + 15cm 人物立牌套组",
    pickup: "周边领取处 · 5.1H CPS-71"
  },
  {
    name: "VIP 票套票",
    price: 296,
    tag: "全套周边",
    entry: "按 VIP 票入场",
    perks: "单日 VIP 票 + CP33 纪念立牌套组（价值 150 元）",
    pickup: "周边领取处 · 5.1H CPS-71"
  }
] as const;

export interface UrgentNotice {
  id: string;
  tone: "danger" | "warning" | "info";
  tag: string;
  title: string;
  detail: string;
  meta: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const URGENT_NOTICES: UrgentNotice[] = [
  {
    id: "screening-cancelled",
    tone: "warning",
    tag: "活动取消",
    title: "《野火梦游》12/26 线下放映取消",
    detail:
      "官方微博 12-26 00:39 转发确认：按 12/23 官方排期，原定 12/26 14:00–15:00 在 8号馆（8.1H）CPG01 举行的《野火梦游》线下首映 & 分享会因故取消，未公布改期或补偿安排。其余放映场次及 12/27 12:30–13:00 映后分享会（《地心鹿语》《天下第一剑》）未见取消公告，以现场为准。",
    meta: "官方微博 · 2026-12-26 00:39",
    sourceLabel: "取消公告原文",
    sourceUrl: "https://m.weibo.cn/detail/5380173534069337"
  },
  {
    id: "weather-cold-1226",
    tone: "warning",
    tag: "天气防寒",
    title: "12/26 严寒大风 · 体感约 -6～-8℃",
    detail: "上海发布 12/25 21:35：12/26 晴到多云，-1～9℃；市区最低 -1℃、郊区 -3～-5℃ 有冰冻或严重冰冻；西北风 5 级阵风 6–7 级（沿江沿海 6 级阵风 7–8 级），上午东部/北部或有短时小雪；大风蓝色与寒潮蓝色预警维持。青浦区气象台：26–27 日早晨最低 -4～-6℃；已发低温黄色 / 霜冻黄色预警（最低/地面温度降至 -3℃以下）、大风蓝色预警（阵风 7–9 级）。全市高速公路限速 60 km/h（上海发布转上海交警）。户外排队体感约 -6～-8℃（估算），务必防风保暖。",
    meta: "上海发布 / 青浦区气象台 · 2026-12-25 至 12-26",
    sourceLabel: "上海发布 / 青浦气象预警",
    sourceUrl: "https://m.weibo.cn/detail/5380127011374357"
  },
  {
    id: "zone-stamp-1225",
    tone: "info",
    tag: "专区集章",
    title: "三大专区集章活动（12/25 官宣）",
    detail:
      "① 明日方舟罗德岛专区（1.1H 壹G15）：每日限领 1 张集章卡，每 3 枚不同社团印章抽 1 次亚克力粒粒，集齐 8 枚得隐藏款米格鲁；② 苏丹的游戏专区（4.1H 肆S85）：每 3 枚印章抽 1 次随机盟友亚克力粒牌（共 13 款；同帖规则段写 4 枚，但同帖奖池说明及官方海报均写 3 枚，以 3 枚为准）；③ 记忆管理局专区（3H，集章摊位覆盖叁A/叁Q，活动摊位号未标）：3 枚抽像素小人盲抽（全角色 21 款）、4 枚换专区烫金纪念邮票、16 枚换 84P 精装画册《时间之外·记忆之内》。均每日限量、先到先得。",
    meta: "官方微博 · 2026-12-25 14:03–14:15",
    sourceLabel: "专区集章公告",
    sourceUrl: "https://m.weibo.cn/detail/5380015086899139"
  },
  {
    id: "final-map-live",
    tone: "info",
    tag: "终宣数据",
    title: "7 馆官方馆图与全量摊位已接入",
    detail:
      "1.1H、2.1H、3H、4.1H、5.1H、6.1H、8.1H 共 7 个开放馆（7.1H 为普通票安检缓冲区），覆盖 10,148 同人/创/游摊位、225 企业展位；官方馆图标注 165 枚集章星标 ★（应用数据标注 173 处）与 103 处支付宝「碰一下」（102 个同人点 + 5.1H CPB73）。",
    meta: "2026-12-24 终宣 + CPP 单馆图",
    sourceLabel: "全馆总览原图",
    sourceUrl: "/reference/halls/all-venue.webp"
  },
  {
    id: "official-entry-exit",
    tone: "info",
    tag: "地铁与动线",
    title: "入场 5/6 号口 · 离场 9 号口",
    detail:
      "2 号线终点已西延至蟠祥路·国家会计学院（勿坐过站）。入场请从 2 号线 5/6 号口出站（普票→南广场→7.1H；COSER→涞港路→东登录厅；VIP→北广场→2/1 馆间）；17 号线 15 号口通北广场（2/17 须出站换乘、未列入官方连续计费名单）。离场经 4/5 或 5/6 天桥往 2 号线 9 号口进站；4/5 约 15:00 关闭后 4↔5 沿中央广场西缘绿虚线绕行。出口可能按现场人流提前调整，以广播与工作人员指引为准。",
    meta: "终宣图2 / 图5 / 图6",
    sourceLabel: "入场路线原图",
    sourceUrl: "/reference/cp33-official-entry.webp"
  },
  {
    id: "night-queue-rule",
    tone: "danger",
    tag: "入场红线",
    title: "禁夜排 · 强实名单次入场",
    detail:
      "须带本人身份证原件并人脸识别，一票一日进出一次（禁二次入场）。14 岁以下禁入；14–17 岁承诺书截止 12/24 24:00 回传 infoReg@comicup.team。官方 12/25 23:37 再次提醒：开展前安保将疏散劝离夜排人员，情节严重者禁止入场；违规夜排者将被技术手段记录、展会后打码公示并实名处罚（列入违规名单、禁止后续 CP 入场证绑定、2 年内禁申摊并永久降低过审权重、1 年内禁购票）。",
    meta: "CP33 参展须知 · 12-25 23:37 再次提醒",
    sourceLabel: "官方夜排提醒",
    sourceUrl: "https://m.weibo.cn/detail/5380157917367045"
  }
];

export interface TimelineItem {
  date: string;
  weekday: string;
  title: string;
  detail: string;
  tone: "ember" | "gold" | "indigo" | "teal" | "muted";
  status: "done" | "now" | "next";
}

export const EVENT_TIMELINE: TimelineItem[] = [
  {
    date: "12.17",
    weekday: "周四",
    title: "第一波门票 19:00 开票",
    detail: "CPP（仅官方 APP）与支付宝蓝花火独家 VIP；其余平台普通票同步上架。开票后全平台售罄。",
    tone: "muted",
    status: "done"
  },
  {
    date: "12.20",
    weekday: "周日起",
    title: "摊位号陆续下发",
    detail: "摊主开始收到摊位号并制作摊宣；CPP 已于 12/24 上线 8 张官方场地图。",
    tone: "muted",
    status: "done"
  },
  {
    date: "12.22",
    weekday: "周二 24:00",
    title: "特殊装扮预登记截止",
    detail: "cos 等非日常着装须完成登记并上传图样；逾期默认常服入场。",
    tone: "ember",
    status: "done"
  },
  {
    date: "12.23",
    weekday: "周三 18:00",
    title: "第二波门票开售并全平台售罄",
    detail: "18:00 第二波开售即售罄；23:00 起新增退票不再实时回流，统一在 CPP 集中上架：12/24 20:00、12/25 20:00 两次，12/25 20:00 后新增退票不再回流。",
    tone: "muted",
    status: "done"
  },
  {
    date: "12.24",
    weekday: "周四",
    title: "官方入场 / 离场路线图发布 · 20:00 回流",
    detail: "官方发布《游客入场路线》《游客离场路线》：普通票 7.1H 安检检票；四出口约 15:00 分时切换；20:00 CPP 第一次集中回流。终宣场地图与 CPP 8 张电子图已上线。",
    tone: "teal",
    status: "done"
  },
  {
    date: "12.24",
    weekday: "周四 24:00",
    title: "未成年人承诺书回传截止",
    detail: "14–17 周岁游客将监护人与购票人签字的承诺书发送至 infoReg@comicup.team。",
    tone: "gold",
    status: "done"
  },
  {
    date: "12.25",
    weekday: "周五",
    title: "布展日 · 专区集章与设施指引发布",
    detail: "布展日不对外开放、不售卖场贩。官方发布罗德岛 / 苏丹的游戏 / 记忆管理局专区集章、CPP 电子地图、场馆设施餐饮与同人礼仪；20:00 CPP 最后一次集中回流（此后新增退票不再回流）。",
    tone: "indigo",
    status: "done"
  },
  {
    date: "12.26–27",
    weekday: "周六–周日",
    title: "COMICUP 33 开展",
    detail: "VIP 参考入场 9:40，普通票 10:00，最晚入场 16:00，闭馆 17:00。官方 12/26 00:39 确认《野火梦游》12/26 14:00–15:00 线下放映取消（按 12/23 排期 8号馆 CPG01）；其余放映与 12/27 映后分享会（《地心鹿语》《天下第一剑》）未见取消公告，以现场为准。",
    tone: "teal",
    status: "done"
  },
  {
    date: "12.27",
    weekday: "周日 17:00",
    title: "COMICUP 33 圆满闭幕 · 循火终版归档",
    detail: "两日冬日盛会落下帷幕。循火 v0.2.33-final 封存全展 10,148 同人摊位、225 企业展位、219 一级分区与官方单馆原图，作为离线数字馆藏长期留存。",
    tone: "gold",
    status: "done"
  }
];

export const POST_EVENT_TIPS = [
  {
    icon: "search",
    title: "反查摊位与蹲通贩",
    detail: "「找摊」仍保留全部 10,148 同人摊位与 225 企业展位，支持双向别名搜索与摊位号反查，方便展后认领太太与关注通贩。"
  },
  {
    icon: "award",
    title: "复盘打卡与纪念回执",
    detail: "在「行程」中给去过的站点点亮「已逛」打卡，一键在本地离线生成 CP33 参展纪念回执 PNG 长图与战报文字。"
  },
  {
    icon: "download",
    title: "备份本地路书与清单",
    detail: "行程、打卡与预算均保存在当前浏览器。可在「分享 / 导出」下载 JSON 备份，作为你的 CP33 数字参展存档。"
  }
] as const;

export const ENTRY_RULES = [
  {
    icon: "id",
    title: "实名认证 + 人脸识别",
    detail:
      "购票前须完成实名认证，入场务必携带购票时填写的本人身份证原件；身份证信息须与门票实名信息一致，现场刷身份证并进行人脸识别核验。电子票二维码用于领取特典等辅助场景，入场以身份证原件为准。"
  },
  {
    icon: "clock",
    title: "单日单次入场（禁二次入场）",
    detail:
      "《#CP33#参展须知》明确：一票限一人一日内进出活动会场一次。VIP 参考入场 9:40，普通票 10:00，最晚入场 16:00，闭馆 17:00。"
  },
  {
    icon: "quiz",
    title: "同人礼仪答题考核",
    detail:
      "CPP 注册时完成；支付宝蓝花火、哔哩哔哩会员购、奇谷米、携程在购票页跳转完成；小芒暂未设置。建议购票前先完成。"
  },
  {
    icon: "users",
    title: "未成年人要求",
    detail:
      "14 周岁以下不得参展。14–17 周岁需回传《未成年人入馆安全承诺书》，截止 12 月 24 日 24:00；建议提前办理身份证或临时身份证。"
  },
  {
    icon: "shirt",
    title: "特殊装扮须预登记",
    detail:
      "cos 等非日常着装应于 12 月 22 日 24:00 前完成登记并上传图样，逾期或未过审默认常服。仅 CPP（官方 APP）、小芒、奇谷米、携程订单可登记；蓝花火 / B站订单默认常服。着装覆盖率 30% 以上，胸部遮挡至少 2/3 且不露点。"
  },
  {
    icon: "shield",
    title: "着装红线",
    detail:
      "禁止大面积暴露（泳衣、内衣等）、军事/政治/安保等正规制服与徽章标识、敏感政治/民族/历史/宗教题材及其他易引发严重争议的着装；勿扮演现实名人。"
  },
  {
    icon: "shield",
    title: "禁止夜排与现场秩序",
    detail:
      "官方严禁夜排：违规者列入违规名单并公示、禁止后续所有 CP 展会入场证绑定、2 年内禁止申摊、1 年内禁止购票。勿私自携带未报备横幅入场，场馆内禁止展示黑白照片，全域禁止飞行器；轮椅 / 电动轮椅需出示相关证件或医疗证明；勿接受陌生人食物；务必带身份证原件并经人脸识别。"
  }
] as const;

export const TICKET_RULES = [
  "强实名一人一证：须带购票所用本人身份证原件并现场人脸识别；电子票码仅用于特典领取等辅助核验。",
  "单日单次入场（禁二次入场）：VIP 参考 9:40、普通票 10:00、最晚 16:00、闭馆 17:00。",
  "随票无料：仅 CPP 购票可领（普通票 3 款选 2、VIP 全套 3 张）；纪念票根六平台均可领（普通票随机 1 款；VIP 全套 4 款限 CPP / 支付宝蓝花火）。",
  "领取点：CPP 随票无料 / 票根在 5.1H CPB87（CPP 票务页写 10:00–16:00，凭当天 CPP 电子票二维码；终宣图 4 标 10:00–16:30，B 面票样另印 16:00 展会结束；建议 16:00 前领取）；普通票票根亦可于各馆咨询台领；套票周边在 5.1H CPS71。",
  "全平台已售罄：12/25 20:00 在 CPP 最后一次集中回流，12/25 20:00 后新增退票不再回流；现场不售票。",
  "特殊装扮须已完成预登记（仅 CPP / 小芒 / 奇谷米 / 携程订单支持），蓝花火 / B 站订单默认常服。"
];

export const VENUE_FACTS = [
  {
    icon: "map",
    title: "7 开放馆 + 7.1H 安检",
    detail:
      "同人 5 馆（1.1H–4.1H、8.1H）+ 企业 2 馆（5.1H、6.1H）；7.1H 为普通票蛇形排队与安检区。"
  },
  {
    icon: "train",
    title: "地铁出入口核查（2 / 17 号线）",
    detail:
      "入场（出站）：2 号线 5 / 6 号口（6 号口 11/25–12/1 施工已结束；2 号线终点已延长至蟠祥路·国家会计学院，勿坐过站）；17 号线 15 号口通北广场 / VIP。离场（进站）：官方离场图标注 2 号线 9 号口（经 4/5 或 5/6 天桥）。2 号线与 17 号线国家会展中心站为同名独立车站，须出站换乘（目前未列入官方连续计费 / 虚拟换乘名单，建议在虹桥火车站站内换乘，现场以票务/客服为准）；2/3/13/14 号口未在官方 CP33 动线图标示，4/8 号口未列入官方图，是否开放以现场轨交指引为准。"
  },
  {
    icon: "signpost",
    title: "入场三通道 & 下客停车",
    detail:
      "普票：南广场 → 7.1H 安检（网约车 盈港东路 / 停车 P3）；特殊着装普票：分流点 → 涞港路 → 东登录厅（涞港路 / P8）；VIP：北广场 → 2/1 馆间直入（崧泽大道 / 北广场停车场）。"
  },
  {
    icon: "signpost",
    title: "离场四出口 & 高峰绕行",
    detail:
      "西出口（4/5 馆间）开放至 15:00 左右；关闭后 4↔5 可沿中央广场西缘绿虚线绕行，并启用 5/6、3/北厅、1/8 三出口。接驳 P2（15:00 起）/ 北广场（16:00 起）；2 号线 9 号口；网约车 P15 / 丽宝广场（约 800 m）。"
  },
  {
    icon: "bus",
    title: "5 条散场接驳专线（15:00–19:00）",
    detail:
      "约 300 班次、15 分钟/班、人满即发（P2 与北广场同线）：虹桥火车站专线（直达出发层）、A 蟠龙天地（近 17 号线蟠龙路）、B 万科天空之城（近 17 号线徐盈路）、C 夏都小镇、D 丰尚国际广场。"
  },
  {
    icon: "hotel",
    title: "合作酒店与着装红线",
    detail:
      "西虹桥合作酒店凭票可享延迟退房至 14:00、补妆点与寄存。着装：胸部遮挡≥2/3 不露点、整体覆盖≥30%、禁露下体/内衣/泳衣、禁军警保安等正规制服及敏感标志，禁扮演现实名人。"
  }
] as const;

export const SERVICE_FACTS = [
  {
    icon: "info",
    title: "7 馆大会咨询台",
    detail: "除 7.1H 外 7 个开放馆各设 1 处（备药品、口罩、苏菲卫生巾、热熔胶、针线包及普通票票根兑换）。1.1H 咨询台含免费 IP 法律咨询；2.1H 咨询台负责 30 章集章抽奖。"
  },
  {
    icon: "gift",
    title: "票根 / 特典 / 场贩",
    detail: "5.1H CPB87：CPP 无料 + 票根（10:00–16:30）；5.1H CPS71：COMIPLUS+ 套票周边与场贩；5.1H CPB73：支付宝碰一下（10:00–15:00）。"
  },
  {
    icon: "package",
    title: "寄包处 · 更衣室 · 姜茶 · 医疗",
    detail: "6.1H 南侧寄包处、中央环道南侧顺丰寄存（无轮椅寄存）；官方 12/25 另提及小型寄存柜（位置以现场指引为准）；5.1H 北侧男女更衣室 + CPS44 公益化妆间；中央广场 4 处免费红糖姜茶；医疗点 3H 16 米层 / 4.2H 4 号门对面，AED 与救护车待命。"
  },
  {
    icon: "stamp",
    title: "4 套常规独立打卡 / 集章",
    detail: "① 纸质 30 章（CPC03 必盖 → 2.1H 咨询台）；② NFC 25 邮票（4.1H 右上集邮兑换点）；③ 支付宝 33 点（5.1H CPB73）；④ 创摊 & 独游（1.1H 创196）。"
  },
  {
    icon: "stamp",
    title: "3 大专区集章活动（12/25 官宣）",
    detail: "① 明日方舟罗德岛专区（1.1H 壹G15）：每 3 枚章抽 1 次亚克力粒粒，集齐 8 枚得隐藏款米格鲁；② 苏丹的游戏专区（4.1H 肆S85）：每 3 枚章抽 1 次随机盟友亚克力粒牌（13 款；同帖规则段写 4 枚，奖池说明与海报均为 3 枚）；③ 记忆管理局专区（3H，集章摊位含叁A/叁Q）：3 枚抽像素小人盲抽（21 款）、4 枚换烫金纪念邮票、16 枚换 84P 画册《时间之外·记忆之内》。均每日限领 1 张集章卡、先到先得。"
  },
  {
    icon: "book",
    title: "摄影区 & 馆间充电",
    detail: "官方指定摄影区：6.1H 9–15 号门之间空地（无灯架证禁架三脚架/灯架，同人区禁拍）；各馆馆间通道内均设共享充电宝。"
  },
  {
    icon: "sparkles",
    title: "核心特别展区",
    detail: "6.1H CPS36《三体》20 周年、CPS14《大理寺日志》画展与签售、CPS33 非遗皮影、CPS34 漫画向上、5.1H CPS47 国漫 33 年、8.1H CPG01 动画放映室、1.1H 创摊 218 + 独游 57。"
  }
] as const;

export const CORPORATE_HIGHLIGHTS = [
  "他予回声StarToU",
  "明日方舟",
  "最终幻想14",
  "第五人格",
  "一梦江湖",
  "夜幕之下",
  "绣衣楼",
  "bilibili",
  "仙境传说3",
  "罗小黑战记",
  "凹凸世界"
];

export const SPECIAL_HIGHLIGHTS = [
  "国漫 33 年回顾展",
  "《大理寺日志》特别画展",
  "《三体》发表 20 周年纪念活动",
  "夜之城图书角 · 6.1H CPS07",
  "限时动画放映室",
  "非遗手作体验（剪纸 / 掐丝珐琅 / 绒花 / 皮影等）"
];

export const INADEQUATE_DATA_SOURCES = [
  {
    label: "NECC 官网 · 12 月展览排期",
    detail: "2026 上海动漫文化博览会：12-26 至 12-27，展厅 1.1H、2.1H、3H、4.1H、5.1H、6.1H、7.1H、8.1H、NH。",
    url: "https://www.neccsh.com/",
    date: "2026-12-21 核验"
  },
  {
    label: "NECC 官网 · 会展场馆",
    detail: "一层北片 1.1H、2.1H、3H、4.1H；一层南片 5.1H、6.1H、7.1H、8.1H 与 NH（北登录厅）；中央广场与四叶草布局依据。",
    url: "https://www.neccsh.com/cecsh/exhibition/venue.jspx",
    date: "2026-12-21 核验"
  },
  {
    label: "NECC 官网 · 展馆导览「0 米层」底图与单馆馆图",
    detail:
      "floor00_b 地面层导览底图（9 馆轮廓、四登录厅、南北广场、办公楼 / 酒店、21 个外环出入口、地铁口）；八张单馆图的墙面门组分布与相对位置。",
    url: "https://www.neccsh.com/cecsh/watchexhi/guidefloor.jspx",
    date: "2026-12-21 核验"
  }
];

export interface SourceRef {
  id: string;
  label: string;
  publisher: string;
  date: string;
  url: string;
  supports: string;
  confidence: "official" | "official-media" | "reference";
}

export const SOURCES: SourceRef[] = [
  {
    id: "weibo-ticket",
    label: "第一波门票预约公告（长文 + 14 图）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-16 17:50",
    url: "https://m.weibo.cn/detail/5376809050834847",
    supports: "票种价格、入场时间、未成年人、着装登记、企业展商、530+ 专区街道、接驳车、特典领取点、专区街道汇总图。",
    confidence: "official"
  },
  {
    id: "cp33-official-entry",
    label: "CP33 官方《游客入场路线》图（2026-12-24 发布）",
    publisher: "COMICUP 官方图（用户提供，本地存档）",
    date: "2026-12-24 存档",
    url: "/reference/cp33-official-entry.webp",
    supports:
      "普通票：2 号线 5/6 号口 → 南广场 → 7.1 馆安检检票 → 缓冲区；特殊着装普票：分流点后橙色路线 → 涞港路 → 东登录厅安检检票；VIP（含特殊着装 VIP）：2 号线 5/6 号口 → 北广场 → 2 号馆与 1 号馆之间通道（17 号线 15 号口经北广场可达），安检后无需缓冲区可直接入场；2 号线终点站已延长，注意提前下车。网约车下客：普通票 盈港东路、特殊着装普票 涞港路、VIP 崧泽大道；私家车：P3 地面停车场 / P8 地面停车场 / 北广场停车场。",
    confidence: "official"
  },
  {
    id: "cp33-official-exit",
    label: "CP33 官方《游客离场路线》图（2026-12-24 发布）",
    publisher: "COMICUP 官方图（用户提供，本地存档）",
    date: "2026-12-24 存档",
    url: "/reference/cp33-official-exit.webp",
    supports:
      "西出口（4/5 馆间）开放至 15:00 左右、散场高峰时关闭；5/6 馆间、3 馆/北登录厅间、1/8 馆间约 15:00 起启用。接驳车：4/5 或 5/6 → 天桥 → 国展 P2 停车场（15:00 起）；3 馆/北登录厅 → 北广场停车场（16:00 起）。地铁 2 号线：4/5 或 5/6 → 天桥（9 号口）；网约车：3 馆/北登录厅 → 国展 P15 地面停车场，或 1/8 → 虹桥枢纽商圈（步行约 800 m，推荐定位丽宝广场）。现场可能根据人流提前调整。",
    confidence: "official"
  },
  {
    id: "cp33-eco-recycle",
    label: "CP33 官方《环境保护计划》长图（可回收垃圾回收处与兑换规则）",
    publisher: "COMICUP 官方《环境保护计划》图（用户提供，本地存档）",
    date: "2026-12-23 存档 · 12.26–27 活动",
    url: "/reference/cp33-eco-recycle.webp",
    supports:
      "2 号馆（2.1H）3 号门附近设「可回收垃圾回收处」，现场以易拉宝指引；纸箱 / 纸盒 / 饮料瓶等可回收物兑换限定周边：1 个空瓶&纸箱 → 贴纸 1 枚，2 个空瓶&纸箱 → 徽章 1 枚；摊主出示电子摊主证，可用 2 个空瓶&纸箱从摊主特供池随机抽徽章 1 枚（共 8 款）；每日数量有限，先到先得。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261223-1224",
    label: "CP33 官方微博：参展须知 / 接驳专线 / 夜排封禁 / 门票回流 / 集邮簿 / 新展位",
    publisher: "COMICUP 囧猫娘官方微博（12-22 至 12-24）",
    date: "2026-12-22 至 2026-12-24",
    url: "https://m.weibo.cn/detail/5379318633990293",
    supports:
      "官方参展须知（不夜排、强实名身份证 + 人脸识别、禁未报备横幅 / 黑白照片、全域禁飞、轮椅需证件）；夜排实名封禁处罚；第二波 12-23 18:00 开售并全平台售罄，12-23 23:00 起新增退票集中到 CPP 于 12-24 20:00、12-25 20:00 回流（12-25 20:00 后不再回流）；5 条接驳专线约 300 班次，12/26–27 15:00–19:00，P2 15:00 起 / 北广场 16:00 起；CP 集邮簿 NFC 邮票（25 枚换冰箱贴，兑换点 4.1 馆无差别同人站旁）；新官宣展位 / 活动（见目录 POI）。",
    confidence: "official"
  },
  {
    id: "necc-guide-floor",
    label: "展馆导览 · 0 米层官方底图（floor00_b）与主展馆馆图",
    publisher: "国家会展中心（上海）官网",
    date: "2026-12-21 核验",
    url: "https://www.neccsh.com/cecsh/watchexhi/guidefloor.jspx",
    supports:
      "9 馆拟合轮廓与相对位置（四叶草四叶 + 北侧中央 NH 北登录厅）、西 / 东 / 南登录厅、南 / 北广场、办公楼与洲际酒店、21 个外环出入口、地铁口；门组按单馆图相对坐标推算，G 编号是工具索引。",
    confidence: "official"
  },
  {
    id: "weibo-soldout",
    label: "第一波门票全平台售罄说明",
    publisher: "COMICUP 官方微博",
    date: "2026-12-17 20:09",
    url: "https://m.weibo.cn/detail/5377206272394369",
    supports: "第一波售罄、退票与回流进入第二波、现场不售票。",
    confidence: "official"
  },
  {
    id: "bili-ticket",
    label: "Bilibili 会员购 · CP33 票务页",
    publisher: "哔哩哔哩会员购",
    date: "2026-12-21 核验 · 销售已结束",
    url: "https://show.bilibili.com/platform/detail.html?id=1008877",
    supports: "普通票 ¥108 已售罄、销售时间至 12-25 23:59、限购 4 张、开放时间 10:00–17:00（与官方口径交叉核对）。",
    confidence: "official-media"
  },
  {
    id: "gaj-worldskills-2026",
    label: "第48届世界技能大赛交通管制通告与轨交出入口管控",
    publisher: "上海市公安局（光明网 / 上观新闻转载）",
    date: "2026-09-22 至 09-24",
    url: "https://gaj.sh.gov.cn/shga/wzXxfbGj/detail?pa=f41aa3d5accbfad14fcbf784730c1c7f0c16683653e0ed4c959b841099186ef0c8726c53b25898ebb4695460b7341244f89cd8d0bb43e938",
    supports:
      "世赛（2026-09-23 至 26，使用国家会展中心 8 个比赛场馆）期间 2 号线国家会展中心站 2、3 号口全程关闭，进场 4、5 号口只出不进、6 号口全天可进可出、高峰 8 号口只出不进 / 9 号口只进不出，散场 4、5 号口只进不出，9 月 23 日运营开始至 12 时封站跳停；轨交公安参照进博会措施「应开尽开」。",
    confidence: "official"
  },
  {
    id: "shanghai-ciie-2026-transit",
    label: "第九届进博会轨道交通抵离攻略",
    publisher: "上海市人民政府 / 中国国际进口博览会",
    date: "2026-11-01 至 11-04",
    url: "https://www.shanghai.gov.cn/nw17239/20261104/1f16021f1b794038b96f82aa9103544e.html",
    supports:
      "2026 进博会期间 2 号线国家会展中心站进馆 4、5、6、8 号口（4、5 号口限持进博会证件人员）、离馆 4、5、9 号口；17 号线 15 号口经街地道到北广场；11 月 5 日运营开始至专项活动结束（预计 13 时）2 号线国家会展中心站封站跳停、17 号线正常运营并开行公交接驳专线。",
    confidence: "official"
  },
  {
    id: "shqp-xujing-2026-01",
    label: "徐泾镇落实元旦大客流保障（原神FES嘉年华 / 世界机器人大赛）",
    publisher: "上海市青浦区人民政府",
    date: "2026-01-06",
    url: "https://www.shqp.gov.cn/xuj/nxjyw/20260106/1345706.html",
    supports:
      "2026 元旦国家会展中心大客流期间 2 号线、17 号线国家会展中心站分时段管控：进场高峰 17 号线 16 号口只出不进，散场高峰 2 号线 4、5 号口只进不出。",
    confidence: "official"
  },
  {
    id: "cp33-entry-map",
    label: "CP2025SP 官方《游客入场路线》图（2026-12-21 观众转载讨论 CP33）",
    publisher: "COMICUP 囧猫娘官方微博（2026-12-21 小红书观众转载）",
    date: "2025-10-03 官方发布 / 2026-12-21 转载",
    url: "https://m.weibo.cn/detail/Q7p6TDDNd",
    supports:
      "与 CP2025SP 官方微博 2025-10-03 图同一张（转载版裁去顶部水印并加手绘红圈），不是 CP33 官方新图。图面内容：常服普票在 7.1H 整馆蛇形排队，蓝线经西 / 南外环、2 号门方向、6.1H 南侧到 7.1H；COSER 普票在 17/18 号门附近分流点转涞港路北上至东登录厅；VIP 走 2.1H–1.1H 之间东北道东北端；2 号线 5/6 号口；打车下客蓝点 2/5/20、橙点 14/16、绿点 11；外环打红 ✕ 的门为 1、12、15、21（19 号门为普通灰圆，未关闭）。CP33 官方专属入场 / 离场图已于 12-24 发布（见 cp33-official-entry / exit 条目），此条仅作往届参考。",
    confidence: "reference"
  },
  {
    id: "cpsp-2025-entry",
    label: "2025 CPSP / CP2025SP 入场路线与 7.1H 排队馆经验",
    publisher: "什么值得买 / 本地宝转载",
    date: "2025-10-04 至 10-07",
    url: "https://post.smzdm.com/zz/p/akoxp5o8/",
    supports:
      "往届 NECC CP 系展会：普票 7.1H 排队安检；VIP 1.1H / 2.1H；特殊着装东登录厅单独核验；展商 3H / 4.1H、摊主 NH（北登录厅）；离场 2 号线经 4/5、5/6 馆间天桥、17 号线经 3H 与北登录厅间；官方一图流标普票打车 5/2/20 号门。",
    confidence: "reference"
  },
  {
    id: "cpsp-2025-zone",
    label: "CP2025SP 官方「游客活动区域」与中央广场开放说明",
    publisher: "COMICUP 囧猫娘官方微博",
    date: "2025-10-03 / 10-05",
    url: "https://m.weibo.cn/detail/Q7KTEnGLA",
    supports:
      "官方《场馆服务设施、餐饮分布》图把蓝色虚线标为「游客活动区域」：8 个 1F 馆 + 馆间通道 + 中央广场 / 环道 / 餐饮商业区；NH（北登录厅）在虚线外，东西南登录厅、南北广场、外环与停车场也在外。官方微博称「本届我们开放了中央广场区域，大家可直接由此穿行至对面场馆」，并布置 110 根方钢指示柱、34 块 6m 宽桁架立板、8 张十米级幕布与 25 块馆内吊旗；CIIE 则在 4 条对角馆间通道外端与四登录厅设馆区验证点（28 处人员验证点）。",
    confidence: "official"
  },
  {
    id: "cpsp-2025-exit",
    label: "CP2025SP 官方《参展游客离场攻略》（四个馆间出口与 15:00 左右分时开关）",
    publisher: "COMICUP 囧猫娘（小红书官方笔记）",
    date: "2025-10-04",
    url: "https://www.xiaohongshu.com/explore/68e0c3d90000000007000702",
    supports:
      "西出口 4/5 馆间（4.1H–5.1H）→ 天桥 → P1 停车场 / 2 号线 9 号口进站，开放至 15:00 左右、散场高峰关闭（关闭后可经中央广场绕行 3/4 或 5/6 馆间）；西南出口 5/6 馆间（5.1H–6.1H）→ 天桥 → P1 接驳（15:00–19:00）/ 2 号线，15:00 左右启用；北出口 3H 与北登录厅间 → 北广场停车场（16:00–19:00）/ P15 网约车 / 17 号线 15 号口，15:00 左右启用；东出口 1/8 馆间 → 过天桥约 800 m 到虹桥枢纽商圈（丽宝广场 / 虹桥天街），15:00 左右启用；现场可能提前调整出口。",
    confidence: "official"
  },
  {
    id: "bw-2025-entry",
    label: "BW 2025 进场攻略（7.1H 排队与检票）",
    publisher: "什么值得买",
    date: "2025-07-22",
    url: "https://post.smzdm.com/zz/p/al966220/",
    supports: "BW 2025 国家会展中心：7.1H 用于排队和检票，VIP 北入口厅、普票 / IP 票 / 联票南入口厅或东入口厅。",
    confidence: "reference"
  },
  {
    id: "weibo-qa",
    label: "CP33 门票预约 Q&A",
    publisher: "COMICUP 官方微博 / CPP",
    date: "2026-12-16 19:51 / 12-17 03:30",
    url: "https://www.allcpp.cn/w/6034081.do",
    supports: "各平台购票区别、同人礼仪答题、实名认证、未成年人要求、特殊装扮登记。",
    confidence: "official"
  },
  {
    id: "cpp-event",
    label: "COMICUP 33 活动页",
    publisher: "无差别同人站 CPP",
    date: "2026-12-26 核验（06:06）",
    url: "https://www.allcpp.cn/allcpp/event/event.do?event=7454",
    supports: "已上线 8 张官方场地图、215,437 人想去（2026-12-26 06:22 核验）；CPP 社团条目直播 10,089 条，repo 基准 10,148 = CPP 10,087 + 终宣图补录 61。",
    confidence: "official"
  },
  {
    id: "xhs-streets",
    label: "【CP33】530+ 专区街道等你来逛！",
    publisher: "COMICUP 官方小红书",
    date: "2026-12-17 前后",
    url: "https://www.xiaohongshu.com/explore/6b226ba5000000002a00c102",
    supports: "10,000+ 同人摊位、530+ 街道专区与特别企划、专区街道汇总完整名单。",
    confidence: "official"
  },
  {
    id: "cpp-zones-summary",
    label: "CP33 官方《专区街道汇总》完整长图（A–Z 527 条）",
    publisher: "COMICUP 官方 / CPP 公告 5108 图 5",
    date: "2026-12-17 前后",
    url: "https://imagecdn3.allcpp.cn/upload/2026/12/8c435c9f-cfec-43f3-95ce-c0b64d935a53.png",
    supports:
      "官方 A–Z 专区 / 街道 / 特别企划完整名单（OCR 识别 527 条：516 专区 / 街道 + 11 CP33 同好企划），不含馆号与摊位号；归档原图经等比压缩后内置于「发现」页长图查看器。",
    confidence: "official"
  },
  {
    id: "weibo-zone-posts",
    label: "专区 / 街道 / 特别企划官宣与倒计时",
    publisher: "COMICUP 官方微博",
    date: "2026-12-07 至 12-20",
    url: "https://m.weibo.cn/u/1843256734",
    supports: "各专区/街道名称、活动、街委信息；企业展位（5.1/6.1/4.1H）与 CPS31 舞台官宣。",
    confidence: "official"
  },
  {
    id: "cpp-midterm",
    label: "CP33 中期汇报",
    publisher: "Comicup 组委会 · CPP",
    date: "2026-11-08",
    url: "https://www.allcpp.cn/w/6004442.do",
    supports: "摊位审核流程、贰馆/肆馆大会咨询台、官仓转寄说明。",
    confidence: "official"
  },
  {
    id: "cpp-hotel",
    label: "CP33 官方合作【住宿酒店推荐】",
    publisher: "Comicup 组委会 · CPP",
    date: "2026-10-13",
    url: "https://www.allcpp.cn/w/5945797.do",
    supports: "西虹桥合作酒店、延迟退房、Coser 补妆点、行李寄存、票根商户福利。",
    confidence: "official"
  },
  {
    id: "weibo-corp",
    label: "CP33 企业展商与特别内容官宣",
    publisher: "COMICUP 官方微博",
    date: "2026-12-10 至 12-20",
    url: "https://m.weibo.cn/u/1843256734",
    supports: "5.1H CPS75/CPS60/CPB98、6.1H CPS05/CPS07/CPA95/CPS31 舞台、4.1H CPC01 等展位号。",
    confidence: "official"
  },
  {
    id: "baike",
    label: "COMICUP33 百度百科",
    publisher: "百度百科",
    date: "2026-12-18 更新",
    url: "https://baike.baidu.com/item/COMICUP33/70145214",
    supports: "主题「冬日暖阳，创作火种」、主办与联合主办、特别展与票种概览。",
    confidence: "reference"
  },
  {
    id: "cp33-weibo-20261224-final",
    label: "CP33 终宣：场地图公开与全平台售罄 / 回流说明（12-24）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-24 16:45",
    url: "https://m.weibo.cn/detail/5379691839488740",
    supports:
      "终宣 17 图（同人+企业场地图、全馆地图与动线、CPP 电子地图指南、特典票根、入场/离场路线、设施餐饮、企业/同人集章、特别活动、专区街道、接驳车、着装规范、合作伙伴）；全平台售罄与 12/24、12/25 20:00 集中回流安排。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261225-services",
    label: "CP33 官方微博 12-25 批次摘要：设施餐饮 / 电子地图 / 同人礼仪 / 欧美竞体",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-25 10:32–11:30",
    url: "https://m.weibo.cn/detail/5379974757876996",
    supports:
      "12-25 发布批次：同人展会基础知识与礼仪（10:32）、欧美竞体专区总宣（11:04，157 摊 / 足球同人与 F1 一级方程式赛车两街道 / 16 个连摊 / 肆甲20 领地图）、场馆服务设施与餐饮分布（11:30，新增小型寄存柜说明）；同日 12:30 另有 CPP 电子地图指南（5379989856849385），14:03–14:15 见三条专区集章来源。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261225-rodos-stamp",
    label: "CP33 官方微博：明日方舟罗德岛专区线下集章（12-25）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-25 14:10",
    url: "https://m.weibo.cn/detail/5380015086899139",
    supports:
      "罗德岛专区（1.1H 壹G15 活动摊位）：每日限领 1 张集章卡；每 3 枚不同社团印章抽 1 次亚克力粒粒（款式随机）；集齐 8 枚得隐藏奖励米格鲁；每章仅计 1 次，核验抽奖资格后集章卡作废。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261225-sultan-stamp",
    label: "CP33 官方微博：苏丹的游戏专区线下集章（12-25）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-25 14:03",
    url: "https://m.weibo.cn/detail/5380013276792854",
    supports:
      "苏丹的游戏专区（4.1H 肆S85 活动摊位）：每日限领 1 张集章卡；每集 3 枚不同社团印章抽 1 次随机盟友亚克力粒牌（13 款，先到先得）；同帖规则段写 4 枚，但同帖奖池说明与官方海报均写 3 枚，以 3 枚为准。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261225-jyygl-stamp",
    label: "CP33 官方微博：记忆管理局专区线下集章（12-25）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-25 14:15",
    url: "https://m.weibo.cn/detail/5380016280961410",
    supports:
      "记忆管理局专区（3H）：单日每人最多领 1 张集章卡；3 枚抽亚克力像素小人盲抽（全角色 21 款）、4 枚换专区烫金纪念邮票、16 枚换 84P 精装画册《时间之外·记忆之内》；每枚章仅计 1 次，兑换后不可补兑；集章摊位覆盖叁A/叁Q，活动摊位具体摊位号官方未标注。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261225-nightqueue",
    label: "CP33 官方微博：夜排实名处罚再次提醒（12-25）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘",
    date: "2026-12-25 23:37",
    url: "https://m.weibo.cn/detail/5380157917367045",
    supports:
      "开展前安保将疏散劝离夜排人员，情节严重者禁止入场；违规夜排者将被技术手段记录、展会后打码公示并统一处罚：列入违规名单并公示、禁止后续 CP 入场证绑定、2 年内禁申摊并永久降低过审权重、1 年内禁购票（疏散/处罚细则见 12/22 原帖 5379031043146023）。",
    confidence: "official"
  },
  {
    id: "cp33-weibo-20261226-cancel",
    label: "CP33 官方微博：《野火梦游》线下放映取消公告（12-26 00:39）",
    publisher: "COMICUP 官方微博 @COMICUP囧猫娘（转发 @慷子三声）",
    date: "2026-12-26 00:39",
    url: "https://m.weibo.cn/detail/5380173534069337",
    supports:
      "按 12/23 排期，原定 12/26 14:00–15:00 在 8号馆（8.1H）CPG01 举行的《野火梦游》线下首映 & 分享会因故取消，未公布改期或补偿方案；其余放映场次及 12/27 12:30–13:00 映后分享会（《地心鹿语》《天下第一剑》）未见取消公告。",
    confidence: "official"
  },
  {
    id: "shanghai-weather-20261225",
    label: "上海发布：12/26 低温 / 大风 / 短时小雪天气预报与大风蓝色预警",
    publisher: "上海发布 / 青浦区气象台 / 中央气象台",
    date: "2026-12-25 21:35 / 2026-12-26 06:01",
    url: "https://m.weibo.cn/detail/5380127011374357",
    supports:
      "12/26 晴到多云，-1～9℃；市区最低 -1℃、郊区 -3～-5℃ 有冰冻或严重冰冻；西北风 5 级阵风 6–7 级（沿江沿海 6 级阵风 7–8 级），上午东部/北部或有短时小雪；青浦区气象台：26–27 日晨最低 -4～-6℃，低温黄色 / 霜冻黄色预警（-3℃以下）、大风蓝色预警（阵风 7–9 级）；中央气象台 12/26 06 时大风蓝色预警；上海发布转上海交警：全市高速限速 60 km/h。",
    confidence: "official"
  },
  {
    id: "shanghai-traffic-20261225",
    label: "上海发布 / 上海交警：12/25 起全市高速限速 60 km/h",
    publisher: "上海发布（转上海交警）",
    date: "2026-12-25 17:41",
    url: "https://m.weibo.cn/detail/5380068239214296",
    supports: "根据天气预警情况，本市高速公路实施限速 60 km/h 管控措施；低温路面易结霜打滑，建议优先选择地铁等公共交通。",
    confidence: "official"
  },
  {
    id: "manga-up-weibo-20261225",
    label: "漫画向上：《大理寺日志》签绘套组 12/25 21:00 少量余票回流",
    publisher: "漫画向上COMICUP 官方微博",
    date: "2026-12-25 17:13",
    url: "https://m.weibo.cn/detail/5380061076130614",
    supports:
      "《大理寺日志》签售/画展在 6.1H CPS14；12/25 21:00 签绘套组少量余票回流 CPP（签售预约页 event=7789；每位每日 1 次，仅签售套组商品）。",
    confidence: "official"
  },
  {
    id: "jyygl-weibo-20261224-stage",
    label: "记忆管理局动画官方：主创分享会内场预约（12-24）",
    publisher: "记忆管理局动画官方微博 @记忆管理局",
    date: "2026-12-24 13:16",
    url: "https://m.weibo.cn/detail/5379639172402414",
    supports:
      "12/27 10:00–11:30 在 6.1H CPS31 舞台举行《记忆管理局》主创分享会；12/24 19:00 起在 CPP 预约中心开放内场预约，有预约资格可进舞台内场，未预约可在舞台外侧参与；12/26–27 主创签售在 5.1H CPS75 bilibili 展台（B 站大会员抽签，已截止）。",
    confidence: "official"
  }
];

export const FAQS = [
  {
    q: "怎么查目标社团 / 摊位号并规划最短路线？",
    a: "打开「找摊」页，直接搜摊位号（如 捌戊100、叁L00、创196）、社团名、专区或社区译名，支持 10,148 个同人/创/游摊位与 225 个企业展位离线瞬搜；点「加入行程」按官方馆图排号定位并自动重算最优顺序。"
  },
  {
    q: "馆内点位坐标有多准？",
    a: "摊位按 官方单馆原图的真实排号映射为馆内示意坐标，跨馆与同馆粗排可靠；精确到米级排间距请切到「地图 → 官方馆图」查看官方原图。"
  },
  {
    q: "可以出场后二次入场吗？",
    a: "不可以。官方《#CP33#参展须知》明确：一票限一人一日内进出活动会场一次，最晚入场 16:00，闭馆 17:00。"
  },
  {
    q: "常规四套集章 / 打卡活动怎么区分？",
    a: "① 常规纸质 30 章（4.1H CPC03 无差别同人站必盖）→ 2.1H 咨询台抽奖；② CP 集邮簿 NFC 25 邮票 → 4.1H 右上集邮兑换点换冰箱贴；③ 支付宝「碰一下」33 点（每日 10:00–15:00，102 个同人点 + 5.1H CPB73，合计 103 处）→ 5.1H CPB73 兑 CP33 限定 NFC 邮票；④ 创摊 & 独游集章 → 1.1H 创196。另有 12/25 官宣的三大专区集章：罗德岛（1.1H 壹G15）、苏丹的游戏（4.1H 肆S85）、记忆管理局（3H 叁A/叁Q 集章摊位）。"
  },
  {
    q: "《野火梦游》12/26 线下放映还举行吗？",
    a: "已取消。官方微博 12/26 00:39 转发确认：按 12/23 官方排期，原定 12/26 14:00–15:00 在 8.1H CPG01 的《野火梦游》线下首映 & 分享会因故取消，未公布改期或补偿安排；其余放映场次与 12/27 12:30–13:00 映后分享会（《地心鹿语》《天下第一剑》）未见取消公告，以现场为准。"
  },
  {
    q: "12/25 官宣的三大专区集章怎么玩？",
    a: "① 罗德岛专区（1.1H 壹G15）：每日限领 1 张集章卡，每 3 枚不同社团印章抽 1 次亚克力粒粒，集齐 8 枚得隐藏款米格鲁；② 苏丹的游戏专区（4.1H 肆S85）：每 3 枚印章抽 1 次随机盟友亚克力粒牌（13 款；同帖规则段写 4 枚，但同帖奖池说明及官方海报均写 3 枚，以 3 枚为准）；③ 记忆管理局专区（3H，集章摊位覆盖叁A/叁Q，活动摊位号未标）：3 枚抽亚克力像素小人盲抽（全角色 21 款）、4 枚换专区烫金纪念邮票、16 枚换 84P 精装画册《时间之外·记忆之内》。均每日限 1 张卡、先到先得。"
  },
  {
    q: "记忆管理局主创分享会怎么进内场？",
    a: "官方 12/24 19:00 起在 CPP 预约中心开放 12/27 10:00–11:30（6.1H CPS31 舞台）内场预约；有预约资格可进入舞台内场，未预约也可在舞台外侧参与，具体以现场指引为准。主创签售在 5.1H CPS75（bilibili 展台内记忆管理局展区），B 站大会员抽签报名已截止。"
  },
  {
    q: "CPP 电子地图怎么打开？",
    a: "网页端或 APP 均可通过「我的 → 心愿单 → 查看场地图 → 选择活动 CP33」进入官方 CPP 电子地图（12/25 官方指南）；支持聚焦专区街道、搜索摊位号/专区、查看摊位关联展品、心愿单与摊位间路线规划。"
  },
  {
    q: "可以凌晨提前去排队吗？",
    a: "官方明确禁止夜排，并将通过多种技术手段记录违规夜排者信息，展会后打码公示并统一处罚（夜排封禁申摊 2 年、购票 1 年）。VIP 参考入场 9:40、普通票 10:00，最晚入场 16:00；12/26 早晨严寒大风（上海发布 -1～9℃、郊区 -3～-5℃；青浦区气象台 26–27 日晨 -4～-6℃、阵风 7–9 级；体感约 -6～-8℃），请勿夜排并做好防风保暖。"
  },
  {
    q: "为什么图11 的同人集章名单只有 A–L？",
    a: "官方网盘原图 11 大会集章.png 在拼音 L（洛克王国-翼伊 捌J59）处截断，M–Z 名单缺失；本站已将官方馆图标注的 165 枚红星 ★（应用内标注 173 处，含复核补充）标注进「找摊」筛选。"
  },
  {
    q: "15:00 后 4.1H 和 5.1H 还能互相通行吗？",
    a: "终宣《全馆地图》标明：散场高峰 4/5 馆间通道关闭后，可沿中央广场西侧外缘的绿色虚线弧形路线继续通行 4 馆 ↔ 5 馆。"
  }
];
