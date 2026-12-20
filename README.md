# PulseLPU — Groq LLM Studio & Battle Arena

Built by **Md Arman** ([@gvtd6485-creator](https://github.com/gvtd6485-creator) • URN: `e26b07f0776` • B.Tech CSE AI/ML @ Newton School of Technology, Pune — Ajeenkya DY Patil University)

An ultra-low latency LLM playground, multi-model battle arena, `<think>` chain-of-thought inspector, creator profile workspace, and Whisper audio transcription lab powered by Groq LPU Edge Serverless Functions.

🌐 **Live Demo:** [https://llm-snai-project.vercel.app](https://llm-snai-project.vercel.app)  
👤 **Portfolio:** [https://portfolio-nu-taupe-7pjzzq1wqr.vercel.app](https://portfolio-nu-taupe-7pjzzq1wqr.vercel.app)

---

## ⚡ Features

1. **⚡ LLM Studio & Hyperparameter Lab**
   - Live Groq LPU token streaming via Vercel Edge Proxy (`/api/chat`) with TTFT, T/s throughput, latency, token counts, and estimated cost telemetry.
   - **Pre-Loaded Md Arman Assistant Persona:** Visitors can ask about Md Arman's background, skills, projects, and contact info, or switch personas (`Technical Architect`, `Deep Reasoner`).
   - One-click **Copy Message**, **Copy Code**, **Markdown Chat Export (`.md`)**, and persistent `localStorage` chat history.
   - Fine-tune Temperature, Max Tokens, Top-P, Stop Sequences, Streaming, and JSON mode.
   - Built-in `<think>` tag inspector for reasoning models.

2. **⚔️ Battle Arena**
   - Race two live Groq models side-by-side on the exact same prompt and compare throughput (T/s), TTFT, and output quality with automated fastest-finish detection.

3. **🎙️ Whisper Audio Transcription Lab**
   - Real-time microphone recording with HTML5 Canvas audio frequency visualizer, audio file uploads, and live `/api/audio` Groq Whisper transcription.

4. **👤 Creator Profile Tab & 5 Themes**
   - Integrated **Md Arman** creator tab featuring studio portrait, academic credentials (`NST Pune • Ajeenkya DY Patil University`), skills, and verified project links.
   - 5 switchable themes: **Cyber Aurora**, **Electric Cyan**, **Matrix Emerald**, **Sunset Amber**, and **Crisp Light**.

---

## 🛠️ Live Verified Models

| Model | Context | Speed (LPU) | Purpose |
|---|---|---|---|
| `qwen/qwen3.8-27b` | 128k | ~520 T/s | High-throughput general reasoning & coding |
| `openai/gpt-oss-120b` | 128k | ~310 T/s | Deep reasoning with real-time `<think>` analysis |
| `openai/gpt-oss-20b` | 128k | ~680 T/s | Ultra-fast reasoning & problem solving |
| `allam-2-7b` | 32k | ~780 T/s | Maximum throughput lightweight inference |
| `whisper-large-v3-turbo` | Audio | 216× RT | High-speed multilingual speech-to-text |
| `whisper-large-v3` | Audio | Real-time | Production-accuracy speech transcription |

---

## 👤 Author & Links

- **Name:** Md Arman (`URN: e26b07f0776`)
- **University:** Ajeenkya DY Patil University (Newton School of Technology, Pune Campus)
- **Portfolio:** [portfolio-nu-taupe-7pjzzq1wqr.vercel.app](https://portfolio-nu-taupe-7pjzzq1wqr.vercel.app)
- **GitHub:** [@gvtd6485-creator](https://github.com/gvtd6485-creator)
- **LinkedIn:** [linkedin.com/in/mdarman64](https://www.linkedin.com/in/mdarman64/)
- **Email:** `gvtd6485@gmail.com`
