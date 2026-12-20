/* =====================================================================
   PulseLPU — Groq LLM Studio, Battle Arena & Whisper Lab
   Author: Md Arman (@gvtd6485-creator | URN: e26b07f0776)
   ===================================================================== */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const MODELS = [
  { id: "qwen/qwen3.8-27b", name: "Qwen 3.8 27B", ctx: "128k", tps: 520, inCost: 0.25, outCost: 0.35, reasoning: false },
  { id: "openai/gpt-oss-120b", name: "GPT-OSS 120B (Reasoning)", ctx: "128k", tps: 310, inCost: 0.60, outCost: 0.80, reasoning: true },
  { id: "openai/gpt-oss-20b", name: "GPT-OSS 20B (Fast Reasoning)", ctx: "128k", tps: 680, inCost: 0.15, outCost: 0.20, reasoning: true },
  { id: "allam-2-7b", name: "Allam 2 7B (Ultra-Fast)", ctx: "32k", tps: 780, inCost: 0.08, outCost: 0.10, reasoning: false },
];

const ARMAN_CONTEXT = `Verified profile facts for Md Arman (use ONLY when the user asks about Md Arman, his background, or his projects):
- Full Name: Md Arman | Course URN: e26b07f0776
- Education: 1st-year B.Tech CSE (AI/ML) student (2026–2030) at Newton School of Technology (Pune Campus) under Ajeenkya DY Patil University. Class X CBSE: 93% (2023, Grizzly Vidyalaya, Telaiya Dam, Jharkhand). Holds an NCC 'A' Certificate (Mar 2023).
- Core Skills: Python, HTML5, CSS3, Bash/POSIX Shell, Git Internals (SHA-1/zlib, interactive rebase, subprocess QA suites), C (basics), SQL (foundational), Groq LPU & Whisper APIs, Vercel.
- Projects: (1) PulseLPU — Groq LLM Studio & Battle Arena (https://llm-snai-project.vercel.app), (2) AuraVox AI — Neural TTS & Acoustic Studio (https://auravox-tts-ai.vercel.app), (3) S&AI Git Tips Verification Suite — 10 verified PRs (#100–#109, tasks R11-T041–R11-T050) in S-AI-Projects/tips, (4) MiniGit in Python.
- Profiles & Contact: Portfolio: https://portfolio-nu-taupe-7pjzzq1wqr.vercel.app | GitHub: https://github.com/gvtd6485-creator | LinkedIn: https://www.linkedin.com/in/mdarman64/ | Email: gvtd6485@gmail.com (Phone is kept private).`;

const PERSONAS = {
  general: "You are PulseLPU, a helpful, intelligent, and concise general-purpose AI assistant. Answer any user question accurately, naturally, and directly.",
  architect: "You are PulseLPU, an expert software & AI systems architect. Give concise, production-grade code, complexity analysis, and clear engineering trade-offs.",
  reasoner: "You are PulseLPU running in deep analytical mode. Break complex problems into clear logical steps and verify edge cases before concluding.",
  arman: `You are PulseLPU in Md Arman Profile Mode. Answer questions concisely using the verified facts below.\n\n${ARMAN_CONTEXT}`,
};

function needsArmanContext(text) {
  return /\b(arman|md arman|who (built|made|created|developed) (you|this|pulselpu)|your (creator|developer|author|maker)|auravox|minigit|e26b07f0776|nst pune|newton school|ajeenkya|grizzly vidyalaya|gvtd6485)\b/i.test(text || "");
}

const state = {
  customKey: localStorage.getItem("pulselpu_groq_key") || "",
  serverKeyAvailable: true,
  messages: JSON.parse(localStorage.getItem("pulselpu_chat_history") || "[]"),
  busy: false,
  recorder: null,
  recStream: null,
  recChunks: [],
  micRaf: null,
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function showToast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(state._toastTimer);
  state._toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

function copyText(text, label = "Copied to clipboard!") {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => showToast(label));
  } else {
    showToast(label);
  }
}

/* ---------------------------------------------------------------------
   THEME & PERSONA SWITCHER
   --------------------------------------------------------------------- */
function initTheme() {
  const savedTheme = localStorage.getItem("pulselpu_theme") || "violet";
  const selector = $("#theme-selector");
  if (selector) {
    selector.value = savedTheme;
    document.documentElement.setAttribute("data-theme", savedTheme);
    selector.addEventListener("change", (e) => {
      const theme = e.target.value;
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("pulselpu_theme", theme);
      showToast(`Theme: ${e.target.options[e.target.selectedIndex].text}`);
    });
  }
}

function initPersona() {
  const sysEl = $("#system-prompt");
  const sel = $("#persona-preset");
  const savedPreset = localStorage.getItem("pulselpu_persona_preset_v2") || "general";
  const savedSys = localStorage.getItem("pulselpu_system_prompt_v2");
  if (sel) sel.value = PERSONAS[savedPreset] ? savedPreset : "general";
  sysEl.value = savedSys || PERSONAS[sel ? sel.value : "general"] || PERSONAS.general;

  sel.addEventListener("change", () => {
    const p = PERSONAS[sel.value] || PERSONAS.general;
    sysEl.value = p;
    localStorage.setItem("pulselpu_persona_preset_v2", sel.value);
    localStorage.setItem("pulselpu_system_prompt_v2", p);
    showToast("Updated System Persona");
  });

  sysEl.addEventListener("input", () => {
    localStorage.setItem("pulselpu_system_prompt_v2", sysEl.value);
  });
}

/* ---------------------------------------------------------------------
   TABS & API KEY MODAL
   --------------------------------------------------------------------- */
function initTabs() {
  $$(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".tab").forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
      $$(".workspace").forEach((w) => w.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      $("#tab-" + btn.dataset.tab).classList.add("active");
    });
  });
}

function syncModeBadge() {
  const isCustom = Boolean(state.customKey);
  const isLive = isCustom || state.serverKeyAvailable;
  $("#mode-led").classList.toggle("live", isLive);
  if (isCustom) {
    $("#mode-label").textContent = "Groq Live (Custom Key)";
  } else if (isLive) {
    $("#mode-label").textContent = "Groq Live (Pre-Connected)";
  } else {
    $("#mode-label").textContent = "Demo Mode";
  }
}

async function checkServerStatus() {
  try {
    const res = await fetch("/api/status");
    if (res.ok) {
      const data = await res.json();
      state.serverKeyAvailable = Boolean(data.live);
    } else {
      state.serverKeyAvailable = false;
    }
  } catch (_) {
    state.serverKeyAvailable = false;
  }
  syncModeBadge();
}

function initModal() {
  const modal = $("#api-modal");
  $("#btn-api-modal").addEventListener("click", () => {
    $("#api-key-input").value = state.customKey;
    modal.hidden = false;
  });
  $("#btn-close-modal").addEventListener("click", () => (modal.hidden = true));
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });

  $("#btn-save-key").addEventListener("click", () => {
    const val = $("#api-key-input").value.trim();
    state.customKey = val;
    localStorage.setItem("pulselpu_groq_key", val);
    syncModeBadge();
    modal.hidden = true;
    showToast("Saved Groq API Key");
  });

  $("#btn-default-key").addEventListener("click", () => {
    state.customKey = "";
    localStorage.removeItem("pulselpu_groq_key");
    $("#api-key-input").value = "";
    checkServerStatus();
    modal.hidden = true;
    showToast("Restored Pre-Connected Key");
  });

  $("#btn-clear-key").addEventListener("click", () => {
    state.customKey = "";
    localStorage.removeItem("pulselpu_groq_key");
    state.serverKeyAvailable = false;
    $("#api-key-input").value = "";
    syncModeBadge();
    modal.hidden = true;
    showToast("Switched to Demo Mode");
  });
}

/* ---------------------------------------------------------------------
   MODEL SELECTORS & HYPERPARAMETERS
   --------------------------------------------------------------------- */
function populateModels() {
  const opts = MODELS.map((m) => `<option value="${m.id}">${esc(m.name)} (~${m.tps} T/s)</option>`).join("");
  $("#studio-model").innerHTML = opts;
  $("#arena-model-a").innerHTML = opts;
  $("#arena-model-b").innerHTML = opts;
  $("#arena-model-a").value = "qwen/qwen3.8-27b";
  $("#arena-model-b").value = "openai/gpt-oss-20b";
  updateModelMeta();
}

function updateModelMeta() {
  const m = MODELS.find((x) => x.id === $("#studio-model").value) || MODELS[0];
  $("#studio-model-meta").textContent = `Ctx: ${m.ctx} · Rate: ~$${m.inCost}/$${m.outCost} per 1M tokens · Speed: ~${m.tps} T/s`;
}

function initParams() {
  $("#studio-model").addEventListener("change", updateModelMeta);
  const bind = (id, outId, fmt) => {
    const el = $("#" + id);
    el.addEventListener("input", () => ($("#" + outId).textContent = fmt(+el.value)));
  };
  bind("param-temp", "val-temp", (v) => v.toFixed(1));
  bind("param-max", "val-max", (v) => String(v));
  bind("param-topp", "val-topp", (v) => v.toFixed(2));
  $("#btn-reset-params").addEventListener("click", () => {
    $("#param-temp").value = 0.7; $("#val-temp").textContent = "0.7";
    $("#param-max").value = 1024; $("#val-max").textContent = "1024";
    $("#param-topp").value = 1; $("#val-topp").textContent = "1.00";
    $("#param-stop").value = "";
    $("#param-stream").checked = true;
    $("#param-json").checked = false;
    showToast("Parameters reset");
  });
}

/* ---------------------------------------------------------------------
   TEXT FORMATTER (Markdown-lite + <think> + Copy Code)
   --------------------------------------------------------------------- */
function formatOutput(raw) {
  let text = raw;
  let thinkHtml = "";
  const openIdx = text.indexOf("<think>");
  if (openIdx !== -1) {
    const closeIdx = text.indexOf("</think>");
    if (closeIdx !== -1) {
      const thought = text.slice(openIdx + 7, closeIdx).trim();
      text = (text.slice(0, openIdx) + text.slice(closeIdx + 8)).trim();
      thinkHtml = `<details class="think-box" open><summary>🧠 Chain-of-Thought Reasoning</summary><div class="think-content">${esc(thought)}</div></details>`;
    } else {
      const thought = text.slice(openIdx + 7).trim();
      text = text.slice(0, openIdx).trim();
      thinkHtml = `<details class="think-box" open><summary>🧠 Thinking on Groq LPU...</summary><div class="think-content">${esc(thought)}</div></details>`;
    }
  }

  const html = esc(text)
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => `<div class="code-wrap"><button type="button" class="code-copy-btn">Copy</button><pre><code>${code.trim()}</code></pre></div>`)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");
  return thinkHtml + html;
}

document.addEventListener("click", (e) => {
  const codeBtn = e.target.closest(".code-copy-btn");
  if (codeBtn) {
    const pre = codeBtn.parentElement.querySelector("code");
    if (pre) copyText(pre.textContent, "Code copied!");
  }
});

/* ---------------------------------------------------------------------
   INFERENCE ENGINE (Groq Edge Serverless OR Direct SSE OR Demo Fallback)
   --------------------------------------------------------------------- */
function buildDemoReply(prompt, model, jsonMode) {
  const p = prompt.toLowerCase();
  const isArmanQuery = needsArmanContext(prompt);
  let thought = "";
  if (model.reasoning) {
    thought = `<think>Analyzing prompt: "${prompt.slice(0, 80)}"\n1. Structuring a direct, accurate response.</think>\n\n`;
  }

  if (jsonMode || p.includes("json")) {
    if (isArmanQuery || p.includes("profile")) {
      return thought + "```json\n" + JSON.stringify({
        name: "Md Arman",
        urn: "e26b07f0776",
        university: "Ajeenkya DY Patil University (NST Pune)",
        skills: ["Python", "HTML5", "CSS3", "Bash", "Git Internals", "C (Basics)", "SQL"],
        projects: [
          { name: "PulseLPU", url: "https://llm-snai-project.vercel.app" },
          { name: "AuraVox AI", url: "https://auravox-tts-ai.vercel.app" }
        ],
        portfolio: "https://portfolio-nu-taupe-7pjzzq1wqr.vercel.app"
      }, null, 2) + "\n```";
    }
    return thought + "```json\n" + JSON.stringify({
      languages: [
        { name: "Python", primary_use_case: "AI/ML, data science, automation, and backend services" },
        { name: "Rust", primary_use_case: "Systems programming and memory-safe high-performance tooling" },
        { name: "Go", primary_use_case: "Cloud infrastructure, distributed systems, and concurrency" }
      ]
    }, null, 2) + "\n```";
  }

  if (isArmanQuery) {
    return thought + "**Md Arman** (URN: `e26b07f0776`) is a 1st-year B.Tech CSE (AI/ML) student at **Newton School of Technology, Pune Campus** (**Ajeenkya DY Patil University**, 2026–2030).\n\n" +
      "- **Projects:** PulseLPU (`llm-snai-project.vercel.app`), AuraVox AI (`auravox-tts-ai.vercel.app`), 10 S&AI GitHub PRs (`#100–#109`), and MiniGit.\n" +
      "- **Skills:** Python, HTML5, CSS3, Bash/Shell, Git Internals, C (basics), SQL.\n" +
      "- **Links:** Portfolio (`portfolio-nu-taupe-7pjzzq1wqr.vercel.app`), GitHub (`@gvtd6485-creator`), LinkedIn (`in/mdarman64`).";
  }

  return thought + `Processed on **${model.name}** (${model.ctx} context).\n\nYour prompt: *"${prompt}"*\n\nReady for live Groq LPU streaming (~${model.tps} T/s).`;
}

async function runInference({ modelId, messages, temp, maxTokens, topP, stop, jsonMode, stream }, onChunk) {
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const t0 = performance.now();
  let ttft = null;
  let full = "";

  const isLive = Boolean(state.customKey) || state.serverKeyAvailable;

  if (isLive) {
    const body = { model: model.id, messages, temperature: temp, max_tokens: maxTokens, top_p: topP, stream };
    if (stop) body.stop = stop;
    if (jsonMode) body.response_format = { type: "json_object" };

    const targetUrl = state.serverKeyAvailable ? "/api/chat" : "https://api.groq.com/openai/v1/chat/completions";
    const headers = { "Content-Type": "application/json" };
    if (state.customKey) headers["Authorization"] = `Bearer ${state.customKey}`;

    const res = await fetch(targetUrl, { method: "POST", headers, body: JSON.stringify(body) });
    if (!res.ok) {
      const errText = await res.text();
      let msg = errText;
      try { msg = JSON.parse(errText).error?.message || errText; } catch (_) {}
      throw new Error(`Groq API (${res.status}): ${msg}`);
    }

    if (!stream) {
      const data = await res.json();
      const elapsed = (performance.now() - t0) / 1000;
      const choice = data.choices?.[0]?.message;
      let text = choice?.content || "";
      if (choice?.reasoning) text = `<think>${choice.reasoning}</think>\n\n` + text;
      full = text;
      const outTok = data.usage?.completion_tokens || Math.max(1, Math.round(full.length / 4));
      const inTok = data.usage?.prompt_tokens || 32;
      onChunk(full, { ttft: elapsed, elapsed, outTok, inTok, tps: outTok / Math.max(0.01, elapsed), model });
      return full;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", reasoningText = "", contentText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") break;
        try {
          const delta = JSON.parse(payload).choices?.[0]?.delta;
          if (!delta) continue;
          let updated = false;
          if (delta.reasoning) { reasoningText += delta.reasoning; updated = true; }
          if (delta.content) { contentText += delta.content; updated = true; }
          if (updated) {
            if (ttft === null) ttft = (performance.now() - t0) / 1000;
            full = reasoningText && contentText ? `<think>${reasoningText}</think>\n\n${contentText}` : reasoningText ? `<think>${reasoningText}</think>` : contentText;
            const elapsed = (performance.now() - t0) / 1000;
            const outTok = Math.max(1, Math.round((reasoningText.length + contentText.length) / 4));
            onChunk(full, { ttft, elapsed, outTok, inTok: 48, tps: outTok / Math.max(0.01, elapsed - ttft), model });
          }
        } catch (_) {}
      }
    }
    return full;
  }

  // Fallback Simulator
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const target = buildDemoReply(lastUser, model, jsonMode);
  const chunks = target.match(/\S+\s*|\n/g) || [target];
  await new Promise((r) => setTimeout(r, 90));
  ttft = (performance.now() - t0) / 1000;

  if (!stream) {
    full = target;
    onChunk(full, { ttft, elapsed: ttft + 0.05, outTok: Math.max(1, Math.round(full.length / 4)), inTok: 40, tps: model.tps, model });
    return full;
  }

  const msPerChunk = Math.max(4, Math.round(1000 / (model.tps / 1.4)));
  for (let i = 0; i < chunks.length; i++) {
    full += chunks[i];
    const elapsed = (performance.now() - t0) / 1000;
    const outTok = Math.max(1, Math.round(full.length / 4));
    onChunk(full, { ttft, elapsed, outTok, inTok: 40, tps: Math.min(model.tps * 1.1, outTok / Math.max(0.01, elapsed - ttft)), model });
    await new Promise((r) => setTimeout(r, msPerChunk));
  }
  return full;
}

function updateTelemetry({ ttft, elapsed, outTok, inTok, tps, model }) {
  $("#tel-tps").textContent = tps.toFixed(1);
  $("#tel-ttft").textContent = `${Math.round(ttft * 1000)} ms`;
  $("#tel-latency").textContent = `${elapsed.toFixed(2)} s`;
  $("#tel-tokens").textContent = `${inTok + outTok} (${inTok}→${outTok})`;
  const cost = (inTok * model.inCost + outTok * model.outCost) / 1e6;
  $("#tel-cost").textContent = `$${cost.toFixed(6)}`;
}

/* ---------------------------------------------------------------------
   STUDIO CHAT (Persistence + Copy + Export)
   --------------------------------------------------------------------- */
function appendMessageCard(role, htmlContent, subtitle = "", rawText = "") {
  const card = document.createElement("div");
  card.className = `msg-card ${role === "user" ? "user-card" : "asst-card"}`;
  card.innerHTML = `
    <div class="msg-head">
      <span class="role-pill ${role === "user" ? "role-user" : "role-asst"}">${role === "user" ? "User" : "Assistant"}</span>
      <div class="msg-head-right">
        <span class="muted small mono">${esc(subtitle)}</span>
        <button type="button" class="copy-mini-btn">Copy</button>
      </div>
    </div>
    <div class="msg-body">${htmlContent}</div>`;

  const bodyEl = card.querySelector(".msg-body");
  card.querySelector(".copy-mini-btn").addEventListener("click", () => {
    copyText(card.dataset.raw || bodyEl.innerText, "Message copied!");
  });
  if (rawText) card.dataset.raw = rawText;

  $("#chat-history").appendChild(card);
  const scroller = $("#studio-messages");
  scroller.scrollTop = scroller.scrollHeight;
  return { card, bodyEl };
}

function restoreChatHistory() {
  $("#chat-history").innerHTML = "";
  state.messages.forEach((m) => {
    appendMessageCard(m.role, m.role === "assistant" ? formatOutput(m.content) : esc(m.content), m.model || "", m.content);
  });
}

async function handleStudioRun() {
  if (state.busy) return;
  const promptEl = $("#user-prompt");
  const text = promptEl.value.trim();
  if (!text) return;

  state.busy = true;
  $("#btn-run-studio").disabled = true;
  promptEl.value = "";

  appendMessageCard("user", esc(text), "Prompt", text);
  state.messages.push({ role: "user", content: text });

  const modelId = $("#studio-model").value;
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const { card, bodyEl } = appendMessageCard("assistant", `<span class="muted">Streaming on ${esc(model.name)}...</span>`, model.id);

  const prevUsers = state.messages.filter((m) => m.role === "user");
  const prevUserText = prevUsers.length >= 2 ? prevUsers[prevUsers.length - 2].content : "";
  const attachArman = $("#persona-preset").value !== "arman" && (
    needsArmanContext(text) || (/\b(his|him|he)\b/i.test(text) && needsArmanContext(prevUserText))
  );
  const sysContent = attachArman
    ? `${$("#system-prompt").value.trim()}\n\n${ARMAN_CONTEXT}`
    : $("#system-prompt").value.trim();

  const reqMessages = [
    { role: "system", content: sysContent },
    ...state.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  try {
    const reply = await runInference({
      modelId,
      messages: reqMessages,
      temp: +$("#param-temp").value,
      maxTokens: +$("#param-max").value,
      topP: +$("#param-topp").value,
      stop: $("#param-stop").value.trim(),
      jsonMode: $("#param-json").checked,
      stream: $("#param-stream").checked,
    }, (partial, stats) => {
      card.dataset.raw = partial;
      bodyEl.innerHTML = formatOutput(partial);
      updateTelemetry(stats);
      const scroller = $("#studio-messages");
      scroller.scrollTop = scroller.scrollHeight;
    });
    state.messages.push({ role: "assistant", content: reply, model: model.id });
    localStorage.setItem("pulselpu_chat_history", JSON.stringify(state.messages.slice(-24)));
  } catch (err) {
    bodyEl.innerHTML = `<span style="color:#fb7185">Error: ${esc(err.message)}</span>`;
  } finally {
    state.busy = false;
    $("#btn-run-studio").disabled = false;
  }
}

function initStudio() {
  restoreChatHistory();
  $("#btn-run-studio").addEventListener("click", handleStudioRun);
  $("#user-prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleStudioRun(); }
  });
  $("#btn-clear-chat").addEventListener("click", () => {
    state.messages = [];
    localStorage.removeItem("pulselpu_chat_history");
    $("#chat-history").innerHTML = "";
    $("#tel-tps").textContent = "0.0";
    $("#tel-ttft").textContent = "--";
    $("#tel-latency").textContent = "--";
    $("#tel-tokens").textContent = "--";
    $("#tel-cost").textContent = "$0.000000";
    showToast("Chat cleared");
  });
  $("#btn-export-chat").addEventListener("click", () => {
    if (!state.messages.length) { showToast("No messages to export yet"); return; }
    const md = `# PulseLPU Chat Transcript (Md Arman)\n\n` +
      state.messages.map((m) => `### ${m.role.toUpperCase()}${m.model ? ` (${m.model})` : ""}\n\n${m.content}\n`).join("\n---\n\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url; a.download = "pulselpu-chat.md"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Exported pulselpu-chat.md");
  });
  $$(".chip[data-prompt]").forEach((c) => {
    c.addEventListener("click", () => {
      $("#user-prompt").value = c.dataset.prompt;
      handleStudioRun();
    });
  });
}

/* ---------------------------------------------------------------------
   BATTLE ARENA
   --------------------------------------------------------------------- */
function initArena() {
  $("#btn-battle").addEventListener("click", async () => {
    const prompt = $("#arena-prompt").value.trim();
    if (!prompt) return;
    $("#btn-battle").disabled = true;
    $("#fighter-a").classList.remove("winner");
    $("#fighter-b").classList.remove("winner");
    $("#arena-out-a").textContent = "Racing on Groq LPU...";
    $("#arena-out-b").textContent = "Racing on Groq LPU...";

    let firstWinner = null;
    const runSide = async (side, modelId) => {
      const outEl = $("#arena-out-" + side);
      const tpsEl = $(`#${side}-tps`);
      const ttftEl = $(`#${side}-ttft`);
      const latEl = $(`#${side}-lat`);
      try {
        await runInference({
          modelId,
          messages: [{ role: "user", content: prompt }],
          temp: 0.7, maxTokens: 1024, topP: 1, stop: "", jsonMode: false, stream: true,
        }, (partial, stats) => {
          outEl.innerHTML = formatOutput(partial);
          tpsEl.textContent = `${stats.tps.toFixed(1)} T/s`;
          ttftEl.textContent = `${Math.round(stats.ttft * 1000)} ms`;
          latEl.textContent = `${stats.elapsed.toFixed(2)} s`;
        });
        if (!firstWinner) {
          firstWinner = side;
          $("#fighter-" + side).classList.add("winner");
        }
      } catch (err) {
        outEl.innerHTML = `<span style="color:#fb7185">Error: ${esc(err.message)}</span>`;
      }
    };

    await Promise.all([
      runSide("a", $("#arena-model-a").value),
      runSide("b", $("#arena-model-b").value),
    ]);
    $("#btn-battle").disabled = false;
  });
}

/* ---------------------------------------------------------------------
   WHISPER LAB
   --------------------------------------------------------------------- */
function drawIdleMic() {
  const c = $("#mic-canvas"), ctx = c.getContext("2d");
  c.width = c.clientWidth || 600;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#272732";
  ctx.beginPath(); ctx.moveTo(0, c.height / 2); ctx.lineTo(c.width, c.height / 2); ctx.stroke();
}

async function transcribeAudio(blob, label) {
  const model = $("#whisper-model").value;
  $("#whisper-status").textContent = `Transcribing (${label}) via ${model}...`;
  const t0 = performance.now();
  const isLive = Boolean(state.customKey) || state.serverKeyAvailable;

  if (isLive && blob) {
    try {
      const fd = new FormData();
      fd.append("file", blob, "audio.webm");
      fd.append("model", model);

      const targetUrl = state.serverKeyAvailable ? "/api/audio" : "https://api.groq.com/openai/v1/audio/transcriptions";
      const headers = {};
      if (state.customKey) headers["Authorization"] = `Bearer ${state.customKey}`;

      const res = await fetch(targetUrl, { method: "POST", headers, body: fd });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const dt = ((performance.now() - t0) / 1000).toFixed(2);
      $("#whisper-output").textContent = data.text || "(empty transcript)";
      $("#whisper-meta").textContent = `${model} · ${dt}s (Live Groq)`;
      $("#whisper-status").textContent = "Transcription complete.";
      return;
    } catch (err) {
      $("#whisper-status").textContent = `API error (${err.message}) — showing sample preview.`;
    }
  }

  await new Promise((r) => setTimeout(r, 340));
  const dt = ((performance.now() - t0) / 1000).toFixed(2);
  $("#whisper-output").textContent =
    `[00:00.00 -> 00:03.20] Welcome to PulseLPU Whisper Audio Lab by Md Arman (NST Pune).\n` +
    `[00:03.20 -> 00:06.00] Audio source: ${label}. Running ${model} on Groq LPU hardware.`;
  $("#whisper-meta").textContent = `${model} · ${dt}s (Preview)`;
  $("#whisper-status").textContent = "Transcription complete.";
}

function initWhisper() {
  drawIdleMic();
  $("#btn-copy-transcript").addEventListener("click", () => copyText($("#whisper-output").textContent, "Transcript copied!"));
  $("#btn-sample-audio").addEventListener("click", () => transcribeAudio(null, "Sample Speech Clip (6.0s)"));
  $("#audio-upload").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) transcribeAudio(file, file.name);
  });

  $("#btn-mic").addEventListener("click", async () => {
    if (state.recorder && state.recorder.state === "recording") {
      state.recorder.stop();
      cancelAnimationFrame(state.micRaf);
      state.recStream.getTracks().forEach((t) => t.stop());
      $("#btn-mic").textContent = "🎙️ Record Microphone";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.recStream = stream;
      state.recChunks = [];
      const rec = new MediaRecorder(stream);
      state.recorder = rec;
      rec.ondataavailable = (e) => { if (e.data.size > 0) state.recChunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(state.recChunks, { type: "audio/webm" });
        drawIdleMic();
        transcribeAudio(blob, "Microphone Recording");
      };
      rec.start();
      $("#btn-mic").textContent = "■ Stop Recording";
      $("#whisper-status").textContent = "Recording live audio...";

      const actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const c = $("#mic-canvas"), ctx = c.getContext("2d");

      const draw = () => {
        if (!state.recorder || state.recorder.state !== "recording") return;
        c.width = c.clientWidth || 600;
        analyser.getByteFrequencyData(data);
        ctx.clearRect(0, 0, c.width, c.height);
        const bw = c.width / data.length;
        for (let i = 0; i < data.length; i++) {
          const h = (data[i] / 255) * (c.height - 8);
          ctx.fillStyle = "#06b6d4";
          ctx.fillRect(i * bw, c.height - h, Math.max(2, bw - 2), h);
        }
        state.micRaf = requestAnimationFrame(draw);
      };
      draw();
    } catch (err) {
      $("#whisper-status").textContent = "Microphone access denied or unavailable: " + err.message;
    }
  });
}

/* ---------------------------------------------------------------------
   BOOT
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initPersona();
  initTabs();
  initModal();
  syncModeBadge();
  checkServerStatus();
  populateModels();
  initParams();
  initStudio();
  initArena();
  initWhisper();
});
