#!/usr/bin/env bash
# LOOPZLX 回归脚本：起本地静态服务，按编号顺序跑各模块自检，任何一项失败则整体退出码非 0。
# 依赖：python3 + playwright（pip install playwright && playwright install chromium）
# 用法：bash tests/run.sh                 默认端口 8770
#      PORT=8771 bash tests/run.sh       换端口
#      CHROMIUM=/path/to/chrome bash tests/run.sh   指定浏览器可执行文件（默认用 playwright 自带的）
#      OUT_DIR=./out bash tests/run.sh   截图输出目录（默认系统临时目录）
#      TEST_JOBS=3 bash tests/run.sh     并发跑 3 个浏览器用例（默认 1；CI 里自动用 3）
set -u
export PORT="${PORT:-8770}"
export OUT_DIR="${OUT_DIR:-${TMPDIR:-/tmp}}"
mkdir -p "$OUT_DIR"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

SERVER_PID=""
if ! curl -s -o /dev/null "http://localhost:${PORT}/load.html"; then
  echo "[run] starting static server on ${PORT}"
  (cd "$ROOT" && python3 -m http.server "$PORT" >"$OUT_DIR/lzx-server.log" 2>&1) &
  SERVER_PID=$!
  trap '[ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null' EXIT
  for _ in $(seq 1 20); do curl -s -o /dev/null "http://localhost:${PORT}/load.html" && break; sleep 0.25; done
fi

# 探测外网：音频直链 / GitHub API 相关检查离线时自动跳过
if [ -z "${LZX_NET:-}" ]; then
  export LZX_NET=1   # 具体是否离线由测试在浏览器里探测（75-judge-view 会自动跳过依赖外网的检查）
fi

# 先做静态检查：所有 JS 语法
fail=0
if command -v node >/dev/null 2>&1; then
  echo "── node --check js/**"
  while IFS= read -r f; do node --check "$f" || { echo "SYNTAX ERROR: $f"; fail=1; }; done < <(find "$ROOT/js" "$ROOT/sw.js" -name '*.js')
fi
if command -v node >/dev/null 2>&1; then
  echo "── osu accuracy mode regression"
  node "$ROOT/tests/osu-accuracy-modes.js" || { echo "   ✗ osu accuracy mode test failed"; fail=1; }
  echo "── osu rank rules regression"
  node "$ROOT/tests/osu-rank-rules.js" || { echo "   ✗ osu rank rules test failed"; fail=1; }
  echo "── osu mania hold-tail regression"
  node "$ROOT/tests/osu-mania-hold-tail.js" || { echo "   ✗ osu mania hold-tail test failed"; fail=1; }
  echo "── osu mania chord regression"
  node "$ROOT/tests/osu-mania-chords.js" || { echo "   ✗ osu mania chord test failed"; fail=1; }
  echo "── osu taiko big-note regression"
  node "$ROOT/tests/osu-taiko-big-notes.js" || { echo "   ✗ osu taiko big-note test failed"; fail=1; }
  echo "── osu catch hyperdash regression"
  node "$ROOT/tests/osu-catch-hyperdash.js" || { echo "   ✗ osu catch hyperdash test failed"; fail=1; }
  echo "── osu catch stream / banana rain regression"
  node "$ROOT/tests/osu-catch-streams.js" || { echo "   ✗ osu catch stream test failed"; fail=1; }
  echo "── osu catch framerate cadence regression"
  node "$ROOT/tests/osu-catch-framerate.js" || { echo "   ✗ osu catch framerate test failed"; fail=1; }
  echo "── osu catch judgement boundary regression"
  node "$ROOT/tests/osu-catch-boundaries.js" || { echo "   ✗ osu catch boundary test failed"; fail=1; }
  echo "── osu clock fallback regression"
  node "$ROOT/tests/osu-clock-fallback.js" || { echo "   ✗ osu clock fallback test failed"; fail=1; }
  echo "── osu std fidelity (CS/AR/HR/stacking/combo)"
  node "$ROOT/tests/osu-std-fidelity.js" || { echo "   ✗ osu std fidelity test failed"; fail=1; }
  echo "── osu replay clock regression"
  node "$ROOT/tests/osu-replay-clock.js" || { echo "   ✗ osu replay clock test failed"; fail=1; }
fi

# 用例之间互相独立（各自开浏览器、共用本地静态服务），可以并发跑；
# CI 上单核串行要 8 分钟以上，开 3 并发能压到 2 分钟左右。
TEST_JOBS="${TEST_JOBS:-${LZX_TEST_JOBS:-0}}"
if [ "$TEST_JOBS" = "0" ]; then
  if [ -n "${CI:-}" ]; then TEST_JOBS=4; else TEST_JOBS=1; fi
fi

run_one() {
  local f="$1" name out code
  name="$(basename "$f")"
  out="$(python3 "$f" 2>&1)"; code=$?
  printf '%s\n' "$out" > "$LOGDIR/$name.log"
  printf '%s' "$code" > "$LOGDIR/$name.code"
}
export -f run_one

if [ "$TEST_JOBS" -gt 1 ] 2>/dev/null; then
  LOGDIR="$OUT_DIR/lzx-test-logs"
  rm -rf "$LOGDIR"; mkdir -p "$LOGDIR"
  export LOGDIR
  echo "[run] 并发 ${TEST_JOBS} 个浏览器用例"
  # 长的先派（LPT）：耗时见 tests/durations.json，避免最后只剩一个 100 秒的用例在跑
  python3 - "$ROOT" <<'PYORDER' > "$LOGDIR/order.txt"
import json, os, sys
root = sys.argv[1]
tpath = os.path.join(root, "tests", "durations.json")
try:
    w = json.load(open(tpath, encoding="utf-8"))
except Exception:
    w = {}
files = [f for f in os.listdir(os.path.join(root, "tests")) if f.endswith(".py")]
files.sort(key=lambda f: (-float(w.get(f, 15)), f))
for f in files:
    print(os.path.join(root, "tests", f))
PYORDER
  xargs -r -P "$TEST_JOBS" -I{} bash -c 'run_one "$@"' _ {} < "$LOGDIR/order.txt"
  for f in "$ROOT"/tests/*.py; do
    name="$(basename "$f")"
    echo "── $name"
    [ -f "$LOGDIR/$name.log" ] && tail -n 14 "$LOGDIR/$name.log"
    code="$(cat "$LOGDIR/$name.code" 2>/dev/null || echo 1)"
    if [ "$code" != "0" ] || grep -qE '^FAIL|Traceback' "$LOGDIR/$name.log"; then
      fail=1; echo "   ✗ $name failed"
    fi
  done
else
  for f in "$ROOT"/tests/*.py; do
    echo "── $(basename "$f")"
    out="$(python3 "$f" 2>&1)"; code=$?
    echo "$out" | tail -n 14
    if [ "$code" != "0" ] || echo "$out" | grep -qE '^FAIL|Traceback'; then fail=1; echo "   ✗ $(basename "$f") failed"; fi
  done
fi

echo
if [ "$fail" = "0" ]; then echo "[run] all passed."; else echo "[run] some checks FAILED."; fi
exit "$fail"

