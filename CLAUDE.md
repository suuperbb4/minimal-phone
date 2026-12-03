# 미니멀 — 작업 메모 (Claude용)

이 파일은 새 Claude 세션이 이 프로젝트를 이어서 작업할 때 읽는 메모예요. 사용자는 한국어를 쓰는 수험생이고 개발자가 아니에요. 답은 쉬운 한국어(해요체)로, 할 일은 단계별로 알려 주세요.

## 무엇을 만드나

아이폰을 필요할 때만 "미니멀폰"으로 바꾸는 웹앱(PWA)이에요. 디지털 디톡스가 목적이에요.

- 웹앱만으로는 다른 앱을 막을 수 없어요(iOS 제한). 그래서 iOS 집중 모드 `미니멀`, 단축어 2개(`미니멀 켜기`, `미니멀 끄기`), 자동화 3개, iCloud 단축어 폴더의 상태 파일 `minimal.txt`(켜짐/꺼짐/해제)를 함께 써요. 자세한 내용은 앱 안 설정 가이드(`public/app.js`의 `guideSteps()`)에 있어요.
- 막는 것: SNS, 유튜브, 웹서핑·커뮤니티·웹툰. 남기는 것: 전화, 문자, 카카오톡, 열품타, 음악, 공부 타이머.
- 강도는 중간이에요. 막힌 앱을 열면 홈으로 튕겨내고, 화면은 흑백이 돼요. 끌 때는 웹앱의 60초 관문을 거쳐요.
- 디자인은 '페이퍼'(연회색 종이 배경 #e8e6e0, 검정 글자)예요.
- 데이터는 각 폰의 localStorage(`minimal.v1`)에만 저장돼요. 서버도 로그인도 없어요.

## 파일

- `public/`: 앱 전체(index.html, style.css, app.js, sw.js, manifest, icons). 빌드 과정이 없어요.
- `tools/make_icons.py`: 아이콘을 만들어요.
- `tools/build_worker.py`, `tools/deploy_cloudflare.sh`: 배포 스크립트예요.
- 앱 파일을 고치면 `public/sw.js`의 `CACHE` 버전을 꼭 올려야 해요. 안 올리면 아이폰에 새 버전이 안 받아져요.

## 배포

- 주소: https://minimal-phone.pages.dev/ (Cloudflare Pages 프로젝트 `minimal-phone`)
- 배포 명령: `bash tools/deploy_cloudflare.sh`. `public/`을 `_worker.js` 하나로 묶어서 Pages API로 올려요. GitHub에 푸시해도 자동으로 배포되지는 않아요.
- 묶어서 올리는 이유: Claude 클라우드 환경의 프록시가 wrangler의 업로드용 임시 키(JWT)를 덮어써서 `wrangler pages deploy`가 실패하기 때문이에요(Authorization failed 8000013).
- 필요한 키: Cloudflare API 토큰 1개(권한은 Account → Cloudflare Pages → Edit 하나). Claude 클라우드 환경에서는 `api.cloudflare.com`의 네트워크 시크릿으로 저장하고, 스크립트는 `CLOUDFLARE_API_TOKEN=proxy-injected`로 돌려요. 키 값을 채팅에 붙여넣게 하지 마세요.
- 예전 주소 https://suuperbb4.github.io/minimal-phone/ (`gh-pages` 브랜치)는 "주소가 바뀌었어요" 안내 화면과, 예전 서비스 워커를 정리하는 `sw.js`만 남겨 뒀어요.

## 앞으로 할 일

- 사용자가 실제 아이폰에 설치하고 설정 가이드를 해 보는 중이에요. 아직 실제 아이폰에서 확인하지 못했어요. 메뉴 이름이 다르거나 막히면 스크린샷을 받아서 가이드 문구를 고쳐요.
- 상용화 가능성: 유료 기능은 아직 정하지 않았어요. 사용자가 써 보면서 정하기로 했어요. 방식은 ②로 정했어요. 기본 기능은 로그인 없이 무료로 두고, 유료 기능을 살 때만 이메일 링크로 로그인해요. 서버는 Cloudflare Workers와 D1을 쓰고, 결제는 토스페이먼츠 같은 결제 대행사를 써요. 구매 확인은 하루 한 번 하고 결과를 폰에 기억해 둬요. 웹 결제라 애플 수수료는 없어요. 실제로 팔려면 사업자등록, 통신판매업 신고, 결제 대행사 계약, 개인정보처리방침·환불 정책이 필요해요.
- 단축어 파일 제공: 사용자에게 Mac이 있어요. 나중에 단축어 2개(`미니멀 켜기`, `미니멀 끄기`)와 앱 열기 단축어를 .shortcut 파일로 만들고, Mac에서 `shortcuts sign`으로 서명해서 '추가'만 누르면 되게 하기로 했어요. 자동화 3개는 공유가 안 돼서 계속 손으로 만들어야 해요.
