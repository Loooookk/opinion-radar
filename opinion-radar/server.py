#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""舆情雷达 本地服务（零第三方依赖）
功能：
  1. 静态页面服务（Cache-Control: no-store）
  2. AI 舆情分析代理：前端批量提交新闻 → 调用付费 LLM API → 返回定量结果
     （API Key 只保存在本机配置文件，不出本机浏览器代码）
  3. 配置存储 /__or_config（GET/POST）
  4. 结果缓存 sent_cache.json（按内容 id 缓存，避免重复计费）
  5. 演示模式（provider=demo，无需密钥，用于体验与测试）
  6. 15 分钟空闲自动退出；首选端口被占时自动换端口（.port 文件记录）
"""
import http.server
import json
import os
import re
import socketserver
import sys
import threading
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
CFG_DIR = os.environ.get('OPINION_RADAR_CONFIG_DIR') or ROOT
PORT_FILE = os.path.join(ROOT, '.port')
CONFIG_FILE = os.path.join(CFG_DIR, 'config.json')
CACHE_FILE = os.path.join(CFG_DIR, 'sent_cache.json')
IDLE_SECONDS = 4 * 60 * 60
PORT_ARG = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
LAST_ACTIVE = time.time()
MAX_ITEMS_PER_CALL = 40
MAX_CACHE = 8000

DEFAULT_CONFIG = {
    'provider': 'deepseek',
    'baseUrl': 'https://api.deepseek.com',
    'model': 'deepseek-v4-flash',
    'apiKey': '',
    'enabled': True,   # 默认启用：配置了密钥即自动用 AI，无密钥时前端自动回落词典
    'usage': 0,
}
_lock = threading.Lock()

PROMPT = '''你是专业的金融舆情定量分析引擎。目标公司：「{name}」。对下列每条新闻做情绪定量评估，规则：
1. score：-100 ~ +100 的连续数值（正=利好，负=利空，绝对值代表影响强度；综合利好/利空的确定性、力度与影响面）
2. label：只能是 强烈利好 / 利好 / 中性 / 利空 / 强烈利空 之一
3. confidence：0~1 的小数，表示本次评估的确定性
4. reason：不超过 20 个汉字的依据概括
5. aspect：从 [业绩, 监管, 产品, 经营, 资本运作, 市场, 宏观, 其他] 中选最贴切的一个
6. 新闻可能涉及多家公司，只评估与「{name}」直接相关的内容；相关性很弱时 score=0、confidence<=0.3、reason="相关性弱"
7. 严格只输出一个 JSON 数组（不要代码块标记、不要任何解释文字），每个元素包含 id/score/label/confidence/reason/aspect 六个字段，id 必须原样返回

新闻列表：
{items}'''

# 演示模式用的小词典（无密钥体验）
DEMO_POS = ['增持', '回购', '涨停', '大涨', '超预期', '中标', '增长', '分红', '利好', '新高', '上调', '突破', '盈利', '扭亏', '买入', '领涨', '获批', '签约']
DEMO_NEG = ['减持', '跌停', '大跌', '立案', '调查', '亏损', '利空', '下调', '爆雷', '违约', '处罚', '起诉', '退市', '裁员', '召回', '下滑', '违规', '造假']


# ---------------- 工具 ----------------
def load_json(path, default):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, data):
    tmp = path + '.tmp'
    try:
        os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)
        os.replace(tmp, path)
    except OSError:
        pass


def load_config():
    with _lock:
        cfg = dict(DEFAULT_CONFIG)
        cfg.update(load_json(CONFIG_FILE, {}))
        return cfg


def save_config(cfg):
    with _lock:
        save_json(CONFIG_FILE, cfg)


def load_cache():
    with _lock:
        return load_json(CACHE_FILE, {})


def save_cache(cache):
    with _lock:
        if len(cache) > MAX_CACHE:
            cache = dict(list(cache.items())[-MAX_CACHE:])
        save_json(CACHE_FILE, cache)


def parse_json_array(text):
    """稳健地从模型输出中提取 JSON 数组"""
    t = (text or '').strip()
    t = re.sub(r'^```(?:json)?\s*|\s*```$', '', t)
    try:
        d = json.loads(t)
        if isinstance(d, list):
            return d
        if isinstance(d, dict):
            for v in d.values():
                if isinstance(v, list):
                    return v
            return [d]
    except Exception:
        pass
    try:
        i, j = t.find('['), t.rfind(']')
        if i >= 0 and j > i:
            return json.loads(t[i:j + 1])
    except Exception:
        pass
    out = []
    for m in re.finditer(r'\{[^{}]*\}', t):
        try:
            out.append(json.loads(m.group(0)))
        except Exception:
            pass
    return out


def clamp(v, lo, hi):
    try:
        return max(lo, min(hi, float(v)))
    except Exception:
        return 0.0


def normalize_result(raw, uid):
    labels = {'强烈利好', '利好', '中性', '利空', '强烈利空'}
    aspects = {'业绩', '监管', '产品', '经营', '资本运作', '市场', '宏观', '其他'}
    score = clamp(raw.get('score'), -100, 100)
    label = str(raw.get('label') or '')
    if label not in labels:
        label = '强烈利好' if score >= 60 else '利好' if score >= 15 else '强烈利空' if score <= -60 else '利空' if score <= -15 else '中性'
    conf = clamp(raw.get('confidence'), 0, 1)
    aspect = str(raw.get('aspect') or '其他')
    if aspect not in aspects:
        aspect = '其他'
    return {
        'id': uid, 'score': round(score, 1), 'label': label,
        'confidence': round(conf, 2),
        'reason': str(raw.get('reason') or '')[:60],
        'aspect': aspect,
    }


def demo_analyze(uid, title, body, name):
    text = (title or '') + (body or '')
    p = sum(text.count(w) for w in DEMO_POS)
    n = sum(text.count(w) for w in DEMO_NEG)
    import hashlib
    jitter = (int(hashlib.md5(uid.encode()).hexdigest()[:4], 16) % 21) - 10
    raw = (p - n) * 22 + jitter
    score = max(-100, min(100, raw))
    label = '强烈利好' if score >= 60 else '利好' if score >= 15 else '强烈利空' if score <= -60 else '利空' if score <= -15 else '中性'
    conf = 0.65 if abs(score) >= 30 else 0.45
    reason = ('演示模式：正向词%d/负向词%d' % (p, n)) if p + n else '演示模式：无明显情绪词'
    return {'id': uid, 'score': round(float(score), 1), 'label': label, 'confidence': conf, 'reason': reason, 'aspect': '其他'}


def llm_chat(base_url, model, key, messages):
    url = (base_url or '').rstrip('/')
    if not url.endswith('/chat/completions'):
        url += '/chat/completions'
    body = {'model': model, 'messages': messages, 'temperature': 0, 'stream': False,
            'response_format': {'type': 'json_object'}}
    req = urllib.request.Request(url, data=json.dumps(body).encode('utf-8'), method='POST', headers={
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key,
    })
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            data = json.loads(r.read().decode('utf-8'))
        return data, data.get('usage', {}).get('total_tokens', 0)
    except urllib.error.HTTPError as e:
        if e.code in (400, 422):
            # 个别供应商不支持 response_format，去掉重试
            body.pop('response_format', None)
            req2 = urllib.request.Request(url, data=json.dumps(body).encode('utf-8'), method='POST', headers={
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + key,
            })
            with urllib.request.urlopen(req2, timeout=90) as r:
                data = json.loads(r.read().decode('utf-8'))
            return data, data.get('usage', {}).get('total_tokens', 0)
        raise


def analyze_chunk(cfg, name, chunk):
    """一次 LLM 调用分析一批新闻，返回 ([(uid, result)], tokens)"""
    items_json = json.dumps(chunk, ensure_ascii=False)
    prompt = PROMPT.format(name=name, items=items_json)
    data, tokens = llm_chat(cfg['baseUrl'], cfg['model'], cfg['apiKey'],
                            [{'role': 'system', 'content': '你是金融舆情定量分析引擎，严格按要求输出 JSON。'},
                             {'role': 'user', 'content': prompt}])
    content = ''
    for c in (data.get('choices') or []):
        msg = c.get('message') or {}
        content += msg.get('content') or ''
    arr = parse_json_array(content)
    by_id = {str(it['id']) for it in chunk}
    out = []
    for raw in arr:
        uid = str(raw.get('id') or '')
        if uid in by_id:
            out.append((uid, normalize_result(raw, uid)))
    return out, tokens


# ---------------- HTTP Handler ----------------
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def log_message(self, fmt, *args):
        global LAST_ACTIVE
        LAST_ACTIVE = time.time()
        print(time.strftime('%H:%M:%S'), fmt % args, flush=True)

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path == '/__or_health':
            self._json(200, {'ok': True, 'engine': 'opinion-radar', 'version': 3})
            return
        if path == '/__or_config':
            cfg = load_config()
            self._json(200, {'provider': cfg['provider'], 'baseUrl': cfg['baseUrl'],
                             'model': cfg['model'], 'enabled': bool(cfg['enabled']),
                             'hasKey': bool(cfg['apiKey']), 'usage': cfg.get('usage', 0)})
            return
        super().do_GET()

    def do_POST(self):
        global LAST_ACTIVE
        LAST_ACTIVE = time.time()
        path = self.path.split('?', 1)[0]
        try:
            ln = int(self.headers.get('Content-Length') or 0)
            body = json.loads(self.rfile.read(ln).decode('utf-8')) if ln else {}
        except Exception:
            self._json(400, {'error': 'bad_request'})
            return
        if path == '/__or_config':
            cfg = load_config()
            for k in ('provider', 'baseUrl', 'model'):
                if k in body and isinstance(body[k], str):
                    cfg[k] = body[k].strip()
            if isinstance(body.get('apiKey'), str) and body['apiKey'].strip():
                cfg['apiKey'] = body['apiKey'].strip()
            if isinstance(body.get('enabled'), bool):
                cfg['enabled'] = body['enabled']
            save_config(cfg)
            self._json(200, {'ok': True, 'hasKey': bool(cfg['apiKey']), 'provider': cfg['provider']})
            return
        if path == '/__or_sentiment':
            cfg = load_config()
            name = str(body.get('name') or '')[:40]
            items = body.get('items') or []
            if not isinstance(items, list) or not items:
                self._json(200, {'results': {}, 'error': 'no_items'})
                return
            if len(items) > MAX_ITEMS_PER_CALL:
                self._json(400, {'error': 'too_many_items', 'max': MAX_ITEMS_PER_CALL})
                return
            if not cfg.get('enabled'):
                self._json(200, {'results': {}, 'error': 'llm_disabled'})
                return
            if cfg.get('provider') == 'demo':
                results = {}
                for it in items:
                    uid = str(it.get('id') or '')
                    if uid:
                        results[uid] = demo_analyze(uid, it.get('title', ''), it.get('body', ''), name)
                        results[uid]['engine'] = 'demo'
                self._json(200, {'results': results, 'engine': 'demo'})
                return
            if not cfg.get('apiKey'):
                self._json(200, {'results': {}, 'error': 'no_key'})
                return
            chunk = [{'id': str(it.get('id') or '')[:64],
                      'title': str(it.get('title') or '')[:200],
                      'body': str(it.get('body') or '')[:400]}
                     for it in items if str(it.get('id') or '')]
            if not chunk:
                self._json(200, {'results': {}, 'error': 'no_items'})
                return
            cache = load_cache()
            results = {}
            todo = []
            for it in chunk:
                if it['id'] in cache:
                    results[it['id']] = cache[it['id']]
                else:
                    todo.append(it)
            tokens = 0
            if todo:
                try:
                    outs, tokens = analyze_chunk(cfg, name, todo)
                except Exception as e:
                    self._json(502, {'results': results, 'error': 'llm_error', 'detail': str(e)[:200]})
                    return
                for uid, res in outs:
                    res['engine'] = cfg['provider']
                    results[uid] = res
                    cache[uid] = res
                # 未成功解析的条目写占位，避免反复计费
                for it in todo:
                    if it['id'] not in results:
                        results[it['id']] = {'id': it['id'], 'score': 0, 'label': '中性',
                                             'confidence': 0.1, 'reason': '解析失败', 'aspect': '其他',
                                             'engine': cfg['provider']}
                        cache[it['id']] = results[it['id']]
                save_cache(cache)
                cfg['usage'] = int(cfg.get('usage', 0)) + int(tokens)
                save_config(cfg)
            self._json(200, {'results': results, 'engine': cfg['provider'], 'usage': tokens})
            return
        self._json(404, {'error': 'not_found'})


class ThreadingServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def port_healthy(port):
    try:
        import http.client
        c = http.client.HTTPConnection('127.0.0.1', port, timeout=0.8)
        c.request('GET', '/__or_health')
        r = c.getresponse()
        ok = r.status == 200 and (b'opinion-radar' in r.read())
        c.close()
        return ok
    except Exception:
        return False


def main():
    if port_healthy(PORT_ARG):
        print('healthy server already running on', PORT_ARG, '-> exit', flush=True)
        return
    try:
        httpd = ThreadingServer(('127.0.0.1', PORT_ARG), Handler)
    except OSError:
        httpd = ThreadingServer(('127.0.0.1', 0), Handler)
    port = httpd.server_address[1]
    try:
        with open(PORT_FILE, 'w') as f:
            f.write('%d\n%d\n' % (port, os.getpid()))
    except OSError:
        pass
    print('serving on', port, 'root:', ROOT, flush=True)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        while True:
            time.sleep(30)
            if time.time() - LAST_ACTIVE > IDLE_SECONDS:
                break
    except KeyboardInterrupt:
        pass
    httpd.shutdown()
    try:
        with open(PORT_FILE) as f:
            pid = int(f.read().splitlines()[1])
        if pid == os.getpid():
            os.remove(PORT_FILE)
    except Exception:
        pass
    print('idle exit', flush=True)


if __name__ == '__main__':
    main()
