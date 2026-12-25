// 本地规则解读引擎：确定性、零成本、可作为 LLM 不可用时的兜底。
// 所有断语都只是传统文化类比，不构成任何专业建议。

const DAY_MASTER = {
  甲: { image: '参天大树', trait: '向上生长、责任感强，做事讲原则，习惯把事扛在肩上；偶尔过于直率固执。' },
  乙: { image: '藤萝花草', trait: '柔韧细腻、善于借力，适应力强，重人情；有时思虑偏多，容易委屈自己。' },
  丙: { image: '太阳之火', trait: '热情外放、行动力强，乐于照亮别人；情绪来得快去得也快，需防三分钟热度。' },
  丁: { image: '灯烛星火', trait: '温和敏锐、重细节与仪式感，外柔内热；容易敏感多虑，需要稳定节奏。' },
  戊: { image: '高山厚土', trait: '稳重可靠、包容力强，是人群里的定海神针；有时偏保守，变通稍慢。' },
  己: { image: '田园之土', trait: '细致务实、善于照料与整合，重承诺；容易把压力默默往心里放。' },
  庚: { image: '刀剑之金', trait: '果断利落、讲义气，是非分明，执行力强；说话直，需留三分余地。' },
  辛: { image: '珠玉之金', trait: '精致优雅、审美在线，重品质与体面；自尊心强，受挫时容易内耗。' },
  壬: { image: '江河之水', trait: '聪慧通达、格局大，随机应变，社交面广；兴趣多，需防精力分散。' },
  癸: { image: '雨露之水', trait: '敏锐细腻、共情力强，直觉好，善于观察；容易多愁善感、想得太多。' },
};

const ZODIAC_TRAIT = {
  鼠: '机敏灵活，善于积蓄与观察。',
  牛: '踏实勤恳，耐力足，重承诺。',
  虎: '勇敢有主见，行动力强。',
  兔: '温和周到，重安全感与分寸。',
  龙: '自信有抱负，气场鲜明。',
  蛇: '冷静深思，洞察力强。',
  马: '热情自由，行动派，重体验。',
  羊: '温和善良，审美与共情在线。',
  猴: '聪明机变，学习与应变快。',
  鸡: '认真自律，表达欲强，重秩序。',
  狗: '忠诚可靠，重原则与义气。',
  猪: '宽厚随和，享乐感强，重生活品质。',
};

const DOMINANT = {
  比劫: '比劫气场较显，自主意识与同辈缘强，适合并肩做事，但合作前要先把规则说清楚。',
  食伤: '食伤气场较显，表达、创意与技艺是你的出口，适合靠作品与专业能力说话。',
  财星: '财星气场较显，对资源、结果与现实回报敏感，善经营；注意别把自我价值只绑在数字上。',
  官杀: '官杀气场较显，责任感和规则感强，能在压力下成长；也要学会给自己松绑。',
  印星: '印星气场较显，学习力、思考力与贵人缘是底色；行动上可以更果决一些。',
};

const ELEMENT_BODY = {
  木: { organ: '肝胆与情绪舒展', tip: '多拉伸、散步，尽量在固定时间入睡' },
  火: { organ: '心血管与睡眠节律', tip: '少熬夜，保持适度运动，给情绪留出口' },
  土: { organ: '脾胃与饮食节律', tip: '三餐定时，少吃生冷，给身体稳定感' },
  金: { organ: '呼吸与皮肤', tip: '注意换季防护，保持室内通风，练习深长呼吸' },
  水: { organ: '肾与代谢', tip: '多喝水、少久坐，注意腰腹保暖' },
};

const SPOUSE_PALACE = {
  木: '空间与成长',
  火: '热情与回应',
  土: '稳定与承诺',
  金: '边界与原则',
  水: '沟通与理解',
};

function countText(fiveElements) {
  return ['木', '火', '土', '金', '水']
    .map((e) => `${e}${fiveElements[e] ?? 0}`)
    .join('、');
}

function joinWithAnd(arr) {
  if (!arr || arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  return `${arr.slice(0, -1).join('、')}和${arr[arr.length - 1]}`;
}

function buildSections(chart) {
  const dm = chart.dayMaster;
  const stem = DAY_MASTER[dm.gan] || { image: '未知', trait: '' };
  const monthPillar = chart.pillars.month;
  const monthZhiElement = monthPillar.zhiElement;
  const activePillars = ['year', 'month', 'day', ...(chart.timeUnknown ? [] : ['time'])];
  const activeCount = activePillars.length;
  const ssc = chart.shiShenCount || {};
  const dominantGroup = Object.keys(ssc).sort((a, b) => (ssc[b] || 0) - (ssc[a] || 0))[0];
  const dominantCount = dominantGroup ? ssc[dominantGroup] : 0;

  const sections = [];
  const who = chart.name ? chart.name : '有缘人';

  // 总览
  const missingText = chart.missingElements && chart.missingElements.length
    ? `五行缺${joinWithAnd(chart.missingElements)}`
    : '五行俱全';
  const overview = [
    `${who}，${dm.title}日主，生于${monthPillar.zhi}月（${monthZhiElement}气当令），${chart.timeUnknown ? '年、月、日三柱' : '四柱'}为「${chart.ganZhiList}」。`,
    `日主属${dm.element}、${dm.yinYang}性，以${stem.image}为象：${stem.trait}`,
    `五行分布：${countText(chart.fiveElements)}；${missingText}，${chart.strongestElement}气最旺。生肖${chart.shengXiao}，太阳星座${chart.xingZuo}。`,
  ].join('');

  sections.push({ title: '总览', text: overview });

  // 性格底色
  const strengthTip = {
    偏旺: '能量较足、主见较强，学会借力与合作，避免事事硬碰硬。',
    偏弱: '更适合借势与团队协作，先积累再出击，稳住节奏。',
    中和: '收放相对平衡，保持自己的节奏即可。',
  }[chart.strength?.label] || '';
  const personality = [
    `${stem.image}日主，${stem.trait}`,
    ZODIAC_TRAIT[chart.shengXiao] ? `生肖${chart.shengXiao}：${ZODIAC_TRAIT[chart.shengXiao]}` : '',
    dominantCount > 0 ? DOMINANT[dominantGroup] || '' : '',
    `日主气势按${activeCount === 4 ? '四柱' : '三柱'}天干地支粗算为${chart.strength?.label || '中和'}（同党 ${chart.strength?.same ?? '-'}、异党 ${chart.strength?.other ?? '-'}）。${strengthTip}这只是一种简化估算，不是定论。`,
  ].filter(Boolean).join('');

  sections.push({ title: '性格底色', text: personality });

  // 事业方向
  const career = [];
  const guan = ssc['官杀'] || 0;
  const shi = ssc['食伤'] || 0;
  const yin = ssc['印星'] || 0;
  const bi = ssc['比劫'] || 0;
  if (guan >= 2) {
    career.push('官杀较显，责任意识与规则感强，适合目标清晰、有组织架构的环境，管理、运营、合规、项目推进类角色都能发挥；长期高压容易透支，要主动划边界。');
  } else if (guan === 1) {
    career.push('命中官杀一位，事业上适合走专业化或稳步晋升的路线，目标明确时执行力在线。');
  } else {
    career.push('官杀不显，职业选择更依赖个人兴趣与自由度，弹性工作、专业手艺或自主项目更能激发状态。');
  }
  if (shi >= 2) {
    career.push('食伤较旺，表达、创意、技术输出是加分项，适合内容、设计、研发、咨询等靠作品说话的方向。');
  }
  if (yin >= 1) {
    career.push('印星护身，学习力与贵人缘是你的底气，适合持续进修、考证，或进入需要积累的行业。');
  }
  if (bi >= 2) {
    career.push('比劫较重，同辈缘与竞争感并存，团队协作中先讲清规则与分工，能把人脉变助力。');
  }
  career.push('把擅长的事沉淀成可复用的作品或流程，更容易被看见。');
  sections.push({ title: '事业方向', text: career.join('') });

  // 财运提示
  const wealth = [];
  const cai = ssc['财星'] || 0;
  if (cai === 0) {
    wealth.push('财星不显，对钱的态度偏随性，收入更依赖专业能力与平台；建议建立固定储蓄与预算习惯。');
  } else if (cai === 1) {
    wealth.push('财星一位，求财务实，正财路线更稳，靠技能与稳定付出积累。');
  } else {
    wealth.push('财星较旺，对机会与资源敏感，善经营与整合；同时要防多头投入与情绪化消费。');
  }
  if (shi >= 2) wealth.push('食伤生财，创意与技能容易变现，适合把专长产品化。');
  if (bi >= 2) wealth.push('比劫较重，合伙、人情往来容易分走资源，涉及金钱先立字据、明账目。');
  wealth.push('以上仅为文化层面的性格提醒，不构成任何投资建议。');
  sections.push({ title: '财运提示', text: wealth.join('') });

  // 情感关系
  const relation = [];
  const partnerStar = chart.gender === 'female' ? guan : cai;
  const partnerName = chart.gender === 'female' ? '官杀' : '财星';
  if (partnerStar === 0) {
    relation.push(`${partnerName}不显，感情上更看重感觉与自由，缘分常出现在共同兴趣或工作场景，不必急于定义关系。`);
  } else if (partnerStar === 1) {
    relation.push(`${partnerName}一位，感情态度偏专一稳定，适合在熟悉与信任中慢慢升温。`);
  } else {
    relation.push(`${partnerName}较多，异性缘或选择面不窄，反而需要想清楚自己真正看重的品质，避免被新鲜感带走。`);
  }
  const spouseElement = chart.pillars.day.zhiElement;
  if (SPOUSE_PALACE[spouseElement]) {
    relation.push(`日支为${chart.pillars.day.zhi}（${spouseElement}），在亲密关系里你更需要${SPOUSE_PALACE[spouseElement]}。`);
  }
  relation.push('把期待说具体，比让对方猜更有效；边界清楚，关系反而更松弛。');
  sections.push({ title: '情感关系', text: relation.join('') });

  // 身心调养
  const health = [];
  const missing = chart.missingElements || [];
  if (missing.length === 0) {
    health.push(`五行相对均衡，重点关注作息规律与情绪疏导。`);
  } else {
    for (const el of missing.slice(0, 3)) {
      const body = ELEMENT_BODY[el];
      if (body) health.push(`五行缺${el}，传统上对应${body.organ}，日常可${body.tip}。`);
    }
  }
  health.push('以上只是传统五行文化的类比，不是医学诊断；身体不适应及时就医。');
  sections.push({ title: '身心调养', text: health.join('') });

  // 开运小贴士
  const lucky = chart.lucky || {};
  const luckyText = lucky.element
    ? `图中五行以补${lucky.element}为参考：幸运色可取${lucky.color}，方位参考${lucky.direction}，数字参考${lucky.numbers}。日常可${lucky.tip}。先从一件小事做起，图个好心境即可，不必迷信。`
    : '保持规律作息与稳定情绪，就是最实在的“开运”。';
  sections.push({ title: '开运小贴士', text: luckyText });

  // 免责声明
  sections.push({
    title: '免责声明',
    text: '本解读依据传统八字文化的简化规则生成（或由 AI 辅助生成），仅供娱乐与文化交流，不构成医疗、投资、法律、婚姻等任何专业建议。命运始终握在自己手中。',
  });

  return sections;
}

export function ruleReading(chart) {
  return buildSections(chart)
    .map((s) => `【${s.title}】\n${s.text}`)
    .join('\n\n');
}

export function readingSections(chart) {
  return buildSections(chart);
}

export const ENGINE_LABEL = '本地规则引擎';
