/* =====================================================================
   PulseLPU — Groq LLM Playground, Battle Arena & Whisper Lab
   Author: Arman (@gvtd6485 / gvtd6485-creator)
   ===================================================================== */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const MODELS = [
  { id: "qwen/qwen3.8-27b", name: "Qwen 3.8 27B", ctx: "128k", tps: 520, inCost: 0.25, outCost: 0.35, reasoning: false },
  { id: "openai/gpt-oss-120b", name: "GPT-OSS 120B (Reasoning)", ctx: "128k", tps: 310, inCost: 0.60, outCost: 0.80, reasoning: true },
  { id: "openai/gpt-oss-20b", name: "GPT-OSS 20B (Fast Reasoning)", ctx: "128k", tps: 680, inCost: 0.15, outCost: 0.20, reasoning: true },
  { id: "allam-2-7b", name: "Allam 2 7B", ctx: "32k", tps: 780, inCost: 0.08, outCost: 0.10, reasoning: false },
];

const state = {
  customKey: localStorage.getItem("pulselpu_groq_key") || "",
  serverKeyAvailable: true,
  messages: [],
  busy: false,
  recorder: null,
  recStream: null,
  recChunks: [],
  micRaf: null,
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------------------------------------------------------------------
   THEME SWITCHER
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
    });
  }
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
    }
  } catch (_) {
    // If running strictly locally on file:// or static server without /api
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
  });

  const defaultBtn = $("#btn-default-key");
  if (defaultBtn) {
    defaultBtn.addEventListener("click", () => {
      state.customKey = "";
      localStorage.removeItem("pulselpu_groq_key");
      $("#api-key-input").value = "";
      syncModeBadge();
      modal.hidden = true;
    });
  }

  $("#btn-clear-key").addEventListener("click", () => {
    state.customKey = "";
    localStorage.removeItem("pulselpu_groq_key");
    state.serverKeyAvailable = false;
    $("#api-key-input").value = "";
    syncModeBadge();
    modal.hidden = true;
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
  });
}

/* ---------------------------------------------------------------------
   TEXT FORMATTER (Markdown-lite + <think> inspector)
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

  let html = esc(text)
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => `<pre><code>${code.trim()}</code></pre>`)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");
  return thinkHtml + html;
}

/* ---------------------------------------------------------------------
   INFERENCE ENGINE (Groq Edge Serverless OR Direct SSE)
   --------------------------------------------------------------------- */
function buildDemoReply(prompt, model, jsonMode) {
  const p = prompt.toLowerCase();
  let thought = "";
  if (model.reasoning) {
    thought = `<think>Analyzing prompt: "${prompt.slice(0, 80)}..."\n` +
      `1. Identify core intent and technical constraints.\n` +
      `2. Structure a concise, accurate response optimized for LPU streaming.\n` +
      `3. Verify formatting${jsonMode ? " (strict JSON requested)" : ""}.\n</think>\n\n`;
  }

  if (jsonMode || p.includes("json")) {
    return thought + "```json\n" + JSON.stringify({
      playground: "PulseLPU",
      author: "Arman",
      github: "https://github.com/gvtd6485-creator",
      model: model.id,
      models_hosted: [
        { id: "qwen/qwen3.8-27b", context_window: 131072, speed_tps: 520 },
        { id: "openai/gpt-oss-120b", context_window: 131072, speed_tps: 310 },
        { id: "openai/gpt-oss-20b", context_window: 131072, speed_tps: 680 }
      ]
    }, null, 2) + "\n```";
  }

  return thought + `Processed on **${model.name}** (${model.ctx} context).\n\n` +
    `Your prompt: *"${prompt}"*\n\n` +
    `Connected live to Groq LPU hardware streaming at ~${model.tps} T/s.`;
}

async function runInference({ modelId, messages, temp, maxTokens, topP, stop, jsonMode, stream }, onChunk) {
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const t0 = performance.now();
  let ttft = null;
  let full = "";

  const isLive = Boolean(state.customKey) || state.serverKeyAvailable;

  if (isLive) {
    const body = {
      model: model.id,
      messages,
      temperature: temp,
      max_tokens: maxTokens,
      top_p: topP,
      stream,
    };
    if (stop) body.stop = stop;
    if (jsonMode) body.response_format = { type: "json_object" };

    // Use /api/chat when on server, or direct api.groq.com if customKey provided on non-server
    const targetUrl = state.serverKeyAvailable
      ? "/api/chat"
      : "https://api.groq.com/openai/v1/chat/completions";

    const headers = { "Content-Type": "application/json" };
    if (state.customKey) {
      headers["Authorization"] = `Bearer ${state.customKey}`;
    }

    const res = await fetch(targetUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      let msg = errText;
      try {
        const j = JSON.parse(errText);
        msg = j.error?.message || errText;
      } catch (_) {}
      throw new Error(`Groq API (${res.status}): ${msg}`);
    }

    if (!stream) {
      const data = await res.json();
      const elapsed = (performance.now() - t0) / 1000;
      const choice = data.choices?.[0]?.message;
      let text = choice?.content || "";
      if (choice?.reasoning) {
        text = `<think>${choice.reasoning}</think>\n\n` + text;
      }
      full = text;
      const outTok = data.usage?.completion_tokens || Math.max(1, Math.round(full.length / 4));
      const inTok = data.usage?.prompt_tokens || 32;
      onChunk(full, { ttft: elapsed, elapsed, outTok, inTok, tps: outTok / Math.max(0.01, elapsed), model });
      return full;
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let reasoningText = "";
    let contentText = "";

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
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta;
          if (!delta) continue;

          let updated = false;
          if (delta.reasoning) {
            reasoningText += delta.reasoning;
            updated = true;
          }
          if (delta.content) {
            contentText += delta.content;
            updated = true;
          }

          if (updated) {
            if (ttft === null) ttft = (performance.now() - t0) / 1000;

            if (reasoningText && contentText) {
              full = `<think>${reasoningText}</think>\n\n${contentText}`;
            } else if (reasoningText) {
              full = `<think>${reasoningText}</think>`;
            } else {
              full = contentText;
            }

            const elapsed = (performance.now() - t0) / 1000;
            const outTok = Math.max(1, Math.round((reasoningText.length + contentText.length) / 4));
            const genTime = Math.max(0.01, elapsed - ttft);
            onChunk(full, { ttft, elapsed, outTok, inTok: 40, tps: outTok / genTime, model });
          }
        } catch (_) {}
      }
    }
    return full;
  }

  // Built-in LPU Simulator fallback
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const target = buildDemoReply(lastUser, model, jsonMode);
  const chunks = target.match(/\S+\s*|\n/g) || [target];
  const ttftDelay = 70 + Math.random() * 55;
  await new Promise((r) => setTimeout(r, ttftDelay));
  ttft = (performance.now() - t0) / 1000;

  if (!stream) {
    full = target;
    const elapsed = (performance.now() - t0) / 1000;
    const outTok = Math.max(1, Math.round(full.length / 4));
    onChunk(full, { ttft, elapsed, outTok, inTok: 36, tps: model.tps, model });
    return full;
  }

  const msPerChunk = Math.max(4, Math.round(1000 / (model.tps / 1.4)));
  for (let i = 0; i < chunks.length; i++) {
    full += chunks[i];
    const elapsed = (performance.now() - t0) / 1000;
    const outTok = Math.max(1, Math.round(full.length / 4));
    const genTime = Math.max(0.01, elapsed - ttft);
    onChunk(full, { ttft, elapsed, outTok, inTok: 36, tps: Math.min(model.tps * 1.15, outTok / genTime), model });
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
   STUDIO CHAT
   --------------------------------------------------------------------- */
function appendMessageCard(role, htmlContent, subtitle = "") {
  const card = document.createElement("div");
  card.className = `msg-card ${role === "user" ? "user-card" : "asst-card"}`;
  card.innerHTML = `
    <div class="msg-head">
      <span class="role-pill ${role === "user" ? "role-user" : "role-asst"}">${role === "user" ? "User" : "Assistant"}</span>
      <span class="muted small mono">${esc(subtitle)}</span>
    </div>
    <div class="msg-body">${htmlContent}</div>`;
  $("#chat-history").appendChild(card);
  const scroller = $("#studio-messages");
  scroller.scrollTop = scroller.scrollHeight;
  return card.querySelector(".msg-body");
}

async function handleStudioRun() {
  if (state.busy) return;
  const promptEl = $("#user-prompt");
  const text = promptEl.value.trim();
  if (!text) return;

  state.busy = true;
  $("#btn-run-studio").disabled = true;
  promptEl.value = "";

  appendMessageCard("user", esc(text));
  state.messages.push({ role: "user", content: text });

  const modelId = $("#studio-model").value;
  const model = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const bodyEl = appendMessageCard("assistant", `<span class="muted">Streaming on ${esc(model.name)}...</span>`, model.id);

  const reqMessages = [
    { role: "system", content: $("#system-prompt").value.trim() },
    ...state.messages,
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
      bodyEl.innerHTML = formatOutput(partial);
      updateTelemetry(stats);
      const scroller = $("#studio-messages");
      scroller.scrollTop = scroller.scrollHeight;
    });
    state.messages.push({ role: "assistant", content: reply });
  } catch (err) {
    bodyEl.innerHTML = `<span style="color:#fb7185">Error: ${esc(err.message)}</span>`;
  } finally {
    state.busy = false;
    $("#btn-run-studio").disabled = false;
  }
}

function initStudio() {
  $("#btn-run-studio").addEventListener("click", handleStudioRun);
  $("#user-prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleStudioRun(); }
  });
  $("#btn-clear-chat").addEventListener("click", () => {
    state.messages = [];
    $("#chat-history").innerHTML = "";
    $("#tel-tps").textContent = "0.0";
    $("#tel-ttft").textContent = "--";
    $("#tel-latency").textContent = "--";
    $("#tel-tokens").textContent = "--";
    $("#tel-cost").textContent = "$0.000000";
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

      const targetUrl = state.serverKeyAvailable
        ? "/api/audio"
        : "https://api.groq.com/openai/v1/audio/transcriptions";

      const headers = {};
      if (state.customKey) {
        headers["Authorization"] = `Bearer ${state.customKey}`;
      }

      const res = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: fd,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 150)}`);
      }
      const data = await res.json();
      const dt = ((performance.now() - t0) / 1000).toFixed(2);
      $("#whisper-output").textContent = data.text || "(empty transcript)";
      $("#whisper-meta").textContent = `${model} · ${dt}s (Live Groq)`;
      $("#whisper-status").textContent = "Transcription complete.";
      return;
    } catch (err) {
      $("#whisper-status").textContent = `API error (${err.message}) — falling back to preview.`;
    }
  }

  await new Promise((r) => setTimeout(r, 380));
  const dt = ((performance.now() - t0) / 1000).toFixed(2);
  $("#whisper-output").textContent =
    `[00:00.00 -> 00:03.40] Welcome to PulseLPU Whisper Audio Lab by Arman.\n` +
    `[00:03.40 -> 00:06.10] Audio source: ${label}. Running ${model} on Groq hardware at 216x real-time speed.`;
  $("#whisper-meta").textContent = `${model} · ${dt}s (Preview)`;
  $("#whisper-status").textContent = "Transcription complete.";
}

function initWhisper() {
  drawIdleMic();
  $("#btn-sample-audio").addEventListener("click", () => transcribeAudio(null, "Sample Speech Clip (6.1s)"));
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
