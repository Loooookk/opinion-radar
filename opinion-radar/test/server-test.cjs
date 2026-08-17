/* 舆情雷达 - 本地服务端到端测试（node test/server-test.cjs）
 * 启动 server.py（演示模式），验证：健康检查 / 配置读写 / AI 分析代理 / CORS / 静态服务 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 8899;
const CFG_DIR = '/tmp/or-server-test-cfg';
const BASE = 'http://127.0.0.1:' + PORT;
let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? '✅' : '❌') + ' ' + name + (extra != null ? '  →  ' + extra : ''));
  cond ? pass++ : fail++;
};

async function get(p) {
  const r = await fetch(BASE + p, { signal: AbortSignal.timeout(8000) });
  return { status: r.status, headers: r.headers, body: await r.text() };
}
async function post(p, obj) {
  const r = await fetch(BASE + p, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(obj), signal: AbortSignal.timeout(30000)
  });
  return { status: r.status, headers: r.headers, body: await r.json().catch(() => ({})) };
}

(async () => {
  fs.rmSync(CFG_DIR, { recursive: true, force: true });
  const child = spawn('python3', [path.join(__dirname, '..', 'server.py'), String(PORT)], {
    env: Object.assign({}, process.env, { OPINION_RADAR_CONFIG_DIR: CFG_DIR }),
    stdio: 'ignore'
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let ready = false;
  for (let i = 0; i < 20 && !ready; i++) {
    await wait(400);
    try { ready = (await fetch(BASE + '/__or_health')).ok; } catch (e) {}
  }
  try {
    ok('服务启动', ready);

    /* 健康检查与静态服务 */
    const h = await get('/__or_health');
    ok('健康检查', h.status === 200 && h.body.includes('opinion-radar'), h.body);
    const s = await get('/');
    ok('静态首页', s.status === 200 && s.body.includes('舆情雷达'));
    ok('CORS 头', (s.headers.get('access-control-allow-origin') || '') === '*');
    ok('no-store 头', (s.headers.get('cache-control') || '').includes('no-store'));

    /* 默认配置：未启用 */
    let c = await get('/__or_config');
    ok('默认配置读取(默认启用AI)', c.status === 200 && c.body.includes('"enabled": true') && c.body.includes('"hasKey": false'));

    /* 默认启用但无密钥 → no_key */
    let r = await post('/__or_sentiment', { name: '贵州茅台', items: [{ id: 'x1', title: '贵州茅台发布三季报，净利润大增超预期', body: '' }] });
    ok('无密钥返回 no_key', r.body.error === 'no_key', JSON.stringify(r.body));

    /* 显式关闭 → llm_disabled */
    r = await post('/__or_config', { enabled: false });
    r = await post('/__or_sentiment', { name: '贵州茅台', items: [{ id: 'x1', title: '贵州茅台发布三季报，净利润大增超预期', body: '' }] });
    ok('显式关闭时返回 llm_disabled', r.body.error === 'llm_disabled', JSON.stringify(r.body));

    /* 演示模式：配置保存 + 分析 */
    r = await post('/__or_config', { provider: 'demo', baseUrl: '', model: '', enabled: true });
    ok('保存演示模式配置', r.status === 200 && r.body.ok === true);
    c = await get('/__or_config');
    ok('配置持久化', c.body.includes('"provider": "demo"') && c.body.includes('"enabled": true'));

    const items = [
      { id: 'p1', title: '公司获大额订单，净利润大增超预期，机构增持', body: '' },
      { id: 'n1', title: '公司遭立案调查，业绩爆雷，股价跌停', body: '' },
      { id: 'm1', title: '公司今日召开股东大会', body: '' }
    ];
    r = await post('/__or_sentiment', { name: '测试公司', items });
    const res = r.body.results || {};
    ok('演示模式返回3条结果', Object.keys(res).length === 3, JSON.stringify(res));
    ok('利好新闻为正分', res.p1 && res.p1.score > 15, res.p1 && res.p1.score);
    ok('利空新闻为负分', res.n1 && res.n1.score < -15, res.n1 && res.n1.score);
    ok('中性新闻近零分', res.m1 && Math.abs(res.m1.score) < 40, res.m1 && res.m1.score);
    ok('引擎标注 demo', res.p1 && res.p1.engine === 'demo');
    ok('标签合法', ['强烈利好','利好','中性','利空','强烈利空'].includes(res.p1.label) && ['强烈利好','利好','中性','利空','强烈利空'].includes(res.n1.label));

    /* 超过单批上限 → 400 */
    const big = Array.from({ length: 41 }, (_, i) => ({ id: 'b' + i, title: '新闻' + i, body: '' }));
    r = await post('/__or_sentiment', { name: '测试', items: big });
    ok('超过40条被拒绝', r.status === 400 && r.body.error === 'too_many_items');

    /* 无密钥的非演示供应商 → no_key */
    r = await post('/__or_config', { provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', enabled: true });
    r = await post('/__or_sentiment', { name: '测试', items: [{ id: 'k1', title: '新闻', body: '' }] });
    ok('无密钥返回 no_key', r.body.error === 'no_key', JSON.stringify(r.body));

    /* 配置文件落盘 */
    ok('config.json 已落盘', fs.existsSync(path.join(CFG_DIR, 'config.json')));

    console.log(pass + ' 通过, ' + fail + ' 失败');
  } catch (e) {
    console.error('测试异常:', e);
    fail++;
  } finally {
    child.kill('SIGKILL');
    await wait(300);
    fs.rmSync(CFG_DIR, { recursive: true, force: true });
    try { fs.rmSync(path.join(__dirname, '..', '.port'), { force: true }); } catch (e) {}
  }
  process.exit(fail === 0 ? 0 : 1);
})();
