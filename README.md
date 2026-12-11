# Margin Notes — Personal English Learning Archive

미국 드라마에서 읽기·듣기·말하기·어휘·화용을 공부하는 개인용 한영 아카이브입니다. 시즌 1의 **Pilot (1화)**, **And the Very Christmas Thanksgiving (10화)**, **And the Reality Check (11화)**를 공부할 수 있습니다. 사이트를 읽거나 Codex로 자료를 추가하는 데 OpenAI API 결제가 필요하지 않습니다.

## 바로 사용하기

1. Python 3.11 이상에서 저장소 루트로 이동합니다.
2. 아래 명령으로 검증기와 사이트를 준비합니다.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests
.venv/bin/python -m archive build
.venv/bin/python -m http.server 3000 --bind 127.0.0.1 --directory dist
```

개인 컴퓨터에서는 브라우저 주소창에 `http://localhost:3000`을 입력합니다. 관리형 클라우드에서 프록시를 통해 보려면 바인딩을 `0.0.0.0`으로 지정합니다. 사이트는 배포 경로를 기준으로 JSON과 이미지 파일을 읽습니다. 수정 후 빌드 명령을 다시 실행하세요. 아래의 `python` 명령은 가상환경을 활성화한 상태를 기준으로 합니다.

**학습 방법.** 첫 화면의 ‘에피소드 학습하기’로 Pilot을 엽니다. 탭을 선택해 한·영 개요, 장면, 분야별 자료, 퀴즈, 출처를 볼 수 있습니다. ‘통합 항목 및 등장 기록’은 같은 의미의 다른 회차로 연결됩니다. TV Series와 Episodes에서 시즌을 고르거나 상단 검색 버튼 또는 / 키로 예문·한국어 해설·퀴즈까지 검색할 수 있습니다. 어휘는 우선순위가 높은 것부터 나옵니다.

단어를 즐겨찾기에 넣거나 복습 대상으로 지정하면 Review에서 해당 플래시카드만 볼 수 있습니다. 카드를 뒤집기 전에 뜻을 떠올려 보세요. 학습 완료, 즐겨찾기, 복습 목록, 화면 테마는 브라우저의 localStorage에 저장됩니다. 다른 브라우저에는 각각 별도의 기록이 생기며 사이트 데이터를 지우면 기록도 삭제됩니다. 합성 음성은 기기의 영어 음성에 의존합니다. 버튼은 미국식 음성을 요청하며 실제 배우 음원을 재생하지 않습니다.

## GitHub Pages 첫 배포

- 저장소의 기본 브랜치는 `main`입니다. **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택하세요. 비공개 저장소의 Pages 사용 가능 여부는 계정 요금제와 조직 정책에 따릅니다. 공개 범위는 GitHub에서 확인하세요.
- `main`에 변경이 올라가면 **Publish archive**가 테스트와 빌드를 거쳐 `dist/`만 배포합니다. Pages를 나중에 켰다면 **Actions → Publish archive → Run workflow**로 다시 실행하세요. 실제 주소는 성공한 실행의 **github-pages** 환경 또는 Settings → Pages에 표시됩니다.
- 생성 워크플로는 기본 브랜치에 에피소드 JSON을 커밋할 수 있어야 합니다. 브랜치 보호 규칙과 조직 Actions 정책에서 이 쓰기를 허용해야 합니다. 토큰으로 생긴 커밋이 다른 push 워크플로를 시작하지 않는 경우를 위해 생성 완료 후 동일한 배포 워크플로를 직접 호출합니다.

## 에피소드 번호로 자동 생성 (Mode A)

1. **Settings → Secrets and variables → Actions → Secrets**에 `OPENAI_API_KEY`를 등록합니다. OpenAI API 결제가 설정된 프로젝트 키를 사용합니다. 키는 생성 단계에만 주입합니다. 로컬 파일이나 브라우저에 입력할 필요가 없습니다.
2. **Actions → Generate episode → Run workflow**에서 기본 브랜치와 `on-demand`를 고르고 시즌과 에피소드를 입력합니다. 기본 작품은 `2-broke-girls`입니다.
3. 기존 회차는 건너뜁니다. 명시적으로 다시 조사할 때만 `regenerate`를 선택합니다. 검증된 파일이 커밋되고 배포되면 같은 주소에 새 회차가 나타납니다.

TVmaze에서 작품·회차·제목을 대조하고, OpenAI Responses의 웹 검색으로 허용된 출처에서 합법적으로 접근 가능한 요약·대사 근거·사전·문화 자료를 조사합니다. 두 번째 호출은 같은 연구 결과를 JSON Schema 기반 Structured Outputs로 변환합니다. 인용 출처는 실제 검색 응답의 URL과 맞아야 합니다. 자동 생성 사전 인용은 원문을 다시 읽어 일치 여부를 검사합니다. 사이트 접근 정책, 리디렉션, 응답 크기 제한으로 원문을 검증하지 못하면 인용을 승인하지 않습니다. 작품 대사 인용이나 배우 발음 판정은 수동 검토한 JSON 가져오기로 처리합니다. 검색 성공은 모든 의미 해설의 정확성을 보증하지 않으므로 페이지별 출처를 확인할 수 있게 했습니다.

**비용과 실패.** 고정 모델은 `gpt-4.1-mini`이며 한 편당 유료 POST 최대 2회, 웹 도구 최대 4회, 각 호출의 출력 상한은 5,500 / 30,000토큰입니다. 유료 요청은 자동 재시도하지 않습니다. 무료 메타데이터 조회만 일시 오류 시 최초 시도 포함 최대 3회 시도합니다. 실행 예산 기본값은 US$1.00입니다. 호출 전에 모델 전체 입력 한도, 최대 출력, 검색 호출 및 검색 콘텐츠를 기준으로 보수적인 예약액을 계산합니다. 잔액이 부족하면 유료 호출 전에 정지합니다. 단가 가정은 입력/출력 100만 토큰당 US$0.40/1.60, 검색 1회 US$0.01 및 검색당 8,000 입력 토큰입니다. 공급자의 단가가 바뀌면 `archive/research.py`를 먼저 갱신하세요. 이 제한은 해당 가정에 따른 프로그램 상한이며 공급자 청구서와 차이가 날 수 있습니다.

수신한 사용량은 `logs/usage.jsonl`, 오류는 `logs/errors.log`에 남깁니다. Actions의 `generation-log` 아티팩트는 7일간 보관합니다. 응답을 받기 전에 연결이 끊기면 실제 사용량은 공급자 측 기록에서 확인하세요. 비밀값이나 원시 모델 응답은 로그 대상에서 제외합니다. 검증 실패 시 기존 파일은 유지되며 GitHub 커밋과 배포를 진행하지 않습니다. 로컬 생성은 파일 잠금과 검증 후 원자적 교체를 사용합니다. Actions는 생성 작업을 직렬화하고, 원격에 다른 변경이 먼저 올라간 경우 강제 푸시하지 않습니다.

## API 결제 없이 Codex로 추가하기

Codex에 “2 Broke Girls 시즌 1 에피소드 2를 조사해 아카이브에 추가해 줘”처럼 요청할 수 있습니다. Codex는 `AGENTS.md`, `prompts/episode.md`, `schema/episode.json`을 읽고 접근 가능한 근거를 확인한 뒤 임시 파일에 JSON을 작성합니다. 아래 명령이 자동 생성과 같은 검증 및 색인 경로를 사용합니다.

```bash
python -m archive generate --season 1 --episode 2 --file /tmp/reviewed-episode.json
python -m archive validate
python -m archive build
```

회차를 교체하려면 `--force`를 추가합니다. 새 파일의 작품·시즌·회차와 인수가 일치해야 합니다. 검토한 JSON 변경을 `main`에 반영하면 Pages가 갱신됩니다. 시험용 데이터는 임시 디렉터리나 테스트 픽스처에만 두세요.

## 추후 자동화 활성화

| 방식 | 활성화 및 동작 |
| --- | --- |
| A · On-demand | 기본 활성화. 워크플로 화면에서 원하는 에피소드 한 편을 지정합니다. |
| B · Scheduled | Actions **Variables**에서 `ENABLE_NEXT=1`을 설정합니다. 기본 브랜치의 예약 작업이 매주 월요일 오전 6시 15분(한국 시간, 일요일 21:15 UTC)에 첫 미생성 회차를 찾습니다. GitHub의 스케줄은 지연될 수 있습니다. 일정을 바꾸려면 generate.yml의 cron을 수정합니다. |
| C · Batch | `ENABLE_BATCH=1`을 설정하고 Generate episode의 `batch`를 선택합니다. episode가 시작 회차이고 last_episode가 마지막입니다. 0이면 시즌 끝입니다. 실행 전체 예산을 공유하며 검증·예산 오류가 나면 해당 실행의 변경을 원격에 게시하지 않습니다. |

## 데이터 구조와 확장

| 경로 | 역할 |
| --- | --- |
| `data/series.json` | 작품 ID, 제목, 매체, 언어, 시즌별 회차 수. 영화 단편은 한 시즌·한 회차로 등록할 수 있으며 자동 검색 공급자는 매체에 맞게 추가해야 합니다. |
| `data/episodes/*.json` | 회차별 정본. 입력 예시는 검증된 Pilot 파일을 참조하세요. |
| `schema/episode.json` | JSON Schema Draft 2020-12. overview, sources, limitations, items, quiz 구조입니다. |
| `archive/library.py` | 구조·인용·참조·예산(인용 길이)·퀴즈 검증과 통합 색인 구성 |
| `archive/research.py`, `archive/evidence.py` | 회차 검색, 유료 요청, 비용 예약, 출처 및 인용 확인 |
| `archive/__main__.py` | 회차 생성·가져오기·일정·범위 처리·정적 빌드 |
| `site/` | 반응형 웹 UI와 자체 제작 다이너 삽화. API 키나 원시 검색 결과가 필요 없습니다. |
| `dist/library.json` | 검증된 회차와 의미별 통합 색인. 빌드에서 재생성됩니다. |
| `prompts/`, `AGENTS.md` | 수동·자동 공통 집필 및 근거 기준 |
| `.github/workflows/`, `tests/` | 생성·배포 워크플로와 회귀 테스트 |

항목의 `kind + lemma + pos + sense`를 정규화한 키로 묶습니다. 같은 철자의 명사·동사나 다른 의미는 따로 보관하며 기존 의미에는 회차·맥락·근거를 추가합니다. 본문은 회차 JSON을 근거로 보존합니다. 단어의 의미 ID는 가능한 한 사전 식별자를 재사용하고 자유 형식 ID는 기존 색인을 먼저 대조합니다. 지식 범주는 vocabulary, idiom, phrasal-verb, prefix, suffix, root, pronunciation, culture 등을 포함합니다. priority가 작을수록 먼저 표시됩니다.

출처 ID는 회차 내부에서만 유효합니다. `attestation`은 실제 장면 근거(episode), 줄거리에서 확인한 서술(synopsis), 제목(title), 주제 연습(theme)을 구분합니다. 예문은 자체 작성(original), 사전(dictionary), 검토된 짧은 작품 인용(episode)을 구분합니다. episode 인용과 실제 배우 발음에는 구체적인 근거가 필요합니다. 출처 접근 실패는 unavailable, 미확인 개요는 unverified로 기록합니다.

## 1화·10화·11화의 근거

세 회차의 Reily 연구용 영어 자막 사본을 처음부터 끝까지 대조했습니다. 각 회차의 Sources에 고정된 판본을 연결했습니다. 심화 항목에서 자막 시각, 장면 속 뜻과 자체 예문을 확인할 수 있습니다. 방송사의 공식 자막과 배우의 실제 발음은 미확인입니다. 기존 TheTVDB 회차 자료와 沪江英语 듣기 교재에서 확인한 근거도 별도로 표시합니다.

| 시즌 1 | 영어 자막 큐 | 서로 다른 자막 표기 | 활용형을 묶은 색인 항목 |
| --- | ---: | ---: | ---: |
| 1화 Pilot | 435 | 753 | 658 |
| 10화 And the Very Christmas Thanksgiving | 509 | 875 | 770 |
| 11화 And the Reality Check | 478 | 912 | 800 |

Vocabulary에서 먼저 장면 이해에 필요한 심화 단어와 표현을 공부하고, 바로 아래 같은 검색창에서 자막에 나오는 표기나 한국어 뜻을 찾을 수 있습니다. **자막 전체 어휘**를 누르면 해당 화의 색인만 봅니다. 표제어를 펼쳐 어형별 등장 횟수와 IPA를 확인하고 관련 해설을 그 자리에서 열 수 있습니다. 대소문자 차이와 반복은 하나로 세며 축약형, 고유명사, 구어 표기, 하이픈 합성어를 포함합니다. 숫자와 시각 기호는 제외합니다. 표기 수에는 기초어와 활용형도 들어갑니다.

WordNet 3.0의 뜻, English Wiktionary의 표제어, CMUdict 및 ipa-dict의 미국식 발음을 참고했습니다. 전체 색인의 한국어 풀이는 편집한 학습용 풀이이며 출처별 재생은 브라우저 합성입니다. Cambridge·Merriam-Webster 원본 접근이 제한된 자료는 해당 사전에서 확인했다고 표시하지 않습니다. 기존 삽화에 더해 계층을 드러내는 지명, 성탄절 의상의 중의성, 승마 대회 경력과 현재 유지비를 비교하는 해석 표를 제공합니다. [영영사전 보존본](https://github.com/Vuizur/Wiktionary-Dictionaries/tree/be0cfb8d614470bc8b9d9006ddff8b921cd5c2e3) · [IPA 데이터와 라이선스](https://github.com/open-dict-data/ipa-dict/tree/972cd67dd5f96bc5660e28070cde26e3928abcd7)

### 다음 회차의 전체 어휘 점검

편집자는 이용 가능한 영어 VTT/SRT를 표준 입력으로 읽어 대사 순서나 원문 없이 알파벳순 표기와 횟수만 얻을 수 있습니다. `caption_index.counts`에 집계를 넣고, 새 표기와 자체 한국어 풀이는 공유 `data/caption-words.json`에 보탭니다. 같은 표제어를 다른 회차에서 재사용할 때 뜻이 달라지면 `caption_index.glosses`에 그 회차의 풀이를 둡니다. 심화 항목의 `caption.source`와 `caption.start`는 회차의 출처와 큐 시작 시각을 가리킵니다.

```bash
python -m archive inventory-captions < /private/episode.en.vtt
python -m archive audit-captions --season 1 --episode 11 --source reily-en < /private/episode.en.vtt
```

두 번째 명령은 전체 표기별 횟수와 시각을 기입한 심화 항목의 실제 표면형을 검증합니다. `--candidates`는 심화 항목에서 개별적으로 다루지 않은 표기를 저빈도순으로 출력합니다. 구동사·말장난·잘 알려진 단어의 별도 의미는 장면별로 다시 검토합니다. 전체 자막을 확보하지 못한 회차에는 확인한 발췌 범위를 표시합니다.

## 브라우저 회귀 테스트

사이트를 로컬에서 실행한 뒤 별도의 개발용 Python 환경에 Playwright를 설치하고 Chromium으로 점검할 수 있습니다. 첫 명령은 테스트용 의존성만 설치합니다.

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

기존 Chromium을 쓰려면 CHROMIUM_BIN에 실행 파일 경로를, 다른 서버를 검사하려면 ARCHIVE_TEST_URL에 기본 URL을 지정합니다. 이 테스트는 Pilot이 포함된 아카이브에서 데스크톱·모바일 탐색, 양방향 링크, 학습 완료, 퀴즈, 검색, 플래시카드, 테마와 저장 상태를 확인합니다.

## 심화판 학습 자료

Pilot의 개요에서 다이너 삽화를 읽고 Background Knowledge로 이동하세요. 그림 아래 질문을 선택하면 해설이 열립니다. 에피소드 및 통합 학습 목록에서는 항목과 핵심 뜻을 먼저 볼 수 있습니다. 어휘와 발음 연습에는 IPA가 함께 표시됩니다. 퀴즈는 풀 문제를 골라 펼친 뒤 답을 고릅니다. 행을 눌러 그 자리에서 예문과 출처를 펼치세요. 검색창은 근거에 기록한 활용형(예: wore)도 찾으며, 등장 근거를 ‘회차 본문·발췌문’으로 좁힐 수 있습니다. 회차 요약에서 확인한 말, 작품 소개에 쓰인 말, 주제 확장 연습의 근거는 각 항목에 표시합니다.

새 회차를 생성하거나 가져올 때는 서로 다른 어휘 40개, 출처와 복수 해설을 갖춘 배경 항목 4개, 확인된 장면 3개, 배경 시각 자료 2개, 서로 다른 퀴즈 10개를 편집 최소선으로 검사합니다. 자료가 부족하면 새 파일의 게시를 중단합니다. 기존 자료는 계속 읽을 수 있습니다. 시각 자료는 항목의 선택적 figure 필드로 정의하며, 표·비교·순서도에는 이미지 파일이 필요하지 않습니다. 자체 삽화를 쓰는 경우 site/ 아래에 실제 자산이 있어야 합니다.

배포 전에는 GitHub Actions가 `python -m archive validate --editorial`로 모든 회차의 편집 최소선을 다시 검사합니다. 같은 명령으로 로컬에서도 확인할 수 있습니다.

분야별로 해설이 있는 표현 5개, 화용 3개, 유머 2개, 형태론 3개, 듣기 5개, 문법 3개, 말하기 3개도 확인합니다.

### 드문 어휘와 낯선 뜻의 누락 검사

에피소드와 통합 목록의 필터에서 **난어·놓치기 쉬운 뜻**을 선택하면 조사 때 별도로 표시한 단어와 표현을 모아 볼 수 있습니다. 예를 들어 11화의 명사 stoop(현관 계단)은 발췌문에서 확인했고, 같은 철자의 동사(상체를 굽히다)는 주제 비교용입니다.

자동 생성은 첫 검색 단계에서 출처별 표제어와 근거 범위를 기록하고, 두 번째 단계에서 학습 내용을 작성합니다. 작성 결과가 조사 목록을 덮어쓸 수 없습니다. Codex 직접 작성 시에는 정본의 `lexical_review` 배열에 `source`, `scope`, `lemmas`를 넣습니다. 검증기는 각각 같은 출처와 범위를 가진 학습 항목을 찾습니다. 단어가 노트에서만 언급되거나 다른 회차에서만 다뤄졌으면 해당 회차의 점검을 통과하지 못합니다. 개수 상한은 없고, 자주 쓸 표현은 먼저, 듣고 알아볼 가치가 있는 전문어·지역어도 함께 싣습니다. 확인 범위는 각 화의 개요에서 확인할 수 있습니다.
