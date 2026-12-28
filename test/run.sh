#!/bin/bash
# 計算部分のテストと、オフライン用の一覧に漏れがないかの確認（Mac に入っている jsc を使う）
cd "$(dirname "$0")/.." || exit 1
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
bad=0
for f in js/*.js sw.js; do "$J" -e "try{new Function(readFile('$f'))}catch(e){print('$f: '+e);quit(1)}" || bad=1; done
for f in test/*.test.js; do "$J" "$f" || bad=1; done
for f in js/*.js style.css icons/*.png; do grep -q "'$f'" sw.js || { echo "sw.js の一覧に $f がない"; bad=1; }; done
exit $bad
