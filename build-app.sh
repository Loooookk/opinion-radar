#!/bin/bash
# ============================================================
# 舆情雷达 → macOS .app 打包脚本
# 用法: bash build-app.sh
# 产物: 舆情雷达.app（自包含：页面文件 + 启动器 + 图标，可拷贝到任何位置）
# ============================================================
set -e
cd "$(dirname "$0")"

APP_NAME="舆情雷达"
BUILD="$PWD/.app-build"
APP="$PWD/$APP_NAME.app"

if [ ! -f opinion-radar/index.html ]; then
  echo "❌ 未找到 opinion-radar/index.html"
  exit 1
fi

rm -rf "$BUILD" "$APP"
mkdir -p "$BUILD/Contents/MacOS" "$BUILD/Contents/Resources"

# ---------- 1. Info.plist ----------
cat > "$BUILD/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleName</key>
	<string>舆情雷达</string>
	<key>CFBundleDisplayName</key>
	<string>舆情雷达</string>
	<key>CFBundleIdentifier</key>
	<string>local.opinion-radar</string>
	<key>CFBundleVersion</key>
	<string>1.2</string>
	<key>CFBundleShortVersionString</key>
	<string>1.2</string>
	<key>CFBundleExecutable</key>
	<string>launcher</string>
	<key>CFBundleIconFile</key>
	<string>AppIcon</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.13</string>
	<key>NSHighResolutionCapable</key>
	<true/>
	<key>LSApplicationCategoryType</key>
	<string>public.app-category.finance</string>
</dict>
</plist>
PLIST

# ---------- 2. 启动器 ----------
cat > "$BUILD/Contents/MacOS/launcher" <<'SH'
#!/bin/bash
# 舆情雷达 App 启动器
# 兼容 macOS App Translocation：页面文件同步到用户目录固定位置后再启动服务，
# 避免“转移挂载点被系统删除 → 服务器目录消失 → 404”的问题。
SRC="$(cd "$(dirname "$0")/../Resources/opinion-radar" 2>/dev/null && pwd)"
[ -z "$HOME" ] && HOME=~
BASE="$HOME/Library/Application Support/OpinionRadar"
APP_DIR="$BASE/app"
PORT_FILE="$APP_DIR/.port"
LOG="$BASE/server.log"

# 1) 同步页面文件（源文件缺失时沿用已同步的副本）
if [ -f "$SRC/index.html" ]; then
  if [ ! -f "$APP_DIR/index.html" ] || ! cmp -s "$SRC/index.html" "$APP_DIR/index.html" || \
     ! cmp -s "$SRC/app.js" "$APP_DIR/app.js" || ! cmp -s "$SRC/style.css" "$APP_DIR/style.css" || \
     ! cmp -s "$SRC/server.py" "$APP_DIR/server.py"; then
    mkdir -p "$APP_DIR"
    cp "$SRC/index.html" "$SRC/style.css" "$SRC/app.js" "$SRC/server.py" "$APP_DIR/" 2>/dev/null
  fi
fi
if [ ! -f "$APP_DIR/index.html" ]; then
  osascript -e 'display alert "舆情雷达" message "应用文件缺失，请重新拷贝 App。" as critical' 2>/dev/null
  exit 1
fi

health() { [ -n "$1" ] && curl -s -m 1 "http://127.0.0.1:$1/__or_health" 2>/dev/null | grep -q '^ok$'; }

# 2) 找健康服务：.port 记录的端口优先，其次默认端口 8787
PORT_NOW=""
for P in "$(head -1 "$PORT_FILE" 2>/dev/null)" 8787; do
  if health "$P"; then PORT_NOW="$P"; break; fi
done

# 3) 没有健康服务 → 清理残留实例并启动新的
if [ -z "$PORT_NOW" ]; then
  pkill -f 'OpinionRadar/app/server[.]py|opinion-radar/server[.]py' 2>/dev/null
  sleep 0.3
  PY=""
  command -v python3 >/dev/null 2>&1 && PY=python3
  [ -z "$PY" ] && command -v python >/dev/null 2>&1 && PY=python
  if [ -n "$PY" ]; then
    nohup "$PY" "$APP_DIR/server.py" 8787 >>"$LOG" 2>&1 &
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      sleep 0.3
      P="$(head -1 "$PORT_FILE" 2>/dev/null)"
      if health "$P"; then PORT_NOW="$P"; break; fi
    done
  fi
fi

if [ -n "$PORT_NOW" ]; then
  open "http://127.0.0.1:$PORT_NOW/"
else
  # 无 Python 兜底：直接打开页面文件（数据源均支持 file:// 直连）
  open "$APP_DIR/index.html"
fi
exit 0
SH
chmod +x "$BUILD/Contents/MacOS/launcher"

# ---------- 3. 页面与服务器文件 ----------
mkdir -p "$BUILD/Contents/Resources/opinion-radar"
cp opinion-radar/index.html opinion-radar/style.css opinion-radar/app.js opinion-radar/server.py \
  "$BUILD/Contents/Resources/opinion-radar/"

# ---------- 4. 图标 ----------
python3 opinion-radar/packaging/gen_icon.py "$BUILD/Contents/Resources/icon_1024.png"
ICONSET="$BUILD/icon.iconset"
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$BUILD/Contents/Resources/icon_1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d "$BUILD/Contents/Resources/icon_1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$BUILD/Contents/Resources/AppIcon.icns"
rm -rf "$ICONSET" "$BUILD/Contents/Resources/icon_1024.png"

# ---------- 5. 组装 + 临时签名 ----------
mv "$BUILD" "$APP"
codesign --force --deep -s - "$APP" >/dev/null 2>&1 || echo "⚠️ 临时签名失败（不影响本地双击运行）"

echo "✅ 已生成 $APP"
echo "   双击即可运行；如需放到桌面：cp -R \"$APP\" ~/Desktop/"
