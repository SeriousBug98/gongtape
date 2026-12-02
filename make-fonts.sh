#!/bin/sh
# 페이지에 쓰인 글자만 남겨 글꼴 파일을 줄인다 (2.8MB → 수십 KB).
# 페이지 글을 고친 뒤 다시 돌린다. 안 돌리면 새 글자만 맥 기본 글꼴로 보인다.
# 사용: ./make-fonts.sh <IBMPlexSansKR-*.ttf가 있는 폴더> [pyftsubset 경로]
# pyftsubset은 fonttools·brotli 패키지에 들어 있다.
set -e
cd "$(dirname "$0")"
src="$1"
subset="${2:-pyftsubset}"
text=$(cat index.html privacy.md _layouts/*.html assets/landing.js)
for pair in Regular:400 SemiBold:600; do
  "$subset" "$src/IBMPlexSansKR-${pair%%:*}.ttf" \
    --text="$text" \
    --unicodes="U+0020-007E,U+00A0-00FF,U+2010-2027,U+2190-2193" \
    --layout-features='*' --flavor=woff2 \
    --output-file="assets/fonts/plex-kr-${pair##*:}.woff2"
done
ls -l assets/fonts/*.woff2
