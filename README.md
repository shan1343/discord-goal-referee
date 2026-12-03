# Discord Goal Referee

팀 Discord 대화를 지켜보다가 누가 어떤 일을 맡겠다고 했는지 찾아 할 일로 정리해 주는 도구입니다.

SNU × OpenAI AI Summer Camp(2026.08) 하루 해커톤에서 팀원들이 따로 만든 봇·저장·웹을 하나로 묶었습니다.

**[웹 데모 열기](https://shan1343.github.io/discord-goal-referee/)** · 예시 대화로 브라우저 안에서만 돌아가는 데모입니다.

## 사용 흐름

1. 봇을 팀 서버에 초대
2. 평소처럼 대화
3. 정리된 할 일에서 원래 발언을 보고 담당을 확정

## 기능

- 날짜·시간·이름이 붙은 대화나 Discord에서 복사한 대화를 붙여 넣으면, "내가 맡을게" 같은 자기 담당 발언을 찾아 할 일 카드로 만듭니다.
- 카드마다 근거가 된 원래 발언과 그 앞뒤 대화를 펼쳐 볼 수 있습니다.
- 담당은 사람이 원래 발언을 보고 확정하거나 거절합니다. 확정한 작업은 마감일과 진행 상태를 바꿀 수 있습니다.
- 대화를 다시 추출할 때 이미 확정한 담당을 유지할지 처음부터 다시 할지 고릅니다.

## 예시

![예시 대화를 불러와 할 일을 추출하고, 원래 발언을 확인한 뒤 담당을 확정하는 화면](docs/images/demo.gif)

예시 대화를 불러와 할 일 4개를 추출하고, 첫 카드의 원래 발언을 펼쳐 본 뒤 담당을 확정하는 과정입니다.

웹 데모는 `sites/` 폴더의 정적 페이지입니다. 입력한 대화와 확정 결과는 브라우저 localStorage에만 저장되고 서버나 Discord로 보내지 않습니다. 데모의 추출은 명시적인 한국어 자기 담당 발언을 찾는 로컬 규칙이며 AI 분석은 아닙니다. 새 대화를 추출하면 이전 결과를 대체하고, 예시 다시 시작을 누르면 처음 예시로 돌아갑니다.

## 구성

- `app/`: FastAPI 프로젝트 API와 역할 분석
- `pages/`, `styles/`: Next.js 웹 대시보드
- `sites/`: GitHub Pages로 여는 예시 데이터 데모
- `discord-progress-bot/`: 현재 main의 진행률·역할 제안 봇
- `discord-bot/`: 프로젝트·작업·증거·파일·Goal Referee 통합 봇
- `fixtures/`, `eval/`, `qa/`, `tests/`: 고정 시나리오와 QA·보안 테스트

## API 실행

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

API 문서는 `http://localhost:8000/docs`에서 확인합니다.

## 웹 실행

예시 데이터로만 보려면 `sites/index.html`을 브라우저에서 열거나 위의 웹 데모를 엽니다. 실제 API와 연결한 대시보드는 아래처럼 실행하고, 실연동은 `?channel=...` 또는 `?live=1` 주소를 사용합니다.

```powershell
pnpm install
pnpm dev:web
```

## Discord 봇 실행

루트 `.env`에 Discord와 OpenAI 설정을 입력하고 Discord Developer Portal에서 Message Content Intent를 활성화합니다.

```powershell
npm install --prefix discord-bot
npm --prefix discord-bot run register
npm --prefix discord-bot start
```

봇 명령(`/project`, `/task`, `/assign`)과 메시지 우클릭 `근거로 추가` 사용 순서는 [discord-bot/README.md](discord-bot/README.md)에 있습니다. Discord 입력 계약은 [docs/DISCORD_INPUT.md](docs/DISCORD_INPUT.md)를 참고하세요.

## 테스트

```powershell
pytest -q
npm --prefix discord-bot test
npm --prefix discord-progress-bot test
pnpm build
```
