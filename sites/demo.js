/* Local-only showcase: no network requests, no credentials. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GoalRefereeDemo = api;
})(globalThis, function () {
  const STORAGE = "goal-referee-showcase-v1";
  const SAMPLE = [
    "2026-08-12 09:00 유나: Goal은 15:30까지 역할과 진행률이 보이는 웹 데모야.",
    "2026-08-12 09:02 도윤: Discord Bot, GitHub 연동과 배포는 내가 맡을게.",
    "2026-08-12 09:03 서연: fixture와 가짜 파일은 내가 만들게.",
    "2026-08-12 09:04 민재: 정답셋과 보안 공격 테스트를 맡을게.",
    "2026-08-13 09:05 유나: 사용자 테스트와 발표 증거표를 맡을게.",
    "2026-08-13 09:06 유나: 역할 나눠 보자.",
    "2026-08-13 09:07 서연: fixture 원본과 작업 목록을 올렸어.",
    "2026-08-14 09:08 민재: 다들 진행 상황 공유해 줘."
  ].join("\n");
  const statuses = ["대기", "진행 중", "완료"];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const inline = /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s+([^:]{1,60}):\s*(.+)$/;
  // Discord clipboard headers: name — timestamp, or name and timestamp on separate lines.
  const stamp = /^(?:(?:오늘|어제|Today|Yesterday)(?: at)?\s+|\d{4}[-./]\s*\d{1,2}[-./]\s*\d{1,2}\.?\s+|\d{1,2}\/\d{1,2}\/\d{2,4}\s+)?(?:오전\s*|오후\s*)?(?:[01]?\d|2[0-3]):[0-5]\d(?:\s*[AP]M)?$/i;
  const header = /^(.{1,60}?)\s*[—–]\s*(.+)$/;
  const nameOnly = line => line.length <= 60 && !/[:：?!？。.!！—–]/.test(line) && !stamp.test(line);
  function discordHeaderAt(lines,i){
    const line=lines[i]||"", h=line.match(header);
    if(h && stamp.test(h[2])) return {author:h[1],time:h[2],bodyIndex:i+1};
    if(nameOnly(line) && stamp.test(lines[i+1]||"")) return {author:line,time:lines[i+1],bodyIndex:i+2};
    return null;
  }
  // A Discord message can span multiple body lines until the next clipboard header.
  const looksLikeDatedLine = line=>/^\d{4}-\d{2}-\d{2}\s+\d{1,2}:/.test(line);
  function parseMessages(lines) {
    const messages=[];
    let skipped=0;
    for(let i=0;i<lines.length;){
      const line=lines[i], match=line.match(inline);
      if(match && validDate(match[1]) && clock.test(match[2])){
        messages.push({id:match[1]+" "+match[2]+" #"+(i+1),author:match[3].trim(),time:match[1]+" "+match[2],content:match[4]});
        i++; continue;
      }
      const discord=discordHeaderAt(lines,i);
      if(discord){
        const {author,time,bodyIndex}=discord;
        let end=bodyIndex;
        while(end<lines.length && !looksLikeDatedLine(lines[end]) && !discordHeaderAt(lines,end) && !stamp.test(lines[end])) end++;
        if(end>bodyIndex){
          messages.push({id:time+" #"+(i+1),author:author.trim(),time,content:lines.slice(bodyIndex,end).join("\n")});
          i=end; continue;
        }
        skipped+=bodyIndex-i; i=bodyIndex; continue;
      }
      skipped++; i++;
    }
    return {messages,skipped};
  }
  const commitment = /^(.*?)(?:은|는|을|를)?\s*(?:내가\s*|제가\s*)?(?:맡을게(?:요)?|맡겠습니다|담당할게(?:요)?|담당하겠습니다|만들어\s*둘게(?:요)?|해\s*둘게(?:요)?|만들게(?:요)?|만들겠습니다|할게(?:요)?|하겠습니다|정리할게(?:요)?|정리하겠습니다|준비할게(?:요)?|준비하겠습니다|작성할게(?:요)?|작성하겠습니다|검토할게(?:요)?|검토하겠습니다)$/;
  const bareAnswer = /^(?:내가|제가)\s*(?:할게(?:요)?|하겠습니다|맡을게(?:요)?|맡겠습니다|담당할게(?:요)?|담당하겠습니다)$/;
  const cleanTitle = title=>title.trim().replace(/^(?:(?:그럼|그러면)[,，]?\s+)+/,"").replace(/^(?:내가|제가)\s+/,"").replace(/(?:은|는|을|를)\s*$/,"").trim();
  // A period within Node.js, a version, or a filename is not a sentence boundary.
  const sentencesOf = text=>text.split(/\r?\n/).map((line,i,lines)=>
    i<lines.length-1 && commitment.test(line.trim())?line.trim()+".":line
  ).join(" ").replace(/\s+/g," ").split(/(?<=[.!?。！？])\s+|(?<=[?!。！？])(?=\S)|(?<=[가-힣]\.)(?=[가-힣])/u);
  function questionTitle(previous){
    if(!previous) return "";
    const q=sentencesOf(previous.content).reverse().find(s=>/누가/.test(s)&&/[?？]$/.test(s));
    if(!q) return "";
    return cleanTitle(q.replace(/[?？]+$/,"").replace(/누가\s*/,"").replace(/\s*(?:해|하나요|할까|할래|할까요|할래요|맡아|맡을까|맡을래|맡을까요|담당해|담당할까|담당할까요|할 사람)\s*$/,""));
  }
  function extract(text) {
    if (!text.trim()) throw new Error("대화를 붙여넣은 뒤 다시 추출해 주세요.");
    const lines = text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if(lines.length > 500 || text.length > 60000) throw new Error("대화는 500줄, 6만 자 이내로 나누어 입력해 주세요.");
    const {messages,skipped}=parseMessages(lines);
    if(!messages.length) throw new Error("읽지 못한 줄 "+skipped+"개. 날짜 시간 이름: 발언 또는 Discord 복사 형식을 확인해 주세요.");
    const tasks = [];
    messages.forEach((message,idx)=>{
      const {content}=message;
      let deadline="";
      const body=content.replace(/(\d{4}-\d{2}-\d{2})\s*까지\s*/g,(all,d)=>{if(validDate(d)){deadline=d;return "";}return all;});
      // A later sentence does not erase an earlier clear first-person commitment.
      const sentences=sentencesOf(body);
      for(const sentence of sentences){
        if(/[?？]|(?:못\s*맡|안\s*맡|맡지\s*않|어렵|할\s*수\s*있을까|대신\s*맡아)/.test(sentence)) continue;
        const phrase=sentence.replace(/[.!。！]+$/,"").trim();
        const matchCommit=phrase.match(commitment);
        if(!matchCommit) continue;
        const title=bareAnswer.test(phrase)?questionTitle(messages[idx-1]):cleanTitle(matchCommit[1]);
        if(!title || /^(?:내가|제가)$/.test(title) || /(?:누가|다른\s*사람|같이|아마|가능하면|하면|한다면|해볼까|안|못)\s*$/.test(title)) continue;
        const key=JSON.stringify([message.author,title]);
        const existing=tasks.find(t=>t.key===key);
        if(existing){if(!existing.evidence.some(m=>m.id===message.id)) existing.evidence.push(message);if(deadline) existing.deadline=deadline;continue;}
        tasks.push({key,title,ownerName:message.author,status:"proposed",progress:"대기",deadline,evidence:[message]});
      }
    });
    return {sourceMessageCount:messages.length,skippedLineCount:skipped,messages,tasks};
  }
  function retainedTask(entry){
    if(typeof entry?.source!=="string" || typeof entry.key!=="string") return null;
    try{return extract(entry.source).tasks.find(t=>t.key===entry.key)||null;}catch{return null;}
  }
  function contextFor(messages,evidence){
    const indices=new Set();
    for(const m of evidence){
      const i=messages.findIndex(x=>x.id===m.id);
      if(i>=0) for(let j=Math.max(0,i-2);j<=Math.min(messages.length-1,i+2);j++) indices.add(j);
    }
    return [...indices].sort((a,b)=>a-b).map(i=>messages[i]);
  }
  function fresh(){return {version:1,draft:SAMPLE,source:SAMPLE,result:extract(SAMPLE)};}
  function restore(storage) {
    const raw=storage.getItem(STORAGE);
    if(!raw) return fresh();
    const saved=JSON.parse(raw);
    if(saved.version!==1 || typeof saved.source!=="string" || typeof saved.draft!=="string" || !Array.isArray(saved.result?.tasks)) throw new Error("invalid");
    const result=extract(saved.source);
    const retained=[];
    for(const entry of Array.isArray(saved.retained)?saved.retained:[]){
      const task=retainedTask(entry);
      if(task && !result.tasks.some(t=>t.key===task.key)){result.tasks.push(task);retained.push(entry);}
    }
    // Restore only known task fields; never trust persisted markup or stale evidence.
    for(const t of result.tasks){
      const old=saved.result.tasks.find(x=>x?.key===t.key && JSON.stringify(x.evidence)===JSON.stringify(t.evidence));
      if(!old) continue;
      if(["proposed","confirmed","rejected"].includes(old.status)) t.status=old.status;
      if(t.status==="confirmed" && statuses.includes(old.progress)) t.progress=old.progress;
      if(old.deadline==="" || validDate(old.deadline)) t.deadline=old.deadline;
    }
    return {version:1,draft:saved.draft,source:saved.source,result,retained};
  }
  function mount(container, storage) {
    let state, warning="", feedback="";
    const opened=new Set();
    try{state=restore(storage);}catch{state=fresh();warning="저장된 내용을 불러오지 못했습니다. 예시부터 시작합니다.";}
    const persist=()=>{try{storage.setItem(STORAGE,JSON.stringify(state));warning="";}catch{warning="이 브라우저에 저장하지 못했습니다. 새로고침하면 변경 사항이 사라질 수 있습니다.";}};
    const showWarning=()=>{container.querySelector("[data-warning]").textContent=warning;};
    container.innerHTML=`<section class="panel conversation"><details open><summary>팀 대화 입력 및 추출</summary><p class="muted">날짜 시간 이름: 발언 형식이나 Discord에서 복사한 대화를 붙여넣으세요. 재추출할 때 확정 담당의 유지 여부를 선택할 수 있습니다. 대화와 변경 내용은 이 브라우저에만 저장됩니다.</p><label for="conversation-text">팀 대화</label><textarea id="conversation-text" rows="8" spellcheck="false"></textarea><div class="actions"><button type="button" data-action="sample">예시 대화 불러오기</button><button type="button" class="primary" data-action="extract">대화 추출</button></div><p class="muted" data-feedback role="status"></p></details><p class="muted storage-warning" data-warning role="status"></p></section><div data-results></div><dialog class="extract-dialog" aria-labelledby="extract-dialog-title" aria-describedby="extract-dialog-description"><h2 id="extract-dialog-title">확정한 담당은 어떻게 할까요?</h2><p id="extract-dialog-description" class="muted">유지하면 확정 담당과 마감일, 진행 상태를 보존합니다. 지우면 확정 담당을 초기화하고 새로 추출합니다.</p><div class="actions"><button type="button" class="primary" data-action="extract-keep">유지하고 추출</button><button type="button" data-action="extract-clear">지우고 추출</button><button type="button" data-action="extract-cancel" autofocus>그만두기</button></div></dialog>`;
    const textarea=container.querySelector("textarea"), details=container.querySelector("details");
    textarea.value=state.draft;
    const content=container.querySelector("[data-results]"), dialog=container.querySelector("dialog");
    const statusLabel={proposed:"확인 대기",confirmed:"담당 확정",rejected:"담당 거절"};
    function render(){
      const {result}=state, tasks=result.tasks;
      const pending=tasks.filter(t=>t.status==="proposed").length, confirmed=tasks.filter(t=>t.status==="confirmed").length, rejected=tasks.length-pending-confirmed;
      const cards=tasks.map((t,i)=>{
        const expanded=opened.has(t.key), accepted=t.status==="confirmed";
        const oldSource=state.retained?.find(entry=>entry.key===t.key)?.source;
        const context=contextFor(oldSource?extract(oldSource).messages:result.messages,t.evidence);
        return `<article class="task"><span class="badge ${t.status==="rejected"?"needs_input":t.status}">${statusLabel[t.status]}</span><h3>${esc(t.title)}</h3><strong>${esc(t.ownerName)}${t.status==="rejected"?" (제안 거절)":""}</strong><p>“${esc(t.evidence[0].content)}”</p><small>${oldSource?"이전 대화 · ":""}근거 메시지: ${esc(t.evidence.map(m=>m.id).join(", "))}</small><div class="evidence" id="evidence-${i}" ${expanded?"":"hidden"}>${context.map(m=>`<article><small>${t.evidence.some(e=>e.id===m.id)?"원래 발언 · ":""}${esc(m.author)} · ${esc(m.time)}</small><p>${esc(m.content)}</p></article>`).join("")}</div><div class="actions"><button data-action="toggle" data-index="${i}" aria-expanded="${expanded}" aria-controls="evidence-${i}">${expanded?"발언 닫기":"원래 발언 보기"}</button>${t.status==="proposed"?`<button class="primary" data-action="confirm" data-index="${i}" ${expanded?"":"disabled"}>${expanded?"담당 확정":"발언 확인 후 확정"}</button><button data-action="reject" data-index="${i}" ${expanded?"":"disabled"}>담당 거절</button>`:`<button data-action="reconsider" data-index="${i}">다시 확인</button>`}</div>${accepted?`<div class="task-fields"><label>마감일<input type="date" data-field="deadline" data-index="${i}" value="${esc(t.deadline)}" aria-label="마감일"></label><label>진행 상태<select data-field="progress" data-index="${i}" aria-label="진행 상태">${statuses.map(s=>`<option ${t.progress===s?"selected":""}>${s}</option>`).join("")}</select></label></div>`:t.deadline?`<p class="deadline-hint">제안 마감일: ${esc(t.deadline)}</p>`:""}</article>`;
      }).join("");
      content.innerHTML=`<section class="metrics"><article><b>${result.sourceMessageCount}</b><span>분석 메시지</span></article><article><b>${tasks.length}</b><span>추출 작업</span></article><article><b>${pending}</b><span>확인 대기</span></article><article><b>${confirmed}</b><span>담당 확정</span></article></section><section class="panel"><p class="eyebrow">${state.source===SAMPLE?"예시 Discord 분석":"로컬 대화 분석"}</p><h2>팀 프로젝트 할 일</h2><p class="timestamp">원래 발언을 확인한 뒤 담당을 확정하거나 거절할 수 있습니다.${state.retained?.length?` 이전 대화에서 유지한 작업 ${state.retained.length}건 포함.`:""}</p>${tasks.length?`<div class="taskGrid">${cards}</div>`:`<p class="muted">맡겠다는 발언을 찾지 못했습니다. 역할을 직접 맡겠다는 대화를 추가해 다시 추출해 주세요.</p>`}</section><section class="panel questions"><p class="eyebrow">사람이 확인할 항목</p><h2>담당 확인</h2><p class="muted" aria-live="polite">${tasks.length?pending?`확인 대기 ${pending}건 · 담당 확정 ${confirmed}건 · 담당 거절 ${rejected}건`:`모든 제안을 확인했습니다. 담당 확정 ${confirmed}건 · 담당 거절 ${rejected}건`:"확인할 담당 제안이 없습니다."}</p><div class="actions"><button data-action="reset">예시 다시 시작</button></div></section>`;
      container.querySelector("[data-feedback]").textContent=feedback || (result.skippedLineCount?`읽지 못한 줄 ${result.skippedLineCount}개`:"");
      showWarning();
    }
    function act(event){
      const btn=event.target.closest("button[data-action]");if(!btn || !container.contains(btn) || btn.disabled) return;
      const action=btn.dataset.action, index=Number(btn.dataset.index), task=state.result.tasks[index];
      if(action==="sample"){state.draft=SAMPLE;textarea.value=SAMPLE;feedback="예시 대화를 불러왔습니다. 대화 추출을 눌러 주세요.";persist();}
      else if(action==="extract-cancel"){dialog.close();return;}
      else if(["extract","extract-keep","extract-clear"].includes(action)){
        try{
          const result=extract(textarea.value);
          const confirmed=state.result.tasks.filter(t=>t.status==="confirmed");
          if(action==="extract" && confirmed.length){dialog.showModal();return;}
          if(dialog.open) dialog.close();
          const keep=action==="extract-keep";
          const retained=[];
          if(keep){
            for(const old of confirmed){
              const next=result.tasks.find(t=>t.key===old.key);
              if(next) Object.assign(next,{status:old.status,progress:old.progress,deadline:old.deadline});
              else {
                result.tasks.push(old);
                retained.push({key:old.key,source:state.retained?.find(e=>e.key===old.key)?.source||state.source});
              }
            }
          }
          if(textarea.value===state.source){
            for(const task of result.tasks){
              const old=state.result.tasks.find(t=>t.key===task.key && t.status==="rejected");
              if(old) Object.assign(task,{status:old.status,progress:old.progress,deadline:old.deadline});
            }
          }
          const found=result.tasks.length-retained.length;
          state={version:1,draft:textarea.value,source:textarea.value,result,retained};opened.clear();
          feedback=`대화 ${result.sourceMessageCount}개에서 작업 ${found}개를 찾았습니다.`+(result.skippedLineCount?` 읽지 못한 줄 ${result.skippedLineCount}개.`:"")+(confirmed.length?(keep?` 확정 담당 ${confirmed.length}건을 유지했습니다.`:" 확정 담당을 초기화했습니다."):"");
          persist();
        }catch(err){feedback=err.message+" 기존 결과는 유지됩니다.";}
      }else if(action==="reset"){state=fresh();textarea.value=state.draft;opened.clear();feedback="예시 대화와 작업으로 다시 시작합니다.";details.open=true;persist();}
      else if(task){
        if(action==="toggle"){opened.has(task.key)?opened.delete(task.key):opened.add(task.key);}
        else if(action==="confirm" && opened.has(task.key) && task.status==="proposed"){task.status="confirmed";persist();}
        else if(action==="reject" && opened.has(task.key) && task.status==="proposed"){task.status="rejected";persist();}
        else if(action==="reconsider"){task.status="proposed";task.progress="대기";opened.add(task.key);persist();}
      }
      render();
      if(task && ["toggle","confirm","reject","reconsider"].includes(action)) content.querySelector(`[data-action="toggle"][data-index="${index}"]`)?.focus({preventScroll:true});
      if(action==="reset") container.querySelector('[data-action="reset"]')?.focus({preventScroll:true});
    }
    function change(event){
      const target=event.target, task=state.result.tasks[Number(target.dataset.index)];
      if(!task || task.status!=="confirmed") return;
      if(target.dataset.field==="deadline") {if(target.value!==""&&!validDate(target.value)) return;task.deadline=target.value;}
      else if(target.dataset.field==="progress" && statuses.includes(target.value)) task.progress=target.value;
      else return;
      persist();showWarning();
    }
    function draft(){state.draft=textarea.value;persist();showWarning();}
    container.addEventListener("click",act);container.addEventListener("change",change);textarea.addEventListener("input",draft);
    render();
    return ()=>{container.removeEventListener("click",act);container.removeEventListener("change",change);textarea.removeEventListener("input",draft);};
  }
  return {SAMPLE,STORAGE,extract,mount};
});
