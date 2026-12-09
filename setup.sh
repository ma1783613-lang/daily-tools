#!/usr/bin/env bash
# =============================================================================
# 데일리툴즈 배포 설정 스크립트
#   사용법)  ./setup.sh <GitHub 사용자명> [저장소 이름]
#   예시)    ./setup.sh parkingi3 daily-tools
#
# 하는 일
#   1) 모든 파일의 YOUR-ID 를 실제 GitHub 사용자명으로 바꿉니다.
#   2) 저장소 이름이 daily-tools 가 아니면 canonical·sitemap·404 경로를 바꿉니다.
#   실행 후 GitHub Pages 에 올리면 됩니다. (원본을 되돌리려면 git 으로 확인하세요.)
# =============================================================================
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "사용법: ./setup.sh <GitHub 사용자명> [저장소 이름]"
  echo "예시:   ./setup.sh parkingi3 daily-tools"
  exit 1
fi

USER_ID="$1"
REPO="${2:-daily-tools}"

if ! printf '%s' "$USER_ID" | grep -Eq '^[A-Za-z0-9-]+$'; then
  echo "오류: GitHub 사용자명은 영문·숫자·하이픈만 사용할 수 있습니다."
  exit 1
fi
if ! printf '%s' "$REPO" | grep -Eq '^[A-Za-z0-9._-]+$'; then
  echo "오류: 저장소 이름에 사용할 수 없는 문자가 있습니다."
  exit 1
fi

# 텍스트 파일만 대상으로 치환 (이미지 제외)
FILES=$(find . -type f \( -name '*.html' -o -name '*.xml' -o -name '*.txt' -o -name '*.md' -o -name '*.js' -o -name '*.webmanifest' \) ! -path './node_modules/*')

echo "→ YOUR-ID 를 '$USER_ID' 로 바꿉니다."
for f in $FILES; do
  sed -i "s/YOUR-ID/$USER_ID/g" "$f"
done

if [ "$REPO" != "daily-tools" ]; then
  echo "→ 저장소 이름을 '$REPO' 로 바꿉니다."
  for f in $FILES; do
    sed -i "s#https://$USER_ID.github.io/daily-tools#https://$USER_ID.github.io/$REPO#g" "$f"
    sed -i "s#<base href=\"/daily-tools/\">#<base href=\"/$REPO/\">#g" "$f"
  done
fi

echo
echo "완료. 남은 YOUR-ID 개수: $(grep -rl 'YOUR-ID' $FILES 2>/dev/null | wc -l | tr -d ' ')"
echo "다음 단계: 이 폴더의 내용을 GitHub 저장소 루트에 올리고 Settings → Pages 에서 배포하세요."
