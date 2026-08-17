/* ============================================================
 * 舆情雷达 OpinionRadar v1.0
 * 上市公司舆论监控：自定义自选（A股/港股/美股）+ 实时行情
 * + 新闻采集与舆论预测打标 + 历史舆情×股价双线对比
 *
 * 数据源（全部为公开免费接口，浏览器直连，无需密钥）：
 *   行情实时:   qt.gtimg.cn（A股/港股实时，美股收盘）
 *   历史K线:    web.ifzq.gtimg.cn 前复权日线（A/港/美）
 *   个股资讯:   proxy.finance.qq.com（腾讯个股新闻，分页深）
 *   个股公告:   np-anotice-stock.eastmoney.com（A股公告）
 *   全市场快讯: np-weblist.eastmoney.com 7x24 + zhibo.sina.com.cn
 * 舆情模型:    内置中英文财经词典（规则模型，仅供研究参考）
 * ============================================================ */
(function () {
  'use strict';

  /* ================= 舆情词典 ================= */
  const LEX_POS = [
    '利好','增持','回购','涨停','大涨','暴涨','飙升','新高','突破','上涨','攀升','走强','领涨','反弹','回暖','复苏','景气',
    '超预期','扭亏','盈利','增长','高增长','增收','增利','分红','派息','中标','签约','获批','通过','扩产','投产','满产',
    '供不应求','涨价','提价','量价齐升','畅销','热销','爆款','领先','冠军','龙头','强劲','优异','亮眼','稳健','改善','修复',
    '提振','受益','加仓','重仓','增配','净流入','抢筹','追捧','买入','看多','多头','牛市','上调','推荐','跑赢','大增','强势',
    '涨停板','创新高','历史新高','涨超','收涨','上扬','上行','提速','加速','扩张','出海','增长引擎','催化剂','落地','商业化',
    '兑现','看好','唱多','溢价','大单买入','放量上涨','放量大涨','转暖','企稳回升','底部反转','触底反弹','减亏','增厚业绩',
    '降本增效','提质增效','净利大增','营收新高','订单饱满','产能爬坡','良率提升','里程碑','达成合作','战略合作','强强联合',
    '机构加仓','外资增持','举牌','增持计划','回购计划','注销回购','高分红','大手笔分红','价值重估','困境反转','戴维斯双击',
    '业绩超预期','预增','预盈','摘帽','目标价上调','上调评级','买入评级','增持评级','跑赢大盘','优于预期','超出预期','鼓舞',
    '大涨超','创纪录','刷新纪录','里程碑式','破纪录','全线飘红','涨停潮','量价齐升','供不应求','供小于求','排队抢购','秒光',
    '开门红','捷报','佳绩','喜讯','重磅利好','重大突破','签订大单','大额订单','订单大增','出货量','市占率提升','份额提升',
    '龙头地位','行业第一','全球第一','全球领先','国际领先','技术突破','攻克难关','自主研发','国产替代','弯道超车'
  ];
  const LEX_NEG = [
    '利空','减持','抛售','套现','跌停','大跌','暴跌','重挫','闪崩','跳水','下跌','下滑','走弱','领跌','阴跌','承压','亏损',
    '巨亏','预亏','商誉减值','减值','计提','业绩变脸','暴雷','爆雷','违约','逾期','债务危机','资不抵债','破产','重整','退市',
    '立案','调查','处罚','罚款','警示函','监管函','问询函','违规','违法','造假','虚增','财务造假','欺诈','诉讼','仲裁','起诉',
    '败诉','冻结','质押','平仓','爆仓','强平','下调','降级','卖出','看空','空头','熊市','减仓','清仓','出逃','净流出','抛压',
    '拖累','恶化','萎缩','危机','困境','寒冬','裁员','降薪','欠薪','停产','停工','罢工','召回','事故','起火','爆炸','泄漏',
    '中毒','伤亡','致死','失事','丑闻','腐败','行贿','受贿','落马','被查','失联','跑路','终止','失败','流产','搁浅','推迟',
    '延期','砍单','撤单','解约','断供','卡脖子','制裁','反倾销','禁售','下架','投诉','维权','举报','曝光','约谈','责令整改',
    '停业整顿','吊销','致癌','超标','欺诈发行','违规减持','内幕交易','操纵市场','血亏','关店','闭店','收缩','减值损失',
    '存货跌价','应收账款','坏账','流动性危机','资金链','兑付危机','理财逾期','债券违约','负面展望','下调预期','不及预期',
    '低于预期','逊于预期','低迷','疲软','疲弱','双降','双亏','亏损扩大','首亏','大额亏损','评级下调','目标价下调','卖出评级',
    '减持计划','清仓式减持','巨额减持','质押爆仓','强制平仓','立案调查','被立案','收警示函','收监管函','收问询函','被调查',
    '逮捕','刑拘','判刑','获刑','败诉','巨额赔偿','天价罚款','停产整顿','爆炸事故','重大事故','安全事故','毒跑道','污染',
    '超标排放','环保处罚','药监','飞检','不合格','下架召回','大量裁员','万人裁员','降本裁员','关停','解散','资金断裂','暴雷'
  ];
  const LEX_EN_POS = [
    'beat','beats','outperform','upgrade','upgraded','rally','surge','soar','soared','record high','all-time high','jump',
    'gains','gained','strong','robust','bullish','boom','momentum','turnaround','buyback','buy back','dividend hike',
    'raises target','raised target','upside','growth','expands','expansion','tops','beats estimates','exceeds expectations',
    'above expectations','wins contract','partnership','approval','approved','breakthrough','milestone','upbeat','positive',
    'accelerating','guidance raise','raised guidance','profit beat','revenue beat','blockbuster','stellar','impressive',
    'record profit','record revenue','record sales','52-week high','new high','rebound','recovers','recovery','tailwind',
    'strong demand','robust demand','solid results','blowout','skyrocket','climbs','advances','higher','gains ground','lifts',
    'lifted','boosted','boost','raises','hikes','hiked','upgrades','initiated with buy','top pick','sees upside','accumulation',
    'insider buying','repurchase','margin expansion','overweight','accumulate','double upgrade','analyst upgrade','cheers',
    'smashing expectations','smashes expectations','handily beat','blow past','record quarter','best quarter','strong earnings'
  ];
  const LEX_EN_NEG = [
    'miss','misses','missed','plunge','plunges','tumbled','tumbles','slump','slumps','falls','fell','drop','dropped','decline',
    'declines','declined','sell-off','selloff','crash','crashes','lawsuit','lawsuits','sued','sues','probe','probes','investigation',
    'fraud','scandal','scandals','recall','recalls','layoffs','layoff','job cuts','bankruptcy','bankrupt','default','delisting',
    'delisted','warning','warns','weak','weakness','bearish','cuts target','lowers target','lowered target','downgrade',
    'downgraded','downgrades','underperform','sell rating','underweight','guidance cut','cuts guidance','lowered guidance',
    'short seller','short report','overvalued','bubble','deficit','loss','losses','net loss','wider loss','disappointing',
    'below expectations','miss expectations','quarterly loss','revenue miss','profit miss','revenue decline','declining',
    'slows','slowdown','slowing','halted','halt','suspension','suspended','outage','data breach','fine','fined','penalty',
    'penalties','subpoena','indictment','charged','charges','arrested','arrest','bribery','corruption','restatement','restates',
    'resigns','resignation','ousted','fired','departure','shut down','shutdown','cuts jobs','headcount reduction','weak demand',
    'soft demand','inventory glut','price war','price cuts','slashes prices','margin compression','margin pressure','supply chain',
    'production halt','strike','strikes','accident','explosion','guilty','pleads guilty','settlement','whistleblower',
    'liquidity crisis','cash crunch','debt default','bond default','credit downgrade','negative outlook','junk status',
    'distressed','restructuring','chapter 11','insolvent','insolvency','liquidation','non-compliance','sanctions','blacklist',
    'going concern','accounting issues','class action','regulatory scrutiny','cuts forecast','cuts outlook','revenue warning'
  ];
  // 否定式预处理：避免“负增长/增长放缓”被误判为利好
  const NEGATE_PRE = ['负增长', '增长放缓', '增速放缓', '增长乏力', '增收不增利', '增长不及预期'];

  /* ================= 工具函数 ================= */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const pad2 = n => String(n).padStart(2, '0');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtPrice(v) {
    if (v == null || !isFinite(v)) return '—';
    return v >= 1e4 ? v.toFixed(1) : v.toFixed(2);
  }
  function fmtAxis(v) {
    if (!isFinite(v)) return '';
    if (Math.abs(v) >= 1e4) return (v / 1e4).toFixed(1) + '万';
    if (Math.abs(v) >= 1000) return v.toFixed(0);
    if (Math.abs(v) >= 100) return v.toFixed(1);
    return v.toFixed(2);
  }
  function fmtPct(v) { return v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + '%'; }
  function fmtBig(v) {
    if (v == null || !isFinite(v)) return '—';
    if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (Math.abs(v) >= 1e4) return (v / 1e4).toFixed(2) + '万';
    return v.toFixed(0);
  }
  function fmtMv(v) { // 单位:亿
    if (v == null || !isFinite(v)) return '—';
    if (v >= 1e4) return (v / 1e4).toFixed(2) + '万亿';
    return v.toFixed(1) + '亿';
  }
  function parseDateS(s) {
    if (!s) return null;
    let t = String(s).trim();
    t = t.replace(/:\d{3}$/, '').replace(/\//g, '-');
    if (/^\d{8}$/.test(t)) t = t.slice(0, 4) + '-' + t.slice(4, 6) + '-' + t.slice(6, 8);
    if (/^\d{14}$/.test(t)) t = t.slice(0, 4) + '-' + t.slice(4, 6) + '-' + t.slice(6, 8) + 'T' + t.slice(8, 10) + ':' + t.slice(10, 12) + ':' + t.slice(12, 14);
    if (/^\d{4}-\d{2}-\d{2} \d/.test(t)) t = t.replace(' ', 'T');
    const d = new Date(t);
    return isNaN(d.getTime()) ? null : d.getTime();
  }
  function dayKey(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function dayTs(ms) { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); }
  function fmtTime(ms) { if (!ms) return '—'; const d = new Date(ms); return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  async function fetchT(url, ms, opts) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 12000);
    try { return await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {})); }
    finally { clearTimeout(timer); }
  }
  async function fetchJSON(url, ms, opts) {
    const r = await fetchT(url, ms, opts);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  function postJSON(url, body, ms) {
    return fetchJSON(url, ms || 180000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }
  function jsonp(url, cbKey, ms) {
    return new Promise((resolve, reject) => {
      const name = '__opr_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
      const s = document.createElement('script');
      let done = false;
      const clean = () => {
        try { if (s.remove) s.remove(); else if (s.parentNode && s.parentNode.removeChild) s.parentNode.removeChild(s); } catch (e) { /* 清理失败不影响结果 */ }
        try { delete window[name]; } catch (e) { /* ignore */ }
        clearTimeout(timer);
      };
      const timer = setTimeout(() => { if (!done) { done = true; reject(new Error('JSONP timeout')); clean(); } }, ms || 12000);
      window[name] = data => { if (done) return; done = true; resolve(data); clean(); };
      s.onerror = () => { if (!done) { done = true; reject(new Error('JSONP error')); clean(); } };
      s.src = url + (url.includes('?') ? '&' : '?') + cbKey + '=' + name;
      document.head.appendChild(s);
    });
  }

  /* ================= 股票代码 ================= */
  // 输入 → 统一结构：{ id, market, code, tc(腾讯行情码), kline(K线码), qq(腾讯资讯码) }
  function normalizeSymbol(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    let market = '', code = '';
    const m = s.match(/^(sh|sz|bj|hk|us)[.:]?([A-Za-z0-9.\-]+)$/i);
    if (m) {
      market = m[1].toLowerCase();
      code = m[2].toUpperCase();
      if (market === 'hk') code = code.replace(/^0*(\d{4,5})$/, '$1');
      if (market === 'us') code = code.replace(/\.(OQ|N|A)$/i, '');
    } else if (/^\d{1,6}$/.test(s)) {
      if (s.length <= 5) { market = 'hk'; code = s.replace(/^0*(\d+)$/, '$1'); }
      else if (s.length === 6) {
        if (/^[69]/.test(s)) market = 'sh';
        else if (/^[023]/.test(s)) market = 'sz';
        else if (/^[48]/.test(s)) market = 'bj';
        else market = 'sz';
        code = s;
      }
    } else if (/^[A-Za-z][A-Za-z0-9.\-]{0,9}$/.test(s)) {
      market = 'us'; code = s.replace(/\.(OQ|N|A)$/i, '').toUpperCase();
    } else return null;
    if (!code || !market) return null;
    let tc, kline, qq;
    if (market === 'hk') { tc = 'hk' + code.padStart(5, '0'); kline = tc; qq = tc; code = code.padStart(5, '0'); }
    else if (market === 'us') { tc = 'us' + code; kline = tc; qq = tc; }
    else { tc = market + code; kline = tc; qq = tc; }
    return { id: market + '_' + code, market, code, tc, kline, qq };
  }
  function marketName(mk) { return mk === 'sh' || mk === 'sz' || mk === 'bj' ? 'A股' : mk === 'hk' ? '港股' : '美股'; }
  function marketCls(mk) { return mk === 'sh' || mk === 'sz' || mk === 'bj' ? 'mk-a' : mk === 'hk' ? 'mk-hk' : 'mk-us'; }

  /* ================= 数据解析 ================= */
  function parseTencentQuote(code, body) {
    const f = String(body || '').split('~');
    const n = i => { const x = parseFloat(f[i]); return isFinite(x) ? x : null; };
    const q = {
      name: f[1] || '', nameEn: f[46] || '', price: n(3), prev: n(4), open: n(5),
      chg: n(31), pct: n(32), high: n(33), low: n(34),
      vol: n(6), amount: n(37), pe: n(39), pb: n(46), mv: n(45) || n(44), time: f[30] || ''
    };
    if (q.price != null && q.prev != null && (q.chg == null || q.pct == null)) {
      q.chg = +(q.price - q.prev).toFixed(4);
      q.pct = q.prev ? +((q.chg / q.prev) * 100).toFixed(2) : null;
    }
    if (!q.nameEn || /^\d+(\.\d+)?$/.test(q.nameEn)) q.nameEn = '';
    return q;
  }
  function parseKline(json, code) {
    const d = json && json.data && json.data[code];
    const rows = (d && (d.qfqday || d.day)) || [];
    return rows.map(r => ({ t: parseDateS(r[0]), c: parseFloat(r[2]) })).filter(p => p.t && isFinite(p.c));
  }
  function parseQQNews(json) {
    const arr = (json && json.data && json.data.data) || [];
    return arr.map(it => ({
      t: parseDateS(it.time), title: it.title || '', url: it.url || '',
      source: '腾讯资讯', body: ''
    })).filter(p => p.t && p.title);
  }
  function parseAnn(json, stockCode) {
    const arr = (json && json.data && json.data.list) || [];
    return arr.map(it => ({
      t: parseDateS(it.display_time || it.notice_date),
      title: it.title || it.title_ch || '',
      url: 'https://data.eastmoney.com/notices/detail/' + stockCode + '/' + (it.art_code || '') + '.html',
      source: '公司公告', body: ''
    })).filter(p => p.t && p.title);
  }
  function parseEM724(json) {
    const arr = (json && json.data && json.data.fastNewsList) || [];
    return arr.map(it => ({
      t: parseDateS(it.showTime), title: it.title || '', body: it.summary || '',
      url: it.code ? 'https://finance.eastmoney.com/a/' + it.code + '.html' : '',
      source: '东财7×24'
    })).filter(p => p.t && p.title);
  }
  function parseSina724(json) {
    let arr = [];
    try { arr = json.result.data.feed.list || []; } catch (e) { arr = []; }
    return arr.map(it => {
      const raw = String(it.rich_text || '').replace(/<[^>]+>/g, '').trim();
      const tv = it.create_time || it.ctime || it.time || null;
      let t = typeof tv === 'number' ? (tv > 1e12 ? tv : tv * 1000) : parseDateS(tv);
      if (!t) t = Date.now();
      return { t, title: raw.slice(0, 64), body: raw, url: '', source: '新浪7×24' };
    }).filter(p => p.title);
  }
  function parseSuggest(raw) {
    const out = [];
    const body = String(raw || '').replace(/^\s*v_hint\s*=\s*"?|"?;?\s*$/g, '');
    const decEsc = s => {
      try { return JSON.parse('"' + String(s).replace(/"/g, '\\"') + '"'); } catch (e) { return s; }
    };
    for (const part of body.split('^')) {
      if (!part) continue;
      const f = part.split('~');
      const m0 = (f[0] || '').toLowerCase();
      let code = '', market = '';
      if (['sh', 'sz', 'bj', 'hk'].includes(m0) && f[1]) { market = m0; code = m0 + f[1]; }
      else if (m0 === 'us' && f[1]) { market = 'us'; code = 'us' + f[1].toUpperCase(); }
      if (!code) continue;
      out.push({ label: decEsc(f[2] || f[1]), code, market });
    }
    return out;
  }

  /* ================= 舆情分析 ================= */
  function analyzeText(text, weight) {
    if (!text) return { p: 0, n: 0, hits: [] };
    let t = String(text).toLowerCase();
    for (const w of NEGATE_PRE) t = t.split(w).join('');
    let p = 0, n = 0;
    const hits = [];
    const scan = (arr, positive) => {
      for (const w of arr) {
        let idx = 0, cnt = 0;
        while ((idx = t.indexOf(w, idx)) !== -1) { cnt++; idx += w.length; }
        if (cnt) { if (positive) p += cnt * weight; else n += cnt * weight; hits.push({ w, cnt, pos: positive }); }
      }
    };
    scan(LEX_POS, true); scan(LEX_NEG, false);
    scan(LEX_EN_POS, true); scan(LEX_EN_NEG, false);
    return { p, n, hits };
  }
  function labelOf(s) {
    if (s >= 0.55) return { t: '强烈利好', c: 'pos' };
    if (s >= 0.18) return { t: '利好', c: 'pos' };
    if (s <= -0.55) return { t: '强烈利空', c: 'neg' };
    if (s <= -0.18) return { t: '利空', c: 'neg' };
    return { t: '中性', c: 'neu' };
  }
  function scoreArticle(title, body) {
    const a1 = analyzeText(title, 2);
    const a2 = analyzeText(body, 1);
    const p = a1.p + a2.p, n = a1.n + a2.n;
    const hits = a1.hits.concat(a2.hits);
    const conf = Math.min(1, (p + n) / 4);
    const s = Math.tanh((p - n) / 4) * conf;
    const label = labelOf(s);
    return { s: +s.toFixed(3), label, p: +p.toFixed(1), n: +n.toFixed(1), hits, conf: +conf.toFixed(2) };
  }
  function artValue(a) {
    // AI 引擎结果优先：score(-100~100) × 置信度 换算到词典口径
    if (a.llm) return (a.llm.score / 100) * 8 * Math.max(0.3, a.llm.confidence || 0.5);
    return (a.p || 0) - (a.n || 0);
  }
  function aggregateDaily(articles) {
    const map = new Map();
    for (const a of articles) {
      if (!a.t) continue;
      const key = dayKey(a.t);
      if (!map.has(key)) map.set(key, { sum: 0, n: 0 });
      const d = map.get(key);
      d.sum += artValue(a); d.n += 1;
    }
    const out = [];
    for (const [key, d] of map) {
      const s = Math.tanh(d.sum / 4) * Math.min(1, d.n / 3);
      out.push({ t: dayTs(parseDateS(key)), s: +s.toFixed(3), n: d.n });
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  }

  /* ================= 数据获取 ================= */
  async function fetchQuotesBatch(codes) {
    const url = 'https://qt.gtimg.cn/q=' + codes.join(',') + '&_=' + Date.now();
    try {
      const r = await fetchT(url, 10000);
      const buf = await r.arrayBuffer();
      const txt = new TextDecoder('gbk').decode(buf);
      const map = {};
      const re = /v_([A-Za-z0-9.]+)="([^"]*)"/g;
      let m;
      while ((m = re.exec(txt))) map[m[1]] = m[2];
      return map;
    } catch (e) {
      return await loadQtViaScript(codes);
    }
  }
  function loadQtViaScript(codes) {
    return new Promise((resolve, reject) => {
      const map = {};
      let left = codes.length;
      let failed = false;
      codes.forEach(code => {
        const s = document.createElement('script');
        s.charset = 'gbk';
        s.src = 'https://qt.gtimg.cn/q=' + encodeURIComponent(code) + '&_=' + Date.now();
        s.onload = () => { map[code] = window['v_' + code] || ''; if (--left === 0) resolve(map); };
        s.onerror = () => { if (--left === 0) (failed ? reject(new Error('qt failed')) : resolve(map)); };
        document.head.appendChild(s);
      });
      setTimeout(() => resolve(map), 10000);
    });
  }
  async function fetchKlineData(entry, n) {
    const host = entry.market === 'us'
      ? 'https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get'
      : 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get';
    // 美股K线需尝试 .OQ / .N 后缀（腾讯K线接口与行情接口的代码格式不同）
    const codes = entry.market === 'us'
      ? [entry.kline + '.OQ', entry.kline + '.N', entry.kline]
      : [entry.kline];
    for (const code of codes) {
      try {
        const url = host + '?param=' + encodeURIComponent(code) + ',day,,,' + n + ',qfq&_=' + Date.now();
        const json = await fetchJSON(url, 12000);
        const kl = parseKline(json, code);
        if (kl && kl.length > 5) return kl;
      } catch (e) { /* 尝试下一个代码格式 */ }
    }
    throw new Error('kline unavailable');
  }
  async function fetchQQNewsList(entry, pages, pageSize) {
    const out = [];
    for (let p = 1; p <= pages; p++) {
      const url = 'https://proxy.finance.qq.com/ifzqgtimg/appstock/news/info/search?symbol=' + encodeURIComponent(entry.qq) +
        '&type=1&n=' + pageSize + '&page=' + p + '&_=' + Date.now();
      const json = await fetchJSON(url, 10000);
      const items = parseQQNews(json);
      out.push(...items);
      if (!items.length) break;
    }
    return out;
  }
  async function fetchAnnList(entry, pages) {
    const out = [];
    for (let p = 1; p <= pages; p++) {
      const url = 'https://np-anotice-stock.eastmoney.com/api/security/ann?sr=-1&page_size=50&page_index=' + p +
        '&ann_type=A&client_source=web&stock_list=' + encodeURIComponent(entry.code) + '&_=' + Date.now();
      const json = await fetchJSON(url, 10000);
      const items = parseAnn(json, entry.code);
      out.push(...items);
      if (!items.length) break;
    }
    return out;
  }
  async function fetchEM724(pages) {
    const out = [];
    let sortEnd = '';
    for (let i = 0; i < pages; i++) {
      const url = 'https://np-weblist.eastmoney.com/comm/web/getFastNewsList?client=web&biz=web_724&fastColumn=102&sortEnd=' +
        sortEnd + '&pageSize=100&req_trace=' + Date.now();
      const json = await fetchJSON(url, 12000);
      const items = parseEM724(json);
      out.push(...items);
      const next = json && json.data && json.data.sortEnd;
      if (!items.length || !next || next === sortEnd) break;
      sortEnd = next;
    }
    return out;
  }
  async function fetchSina724(pages) {
    const out = [];
    for (let p = 1; p <= pages; p++) {
      const url = 'https://zhibo.sina.com.cn/api/zhibo/feed?page=' + p + '&page_size=40&zhibo_id=152&tag_id=0&dire=f&dpc=1&type=0&_=' + Date.now();
      const json = await jsonp(url, 'callback', 12000);
      const items = parseSina724(json);
      out.push(...items);
      if (!items.length) break;
    }
    return out;
  }
  function dedupeItems(items) {
    const seen = new Set();
    const out = [];
    for (const it of items) {
      const key = (it.url ? 'u:' + it.url : 't:' + String(it.title || '').slice(0, 24).toLowerCase()) + '|' + it.source;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(it);
    }
    out.sort((a, b) => b.t - a.t);
    return out;
  }
  function buildKeywords(entry) {
    const kws = [entry.name, entry.code];
    if (entry.nameEn) kws.push(entry.nameEn);
    if (entry.market === 'us') kws.push(entry.code, 'us' + entry.code);
    if (entry.market === 'hk') kws.push(entry.code.replace(/^0+/, ''));
    const short = (entry.name || '').replace(/(股份|集团|控股|国际|科技|银行|证券|保险|汽车|能源|医药|电子|电气|食品|饮料|地产|发展|实业|传媒|通信|网络|智能|数字|生物|化工|材料|重工|装备|环保|医疗|健康|软件|服务|信息|技术|资源|矿业|黄金|铜业|铝业|钢铁|水泥|建材|家电|家居|服饰|纺织|农业|牧业|酒业|航空|机场|港口|航运|物流|旅游|酒店|零售|商业|贸易|投资|租赁|信托|基金|期货|有限公司)+$/, '');
    if (short && short !== entry.name && short.length >= 2) kws.push(short);
    return [...new Set(kws.filter(k => k && k.length >= 2))];
  }
  function filterFeed(items, entry) {
    const kws = buildKeywords(entry).map(k => k.toLowerCase());
    const out = [];
    for (const it of items) {
      const text = ((it.title || '') + ' ' + (it.body || '')).toLowerCase();
      if (kws.some(k => text.includes(k))) out.push(it);
      if (out.length >= 60) break;
    }
    return out;
  }

  /* ================= 状态与存储 ================= */
  const LS_KEY = 'opinion_radar_v1';
  const state = {
    list: [],
    selectedId: null,
    quotes: {},
    news: {},        // id → { at, articles, daily }
    klines: {},      // id → { days, kl }
    feeds: null,     // { at, items }
    rangeDays: 22,
    auto: true,
    sortBy: 'custom',      // 总览排序
    newsSort: 'time',      // 新闻排序
    src: { qt: 'idle', kline: 'idle', qq: 'idle', ann: 'idle', em724: 'idle', sina724: 'idle' },
    llm: { enabled: false, provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-v4-flash',
           hasKey: false, available: false, busy: false, usage: 0, apiKey: '', cache: null },
    inflight: new Set()
  };
  const SEED = [
    { code: 'sh600519', name: '贵州茅台' }, { code: 'sz300750', name: '宁德时代' },
    { code: 'sz002594', name: '比亚迪' }, { code: 'hk00700', name: '腾讯控股' },
    { code: 'hk09988', name: '阿里巴巴-W' }, { code: 'hk01810', name: '小米集团-W' },
    { code: 'usAAPL', name: '苹果' }, { code: 'usNVDA', name: '英伟达' }, { code: 'usTSLA', name: '特斯拉' }
  ];
  function seedEntry(s) {
    const n = normalizeSymbol(s.code);
    if (!n) return null;
    return Object.assign({ name: s.name, nameEn: '', named: false }, n);
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.list) && saved.list.length) {
        state.list = saved.list.map(e => {
          const n = normalizeSymbol(e.tc || e.code);
          return n ? Object.assign({}, e, n, { name: e.name || n.code }) : null;
        }).filter(Boolean);
        if (saved.selectedId && state.list.some(e => e.id === saved.selectedId)) state.selectedId = saved.selectedId;
      }
      if (saved.news) {
        for (const k of Object.keys(saved.news)) {
          const v = saved.news[k];
          if (v && v.articles && Date.now() - (v.at || 0) < 24 * 3600 * 1000) state.news[k] = v;
        }
      }
      if (typeof saved.auto === 'boolean') state.auto = saved.auto;
      if (typeof saved.sortBy === 'string') state.sortBy = saved.sortBy;
      if (typeof saved.newsSort === 'string') state.newsSort = saved.newsSort;
    } catch (e) { /* 忽略损坏的本地数据 */ }
  }
  function saveAll() {
    try {
      const slim = {
        list: state.list.map(e => ({ id: e.id, market: e.market, code: e.code, tc: e.tc, kline: e.kline, qq: e.qq, name: e.name, nameEn: e.nameEn, named: e.named })),
        selectedId: state.selectedId, auto: state.auto,
        sortBy: state.sortBy, newsSort: state.newsSort,
        news: Object.fromEntries(Object.entries(state.news).map(([k, v]) => [k, {
          at: v.at,
          articles: v.articles.slice(0, 400).map(a => ({ t: a.t, title: a.title, url: a.url, source: a.source, s: a.s, label: a.label.t, p: a.p, n: a.n, llm: a.llm || null })),
          daily: v.daily
        }]))
      };
      localStorage.setItem(LS_KEY, JSON.stringify(slim));
    } catch (e) { /* localStorage 满则忽略 */ }
  }

  /* ================= 图表 ================= */
  function niceTicks(min, max, n) {
    const span = max - min;
    if (span <= 0) return [min];
    const step0 = span / n;
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = mag * (norm >= 5 ? 5 : norm >= 2 ? 2 : 1);
    const start = Math.ceil(min / step) * step;
    const out = [];
    for (let v = start; v <= max + step * 0.001; v += step) out.push(+v.toFixed(8));
    return out;
  }
  function splitZero(pts, xF, y2) {
    const up = [], dn = [];
    let cur = [], prevSign = 0;
    const zeroY = y2(0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], s = Math.sign(p.v);
      if (!isFinite(p.v)) continue;
      if (s !== prevSign && prevSign !== 0 && s !== 0) {
        const a = pts[i - 1];
        if (a && a.v - p.v !== 0) {
          const f = a.v / (a.v - p.v);
          const zt = a.t + (p.t - a.t) * f;
          cur.push({ x: xF(zt), y: zeroY });
          (prevSign > 0 ? up : dn).push(cur);
          cur = [];
        }
      }
      if (s === 0) continue;
      cur.push({ x: xF(p.t), y: y2(p.v) });
      prevSign = s;
    }
    if (cur.length >= 2) (prevSign > 0 ? up : dn).push(cur);
    return { up, dn };
  }
  function drawDualChart(canvas, kl, daily, rangeDays) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth || 800, H = canvas.clientHeight || 400;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    canvas._chart = null;
    if (!kl || kl.length < 2) {
      ctx.fillStyle = '#5d6c8a'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('暂无历史行情数据', W / 2, H / 2);
      return;
    }
    const tMax = kl[kl.length - 1].t;
    const tMin = kl[Math.max(0, kl.length - 1 - rangeDays)].t;
    const ml = 66, mr = 58, mt = 16, mb = 24;
    const pw = W - ml - mr, ph = H - mt - mb;
    const xF = t => ml + (t - tMin) / (tMax - tMin) * pw;
    const klR = kl.filter(p => p.t >= tMin);
    const dR = (daily || []).filter(p => p.t >= tMin && p.t <= tMax);
    let pMin = Infinity, pMax = -Infinity;
    for (const p of klR) { if (p.c < pMin) pMin = p.c; if (p.c > pMax) pMax = p.c; }
    if (!isFinite(pMin)) return;
    const pad = (pMax - pMin) * 0.08 || Math.abs(pMax) * 0.01 || 1;
    pMin -= pad; pMax += pad;
    const y1 = v => mt + (1 - (v - pMin) / (pMax - pMin)) * ph;
    const y2 = v => mt + (1 - (v + 110) / 220) * ph;
    const zeroY = y2(0);

    ctx.font = '11px -apple-system, sans-serif';
    for (const v of niceTicks(pMin, pMax, 5)) {
      const y = y1(v);
      ctx.strokeStyle = 'rgba(148,163,184,.08)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(W - mr, y); ctx.stroke();
      ctx.fillStyle = '#5d6c8a'; ctx.textAlign = 'right';
      ctx.fillText(fmtAxis(v), ml - 6, y + 4);
    }
    ctx.textAlign = 'left';
    for (const v of [-100, -50, 0, 50, 100]) {
      const y = y2(v);
      if (v === 0) {
        ctx.strokeStyle = 'rgba(148,163,184,.25)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(W - mr, y); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = v === 0 ? '#93a1bd' : '#475569';
      ctx.fillText(v > 0 ? '+' + v : String(v), W - mr + 6, y + 4);
    }
    ctx.textAlign = 'center';
    const xticks = Math.min(6, Math.max(3, Math.round(pw / 110)));
    for (let i = 0; i <= xticks; i++) {
      const t = tMin + (tMax - tMin) * i / xticks;
      const d = new Date(t);
      ctx.fillStyle = '#5d6c8a';
      ctx.fillText((d.getMonth() + 1) + '-' + pad2(d.getDate()), xF(t), H - 8);
    }

    if (dR.length) {
      const maxN = Math.max(...dR.map(p => p.n || 0), 1);
      const barH = ph * 0.16;
      ctx.fillStyle = 'rgba(93,108,138,.30)';
      for (const p of dR) {
        const h = barH * (p.n || 0) / maxN;
        if (h <= 0) continue;
        ctx.fillRect(xF(p.t) - 2, H - mb - h, 4, h);
      }
    }

    if (dR.length >= 2) {
      const pts = dR.map(p => ({ t: p.t, v: p.s * 100 }));
      const { up, dn } = splitZero(pts, xF, y2);
      const fillArea = (arr, color) => {
        for (const path of arr) {
          if (path.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(path[0].x, path[0].y);
          for (const pt of path) ctx.lineTo(pt.x, pt.y);
          ctx.lineTo(path[path.length - 1].x, zeroY);
          ctx.lineTo(path[0].x, zeroY);
          ctx.closePath();
          ctx.fillStyle = color; ctx.fill();
        }
      };
      fillArea(up, 'rgba(245,34,45,.16)');
      fillArea(dn, 'rgba(34,197,94,.16)');
      ctx.beginPath();
      pts.forEach((p, i) => { const x = xF(p.t), y = y2(p.v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.4; ctx.stroke();
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(xF(p.t), y2(p.v), 2.6, 0, Math.PI * 2);
        ctx.fillStyle = p.v >= 0 ? '#f5222d' : '#22c55e';
        ctx.fill();
      }
    }

    ctx.beginPath();
    klR.forEach((p, i) => { const x = xF(p.t), y = y1(p.c); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.7; ctx.stroke();
    const last = klR[klR.length - 1];
    ctx.beginPath(); ctx.arc(xF(last.t), y1(last.c), 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24'; ctx.fill();

    if (canvas._hoverT != null) {
      const hx = xF(canvas._hoverT);
      ctx.strokeStyle = 'rgba(229,234,243,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, mt); ctx.lineTo(hx, H - mb); ctx.stroke();
    }
    canvas._chart = { tMin, tMax, xF, y1, y2, zeroY, klR, dR, ml, mr, mt, mb, W, H };
    canvas._series = { kl, daily, rangeDays };
  }
  function drawSpark(canvas, kl, color) {
    if (!canvas || !kl || kl.length < 2) return;
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth || 120, H = canvas.clientHeight || 30;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const arr = kl.slice(-60);
    let mn = Infinity, mx = -Infinity;
    for (const p of arr) { if (p.c < mn) mn = p.c; if (p.c > mx) mx = p.c; }
    const span = mx - mn || 1;
    ctx.beginPath();
    arr.forEach((p, i) => {
      const x = i / (arr.length - 1) * (W - 4) + 2;
      const y = 2 + (1 - (p.c - mn) / span) * (H - 6);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();
  }

  /* ================= 渲染 ================= */
  function selectedEntry() { return state.list.find(e => e.id === state.selectedId) || null; }

  function renderWatchlist() {
    const ul = $('#watchlist');
    if (!state.list.length) { ul.innerHTML = '<li class="loading">暂无自选，请添加</li>'; return; }
    ul.innerHTML = state.list.map(e => {
      const q = state.quotes[e.id];
      const cls = e.id === state.selectedId ? 'wl-item active' : 'wl-item';
      const dir = q && q.pct != null ? (q.pct > 0 ? 'up' : q.pct < 0 ? 'down' : 'flat') : 'flat';
      const sign = q && q.pct != null && q.pct > 0 ? '+' : '';
      return '<li class="' + cls + '" data-id="' + e.id + '">' +
        '<div class="wl-main"><div class="wl-name">' + esc(e.name) + '</div>' +
        '<div class="wl-code">' + e.code + ' · ' + marketName(e.market) + '</div></div>' +
        '<div class="wl-quote"><div class="wl-price ' + dir + '">' + (q && q.price != null ? fmtPrice(q.price) : '—') + '</div>' +
        '<div class="wl-pct ' + dir + '">' + (q && q.pct != null ? sign + fmtPct(q.pct) : '') + '</div></div>' +
        '<button class="wl-del" data-del="' + e.id + '" title="删除">✕</button></li>';
    }).join('');
  }
  function latestScore(e) {
    const news = state.news[e.id];
    const daily = news && news.daily;
    const last = daily && daily.length ? daily[daily.length - 1] : null;
    return last ? last.s : null;
  }
  function sortedList() {
    const arr = state.list.slice();
    const keyOf = {
      sentDesc: e => -(latestScore(e) ?? -Infinity),
      sentAsc: e => (latestScore(e) ?? -Infinity),
      pctDesc: e => -((state.quotes[e.id] && state.quotes[e.id].pct) ?? -Infinity),
      pctAsc: e => ((state.quotes[e.id] && state.quotes[e.id].pct) ?? -Infinity),
      newsDesc: e => -((state.news[e.id] && state.news[e.id].articles.length) || 0),
      newsAsc: e => ((state.news[e.id] && state.news[e.id].articles.length) || 0)
    };
    const kf = keyOf[state.sortBy];
    if (kf) arr.sort((a, b) => kf(a) - kf(b) || a.id.localeCompare(b.id));
    return arr;
  }
  function renderOverview() {
    const sec = $('#overview');
    if (!state.list.length) { sec.innerHTML = ''; return; }
    const sorted = sortedList();
    sec.innerHTML = sorted.map(e => {
      const q = state.quotes[e.id];
      const news = state.news[e.id];
      const daily = news && news.daily;
      const last = daily && daily.length ? daily[daily.length - 1] : null;
      const kl = state.klines[e.id] && state.klines[e.id].kl;
      const dir = q && q.pct != null ? (q.pct > 0 ? 'up' : q.pct < 0 ? 'down' : 'flat') : 'flat';
      const sign = q && q.pct != null && q.pct > 0 ? '+' : '';
      const lbl = last ? labelOf(last.s) : null;
      const score = last ? Math.round(last.s * 100) : null;
      const barW = score == null ? 50 : Math.min(100, 50 + score / 2);
      const fillColor = score == null ? '#475569' : score >= 0 ? 'var(--red)' : 'var(--green)';
      return '<div class="ov-card' + (e.id === state.selectedId ? ' active' : '') + '" data-id="' + e.id + '">' +
        '<div class="ov-top"><span class="ov-name" title="' + esc(e.name) + '">' + esc(e.name) + '</span>' +
        '<span class="mk-badge ' + marketCls(e.market) + '">' + marketName(e.market) + '</span></div>' +
        '<div class="ov-price-row"><span class="ov-price">' + (q && q.price != null ? fmtPrice(q.price) : '—') + '</span>' +
        '<span class="ov-pct ' + dir + '">' + (q && q.pct != null ? sign + fmtPct(q.pct) : '') + '</span></div>' +
        '<div class="ov-spark"><canvas width="120" height="30" data-spark="' + e.id + '"></canvas></div>' +
        '<div class="ov-sent-row"><span>舆情</span><span class="sent-meter"><i></i>' +
        '<span class="sent-fill" style="left:' + Math.min(barW, 50) + '%;width:' + Math.abs(barW - 50) + '%;background:' + fillColor + '"></span></span>' +
        '<span class="sent-score ' + (score == null ? 'flat' : score >= 0 ? 'up' : 'down') + '">' + (score == null ? '—' : (score > 0 ? '+' : '') + score + ' ' + (lbl ? lbl.t : '')) + '</span></div></div>';
    }).join('');
    sorted.forEach(e => {
      const c = sec.querySelector('canvas[data-spark="' + e.id + '"]');
      const kl = state.klines[e.id] && state.klines[e.id].kl;
      if (c && kl && kl.length > 2) {
        const up = kl[kl.length - 1].c >= kl[0].c;
        drawSpark(c, kl, up ? '#f5222d' : '#22c55e');
      }
    });
  }
  function renderQuoteCard(entry) {
    const el = $('#quoteCard');
    const q = state.quotes[entry.id];
    if (!q) {
      el.innerHTML = '<div class="card-head"><h3>实时行情</h3></div><div class="loading">行情获取中…</div>';
      return;
    }
    if (q.price == null) {
      el.innerHTML = '<div class="card-head"><h3>实时行情</h3></div><div class="loading">行情获取失败（代码可能不正确）</div>' +
        '<button class="btn" id="btnRetryQuote" style="margin-top:8px">重试</button>';
      const b = $('#btnRetryQuote'); if (b) b.onclick = () => refreshQuotes().then(renderAll);
      return;
    }
    const dir = q.pct != null ? (q.pct > 0 ? 'up' : q.pct < 0 ? 'down' : 'flat') : 'flat';
    const sign = q.pct != null && q.pct > 0 ? '+' : '';
    const isUS = entry.market === 'us';
    const cur = entry.market === 'sh' || entry.market === 'sz' || entry.market === 'bj' ? '¥' : entry.market === 'hk' ? 'HK$' : '$';
    const amountUnit = entry.market === 'sh' || entry.market === 'sz' || entry.market === 'bj' ? '亿' : '亿';
    const amount = q.amount != null ? (entry.market === 'sh' || entry.market === 'sz' || entry.market === 'bj' ? q.amount / 1e4 : q.amount / 1e8) : null;
    const vol = q.vol != null ? (entry.market === 'sh' || entry.market === 'sz' || entry.market === 'bj' ? (q.vol / 1e4).toFixed(2) + '万手' : fmtBig(q.vol)) : '—';
    el.innerHTML =
      '<div class="quote-head"><div class="q-name"><h2>' + esc(q.name || entry.name) + '</h2>' +
      '<span class="mk-badge ' + marketCls(entry.market) + '">' + marketName(entry.market) + '</span>' +
      '<span class="q-time">' + esc(entry.code) + (q.nameEn ? ' · ' + esc(q.nameEn) : '') + '</span></div>' +
      '<span class="q-time">' + (q.time ? '更新 ' + esc(q.time) : '') + '</span></div>' +
      '<div class="q-price-row"><span class="q-price ' + dir + '">' + cur + fmtPrice(q.price) + '</span>' +
      '<span class="q-chg ' + dir + '">' + sign + (q.chg != null ? q.chg.toFixed(2) : '—') + '（' + sign + fmtPct(q.pct) + '）</span>' +
      '<span class="mk-badge ' + (isUS ? 'mk-us' : 'mk-a') + '" style="font-size:10px">' + (isUS ? '美股·收盘' : '盘中实时') + '</span></div>' +
      '<div class="q-grid">' +
      cell('今开', cur + fmtPrice(q.open)) + cell('昨收', cur + fmtPrice(q.prev)) +
      cell('最高', cur + fmtPrice(q.high)) + cell('最低', cur + fmtPrice(q.low)) +
      cell('成交量', vol) + cell('成交额', q.amount != null ? amount.toFixed(2) + amountUnit : '—') +
      cell('市盈率', q.pe != null ? q.pe.toFixed(2) : '—') + cell('总市值', q.mv != null ? fmtMv(q.mv) : '—') +
      '</div>' +
      '<div class="q-src"><span>数据源：腾讯行情</span><span>·</span><span>' + (isUS ? '美股为最近收盘价（约15分钟延时）' : 'A股/港股盘中实时刷新') + '</span></div>';
    function cell(k, v) { return '<div class="q-cell"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }
  }
  function effLabelOf(a) {
    if (a.llm) {
      const s = a.llm.score;
      return { t: a.llm.label || labelOf(s / 100).t, c: s >= 15 ? 'pos' : s <= -15 ? 'neg' : 'neu' };
    }
    return a.label && typeof a.label === 'object' ? a.label : labelOf(a.s);
  }
  function renderSentCard(entry) {
    const el = $('#sentCard');
    const news = state.news[entry.id];
    if (!news) { el.innerHTML = '<div class="card-head"><h3>今日舆论预测</h3></div><div class="loading">分析中…</div>'; return; }
    const daily = news.daily || [];
    const last = daily.length ? daily[daily.length - 1] : null;
    const score = last ? Math.round(last.s * 100) : null;
    const lbl = last ? labelOf(last.s) : null;
    const pos = news.articles.filter(a => effLabelOf(a).c === 'pos').length;
    const neg = news.articles.filter(a => effLabelOf(a).c === 'neg').length;
    const neu = news.articles.length - pos - neg;
    const total = news.articles.length || 1;
    const cls = score == null ? 'flat' : score >= 0 ? 'up' : 'down';
    const aiOn = state.llm.enabled && state.llm.available;
    const aiName = state.llm.provider === 'demo' ? '演示模式' : (state.llm.model || 'LLM');
    const aiCount = news.articles.filter(a => a.llm).length;
    const engineChip = aiOn
      ? '<span class="engine-chip ai">AI · ' + esc(aiName) + '</span>'
      : '<span class="engine-chip lx">内置词典</span>';
    el.innerHTML =
      '<div class="card-head"><h3>今日舆论预测</h3>' +
      engineChip +
      '<span style="display:flex;gap:6px">' +
      (aiOn ? '<button class="btn" id="btnReAI" style="padding:4px 10px;font-size:12px">🤖 AI 重分析</button>' : '') +
      '<button class="btn" id="btnRefreshNews" style="padding:4px 10px;font-size:12px">↻ 刷新新闻</button></span></div>' +
      '<div class="sent-summary"><div class="sent-big">' +
      '<div class="sent-num ' + cls + '">' + (score == null ? '—' : (score > 0 ? '+' : '') + score) + '</div>' +
      '<div class="sent-label ' + cls + '">' + (lbl ? lbl.t : '暂无样本') + '</div></div>' +
      '<div class="sent-detail">' +
      '<div class="sent-bar-row"><span class="lbl">利好</span><span class="sent-bar"><i style="width:' + (pos / total * 100).toFixed(0) + '%;background:var(--red)"></i></span><span>' + pos + '</span></div>' +
      '<div class="sent-bar-row"><span class="lbl">中性</span><span class="sent-bar"><i style="width:' + (neu / total * 100).toFixed(0) + '%;background:#64748b"></i></span><span>' + neu + '</span></div>' +
      '<div class="sent-bar-row"><span class="lbl">利空</span><span class="sent-bar"><i style="width:' + (neg / total * 100).toFixed(0) + '%;background:var(--green)"></i></span><span>' + neg + '</span></div>' +
      '</div></div>' +
      '<div class="sent-meta"><span>新闻样本 ' + news.articles.length + ' 条</span>' +
      (aiOn ? '<span>AI 已分析 ' + aiCount + ' 条</span>' : '') +
      (last ? '<span>最新样本日 ' + esc(dayKey(last.t)) + '</span>' : '') +
      '<span>更新 ' + fmtTime(news.at) + '</span>' +
      '<span>' + (aiOn ? 'AI 定量模型' : '规则词典模型') + ' · 仅供参考</span></div>' +
      (aiOn && state.llm.busy ? '<div class="sent-meta"><span id="llmProgress" style="color:#7fb1ff">AI 分析中…</span></div>' : '');
    const b = $('#btnRefreshNews'); if (b) b.onclick = () => refreshCompanyNews(entry, { force: true }).then(renderAll);
    const rb = $('#btnReAI'); if (rb) rb.onclick = async () => {
      state.llm.busy = true; renderSentCard(entry);
      await analyzeWithLLM(entry, news.articles, (d, t) => { const p = $('#llmProgress'); if (p) p.textContent = 'AI 分析中 ' + d + '/' + t + '…'; });
      state.llm.busy = false;
      news.daily = aggregateDaily(news.articles);
      saveAll(); renderAll();
    };
  }
  function newsSortKey(a) {
    const s = a.llm ? a.llm.score : a.s * 100;
    return state.newsSort === 'pos' ? -s : state.newsSort === 'neg' ? s : 0;
  }
  function renderNewsList(entry) {
    const ul = $('#newsList');
    const meta = $('#newsMeta');
    const news = state.news[entry.id];
    if (!news) { ul.innerHTML = '<li class="loading">新闻加载中…</li>'; meta.textContent = ''; return; }
    let arts = news.articles.slice();
    if (state.newsSort !== 'time') arts = arts.slice().sort((x, y) => newsSortKey(x) - newsSortKey(y));
    arts = arts.slice(0, 150);
    meta.textContent = '共 ' + news.articles.length + ' 条 · 更新于 ' + fmtTime(news.at);
    if (!arts.length) { ul.innerHTML = '<li class="loading">暂无新闻样本</li>'; return; }
    let html = '', lastDay = '';
    for (const a of arts) {
      const dk = dayKey(a.t);
      if (dk !== lastDay) { html += '<li class="day-head">' + dk + '</li>'; lastDay = dk; }
      const hits = (a.hits || []).slice(0, 5).map(h => (h.pos ? '+' : '−') + h.w + (h.cnt > 1 ? '×' + h.cnt : '')).join(' ');
      const lbl = effLabelOf(a);
      const llm = a.llm;
      const scoreTxt = llm
        ? (llm.score >= 0 ? '+' : '') + llm.score.toFixed(0) + ' · 置信' + Math.round((llm.confidence || 0) * 100) + '%'
        : '情绪分 ' + (a.s >= 0 ? '+' : '') + (a.s * 100).toFixed(0);
      const engTag = llm ? '<span class="eng ai">AI</span>' : '<span class="eng lx">词典</span>';
      html += '<li class="news-item"><span class="tag ' + lbl.c + '">' + lbl.t + '</span>' + engTag +
        '<div class="news-body">' +
        (a.url ? '<a class="news-title" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.title) + '</a>'
          : '<span class="news-title">' + esc(a.title) + '</span>') +
        '<div class="news-sub"><span class="src">' + esc(a.source) + '</span><span>' + fmtTime(a.t) + '</span>' +
        '<span class="news-hits">' + scoreTxt + '</span>' +
        (llm && llm.aspect ? '<span class="news-hits">' + esc(llm.aspect) + '</span>' : '') +
        (llm && llm.reason ? '<span class="news-hits" title="AI 依据">' + esc(llm.reason) + '</span>'
          : (hits ? '<span class="news-hits" title="命中词">' + esc(hits) + '</span>' : '')) +
        '</div></div></li>';
    }
    ul.innerHTML = html;
  }
  function renderSrcStatus() {
    const el = $('#srcStatus');
    const llm = state.llm;
    const llmSt = !llm.enabled ? 'idle'
      : ((llm.available ? (llm.provider === 'demo' || llm.hasKey) : (llm.provider === 'demo' ? false : !!llm.apiKey)) ? 'ok' : 'fail');
    const llmTip = !llm.enabled ? 'AI 舆情引擎（未启用）'
      : (llm.available ? 'AI 引擎：本地服务代理 · ' + (llm.provider === 'demo' ? '演示模式' : llm.model)
        : (llm.apiKey ? 'AI 引擎：浏览器直连 ' + llm.model : 'AI 引擎：无密钥/服务不可用'));
    const defs = [
      ['qt', '行情'], ['kline', 'K线'], ['qq', '腾讯资讯'], ['ann', '公告'], ['em724', '东财7×24'], ['sina724', '新浪7×24']
    ];
    el.innerHTML = defs.map(([k, name]) =>
      '<span class="src-chip" title="' + name + '">' + name + '<span class="src-dot ' + state.src[k] + '"></span></span>').join('') +
      '<span class="src-chip" title="' + esc(llmTip) + '">AI舆情<span class="src-dot ' + llmSt + '"></span></span>';
  }
  function renderAll() {
    const entry = selectedEntry();
    $('#detail').hidden = !entry;
    $('#empty').hidden = !!entry;
    renderWatchlist();
    renderOverview();
    renderSrcStatus();
    if (entry) {
      renderQuoteCard(entry);
      renderSentCard(entry);
      renderNewsList(entry);
      redrawChart(entry);
    }
  }
  function redrawChart(entry) {
    const cv = $('#chart');
    const kl = state.klines[entry.id] && state.klines[entry.id].kl;
    const daily = state.news[entry.id] && state.news[entry.id].daily;
    drawDualChart(cv, kl || [], daily || [], state.rangeDays);
  }
  function markSrc(key, ok) {
    state.src[key] = ok ? 'ok' : 'fail';
    renderSrcStatus();
  }

  /* ================= 核心流程 ================= */
  async function refreshQuotes() {
    const codes = state.list.map(e => e.tc);
    if (!codes.length) return;
    try {
      const map = await fetchQuotesBatch(codes);
      let got = 0;
      for (const e of state.list) {
        const body = map[e.tc];
        if (body) {
          const q = parseTencentQuote(e.tc, body);
          state.quotes[e.id] = q;
          if (q.name && (!e.name || /^[A-Z0-9.]+$/.test(e.name) || !e.named)) { e.name = q.name; e.named = false; }
          if (q.nameEn) e.nameEn = q.nameEn;
          got++;
        } else {
          state.quotes[e.id] = { price: null };
        }
      }
      markSrc('qt', got > 0);
      saveAll();
    } catch (err) {
      markSrc('qt', false);
    }
  }
  async function refreshKline(entry, force) {
    const cur = state.klines[entry.id];
    if (!force && cur && Date.now() - (cur.at || 0) < 60 * 60 * 1000 && cur.kl && cur.kl.length) return;
    try {
      const kl = await fetchKlineData(entry, 320);
      if (kl && kl.length) {
        state.klines[entry.id] = { at: Date.now(), days: 320, kl };
        markSrc('kline', true);
      }
    } catch (e) { markSrc('kline', false); }
  }
  async function getFeeds(force) {
    if (!force && state.feeds && Date.now() - state.feeds.at < 10 * 60 * 1000) return state.feeds.items;
    const [em, sina] = await Promise.all([
      fetchEM724(10).then(r => { markSrc('em724', true); return r; }).catch(() => { markSrc('em724', false); return []; }),
      fetchSina724(5).then(r => { markSrc('sina724', true); return r; }).catch(() => { markSrc('sina724', false); return []; })
    ]);
    const items = dedupeItems([...em, ...sina]);
    state.feeds = { at: Date.now(), items };
    return items;
  }
  /* ================= AI 舆情引擎（付费 LLM） =================
   * 双通道：
   *   通道A 本地服务代理（推荐）：密钥存本机文件，所有供应商可用，带服务端缓存
   *   通道B 浏览器直连（兜底）：本地服务未运行时直连供应商（DeepSeek 等支持 CORS），
   *          密钥存本机浏览器 localStorage，结果缓存在 localStorage
   */
  const API_BASE = (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:'))
    ? location.origin : 'http://127.0.0.1:8787';
  const AI_LS_KEY = 'opinion_radar_ai_v1';
  function artId(a) {
    const s = (a.url || a.title || '') + '|' + (a.source || '');
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'a' + h.toString(36) + '_' + s.length;
  }
  function loadAiLocal() {
    try {
      const d = JSON.parse(localStorage.getItem(AI_LS_KEY) || '{}');
      return { cfg: d.cfg || null, cache: d.cache || {} };
    } catch (e) { return { cfg: null, cache: {} }; }
  }
  function saveAiLocal(cfg, cache) {
    try { localStorage.setItem(AI_LS_KEY, JSON.stringify({ cfg, cache })); } catch (e) { /* 满则忽略 */ }
  }
  let llmReadyPromise = null;
  function initLLM() {
    llmReadyPromise = (async () => {
      try {
        const r = await fetchT(API_BASE + '/__or_health', 3000);
        const j = await r.json();
        if (!(j && j.engine === 'opinion-radar')) throw new Error('not opinion-radar');
        state.llm.available = true;
      } catch (e) { state.llm.available = false; }
      if (state.llm.available) {
        try {
          const c = await fetchT(API_BASE + '/__or_config', 4000).then(r => r.json());
          Object.assign(state.llm, {
            enabled: !!c.enabled, provider: c.provider || 'deepseek',
            baseUrl: c.baseUrl || '', model: c.model || '', hasKey: !!c.hasKey, usage: c.usage || 0
          });
        } catch (e) { /* 配置读取失败保持默认 */ }
      } else {
        // 本地服务不可用 → 读取浏览器本地配置，走直连通道
        const local = loadAiLocal();
        if (local.cfg) {
          Object.assign(state.llm, {
            enabled: !!local.cfg.enabled, provider: local.cfg.provider || 'deepseek',
            baseUrl: local.cfg.baseUrl || '', model: local.cfg.model || '',
            hasKey: !!local.cfg.apiKey, usage: 0
          });
          state.llm.apiKey = local.cfg.apiKey || '';
          state.llm.cache = local.cache;
        }
      }
      renderSrcStatus();
    })();
    return llmReadyPromise;
  }
  /* —— 直连通道：prompt / 解析 / 归一化（与 server.py 保持一致） —— */
  const PROMPT_JS = '你是专业的金融舆情定量分析引擎。目标公司：「{name}」。对下列每条新闻做情绪定量评估，规则：\n' +
    '1. score：-100 ~ +100 的连续数值（正=利好，负=利空，绝对值代表影响强度；综合利好/利空的确定性、力度与影响面）\n' +
    '2. label：只能是 强烈利好 / 利好 / 中性 / 利空 / 强烈利空 之一\n' +
    '3. confidence：0~1 的小数，表示本次评估的确定性\n' +
    '4. reason：不超过 20 个汉字的依据概括\n' +
    '5. aspect：从 [业绩, 监管, 产品, 经营, 资本运作, 市场, 宏观, 其他] 中选最贴切的一个\n' +
    '6. 新闻可能涉及多家公司，只评估与「{name}」直接相关的内容；相关性很弱时 score=0、confidence<=0.3、reason="相关性弱"\n' +
    '7. 严格只输出一个 JSON 数组（不要代码块标记、不要任何解释文字），每个元素包含 id/score/label/confidence/reason/aspect 六个字段，id 必须原样返回\n\n新闻列表：\n{items}';
  function parseJsonArrayJS(text) {
    let t = String(text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try {
      const d = JSON.parse(t);
      if (Array.isArray(d)) return d;
      if (d && typeof d === 'object') {
        for (const v of Object.values(d)) if (Array.isArray(v)) return v;
        return [d];
      }
    } catch (e) { /* 继续 */ }
    const i = t.indexOf('['), j = t.lastIndexOf(']');
    if (i >= 0 && j > i) {
      try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { /* 继续 */ }
    }
    const out = [];
    const re = /\{[^{}]*\}/g;
    let m;
    while ((m = re.exec(t))) {
      try { out.push(JSON.parse(m[0])); } catch (e) { /* 跳过坏对象 */ }
    }
    return out;
  }
  function normalizeLLMResult(raw, uid) {
    const labels = ['强烈利好', '利好', '中性', '利空', '强烈利空'];
    const aspects = ['业绩', '监管', '产品', '经营', '资本运作', '市场', '宏观', '其他'];
    let score = parseFloat(raw && raw.score);
    if (!isFinite(score)) score = 0;
    score = Math.max(-100, Math.min(100, score));
    let label = String((raw && raw.label) || '');
    if (!labels.includes(label)) {
      label = score >= 60 ? '强烈利好' : score >= 15 ? '利好' : score <= -60 ? '强烈利空' : score <= -15 ? '利空' : '中性';
    }
    let conf = parseFloat(raw && raw.confidence);
    if (!isFinite(conf)) conf = 0;
    conf = Math.max(0, Math.min(1, conf));
    let aspect = String((raw && raw.aspect) || '其他');
    if (!aspects.includes(aspect)) aspect = '其他';
    return {
      id: uid, score: Math.round(score * 10) / 10, label,
      confidence: Math.round(conf * 100) / 100,
      reason: String((raw && raw.reason) || '').slice(0, 60),
      aspect
    };
  }
  async function callLLMDirect(chunk, name) {
    const url = (state.llm.baseUrl || '').replace(/\/+$/, '') + '/chat/completions';
    const prompt = PROMPT_JS.replace('{name}', name).replace('{items}', JSON.stringify(chunk));
    const body = {
      model: state.llm.model, temperature: 0, stream: false,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '你是金融舆情定量分析引擎，严格按要求输出 JSON。' },
        { role: 'user', content: prompt }
      ]
    };
    const r = await fetchT(url, 90000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + state.llm.apiKey },
      body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status));
    const content = ((j.choices || [])[0] || {}).message ? ((j.choices || [])[0].message.content || '') : '';
    const arr = parseJsonArrayJS(content);
    const byId = new Set(chunk.map(it => it.id));
    const out = {};
    for (const raw of arr) {
      const uid = String((raw && raw.id) || '');
      if (byId.has(uid)) out[uid] = normalizeLLMResult(raw, uid);
    }
    // 解析失败的写占位避免重复计费
    for (const it of chunk) {
      if (!out[it.id]) out[it.id] = { id: it.id, score: 0, label: '中性', confidence: 0.1, reason: '解析失败', aspect: '其他' };
    }
    return out;
  }
  function isNetErr(e) {
    return !!(e && (e.name === 'TypeError' || /fetch|network|load failed|abort/i.test(String(e.message || ''))));
  }
  async function analyzeWithLLM(entry, articles, onProgress) {
    const pool = articles.slice(0,200).map(a => ({ id: artId(a), title: a.title, body: (a.body || '').slice(0, 300) }));
    if (!pool.length) return 0;
    const byId = new Map(articles.map(a => [artId(a), a]));
    const chunks = [];
    for (let i = 0; i < pool.length; i += 25) chunks.push(pool.slice(i, i + 25));
    let viaServer = state.llm.available;
    const directCache = state.llm.cache || {};
    let done = 0, hits = 0, fails = 0, lastReport = 0;
    const report = () => {
      const now = Date.now();
      if (onProgress && now - lastReport > 200) { lastReport = now; onProgress(done, pool.length); }
    };
    const ensureLocalCfg = () => {
      // 从浏览器本地配置补齐直连所需信息
      const local = loadAiLocal();
      if (local.cfg) {
        if (!state.llm.apiKey) state.llm.apiKey = local.cfg.apiKey || '';
        if (!state.llm.baseUrl) state.llm.baseUrl = local.cfg.baseUrl || '';
        if (!state.llm.model) state.llm.model = local.cfg.model || '';
        if (state.llm.provider === 'deepseek' && !state.llm.baseUrl) state.llm.baseUrl = 'https://api.deepseek.com';
      }
      if (!state.llm.cache) state.llm.cache = local.cache || {};
    };
    const handleServer = async chunk => {
      const j = await postJSON(API_BASE + '/__or_sentiment', { name: entry.name, items: chunk });
      if (j && j.error) { if (j.error !== 'no_items') fails++; }
      if (j && j.results) {
        for (const id of Object.keys(j.results)) {
          const art = byId.get(id);
          if (art) { art.llm = j.results[id]; hits++; }
        }
      }
      if (j && j.usage) state.llm.usage = (state.llm.usage || 0) + j.usage;
    };
    const handleDirect = async chunk => {
      const todo = [];
      for (const it of chunk) {
        if (directCache[it.id]) {
          const art = byId.get(it.id);
          if (art) { art.llm = directCache[it.id]; hits++; }
        } else todo.push(it);
      }
      if (todo.length) {
        const res = await callLLMDirect(todo, entry.name);
        for (const id of Object.keys(res)) {
          res[id].engine = state.llm.provider;
          directCache[id] = res[id];
          const art = byId.get(id);
          if (art) { art.llm = res[id]; hits++; }
        }
        saveAiLocal({ provider: state.llm.provider, baseUrl: state.llm.baseUrl, model: state.llm.model, apiKey: state.llm.apiKey || '', enabled: state.llm.enabled }, directCache);
      }
    };
    const workers = [0, 1, 2].map(async () => {
      while (chunks.length) {
        const chunk = chunks.shift();
        try {
          if (viaServer) {
            try {
              await handleServer(chunk);
            } catch (e) {
              if (isNetErr(e)) {
                // 本地服务已退出 → 自动切换浏览器直连，该批重试
                viaServer = false;
                state.llm.available = false;
                ensureLocalCfg();
                renderSrcStatus();
                if (!state.llm.apiKey) { fails++; }
                else await handleDirect(chunk);
              } else fails++;
            }
          } else {
            await handleDirect(chunk);
          }
        } catch (e) { fails++; }
        done += chunk.length;
        report();
      }
    });
    await Promise.all(workers);
    report();
    if (fails >= Math.max(1, Math.ceil(pool.length / 25) - 1)) {
      toast('AI 分析失败：请检查网络/密钥/模型名，或双击桌面 App 重新打开后重试');
    }
    return hits;
  }
  async function refreshCompanyNews(entry, opts) {
    const o = opts || {};
    if (state.inflight.has(entry.id) && !o.force) return;
    state.inflight.add(entry.id);
    try {
      const isCN = entry.market === 'sh' || entry.market === 'sz' || entry.market === 'bj';
      const [qq, ann, feeds] = await Promise.all([
        fetchQQNewsList(entry, 3, 30).then(r => { markSrc('qq', true); return r; }).catch(() => { markSrc('qq', false); return []; }),
        isCN ? fetchAnnList(entry, 2).then(r => { markSrc('ann', true); return r; }).catch(() => { markSrc('ann', false); return []; }) : Promise.resolve([]),
        getFeeds(false).catch(() => [])
      ]);
      const feedHits = filterFeed(feeds || [], entry);
      let articles = dedupeItems([...qq, ...ann, ...feedHits]).slice(0, 600);
      articles = articles.map(a => Object.assign(a, scoreArticle(a.title, a.body)));
      articles.sort((a, b) => b.t - a.t);
      // 等待 AI 引擎配置读取完成（initLLM 异步），避免首次刷新错过 AI 分析
      if (llmReadyPromise) { try { await llmReadyPromise; } catch (e) { /* 忽略 */ } }
      const aiReady = state.llm.provider === 'demo' || state.llm.hasKey || state.llm.apiKey;
      if (state.llm.enabled && aiReady && articles.length) {
        state.llm.busy = true;
        renderSentCard(entry);
        try {
          await analyzeWithLLM(entry, articles, (d, t) => {
            const el = $('#llmProgress');
            if (el) el.textContent = 'AI 分析中 ' + d + '/' + t + '…';
          });
        } finally {
          state.llm.busy = false;
        }
      }
      const daily = aggregateDaily(articles);
      state.news[entry.id] = { at: Date.now(), articles, daily };
      saveAll();
    } finally {
      state.inflight.delete(entry.id);
    }
  }
  async function refreshAll() {
    toast('正在刷新全部数据…');
    await refreshQuotes();
    await getFeeds(true);
    const sel = selectedEntry();
    if (sel) { await refreshKline(sel, true); await refreshCompanyNews(sel, { force: true }); }
    const queue = state.list.filter(e => e !== sel).map(e => () =>
      Promise.all([refreshCompanyNews(e, { force: true }), refreshKline(e, false)]).catch(() => {}));
    const workers = [0, 1, 2].map(async () => { while (queue.length) await queue.shift()(); });
    await Promise.all(workers);
    renderAll();
    toast('刷新完成');
  }

  /* ================= 交互 ================= */
  function selectEntry(id) {
    const entry = state.list.find(e => e.id === id);
    if (!entry) return;
    state.selectedId = id;
    saveAll();
    renderAll();
    if (!state.klines[id] || !state.klines[id].kl) refreshKline(entry, false).then(() => renderAll()).catch(() => {});
    const cached = state.news[id];
    if (!cached || Date.now() - cached.at > 10 * 60 * 1000) refreshCompanyNews(entry, {}).then(() => renderAll()).catch(() => {});
  }
  function removeEntry(id) {
    const e = state.list.find(x => x.id === id);
    if (!e) return;
    if (!confirm('删除自选「' + (e.name || e.code) + '」？')) return;
    state.list = state.list.filter(x => x.id !== id);
    delete state.quotes[id]; delete state.news[id]; delete state.klines[id];
    if (state.selectedId === id) state.selectedId = state.list.length ? state.list[0].id : null;
    saveAll();
    renderAll();
  }
  async function addFromInput(raw) {
    const n = normalizeSymbol(raw);
    if (!n) { toast('无法识别：请输入 600519 / 00700 / AAPL / sh600519 / hk00700 / usNVDA 等'); return null; }
    if (state.list.some(e => e.id === n.id)) { selectEntry(n.id); toast('该股票已在自选中'); return null; }
    const entry = Object.assign({ name: n.code, nameEn: '', named: false }, n);
    state.list.push(entry);
    saveAll();
    renderAll();
    selectEntry(entry.id);
    refreshQuotes().then(() => { renderAll(); saveAll(); });
    refreshKline(entry, false).then(() => renderAll()).catch(() => {});
    refreshCompanyNews(entry, { force: true }).then(() => renderAll()).catch(() => {});
    return entry;
  }
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* 搜索联想 */
  let suggestTimer = null;
  function setupSuggest() {
    const input = $('#addInput');
    const wrap = input.parentElement;
    let box = null;
    function closeBox() { if (box) { box.remove(); box = null; } }
    function showBox(items) {
      closeBox();
      if (!items.length) return;
      box = document.createElement('div');
      box.className = 'suggest';
      items.slice(0, 8).forEach(it => {
        const d = document.createElement('div');
        d.className = 'suggest-item';
        d.innerHTML = '<span class="sg-label">' + esc(it.label) + '</span><span class="sg-code">' + esc(it.code) + '</span>';
        d.onmousedown = ev => { ev.preventDefault(); input.value = it.code; closeBox(); addFromInput(it.code); };
        box.appendChild(d);
      });
      wrap.appendChild(box);
    }
    input.addEventListener('input', () => {
      clearTimeout(suggestTimer);
      const v = input.value.trim();
      if (!v) { closeBox(); return; }
      if (/^(sh|sz|bj|hk|us)?[\d.]{3,6}$/i.test(v) || /^[A-Za-z][A-Za-z0-9.\-]{0,9}$/.test(v) && v.length >= 2) {
        suggestTimer = setTimeout(async () => {
          try {
            const url = 'https://smartbox.gtimg.cn/s3/?v=2&q=' + encodeURIComponent(v) + '&t=all&c=1&_=' + Date.now();
            const items = await new Promise((resolve, reject) => {
              const s = document.createElement('script');
              s.charset = 'gbk';
              let done = false;
              const timer = setTimeout(() => { if (!done) { done = true; s.remove(); delete window.v_hint; reject(new Error('t')); } }, 6000);
              s.onload = () => { if (done) return; done = true; clearTimeout(timer); const raw = window.v_hint || ''; delete window.v_hint; s.remove(); resolve(parseSuggest(raw)); };
              s.onerror = () => { if (!done) { done = true; clearTimeout(timer); s.remove(); delete window.v_hint; reject(new Error('e')); } };
              s.src = url;
              document.head.appendChild(s);
            });
            showBox(items.filter(it => it.code.toLowerCase() !== v.toLowerCase()));
          } catch (e) { /* 联想失败静默 */ }
        }, 350);
      } else closeBox();
    });
    input.addEventListener('blur', () => setTimeout(closeBox, 200));
    input.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        const v = input.value.trim();
        if (v) addFromInput(v);
        closeBox();
      } else if (ev.key === 'Escape') closeBox();
    });
  }

  /* 图表悬浮 */
  function setupChartHover() {
    const wrap = document.querySelector('.chart-wrap');
    if (!wrap) return;
    const cv = $('#chart');
    wrap.addEventListener('mousemove', ev => {
      const c = cv._chart;
      if (!c) return;
      const rect = cv.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      if (mx < c.ml - 4 || mx > c.W - c.mr + 4) { cv._hoverT = null; redrawCurrent(); hideTip(); return; }
      const t = c.tMin + (mx - c.ml) / (c.W - c.ml - c.mr) * (c.tMax - c.tMin);
      cv._hoverT = t;
      redrawCurrent();
      let bi = 0, bd = Infinity;
      c.klR.forEach((p, i) => { const d = Math.abs(p.t - t); if (d < bd) { bd = d; bi = i; } });
      const p = c.klR[bi];
      const di = c.dR.find(q => Math.abs(q.t - p.t) < 20 * 3600 * 1000);
      const tip = $('#chartTip');
      const pct = bi > 0 && c.klR[bi - 1].c ? (p.c / c.klR[bi - 1].c - 1) * 100 : 0;
      const d = new Date(p.t);
      let html = '<div class="tt-date">' + d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + '</div>' +
        '<div>收盘 <b>' + fmtPrice(p.c) + '</b> <span class="' + (pct >= 0 ? 'up' : 'down') + '">' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%</span></div>';
      if (di) {
        const lbl = labelOf(di.s);
        html += '<div>舆情分 <b class="' + (di.s >= 0 ? 'up' : 'down') + '">' + (di.s >= 0 ? '+' : '') + Math.round(di.s * 100) + '</b> <span class="news-hits">' + lbl.t + '</span></div>' +
          '<div>新闻量 ' + di.n + ' 条</div>';
      } else html += '<div class="news-hits">当日无新闻样本</div>';
      tip.innerHTML = html;
      tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const wx = mx + (mx < c.W / 2 ? 16 : -tw - 16);
      tip.style.left = Math.max(4, Math.min(wx, wrap.clientWidth - tw - 4)) + 'px';
      tip.style.top = Math.max(4, Math.min(ev.clientY - rect.top - th - 12, wrap.clientHeight - th - 4)) + 'px';
    });
    wrap.addEventListener('mouseleave', () => { cv._hoverT = null; redrawCurrent(); hideTip(); });
    function hideTip() { const t = $('#chartTip'); if (t) t.hidden = true; }
    function redrawCurrent() { if (cv._series) drawDualChart(cv, cv._series.kl, cv._series.daily, cv._series.rangeDays); }
  }

  /* ================= AI 引擎设置弹窗 ================= */
  const LLM_PRESETS = {
    deepseek: { label: 'DeepSeek（推荐，便宜好用）', baseUrl: 'https://api.deepseek.com', model: 'deepseek-v4-flash' },
    openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    qwen: { label: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    kimi: { label: 'Moonshot Kimi', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    glm: { label: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    demo: { label: '演示模式（无需密钥，仅体验流程）', baseUrl: '', model: '' },
    custom: { label: '自定义（OpenAI 兼容接口）', baseUrl: '', model: '' }
  };
  function llmEffectiveKey() { return state.llm.hasKey || !!state.llm.apiKey; }
  function renderSettingsBody() {
    const b = $('#settingsBody');
    const llm = state.llm;
    const opts = Object.keys(LLM_PRESETS).map(k =>
      '<option value="' + k + '"' + (llm.provider === k ? ' selected' : '') + '>' + esc(LLM_PRESETS[k].label) + '</option>').join('');
    const statusLine = llm.available
      ? '<div class="settings-hint" style="color:#6ee7a0">● 本地服务运行中：密钥保存在本机文件，所有供应商可用，结果服务端缓存。</div>'
      : '<div class="settings-hint" style="color:#fbbf24">● 本地服务未运行：AI 将走<b>浏览器直连</b>（DeepSeek 等支持 CORS 的供应商可用；OpenAI 等不支持浏览器调用的供应商需双击桌面 App 重新打开）。' +
        '<button class="btn" id="btnRecheck" style="padding:3px 10px;font-size:12px;margin-left:6px">🔄 重新检测</button></div>';
    b.innerHTML =
      statusLine +
      '<div class="settings-row"><label>分析引擎</label><select id="setProvider">' + opts + '</select></div>' +
      (llm.provider !== 'demo'
        ? '<div class="settings-row"><label>API 地址</label><input id="setBaseUrl" value="' + esc(llm.baseUrl || '') + '" placeholder="https://api.deepseek.com"></div>' +
          '<div class="settings-row"><label>模型（DeepSeek 官方：deepseek-v4-flash / deepseek-v4-pro）</label><input id="setModel" value="' + esc(llm.model || '') + '" placeholder="deepseek-v4-flash"></div>' +
          '<div class="settings-row"><label>API Key（只保存在本机）</label><input id="setKey" type="password" placeholder="' + (llmEffectiveKey() ? '已保存密钥（留空不修改）' : 'sk-…') + '" autocomplete="off"></div>'
        : '<div class="settings-hint">演示模式不调用任何外部 API，由本地伪分析器出结果（结果仅用于体验界面流程，不代表真实分析）。</div>') +
      '<div class="settings-row"><label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="setEnabled"' + (llm.enabled ? ' checked' : '') + '> 启用 AI 舆情引擎（未启用时用内置词典）</label></div>' +
      '<div class="settings-hint">密钥获取：DeepSeek → platform.deepseek.com/api_keys；OpenAI → platform.openai.com/api-keys；通义 → 阿里云百炼；Kimi → platform.moonshot.cn；GLM → open.bigmodel.cn。<br>累计用量约 ' + (llm.usage || 0) + ' tokens（参考：DeepSeek ¥1/百万输入、¥2/百万输出，单家公司全量分析约 ¥0.1）。密钥仅存本机，请求只发往所选供应商，不上传任何第三方。</div>' +
      '<div class="settings-test" id="setTestResult">—</div>';
    const sel = $('#setProvider');
    if (sel) sel.onchange = () => {
      const p = LLM_PRESETS[sel.value];
      if (p && p.baseUrl) {
        const u = $('#setBaseUrl'), m = $('#setModel');
        if (u) u.value = p.baseUrl;
        if (m) m.value = p.model;
      }
      const demo = sel.value === 'demo';
      const inputs = b.querySelectorAll('#setBaseUrl,#setModel,#setKey');
      inputs.forEach(i => { const row = i.closest('.settings-row'); if (row) row.style.display = demo ? 'none' : ''; });
    };
    const rc = $('#btnRecheck');
    if (rc) rc.onclick = async () => {
      rc.textContent = '检测中…';
      await initLLM();
      renderSettingsBody();
    };
    // 输入密钥即自动勾选「启用 AI」，减少手动步骤
    const keyInput = $('#setKey');
    if (keyInput) keyInput.oninput = () => {
      const en = $('#setEnabled');
      if (en && keyInput.value.trim()) en.checked = true;
    };
  }
  function setupSettings() {
    const mask = $('#settingsMask');
    const open = async () => {
      if (!state.llm.available) { try { await initLLM(); } catch (e) { /* 忽略 */ } }
      renderSettingsBody();
      mask.hidden = false;
    };
    const close = () => { mask.hidden = true; };
    $('#btnSettings').onclick = open;
    $('#btnSettingsCancel').onclick = close;
    mask.addEventListener('click', ev => { if (ev.target === mask) close(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !mask.hidden) close(); });
    $('#btnSettingsSave').onclick = async () => {
      const provider = ($('#setProvider') || {}).value || 'deepseek';
      const preset = LLM_PRESETS[provider] || {};
      const newKey = (($('#setKey') || {}).value || '').trim();
      const cfg = {
        provider,
        baseUrl: provider === 'demo' ? '' : (($('#setBaseUrl') || {}).value || '').trim() || preset.baseUrl || '',
        model: provider === 'demo' ? '' : (($('#setModel') || {}).value || '').trim() || preset.model || '',
        apiKey: newKey || (state.llm.apiKey || ''),
        enabled: !!($('#setEnabled') || {}).checked
      };
      // 通道A：本地服务（可用时写入服务端配置）
      if (state.llm.available) {
        try { await postJSON(API_BASE + '/__or_config', cfg); } catch (e) { /* 服务端写入失败仍可用直连 */ }
      }
      // 通道B：始终写入浏览器本地配置（直连兜底）
      const local = loadAiLocal();
      saveAiLocal(cfg, local.cache || {});
      state.llm.apiKey = cfg.apiKey;
      Object.assign(state.llm, {
        enabled: cfg.enabled, provider, baseUrl: cfg.baseUrl, model: cfg.model,
        hasKey: state.llm.hasKey || (cfg.apiKey ? true : false)
      });
      renderSrcStatus(); renderAll();
      toast(cfg.enabled ? 'AI 引擎已启用' : '已切换为内置词典');
      close();
      if (cfg.enabled) {
        // 启用后自动全量分析所有自选公司，无需逐个点击
        const queue = state.list.slice().map(e => () => refreshCompanyNews(e, { force: true }).catch(() => {}));
        const ws = [0, 1, 2].map(async () => { while (queue.length) await queue.shift()(); });
        Promise.all(ws).then(() => { renderAll(); toast('全部公司 AI 分析完成'); }).catch(() => {});
      }
    };
    $('#btnSettingsTest').onclick = async () => {
      const out = $('#setTestResult');
      if (out) out.textContent = '测试中…';
      const provider = ($('#setProvider') || {}).value || 'deepseek';
      const preset = LLM_PRESETS[provider] || {};
      const cfg = {
        provider,
        baseUrl: provider === 'demo' ? '' : (($('#setBaseUrl') || {}).value || '').trim() || preset.baseUrl || '',
        model: provider === 'demo' ? '' : (($('#setModel') || {}).value || '').trim() || preset.model || '',
        apiKey: (($('#setKey') || {}).value || '').trim() || state.llm.apiKey || '',
        enabled: true
      };
      const items = [{ id: '__test_' + Date.now(), title: '测试公司发布三季报：净利润同比大增30%超市场预期，多家机构上调目标价', body: '' }];
      const fmtResult = (r, via) => '✅ 测试通过（' + via + '）→ 评分 ' + r.score + ' · ' + r.label + ' · 置信 ' + Math.round(r.confidence * 100) + '% · ' + r.reason;
      const runServer = async () => {
        const j = await postJSON(API_BASE + '/__or_sentiment', { name: '测试公司', items });
        if (j.error) return { err: j.detail || j.error };
        const r = (j.results || {})[items[0].id];
        return r ? { ok: fmtResult(r, '本地服务通道') } : { err: '无结果返回' };
      };
      const runDirect = async () => {
        const saveBack = { key: state.llm.apiKey, baseUrl: state.llm.baseUrl, model: state.llm.model };
        state.llm.apiKey = cfg.apiKey; state.llm.baseUrl = cfg.baseUrl; state.llm.model = cfg.model;
        try {
          const res = await callLLMDirect(items, '测试公司');
          const r = res[items[0].id];
          return r ? { ok: fmtResult(r, '浏览器直连通道') } : { err: '无结果返回' };
        } finally {
          state.llm.apiKey = saveBack.key; state.llm.baseUrl = saveBack.baseUrl; state.llm.model = saveBack.model;
        }
      };
      try {
        if (state.llm.available) {
          try {
            const res = await runServer();
            out.textContent = res.ok || ('❌ ' + res.err);
            if (res.err) {
              // 服务端返回业务错误（如密钥错误），也尝试直连看是否同样失败
              const res2 = await runDirect();
              if (res2.ok) out.textContent = res2.ok + '（本地服务端返回错误：' + res.err + '）';
            }
          } catch (e) {
            if (isNetErr(e)) {
              // 本地服务已退出 → 自动降级直连
              state.llm.available = false;
              renderSrcStatus();
              const res = await runDirect();
              out.textContent = res.ok || ('❌ ' + res.err);
            } else throw e;
          }
        } else {
          const res = await runDirect();
          out.textContent = res.ok || ('❌ ' + res.err);
        }
      } catch (e) {
        out.textContent = isNetErr(e)
          ? '❌ 网络请求失败（Failed to fetch）：直连供应商被拦截。请检查系统代理/VPN；或双击桌面 App 走本地服务通道后重试'
          : '❌ 请求失败：' + e.message + '（请检查密钥/模型名）';
      }
    };
  }

  /* ================= 帮助弹窗 ================= */
  function setupHelp() {
    const mask = $('#helpMask');
    $('#btnHelp').onclick = () => {
      $('#helpBody').innerHTML =
        '<h4>这是什么？</h4><p>舆情雷达：自定义关注上市公司（A股/港股/美股），实时显示股价，采集最新新闻并做<b>舆论预测打标</b>（利好/利空/中性），同时绘制<b>历史舆论走势 × 历史股价</b>双线对比图。</p>' +
        '<h4>如何添加公司？</h4><table><tr><th>市场</th><th>输入示例</th></tr>' +
        '<tr><td>A股</td><td>600519 · sh600519 · 300750 · sz000001</td></tr>' +
        '<tr><td>港股</td><td>00700 · hk00700 · 09988</td></tr>' +
        '<tr><td>美股</td><td>AAPL · usNVDA · TSLA · usBABA</td></tr></table>' +
        '<p>输入代码时会弹出联想，可直接点击选择；双击自选列表中的名字可重命名；点 ✕ 删除。</p>' +
        '<h4>数据来源（公开免费接口）</h4>' +
        '<p>行情：腾讯行情（A股/港股盘中实时，美股为最近收盘价）。历史K线：腾讯前复权日线。</p>' +
        '<p>新闻：腾讯个股资讯（深度分页）· 东方财富公司公告（A股）· 东方财富7×24快讯 · 新浪财经7×24（后两者按公司关键词全网过滤）。</p>' +
        '<h4>舆论预测怎么算的？</h4><p>两档引擎：<br>' +
        '① <b>AI 定量引擎</b>（默认关闭，点右上角 ⚙ AI引擎 配置付费 API）：调用大模型对每条新闻输出 -100~+100 连续情绪分、标签、置信度、依据与事件类别（业绩/监管/产品…），并能排除“新闻说的是别家公司”的误判，历史走势与今日评分自动切换为 AI 口径；结果按内容缓存，同一新闻不重复计费。<br>' +
        '② <b>内置词典</b>（免费兜底）：中英文财经词典加权命中，输出方向性标签，快速感知舆论方向。<br>' +
        '历史舆论走势由历史新闻样本按日聚合而成，样本越久远越稀疏，仅供参考。</p>' +
        '<h4>说明与限制</h4><p>· 历史舆论走势由历史新闻样本按日聚合而成，样本越久远越稀疏，仅供参考；<br>' +
        '· 雪球官方无公开接口（受阿里云 WAF 保护、需登录 Cookie），暂未接入，如需可后续扩展；<br>' +
        '· 美股行情约15分钟延时；数据仅供研究参考，<b>不构成投资建议</b>。</p>';
      mask.hidden = false;
    };
    $('#btnCloseHelp').onclick = () => { mask.hidden = true; };
    mask.addEventListener('click', ev => { if (ev.target === mask) mask.hidden = true; });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !mask.hidden) mask.hidden = true; });
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    $('#btnAdd').onclick = () => addFromInput($('#addInput').value);
    $('#btnRefreshAll').onclick = refreshAll;
    $('#autoToggle').onchange = ev => { state.auto = ev.target.checked; saveAll(); };
    $('#watchlist').addEventListener('click', ev => {
      const del = ev.target.closest('[data-del]');
      if (del) { removeEntry(del.getAttribute('data-del')); return; }
      const item = ev.target.closest('.wl-item');
      if (item) selectEntry(item.getAttribute('data-id'));
    });
    $('#watchlist').addEventListener('dblclick', ev => {
      const item = ev.target.closest('.wl-item');
      if (!item) return;
      const e = state.list.find(x => x.id === item.getAttribute('data-id'));
      if (!e) return;
      const name = prompt('重命名「' + e.name + '」：', e.name);
      if (name && name.trim()) { e.name = name.trim(); e.named = true; saveAll(); renderAll(); }
    });
    $('#overview').addEventListener('click', ev => {
      const card = ev.target.closest('.ov-card');
      if (card) selectEntry(card.getAttribute('data-id'));
    });
    const sortSel = $('#sortSel');
    if (sortSel) {
      sortSel.value = state.sortBy;
      sortSel.onchange = ev => { state.sortBy = ev.target.value; saveAll(); renderOverview(); };
    }
    const newsSortSel = $('#newsSortSel');
    if (newsSortSel) {
      newsSortSel.value = state.newsSort;
      newsSortSel.onchange = ev => {
        state.newsSort = ev.target.value;
        saveAll();
        const entry = selectedEntry();
        if (entry) renderNewsList(entry);
      };
    }
    $('#rangeBtns').addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      document.querySelectorAll('#rangeBtns button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      state.rangeDays = +b.getAttribute('data-days');
      const entry = selectedEntry();
      if (entry) {
        const cur = state.klines[entry.id];
        if (cur && cur.days < state.rangeDays) refreshKline(entry, true).then(() => renderAll());
        else redrawChart(entry);
      }
    });
    window.addEventListener('resize', () => { const e = selectedEntry(); if (e) redrawChart(e); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { refreshQuotes().then(renderAll); }
    });
  }

  /* ================= 定时器 ================= */
  function startTimers() {
    setInterval(() => {
      if (!state.auto || document.visibilityState !== 'visible') return;
      refreshQuotes().then(renderAll).catch(() => {});
    }, 60 * 1000);
    // 每 5 分钟自动刷新全部自选公司的新闻与 AI 分析（无需逐个点击）
    setInterval(() => {
      if (!state.auto || document.visibilityState !== 'visible') return;
      getFeeds(true).catch(() => {});
      const queue = state.list.slice().map(e => () => refreshCompanyNews(e, { force: true }).catch(() => {}));
      const ws = [0, 1, 2].map(async () => { while (queue.length) await queue.shift()(); });
      Promise.all(ws).then(renderAll).catch(() => {});
    }, 5 * 60 * 1000);
    // 本地服务可能空闲退出：周期性重连检测，恢复后自动回到代理通道
    setInterval(() => {
      if (!state.llm.available && document.visibilityState === 'visible') {
        initLLM().then(() => {
          if (state.llm.available) {
            renderSrcStatus();
            if (state.llm.enabled) refreshCompanyNews(selectedEntry(), { force: true }).then(renderAll).catch(() => {});
          }
        }).catch(() => {});
      }
    }, 45 * 1000);
  }

  /* ================= 初始化 ================= */
  function init() {
    loadState();
    if (!state.list.length) state.list = SEED.map(seedEntry).filter(Boolean);
    $('#autoToggle').checked = state.auto;
    bindEvents();
    setupSuggest();
    setupChartHover();
    setupHelp();
    setupSettings();
    initLLM();
    renderAll();
    refreshQuotes().then(() => { renderAll(); saveAll(); });
    if (!state.selectedId && state.list.length) state.selectedId = state.list[0].id;
    const entry = selectedEntry();
    if (entry) selectEntry(entry.id);
    // 后台预载其它公司的新闻与K线，使总览更全
    const others = state.list.filter(e => e.id !== state.selectedId).map(e => () =>
      Promise.all([refreshKline(e, false).catch(() => {}), refreshCompanyNews(e, {}).catch(() => {})]).then(renderAll));
    const workers = [0, 1, 2].map(async () => { while (others.length) await others.shift()(); });
    Promise.all(workers).then(() => renderAll());
    startTimers();
  }

  /* ================= 导出（供 node 测试） ================= */
  const API = {
    normalizeSymbol, parseTencentQuote, parseKline, parseQQNews, parseAnn, parseEM724, parseSina724, parseSuggest,
    analyzeText, scoreArticle, labelOf, aggregateDaily, dedupeItems,
    parseJsonArrayJS, normalizeLLMResult,
    _state: () => state
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') init();
})();
