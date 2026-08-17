/* 舆情雷达 - 浏览器初始化冒烟测试（node test/smoke.cjs）
 * 用最小 DOM 桩在 Node 里跑完整 init 流程（真实网络请求），
 * 验证渲染路径无未捕获异常、行情/新闻/K线真实落库。 */
'use strict';

function makeCtx() {
  const noop = () => {};
  return {
    setTransform: noop, clearRect: noop, beginPath: noop, moveTo: noop, lineTo: noop,
    stroke: noop, fill: noop, arc: noop, closePath: noop, fillRect: noop, fillText: noop,
    setLineDash: noop, save: noop, restore: noop, measureText: () => ({ width: 0 })
  };
}
function makeEl(tag) {
  return {
    tagName: (tag || 'div').toUpperCase(), children: [], parentNode: null,
    innerHTML: '', textContent: '', hidden: false, style: {}, checked: false, value: '',
    clientWidth: 800, clientHeight: 400, offsetWidth: 120, offsetHeight: 40, width: 0, height: 0,
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    remove() { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); if (i >= 0) this.parentNode.children.splice(i, 1); } },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; },
    setAttribute() {}, getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; },
    getContext() { if (!this._ctx) this._ctx = makeCtx(); return this._ctx; }
  };
}

const registry = {};
global.document = {
  querySelector(sel) { if (!registry[sel]) registry[sel] = makeEl(); return registry[sel]; },
  querySelectorAll() { return []; },
  createElement(tag) { return makeEl(tag); },
  addEventListener() {},
  head: makeEl('head'),
  visibilityState: 'hidden'
};
global.window = { devicePixelRatio: 1, addEventListener() {} };

const errors = [];
process.on('uncaughtException', e => { errors.push(e); });
process.on('unhandledRejection', e => { errors.push(e); });

/* 可选：OPINION_RADAR_SMOKE_LLM=1 时先起一个演示模式的本地服务，
   验证浏览器端 AI 分析管线（配置读取 → 批量分析 → 结果合并 → 日聚合） */
let serverChild = null;
if (process.env.OPINION_RADAR_SMOKE_LLM === '1') {
  const { spawn } = require('child_process');
  const fs = require('fs');
  const CFG = '/tmp/or-smoke-llm-cfg';
  fs.rmSync(CFG, { recursive: true, force: true });
  fs.mkdirSync(CFG, { recursive: true });
  fs.writeFileSync(CFG + '/config.json', JSON.stringify({ provider: 'demo', baseUrl: '', model: '', enabled: true, apiKey: '', usage: 0 }));
  serverChild = spawn('python3', [require('path').join(__dirname, '..', 'server.py'), '8787'], {
    env: Object.assign({}, process.env, { OPINION_RADAR_CONFIG_DIR: CFG }), stdio: 'ignore'
  });
  console.log('演示模式服务启动中…');
}

const wait = ms => new Promise(r => setTimeout(r, ms));

async function waitHealth(maxMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    try {
      const r = await fetch('http://127.0.0.1:8787/__or_health', { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch (e) { /* 继续等 */ }
    await wait(300);
  }
  return false;
}

(async () => {
  if (serverChild) {
    console.log('演示模式服务就绪:', await waitHealth(6000));
  }
  const R = require('../app.js');
  const state = R._state();
  console.log('init 完成，自选数:', state.list.length, '| LLM 可用:', state.llm.available, '| LLM 启用:', state.llm.enabled);
  await wait(3500); // 行情
  const q = Object.values(state.quotes).filter(x => x && x.price != null).length;
  console.log('行情成功:', q + '/' + state.list.length);

  await wait(20000); // 新闻/K线（新浪JSONP桩会超时12s，属预期）
  const sel = state.list.find(e => e.id === state.selectedId);
  const news = state.news[state.selectedId];
  const kl = state.klines[state.selectedId];
  console.log('选中公司:', sel && sel.name, '| 数据源状态:', JSON.stringify(state.src));
  console.log('已就绪公司:', Object.keys(state.news).length + '/' + state.list.length, '| 后台任务中:', state.inflight.size);
  console.log('新闻条数:', news ? news.articles.length : 0, '| 日聚合天数:', news ? news.daily.length : 0, '| K线点数:', kl ? kl.kl.length : 0);
  if (news) {
    const aiN = news.articles.filter(a => a.llm).length;
    console.log('AI 已分析条数:', aiN, '| AI 示例:', news.articles.filter(a => a.llm).slice(0, 2).map(a => (a.llm.label || '') + '(' + a.llm.score + ')' + ' ' + a.title.slice(0, 12)).join(' | '));
    console.log('新闻来源:', [...new Set(news.articles.map(a => a.source))].join('、'));
    console.log('打标示例:', news.articles.slice(0, 4).map(a => a.label.t + ' ' + a.title.slice(0, 16)).join(' | '));
  }
  console.log('渲染输出: #watchlist', registry['#watchlist'].innerHTML.length, '字符 | #overview', registry['#overview'].innerHTML.length, '字符 | #newsList', registry['#newsList'].innerHTML.length, '字符');
  console.log(errors.length ? '❌ 未捕获异常: ' + errors.map(e => e && e.stack || String(e)).join(' ;; ') : '✅ 无未捕获异常');
  let pass = q >= 3 && news && news.articles.length > 5 && kl && kl.kl.length >= 25 && errors.length === 0;
  if (serverChild) {
    const aiN = news ? news.articles.filter(a => a.llm).length : 0;
    if (aiN < 10) { console.log('⚠️ AI 分析条数不足:', aiN); pass = false; }
    else console.log('✅ AI 管线验证通过');
    serverChild.kill('SIGKILL');
  }
  console.log(pass ? '🎉 冒烟测试通过' : '⚠️ 冒烟测试未通过');
  process.exit(pass ? 0 : 1);
})();
