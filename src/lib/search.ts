/**
 * Strict 1:1 equivalence groups (bidirectional): searching either the early
 * official community codename ("中译中") or the real IP name finds both.
 * Keep every entry at least 2 characters long and unambiguous as a substring.
 */
export const SYNONYM_GROUPS: ReadonlyArray<readonly string[]> = [
  ["刀剑乱舞", "刀乱", "沪上刀郎"],
  ["鬼灭之刃", "鬼灭", "蓝色彼岸花"],
  ["咒术回战", "咒回", "舅舅散步"],
  ["文豪野犬", "文野", "名人名言"],
  ["世界计划", "pjsk", "啤酒烧烤", "啤酒烧烤一条街"],
  ["火影忍者", "火影", "一乐面馆"],
  ["夏目友人帐", "猫咪老师", "肥猫展示录"],
  ["海贼王", "onepiece", "草帽草鞋闯天涯"],
  ["黑塔利亚", "aph", "圆圆的地球"],
  ["石纪元", "drstone", "走近科学"],
  ["明日方舟", "方舟", "舟区", "罗德岛"],
  ["明日方舟终末地", "终末地", "endfield", "帝江号"],
  ["代号鸢", "如鸢", "绣衣楼"],
  ["恋与深空", "临空市"],
  ["fgo", "命运冠位指定", "迦勒底"],
  ["喜人奇妙夜", "喜人", "喜上加喜"],
  ["京阿尼", "京都动画", "kyoani", "粳米种植园"],
  ["逆转裁判", "逆转系列", "异议！逆转系列"],
  ["蓝色监狱", "蓝锁", "bluelock"],
  ["idolish7", "爱娜娜", "海娜百川"],
  ["迪士尼扭曲仙境", "扭曲仙境", "twst", "夜鸦学院", "魔法职业技术学校"],
  ["全职高手", "全职", "蝴蝶蓝的世界"],
  ["忍者乱太郎", "忍乱", "勇气百分百"],
  ["邪恶力量", "supernatural", "欧美-spn"],
  ["极限返航", "projecthailmary", "欧美-挽救计划", "挽救计划"],
  ["瑞恩高斯林", "高司令", "ryangosling", "rgcu"],
  ["指环王", "魔戒", "霍比特人", "lotr", "中土世界"],
  ["夜幕之下", "代号砰砰"],
  ["如龙", "人中之龙", "人中之龍", "审判之眼", "rgg人中之龍"],
  ["阴阳师", "痒痒鼠"],
  ["全知读者视角", "全知读者", "orv"],
  ["异形舞台", "alnst", "alienstage"],
  ["家庭教师", "家教", "家庭教师reborn"],
  ["橘香园", "百合"],
  ["重返未来1999", "重返未来"],
  ["任天街", "百年老店热腾腾"],
  ["bleach死神", "bleach", "死神", "比例尺"],
  ["bushiroad音企", "不识路音企", "不识路"],
  ["驱魔少年", "灰色行者"],
  ["失忆投捕", "记忆电池"],
  ["黄金神威", "金卡姆专区", "金卡姆"],
  ["nitro+chiral", "农家菜专区", "农家菜"],
  ["棋魂", "棋映千年"],
  ["银魂", "天然卷都不是坏人"],
  ["eva", "新世纪福音战士", "天鹰战士"],
  ["钻石王牌", "钻a"]
];

/**
 * One-way (many-to-one) aliases mapping works, characters, studios, and short
 * abbreviations to actual zone strings in circles.json / pois.ts without
 * causing reverse or short-substring false positives.
 */
export const ONE_WAY_ALIASES: Readonly<Record<string, readonly string[]>> = {
  // 米哈游
  原神: ["mihoyo"],
  崩铁: ["mihoyo", "崩铁"],
  星穹铁道: ["mihoyo", "崩铁"],
  崩坏星穹铁道: ["mihoyo", "崩铁"],
  绝区零: ["mihoyo"],
  zzz: ["mihoyo"],
  // 偶像梦幻祭 / IDOLiSH7
  偶像梦幻祭: ["乐元素es", "es-"],
  es: ["乐元素es", "es-"],
  i7: ["idolish7", "海娜百川"],
  // 月亮计划
  脑叶公司: ["月亮计划"],
  废墟图书馆: ["月亮计划"],
  边狱巴士: ["月亮计划"],
  边狱公司: ["月亮计划"],
  limbus: ["月亮计划"],
  projectmoon: ["月亮计划"],
  pm: ["月亮计划"],
  // 富坚坑
  全职猎人: ["富坚坑"],
  猎人: ["富坚坑"],
  hxh: ["富坚坑"],
  hunterxhunter: ["富坚坑"],
  幽游白书: ["富坚坑"],
  富坚义博: ["富坚坑"],
  // 任天街
  任天堂: ["任天街"],
  nintendo: ["任天街"],
  塞尔达: ["任天街"],
  塞尔达传说: ["任天街"],
  林克: ["任天街"],
  宝可梦: ["任天街"],
  pokemon: ["任天街"],
  马力欧: ["任天街"],
  马里奥: ["任天街"],
  斯普拉遁: ["任天街"],
  喷喷: ["任天街"],
  火焰纹章: ["任天街"],
  火纹: ["任天街"],
  星之卡比: ["任天街"],
  动森: ["任天街"],
  动物森友会: ["任天街"],
  异度神剑: ["任天街"],
  // 兄弟情无料应援专区（原耽）
  原耽: ["兄弟情无料应援专区"],
  耽美: ["兄弟情无料应援专区"],
  晋江: ["兄弟情无料应援专区"],
  墨香铜臭: ["兄弟情无料应援专区"],
  魔道祖师: ["兄弟情无料应援专区"],
  天官赐福: ["兄弟情无料应援专区"],
  人渣反派自救系统: ["兄弟情无料应援专区"],
  priest: ["兄弟情无料应援专区"],
  杀破狼: ["兄弟情无料应援专区"],
  默读: ["兄弟情无料应援专区"],
  镇魂: ["兄弟情无料应援专区"],
  木苏里: ["兄弟情无料应援专区"],
  全球高考: ["兄弟情无料应援专区"],
  铜钱龛世: ["兄弟情无料应援专区"],
  淮上: ["兄弟情无料应援专区"],
  破云: ["兄弟情无料应援专区"],
  吞海: ["兄弟情无料应援专区"],
  潭石: ["兄弟情无料应援专区"],
  稚楚: ["兄弟情无料应援专区"],
  麦香鸡呢: ["兄弟情无料应援专区"],
  // 萝卜田！机战
  高达: ["萝卜田！机战"],
  gundam: ["萝卜田！机战"],
  机战: ["萝卜田！机战"],
  机甲: ["萝卜田！机战"],
  萝卜: ["萝卜田！机战"],
  // 跃动&蓝点
  跃动青春: ["跃动&蓝点"],
  skipandloafer: ["跃动&蓝点"],
  蓝色时期: ["跃动&蓝点"],
  blueperiod: ["跃动&蓝点"],
  // 和山山宇宙
  去唱卡拉ok吧: ["和山山宇宙"],
  女校之星: ["和山山宇宙"],
  为你着迷: ["和山山宇宙"],
  和山山: ["和山山宇宙"],
  // 福本伸行作品专区
  赌博默示录: ["福本伸行作品专区"],
  斗牌传说: ["福本伸行作品专区"],
  赤木茂: ["福本伸行作品专区"],
  开司: ["福本伸行作品专区"],
  福本伸行: ["福本伸行作品专区"],
  // Nitro+CHiRAL
  dmmd: ["nitro+chiral"],
  戏剧性谋杀: ["nitro+chiral"],
  咎狗之血: ["nitro+chiral"],
  sweetpool: ["nitro+chiral"],
  slowdamage: ["nitro+chiral"],
  "n+c": ["nitro+chiral"],
  // THE☆我的回合卡牌动画
  卡牌动画: ["the☆我的回合卡牌动画"],
  先导者: ["the☆我的回合卡牌动画"],
  卡片战斗先导者: ["the☆我的回合卡牌动画"],
  战斗之魂: ["the☆我的回合卡牌动画"],
  // 童年★动画-淘米街
  赛尔号: ["淘米街", "童年★动画"],
  摩尔庄园: ["淘米街", "童年★动画"],
  小花仙: ["淘米街", "童年★动画"],
  奥比岛: ["淘米街", "童年★动画"],
  淘米: ["淘米街", "童年★动画"],
  // 大刘宇宙
  三体: ["大刘宇宙"],
  流浪地球: ["大刘宇宙"],
  刘慈欣: ["大刘宇宙"],
  // 光海娱乐
  laser: ["光海娱乐"],
  manta: ["光海娱乐"],
  // 布袋戏街
  霹雳布袋戏: ["布袋戏街"],
  霹雳: ["布袋戏街"],
  金光布袋戏: ["布袋戏街"],
  东离剑游纪: ["布袋戏街"],
  布袋戏: ["布袋戏街"],
  // 古剑家园
  古剑奇谭: ["古剑家园"],
  古剑: ["古剑家园"],
  // DRB（催眠麦克风）
  催眠麦克风: ["drb-", "drb中王区"],
  催麦: ["drb-", "drb中王区"],
  drb: ["drb-", "drb中王区"],
  // TF（变形金刚）
  变形金刚: ["tf-", "transformers变形金刚"],
  transformers: ["tf-", "transformers变形金刚"],
  tf: ["tf-", "transformers变形金刚"],
  // DMC（鬼泣）
  鬼泣: ["dmc-", "dmc鬼泣"],
  devilmaycry: ["dmc-", "dmc鬼泣"],
  dmc: ["dmc-", "dmc鬼泣"],
  // 小高
  小高和刚: ["小高-"],
  弹丸论破: ["小高-"],
  百日战纪: ["小高-"],
  雾雨谜宫: ["小高-"],
  danganronpa: ["小高-"],
  // 波兰蠢驴CDPR
  赛博朋克2077: ["波兰蠢驴cdpr"],
  赛博朋克: ["波兰蠢驴cdpr"],
  边缘行者: ["波兰蠢驴cdpr"],
  巫师3: ["波兰蠢驴cdpr"],
  巫师: ["波兰蠢驴cdpr"],
  cdpr: ["波兰蠢驴cdpr"],
  // 育碧Ubisoft
  刺客信条: ["育碧ubisoft"],
  彩虹六号: ["育碧ubisoft"],
  育碧: ["育碧ubisoft"],
  ubisoft: ["育碧ubisoft"],
  // 魂类游戏
  艾尔登法环: ["魂类游戏"],
  老头环: ["魂类游戏"],
  黑暗之魂: ["魂类游戏"],
  黑魂: ["魂类游戏"],
  血源诅咒: ["魂类游戏"],
  血源: ["魂类游戏"],
  只狼: ["魂类游戏"],
  fs社: ["魂类游戏"],
  魂系: ["魂类游戏"],
  // 卡普空 & 街头霸王
  卡普空: ["卡普空综合专区", "lukejamie星酒街道"],
  capcom: ["卡普空综合专区", "lukejamie星酒街道"],
  怪物猎人: ["卡普空综合专区"],
  怪猎: ["卡普空综合专区"],
  洛克人: ["卡普空综合专区"],
  大神: ["卡普空综合专区"],
  街头霸王: ["lukejamie星酒街道", "卡普空综合专区"],
  街霸: ["lukejamie星酒街道", "卡普空综合专区"],
  sf6: ["lukejamie星酒街道", "卡普空综合专区"],
  星酒: ["lukejamie星酒街道"],
  lukejamie: ["lukejamie星酒街道"],
  卢杰: ["lukejamie星酒街道"],
  卢克杰米: ["lukejamie星酒街道"],
  // ADELTA
  大秽: ["adelta"],
  古书店街的桥姬: ["adelta"],
  桥姬: ["adelta"],
  uuultrac: ["adelta"],
  // AlexisKennedy
  密教模拟器: ["alexiskennedy"],
  司辰之书: ["alexiskennedy"],
  weatherfactory: ["alexiskennedy"],
  秘史: ["alexiskennedy"],
  // 欧美细分
  欧美: ["欧美-", "欧美联盟"],
  spn: ["欧美-spn"],
  蝙蝠侠: ["欧美-dc"],
  超人: ["欧美-dc"],
  dc: ["欧美-dc"],
  蜘蛛侠: ["欧美-漫威"],
  钢铁侠: ["欧美-漫威"],
  复仇者联盟: ["欧美-漫威"],
  marvel: ["欧美-漫威"],
  欧美联盟: ["欧美联盟", "欧美-"],
  电子游戏衍生: ["电子游戏衍生", "三角洲行动"],
  欧竞: ["欧美竞体"],
  f1: ["欧美竞体"],
  赛车: ["欧美竞体"],
  // 暖暖系列游戏
  闪耀暖暖: ["暖暖系列游戏"],
  无限暖暖: ["暖暖系列游戏"],
  奇迹暖暖: ["暖暖系列游戏"],
  暖暖: ["暖暖系列游戏"],
  // ATLUS / P5
  阿特拉斯: ["atlus"],
  女神异闻录: ["atlus"],
  persona: ["atlus"],
  p3: ["atlus"],
  p4: ["atlus"],
  真女神转生: ["atlus"],
  暗喻幻想: ["atlus"],
  p5: ["女神异闻录5"],
  p5r: ["女神异闻录5"],
  秀尽: ["女神异闻录5"],
  秀尽学园: ["女神异闻录5"],
  女神异闻录5: ["女神异闻录5"],
  // Bushiroad音企
  武士道: ["bushiroad音企"],
  邦邦: ["bushiroad音企"],
  bangdream: ["bushiroad音企"],
  mygo: ["bushiroad音企"],
  avemujica: ["bushiroad音企"],
  母鸡卡: ["bushiroad音企"],
  少女歌剧: ["bushiroad音企"],
  少歌: ["bushiroad音企"],
  // Cygames
  碧蓝幻想: ["cygames"],
  gbf: ["cygames"],
  赛马娘: ["cygames"],
  公主连结: ["cygames"],
  影之诗: ["cygames"],
  cy: ["cygames"],
  // 库洛游戏
  鸣潮: ["库洛游戏"],
  战双帕弥什: ["库洛游戏"],
  战双: ["库洛游戏"],
  // 网易游戏
  网易: ["网易游戏"],
  // Vtuber
  虚拟主播: ["vtuber"],
  nijisanji: ["vtuber"],
  vtb: ["vtuber"],
  管人: ["vtuber"],
  // 特摄及子街道
  假面骑士: ["特摄"],
  奥特曼: ["特摄"],
  超级战队: ["特摄"],
  假面骑士加布: ["假面骑士gavv"],
  gavv: ["假面骑士gavv"],
  假面骑士ooo: ["映an街道"],
  映安: ["映an街道"],
  假面骑士zzz: ["津诺街道"],
  zeztz: ["津诺街道"],
  假面骑士剑: ["剑始街道"],
  剑始: ["剑始街道"],
  // 泛Vocaloid
  v家: ["泛vocaloid"],
  术力口: ["泛vocaloid"],
  初音未来: ["泛vocaloid"],
  miku: ["泛vocaloid"],
  洛天依: ["泛vocaloid"],
  乐正绫: ["泛vocaloid"],
  言和: ["泛vocaloid"],
  重音teto: ["泛vocaloid"],
  // 跑团/DND
  克苏鲁: ["跑团trpg"],
  coc: ["跑团trpg"],
  跑团: ["跑团trpg"],
  trpg: ["跑团trpg"],
  dnd: ["龙与地下城"],
  博德之门: ["龙与地下城"],
  // 橘香园单向短词
  gl: ["橘香园"],
  // 官方《专区街道汇总》海报子街道「中译中」代称
  超高校级: ["小高-弹丸论破"],
  超人力霸王: ["特摄-奥特曼"],
  雕蛇侠侣: ["特摄-奥特曼-凯伽"],
  不战斗就无法生存: ["特摄-假面骑士龙骑"],
  砂糖人特色小吃街: ["特摄-假面骑士gavv"],
  火鸟街道: ["特摄-映an街道"],
  让我和你做同一个梦: ["特摄-津诺街道"],
  狒狒栖: ["最终幻想-ff7"],
  狒狒食肆: ["最终幻想-ff14"],
  六十天海上速成班: ["大逆转裁判街道"],
  澳洲羊毛街道: ["re:0-奥昴"],
  咣哧咣哧: ["排球少年-兔赤"],
  白紫街道: ["蓝色监狱-凪玲街道"],
  川流渡飞花: ["灌篮-流花"],
  非刃勿扰: ["刀剑乱舞-刀审街道"],
  新鲜谷米: ["刀剑乱舞-新选组"],
  柳与云: ["世界计划-类司街道"],
  鸠鹤风云: ["世界计划-mfenmf无差"],
  天津大麻花: ["世界计划-冬彰街道"],
  扇花茶楼: ["火影忍者-佐樱"],
  樱桃馅蜜: ["火影忍者-春野樱"],
  佐心向鸣: ["火影忍者-佐鸣"],
  扉右: ["火影忍者-扉间右向"]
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

function buildAliasLookup(): { map: Map<string, string[]>; record: Record<string, string[]> } {
  const sets = new Map<string, Set<string>>();
  const add = (key: string, target: string) => {
    const nk = normalizeSearch(key);
    const nt = normalizeSearch(target);
    if (!nk || !nt || nk === nt) return;
    let bucket = sets.get(nk);
    if (!bucket) {
      bucket = new Set<string>();
      sets.set(nk, bucket);
    }
    bucket.add(nt);
  };

  for (const group of SYNONYM_GROUPS) {
    for (const term of group) {
      for (const other of group) {
        add(term, other);
      }
    }
  }
  for (const [key, targets] of Object.entries(ONE_WAY_ALIASES)) {
    for (const target of targets) {
      add(key, target);
    }
  }

  const map = new Map<string, string[]>();
  const record: Record<string, string[]> = {};
  for (const [k, v] of sets) {
    const arr = Array.from(v);
    map.set(k, arr);
    record[k] = arr;
  }
  return { map, record };
}

const ALIAS_LOOKUP = buildAliasLookup();

/** Merged normalized alias map exported for backwards compatibility. */
export const IP_ALIASES: Record<string, string[]> = ALIAS_LOOKUP.record;

/** Expand a search token with IP community aliases and hall/booth prefix aliases (e.g. 3.1H -> 3H, 1A01 -> 壹A01). */
export function expandSearchToken(token: string): string[] {
  const k = normalizeSearch(token);
  if (!k) return [];
  const out = new Set<string>([k]);
  const extra = ALIAS_LOOKUP.map.get(k);
  if (extra) {
    for (const a of extra) out.add(a);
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
