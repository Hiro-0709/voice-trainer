#!/bin/bash
# テスト → 版番号を更新 → GitHub に送って公開。使い方: ./publish.sh "変更の説明"
cd "$(dirname "$0")" || exit 1
test/run.sh || { echo "テストに失敗したので、公開をやめました"; exit 1; }
sed -i '' "s/^const VERSION = .*/const VERSION = '$(date +%Y%m%d-%H%M%S)';/" sw.js
git add -A && git commit -qm "${1:-更新}

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" && git push -q origin main && echo "公開しました（反映まで1〜2分）: https://hiro-0709.github.io/voice-trainer/"
