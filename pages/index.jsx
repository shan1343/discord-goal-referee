import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import showcase from "../sites/demo.js";
function LocalDemo() {
  const ref = useRef(null);
  useEffect(() => showcase.mount(ref.current, {
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value)
  }), []);
  return <div ref={ref} />;
}

function ResultView({ result }) {
  const proposed = result.tasks.filter(({ status }) => status === "proposed").length;
  return <>
    <section className="metrics">
      <article><b>{result.sourceMessageCount ?? 0}</b><span>분석 메시지</span></article>
      <article><b>{result.tasks.length}</b><span>추출 작업</span></article>
      <article><b>{proposed}</b><span>확인 대기</span></article>
      <article><b>{result.tasks.length - proposed}</b><span>추가 확인 필요</span></article>
    </section>
    <section className="panel">
      <p className="eyebrow">최근 Discord 분석</p><h2>{result.summary}</h2>
      <p className="timestamp">최근 분석 {new Date(result.generatedAt).toLocaleString("ko-KR")}</p>
      <div className="taskGrid">{result.tasks.map((task, index) => {
        const status = task.status === "proposed" ? "proposed" : "needs_input";
        return <article className="task" key={`${task.title}-${index}`}>
          <span className={`badge ${status}`}>{status === "proposed" ? "확인 대기" : "확인 필요"}</span>
          <h3>{task.title}</h3><strong>{task.ownerName || "담당자 미정"}</strong><p>{task.reason}</p>
          <small>근거 메시지: {(task.evidenceMessageIds || []).join(", ") || "없음"}</small>
        </article>;
      })}</div>
    </section>
    <section className="panel questions"><p className="eyebrow">사람이 확인할 항목</p><h2>추가 질문</h2>
      {result.questions?.length ? <ul>{result.questions.map(question => <li key={question}>{question}</li>)}</ul> : <p className="muted">현재 추가 질문이 없습니다.</p>}
    </section>
  </>;
}

export default function Home() {
  const [result, setResult] = useState(null);
  const [state, setState] = useState("initial");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const channel = params.get("channel");
    if (!channel && params.get("live") !== "1") { setState("demo"); return; }
    setState("loading");setResult(null);
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL || location.origin).replace(/\/$/, "");
    const query = channel ? `?channel_id=${encodeURIComponent(channel)}` : "";
    fetch(`${base}/api/goal-referee/results/latest${query}`, { headers: { accept: "application/json" } })
      .then(async response => response.status === 404 ? null : response.ok ? response.json() : Promise.reject())
      .then(data => { setResult(data); setState(data ? "ready" : "empty"); }).catch(() => setState("error"));
  }, []);
  const title = state === "error" ? "동기화 API에 연결할 수 없습니다." : state === "empty" ? "아직 게시된 Discord 분석이 없습니다." : "최신 Discord 분석을 불러오는 중입니다.";
  return <><Head><title>Discord Goal Referee</title><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="description" content="Discord 근거 기반 역할 제안 대시보드" /></Head>
    <main><nav><div className="brand"><span>GR</span> GoalReferee</div><div className={`live ${state === "demo" || state === "ready" ? "ready" : ""}`}><i /> {state === "demo" ? "예시 데이터" : state === "ready" ? "Discord 동기화됨" : state === "error" ? "동기화 실패" : state === "empty" ? "분석 없음" : "동기화 확인 중"}</div></nav>
      <header><h1>Discord 대화를 <em>실행 근거</em>로.</h1><p>팀 Discord 대화를 지켜보다가 누가 어떤 일을 맡겠다고 했는지 찾아 할 일로 정리해 주는 도구입니다.</p><p className="role">SNU × OpenAI AI Summer Camp(2026.08) 하루 해커톤에서 팀원들이 따로 만든 봇·저장·웹을 하나로 묶었습니다.</p><ol className="steps"><li>봇을 팀 서버에 초대</li><li>평소처럼 대화</li><li>정리된 할 일에서 원래 발언을 보고 담당을 확정</li></ol></header>
      {state === "demo" ? <LocalDemo /> : result ? <ResultView result={result} /> : <section className="panel empty"><h2>{title}</h2><p>Discord에서 <code>/goal-referee</code>를 실행하면 이 화면에 자동 반영됩니다.</p></section>}

    </main></>;
}
