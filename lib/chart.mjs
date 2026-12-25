import { Solar, Lunar, LunarYear } from 'lunar-javascript';

const FIVE_ELEMENTS = ['木', '火', '土', '金', '水'];

// 五行相生：木生火、火生土、土生金、金生水、水生木
const GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export const GAN_ELEMENT = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const GAN_YINYANG = {
  甲: '阳', 乙: '阴', 丙: '阳', 丁: '阴', 戊: '阳',
  己: '阴', 庚: '阳', 辛: '阴', 壬: '阳', 癸: '阴',
};

export const LUCKY = {
  木: { color: '青绿', hex: '#5fa777', direction: '东方', numbers: '3、8', tip: '多接触自然、做伸展类运动' },
  火: { color: '赤红', hex: '#d9534f', direction: '南方', numbers: '2、7', tip: '多晒太阳、适度表达热情' },
  土: { color: '暖黄', hex: '#d9a441', direction: '中央 / 西南', numbers: '5、0', tip: '规律饮食、把基础打牢' },
  金: { color: '白银', hex: '#cfd3da', direction: '西方', numbers: '4、9', tip: '整理环境、练习深呼吸' },
  水: { color: '玄黑', hex: '#3f6fb5', direction: '北方', numbers: '1、6', tip: '多饮水、亲近水域、保持静心' },
};

const CITY_LONGITUDES = {
  北京: 116.41, 上海: 121.47, 广州: 113.26, 深圳: 114.06, 杭州: 120.15,
  南京: 118.80, 成都: 104.07, 重庆: 106.55, 武汉: 114.30, 西安: 108.94,
  天津: 117.20, 沈阳: 123.43, 哈尔滨: 126.53, 昆明: 102.71, 乌鲁木齐: 87.62,
  拉萨: 91.11, 福州: 119.30, 厦门: 118.09, 台北: 121.56, 香港: 114.17,
  长沙: 112.94, 郑州: 113.62, 济南: 117.00, 石家庄: 114.51, 太原: 112.55,
  兰州: 103.83, 南宁: 108.37, 海口: 110.35, 贵阳: 106.63, 南昌: 115.89,
  合肥: 117.23, 青岛: 120.38, 大连: 121.61,
};

export function cityLongitude(city) {
  return Object.prototype.hasOwnProperty.call(CITY_LONGITUDES, city) ? CITY_LONGITUDES[city] : null;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function isInt(v) {
  return Number.isInteger(v);
}

export function daysInSolarMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function checkSolarDate(y, m, d) {
  if (m < 1 || m > 12) return false;
  return d >= 1 && d <= daysInSolarMonth(y, m);
}

function checkLunarDate(y, m, d, leap) {
  if (m < 1 || m > 12) return false;
  let lunarYear;
  try {
    lunarYear = LunarYear.fromYear(y);
  } catch {
    return false;
  }
  const months = lunarYear.getMonths();
  const target = leap ? -m : m;
  const found = months.find((mo) => mo.getMonth() === target);
  if (!found) return false;
  return d >= 1 && d <= found.getDayCount();
}

// 均时差（分钟）近似公式，误差约 ±30 秒，对时辰判断足够
function equationOfTimeMinutes(dateUtc) {
  const start = Date.UTC(dateUtc.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((dateUtc.getTime() - start) / 86400000) + 1;
  const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

/**
 * 将北京时间（UTC+8）换算为出生地真太阳时。
 * 返回调整后的日期时间（UTC 字段保存“钟表读数”）。
 */
function toTrueSolar(baseUtc, longitude) {
  const lmt = (longitude - 120) * 4;
  const eot = equationOfTimeMinutes(baseUtc);
  const totalOffset = lmt + eot;
  const adjusted = new Date(baseUtc.getTime() + Math.round(totalOffset) * 60000);
  return {
    date: adjusted,
    offsetMinutes: Math.round(totalOffset),
    lmt: Math.round(lmt * 10) / 10,
    eot: Math.round(eot * 10) / 10,
  };
}

function pillarFromEightChar(ec, key) {
  const ganZhi = ec[`get${key}`]();
  const gan = ganZhi[0];
  const zhi = ganZhi[1];
  const hideGan = ec[`get${key}HideGan`]();
  const shiShenZhi = ec[`get${key}ShiShenZhi`]();
  return {
    label: `${key === 'Year' ? '年' : key === 'Month' ? '月' : key === 'Day' ? '日' : '时'}柱`,
    gan,
    zhi,
    ganZhi,
    ganElement: GAN_ELEMENT[gan] || '',
    zhiElement: ZHI_ELEMENT[zhi] || '',
    ganYinYang: GAN_YINYANG[gan] || '',
    wuXing: ec[`get${key}WuXing`](),
    naYin: ec[`get${key}NaYin`](),
    shiShenGan: ec[`get${key}ShiShenGan`](),
    hideGan: hideGan.map((g, i) => ({ gan: g, shiShen: shiShenZhi[i] || '' })),
    shiShenZhi,
    xunKong: ec[`get${key}XunKong`](),
  };
}

const ZHI_ELEMENT = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

function buildChartFromSolar(solar) {
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();

  const pillars = {
    year: pillarFromEightChar(ec, 'Year'),
    month: pillarFromEightChar(ec, 'Month'),
    day: pillarFromEightChar(ec, 'Day'),
    time: pillarFromEightChar(ec, 'Time'),
  };

  return { solar, lunar, ec, pillars };
}

/**
 * 输入：
 * { calendar: 'solar'|'lunar', year, month, day, leap, hour, minute,
 *   timeUnknown, gender: 'male'|'female', name, city }
 */
export function computeChart(input = {}) {
  const calendar = input.calendar === 'lunar' ? 'lunar' : 'solar';
  const gender = input.gender === 'female' ? 'female' : 'male';
  const name = String(input.name || '').trim().slice(0, 12);
  const timeUnknown = Boolean(input.timeUnknown);

  const year = Number(input.year);
  const month = Number(input.month);
  const day = Number(input.day);
  const leap = Boolean(input.leap);
  const hasHour = input.hour !== undefined && input.hour !== null && input.hour !== '';
  const hasMinute = input.minute !== undefined && input.minute !== null && input.minute !== '';
  let hour = timeUnknown ? 12 : hasHour ? Number(input.hour) : 12;
  let minute = timeUnknown ? 0 : hasMinute ? Number(input.minute) : 0;

  if (!isInt(year) || year < 1900 || year > 2100) {
    throw new Error('出生年份需在 1900–2100 之间');
  }
  if (!isInt(month) || month < 1 || month > 12) {
    throw new Error('出生月份不正确');
  }
  if (!isInt(day) || day < 1 || day > 31) {
    throw new Error('出生日期不正确');
  }
  if (!timeUnknown && (!isInt(hour) || hour < 0 || hour > 23 || !isInt(minute) || minute < 0 || minute > 59)) {
    throw new Error('出生时间不正确');
  }

  // 1. 得到出生钟表时间对应的公历日期时间
  let base;
  let lunarInputSnapshot = null;
  if (calendar === 'solar') {
    if (!checkSolarDate(year, month, day)) {
      throw new Error('公历日期不存在，请检查');
    }
    base = { y: year, m: month, d: day };
  } else {
    if (!checkLunarDate(year, month, day, leap)) {
      throw new Error('农历日期不存在（该月可能没有这一天或没有闰月），请检查');
    }
    const lunarObj = Lunar.fromYmdHms(year, leap ? -month : month, day, 12, 0, 0);
    const solarObj = lunarObj.getSolar();
    base = { y: solarObj.getYear(), m: solarObj.getMonth(), d: solarObj.getDay() };
    lunarInputSnapshot = { year, month: leap ? -month : month, day };
  }

  let usedY = base.y;
  let usedM = base.m;
  let usedD = base.d;
  let usedHour = hour;
  let usedMinute = minute;
  let correction = null;

  // 2. 真太阳时校正（出生地经度）
  const city = String(input.city || '').trim();
  const longitude = city ? cityLongitude(city) : null;
  if (longitude !== null && !timeUnknown) {
    const baseUtc = new Date(Date.UTC(base.y, base.m - 1, base.d, hour, minute, 0));
    const adjusted = toTrueSolar(baseUtc, longitude);
    const a = adjusted.date;
    usedY = a.getUTCFullYear();
    usedM = a.getUTCMonth() + 1;
    usedD = a.getUTCDate();
    usedHour = a.getUTCHours();
    usedMinute = a.getUTCMinutes();
    correction = {
      city,
      longitude,
      offsetMinutes: adjusted.offsetMinutes,
      lmt: adjusted.lmt,
      eot: adjusted.eot,
      note: `北京时间 ${pad(hour)}:${pad(minute)} → 真太阳时 ${pad(usedHour)}:${pad(usedMinute)}（经度差 ${adjusted.lmt >= 0 ? '+' : ''}${adjusted.lmt} 分，均时差 ${adjusted.eot >= 0 ? '+' : ''}${adjusted.eot} 分）`,
    };
  }

  const solar = Solar.fromYmdHms(usedY, usedM, usedD, usedHour, usedMinute, 0);
  const { lunar, ec, pillars } = buildChartFromSolar(solar);

  const dayGan = pillars.day.gan;
  const dayElement = GAN_ELEMENT[dayGan];
  const dayMaster = {
    gan: dayGan,
    element: dayElement,
    yinYang: GAN_YINYANG[dayGan],
    title: `${dayGan}${dayElement}`,
  };

  if (timeUnknown) {
    pillars.time = {
      label: '时柱',
      unknown: true,
      gan: '', zhi: '', ganZhi: '未知',
      ganElement: '', zhiElement: '', ganYinYang: '',
      wuXing: '', naYin: '', shiShenGan: '', hideGan: [], shiShenZhi: [], xunKong: '',
    };
  }

  // 3. 五行统计（天干 + 地支本气，不含藏干；时辰未知则不计时柱）
  const counts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const active = ['year', 'month', 'day', ...(timeUnknown ? [] : ['time'])];
  for (const key of active) {
    const wx = pillars[key].wuXing || '';
    for (const ch of wx) {
      if (counts[ch] !== undefined) counts[ch] += 1;
    }
  }
  const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const missingElements = FIVE_ELEMENTS.filter((e) => counts[e] === 0);
  const maxCount = Math.max(...Object.values(counts));
  const strongestElement = FIVE_ELEMENTS.find((e) => counts[e] === maxCount) || '';
  const minCount = Math.min(...Object.values(counts));
  const weakestElement = FIVE_ELEMENTS.find((e) => counts[e] === minCount) || '';

  // 4. 十神归类
  const SHISHEN_GROUP = {
    比肩: '比劫', 劫财: '比劫',
    食神: '食伤', 伤官: '食伤',
    正财: '财星', 偏财: '财星',
    正官: '官杀', 七杀: '官杀',
    正印: '印星', 偏印: '印星',
  };
  const shiShenCount = { 比劫: 0, 食伤: 0, 财星: 0, 官杀: 0, 印星: 0 };
  for (const key of active) {
    const p = pillars[key];
    const add = (s) => {
      const g = SHISHEN_GROUP[s];
      if (g) shiShenCount[g] += 1;
    };
    add(p.shiShenGan);
    for (const s of p.shiShenZhi || []) add(s);
  }

  // 5. 日主气势粗算（同党：比劫 + 印星对应的五行，此处只按五行个数）
  const generatesDay = Object.keys(GENERATES).find((e) => GENERATES[e] === dayElement) || '';
  let same = 0;
  let other = 0;
  for (const [el, n] of Object.entries(counts)) {
    if (el === dayElement || el === generatesDay) same += n;
    else other += n;
  }
  const ratio = totalCount ? same / totalCount : 0.5;
  const strengthLabel = ratio >= 0.55 ? '偏旺' : ratio <= 0.35 ? '偏弱' : '中和';

  // 6. 开运元素：优先取缺失五行，否则取最弱五行
  const luckyElement = missingElements[0] || weakestElement;
  const lucky = { element: luckyElement, ...LUCKY[luckyElement] };

  const solarText = timeUnknown
    ? `${solar.getYear()}年${solar.getMonth()}月${solar.getDay()}日 时辰未知`
    : `${solar.getYear()}年${solar.getMonth()}月${solar.getDay()}日 ${pad(solar.getHour())}:${pad(solar.getMinute())}`;
  const lunarText = `${lunar.getYearInGanZhi()}年（${lunar.getYearShengXiao()}年）${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;

  return {
    name,
    gender,
    calendar,
    timeUnknown,
    leap: calendar === 'lunar' ? leap : false,
    solar: {
      year: solar.getYear(), month: solar.getMonth(), day: solar.getDay(),
      hour: solar.getHour(), minute: solar.getMinute(),
      text: solarText,
    },
    lunar: {
      text: lunarText,
      yearGanZhi: lunar.getYearInGanZhi(),
      monthInChinese: lunar.getMonthInChinese(),
      dayInChinese: lunar.getDayInChinese(),
    },
    originalLunar: lunarInputSnapshot,
    correction,
    pillars,
    dayMaster,
    fiveElements: counts,
    missingElements,
    strongestElement,
    weakestElement,
    shiShenCount,
    strength: { label: strengthLabel, same, other, ratio: Math.round(ratio * 100) / 100 },
    lucky,
    shengXiao: lunar.getYearShengXiao(),
    xingZuo: solar.getXingZuo(),
    mingGong: ec.getMingGong(),
    shenGong: ec.getShenGong(),
    taiYuan: ec.getTaiYuan(),
    ganZhiList: active.map((k) => pillars[k].ganZhi).join(' '),
  };
}
