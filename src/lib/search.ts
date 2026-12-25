export const IP_ALIASES: Record<string, string[]> = {
  刀剑乱舞: ["沪上刀郎"],
  鬼灭之刃: ["蓝色彼岸花"],
  鬼灭: ["蓝色彼岸花"],
  咒术回战: ["舅舅散步"],
  文豪野犬: ["名人名言"],
  世界计划: ["啤酒烧烤"],
  pjsk: ["啤酒烧烤"],
  火影忍者: ["一乐面馆"],
  火影: ["一乐面馆"],
  夏目友人帐: ["肥猫展示录"],
  海贼王: ["草帽草鞋闯天涯"],
  黑塔利亚: ["圆圆的地球"],
  aph: ["圆圆的地球"],
  石纪元: ["走近科学"],
  明日方舟: ["罗德岛", "帝江号"],
  方舟: ["罗德岛"],
  原神: ["miHoYo"],
  崩铁: ["miHoYo", "崩坏"],
  星穹铁道: ["miHoYo", "崩铁"],
  绝区零: ["miHoYo"],
  代号鸢: ["绣衣楼"],
  如鸢: ["绣衣楼"],
  恋与深空: ["临空市"],
  fgo: ["迦勒底"],
  命运冠位指定: ["迦勒底"],
  喜人奇妙夜: ["喜上加喜"],
  京阿尼: ["粳米种植园"],
  逆转裁判: ["异议！逆转系列"],
  偶像梦幻祭: ["乐元素", "ES"],
  蓝色监狱: ["蓝锁"]
};

const DIGIT_TO_HALL_CHAR: Record<string, string> = {
  "1": "壹",
  "2": "贰",
  "3": "叁",
  "4": "肆",
  "8": "捌"
};

/** Normalize text for case-insensitive, full-width/half-width-agnostic, whitespace-stripped search matching. */
export function normalizeSearch(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

/** Expand a search token with IP community aliases and hall/booth prefix aliases (e.g. 3.1H -> 3H, 1A01 -> 壹A01). */
export function expandSearchToken(token: string): string[] {
  const k = normalizeSearch(token);
  if (!k) return [];
  const out = new Set<string>([k]);
  const extra = IP_ALIASES[k];
  if (extra) {
    for (const a of extra) out.add(normalizeSearch(a));
  }
  if (k === "3.1h" || k === "3.1") {
    out.add("3h");
  }
  const boothMatch = k.match(/^([12348])([a-z\u4e00-\u9fff]\d*)$/);
  if (boothMatch) {
    const ch = DIGIT_TO_HALL_CHAR[boothMatch[1]];
    if (ch) out.add(`${ch}${boothMatch[2]}`);
  }
  return Array.from(out);
}
