/* 舆情雷达 - 数据层测试（node test/parse-test.cjs）
 * 对 app.js 导出的纯函数做真实接口回归验证 */
'use strict';
const R = require('../app.js');
const log = (...a) => console.log(...a);

/* 剥离新浪 JSONP 包装 try{cb({...});}catch(e){}; —— 按花括号配平 */
function unwrapJsonp(raw, cbName) {
  const i = raw.indexOf(cbName + '(');
  const start = i >= 0 ? raw.indexOf('{', i) : raw.indexOf('{');
  if (start < 0) return raw;
  let depth = 0;
  for (let k = start; k < raw.length; k++) {
    if (raw[k] === '{') depth++;
    else if (raw[k] === '}') { depth--; if (depth === 0) return raw.slice(start, k + 1); }
  }
  throw new Error('unwrap fail');
}

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

(async () => {
  let fail = 0;
  const ok = (name, cond, extra) => {
    console.log((cond ? '✅' : '❌') + ' ' + name + (extra != null ? '  →  ' + extra : ''));
    if (!cond) fail++;
  };

  /* 1. 代码规范化 */
  log('== normalizeSymbol ==');
  const cases = [
    ['600519', 'sh_600519', 'sh600519'], ['000001', 'sz_000001', 'sz000001'],
    ['300750', 'sz_300750', 'sz300750'], ['00700', 'hk_00700', 'hk00700'],
    ['700', 'hk_00700', 'hk00700'], ['hk09988', 'hk_09988', 'hk09988'],
    ['AAPL', 'us_AAPL', 'usAAPL'], ['usNVDA', 'us_NVDA', 'usNVDA'],
    ['sh600519', 'sh_600519', 'sh600519'], ['usBABA.N', 'us_BABA', 'usBABA']
  ];
  for (const [input, id, tc] of cases) {
    const n = R.normalizeSymbol(input);
    ok(`normalize(${input}) → ${id}/${tc}`, n && n.id === id && n.tc === tc, n ? JSON.stringify({ id: n.id, tc: n.tc, qq: n.qq }) : 'null');
  }

  /* 2. 腾讯行情解析（A股/港股/美股） */
  log('== parseTencentQuote ==');
  const buf = await (await fetch('https://qt.gtimg.cn/q=sh600519,hk00700,usAAPL')).arrayBuffer();
  const txt = new TextDecoder('gbk').decode(buf);
  let lineCount = 0;
  for (const m of txt.matchAll(/v_([A-Za-z0-9.]+)="([^"]*)"/g)) {
    lineCount++;
    const q = R.parseTencentQuote(m[1], m[2]);
    ok('quote ' + m[1] + ' 解析', q && q.price != null && q.prev != null && q.name,
      JSON.stringify({ name: q.name, price: q.price, prev: q.prev, pct: q.pct, time: q.time, mv: q.mv }));
  }
  ok('行情返回 3 条', lineCount === 3, 'lines=' + lineCount);

  /* 3. K线（A股/港股/美股） */
  log('== parseKline ==');
  for (const [code, url] of [
    ['sh600519', 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh600519,day,,,30,qfq'],
    ['hk00700', 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=hk00700,day,,,30,qfq'],
    ['usAAPL.OQ', 'https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param=usAAPL.OQ,day,,,30,qfq']
  ]) {
    const kl = R.parseKline(await getJSON(url), code);
    ok('kline ' + code, kl.length >= 25, 'len=' + kl.length + ' last=' + JSON.stringify(kl[kl.length - 1]));
  }

  /* 4. 腾讯个股资讯 */
  log('== parseQQNews ==');
  const qqA = R.parseQQNews(await getJSON('https://proxy.finance.qq.com/ifzqgtimg/appstock/news/info/search?symbol=sh600519&type=1&n=5&page=1'));
  const qqUs = R.parseQQNews(await getJSON('https://proxy.finance.qq.com/ifzqgtimg/appstock/news/info/search?symbol=usAAPL&type=1&n=5&page=1'));
  const qqHk = R.parseQQNews(await getJSON('https://proxy.finance.qq.com/ifzqgtimg/appstock/news/info/search?symbol=hk00700&type=1&n=5&page=1'));
  ok('腾讯资讯 A股', qqA.length > 0, 'n=' + qqA.length + ' 例: ' + (qqA[0] && qqA[0].title));
  ok('腾讯资讯 美股', qqUs.length > 0, 'n=' + qqUs.length + ' 例: ' + (qqUs[0] && qqUs[0].title));
  ok('腾讯资讯 港股', qqHk.length > 0, 'n=' + qqHk.length + ' 例: ' + (qqHk[0] && qqHk[0].title));

  /* 5. 东财公告 */
  log('== parseAnn ==');
  const ann = R.parseAnn(await getJSON('https://np-anotice-stock.eastmoney.com/api/security/ann?sr=-1&page_size=5&page_index=1&ann_type=A&client_source=web&stock_list=600519'), '600519');
  ok('东财公告', ann.length > 0, 'n=' + ann.length + ' 例: ' + (ann[0] && ann[0].title) + ' url=' + (ann[0] && ann[0].url));

  /* 6. 东财7×24 */
  log('== parseEM724 ==');
  const em = R.parseEM724(await getJSON('https://np-weblist.eastmoney.com/comm/web/getFastNewsList?client=web&biz=web_724&fastColumn=102&sortEnd=&pageSize=10&req_trace=1'));
  ok('东财7×24', em.length > 0, 'n=' + em.length + ' 例: ' + (em[0] && em[0].title));

  /* 7. 新浪7×24（JSONP包装剥离后解析） */
  log('== parseSina724 ==');
  try {
    const raw = await (await fetch('https://zhibo.sina.com.cn/api/zhibo/feed?callback=cb&page=1&page_size=10&zhibo_id=152&tag_id=0&dire=f&dpc=1&type=0')).text();
    const inner = unwrapJsonp(raw, 'cb');
    const sina = R.parseSina724(JSON.parse(inner));
    ok('新浪7×24', sina.length > 0, 'n=' + sina.length + ' 例: ' + (sina[0] && sina[0].title));
  } catch (e) { ok('新浪7×24', false, String(e)); }

  /* 8. 搜索联想 */
  log('== parseSuggest ==');
  try {
    const sb = await (await fetch('https://smartbox.gtimg.cn/s3/?v=2&q=%E8%8C%85%E5%8F%B0&t=all&c=1')).arrayBuffer();
    const raw = new TextDecoder('gbk').decode(sb);
    const sug = R.parseSuggest(raw);
    ok('smartbox 联想', sug.length > 0, JSON.stringify(sug.slice(0, 3)));
  } catch (e) { ok('smartbox 联想', false, String(e)); }

  /* 9. 舆情分析 */
  log('== 舆情模型 ==');
  const cases2 = [
    ['贵州茅台三季报净利润大增超预期，机构上调目标价，多机构增持', '', 'pos'],
    ['公司遭证监会立案调查，股价跌停，涉嫌财务造假，机构下调评级', '', 'neg'],
    ['Apple beats estimates as iPhone sales surge to a record high, analysts upgrade', '', 'pos'],
    ['Apple plunges after missing guidance and announcing layoffs and a probe', '', 'neg'],
    ['公司今日召开股东大会', '', 'neu']
  ];
  for (const [title, body, expect] of cases2) {
    const r = R.scoreArticle(title, body);
    const dir = r.s > 0.15 ? 'pos' : r.s < -0.15 ? 'neg' : 'neu';
    ok(`舆情「${title.slice(0, 18)}…」→ ${r.label.t}(${(r.s * 100).toFixed(0)})`, dir === expect,
      'p=' + r.p + ' n=' + r.n + ' conf=' + r.conf);
  }

  /* 10. AI 直连通道：JSON 解析与归一化 */
  log('== AI 直连解析 ==');
  const good = R.parseJsonArrayJS('```json\n[{"id":"a1","score":55,"label":"利好","confidence":0.8,"reason":"业绩超预期","aspect":"业绩"}]\n```');
  ok('代码块包裹解析', good.length === 1 && good[0].id === 'a1', JSON.stringify(good));
  const noisy = R.parseJsonArrayJS('好的，以下是结果：[{"id":"a1","score":55,"label":"利好","confidence":0.8,"reason":"业绩超预期","aspect":"业绩"}] 希望有帮助');
  ok('带解释文字解析', noisy.length === 1 && noisy[0].score === 55);
  const norm = R.normalizeLLMResult({ id: 'a1', score: 999, label: '乱写', confidence: 2, reason: 'x'.repeat(100), aspect: '不知道' }, 'a1');
  ok('归一化', norm.score === 100 && norm.label === '强烈利好' && norm.confidence === 1 && norm.reason.length === 60 && norm.aspect === '其他', JSON.stringify(norm));
  const norm2 = R.normalizeLLMResult({ id: 'a2', score: -80, label: '利空' }, 'a2');
  ok('负分归一化', norm2.score === -80 && norm2.label === '利空' && norm2.aspect === '其他');

  /* 11. 日聚合 */
  log('== aggregateDaily ==');
  const arts = [
    { t: Date.parse('2026-08-10T10:00:00'), s: 0.5, p: 4, n: 0 },
    { t: Date.parse('2026-08-10T14:00:00'), s: 0.3, p: 2, n: 1 },
    { t: Date.parse('2026-08-11T09:00:00'), s: -0.6, p: 0, n: 5 }
  ];
  const daily = R.aggregateDaily(arts);
  ok('日聚合 2 天', daily.length === 2 && daily[0].n === 2 && daily[1].n === 1, JSON.stringify(daily));

  console.log(fail === 0 ? '\n🎉 全部通过' : '\n⚠️ ' + fail + ' 项失败');
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error('测试执行异常:', e); process.exit(2); });
