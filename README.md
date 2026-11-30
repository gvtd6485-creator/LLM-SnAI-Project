# PulseLPU — Groq LLM Studio & Battle Arena

Built by **Arman** ([@gvtd6485-creator](https://github.com/gvtd6485-creator))

An ultra-low latency LLM playground, multi-model battle arena, chain-of-thought inspector, and Whisper audio transcription lab optimized for Groq LPUs.

🌐 **Live Demo:** [https://llm-snai-project.vercel.app](https://llm-snai-project.vercel.app)

![PulseLPU Preview](https://img.shields.io/badge/Speed-760%2B%20T%2Fs-violet?style=for-the-badge&logo=fastapi)
![Groq](https://img.shields.io/badge/Hardware-Groq%20LPU-06b6d4?style=for-the-badge)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)
![License](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)

---

## ⚡ Features

1. **⚡ LLM Studio & Hyperparameter Lab**
   - Stream tokens at up to 760+ T/s with sub-150ms Time-to-First-Token (TTFT).
   - Fine-tune Temperature, Max Tokens, Top-P, Stop Sequences, Streaming, and JSON mode.
   - Live telemetry: Throughput (T/s), TTFT, total latency, token count, and real-time cost estimation.
   - Built-in `<think>` tag inspector for DeepSeek R1 and Qwen reasoning models.

2. **⚔️ Battle Arena**
   - Race two Groq models side-by-side with the identical prompt.
   - Real-time split-screen rendering to compare speed, TTFT, and output fidelity.
   - Automated fastest-finish badge detection.

3. **🎙️ Whisper Audio Transcription Lab**
   - Real-time microphone recording with HTML5 audio visualizer canvas.
   - Support for `whisper-large-v3-turbo` (216x real-time speed) and audio file uploads.
   - Timestamped transcription outputs.

4. **🔮 Dynamic Cyber Theme Switcher**
   - **Cyber Violet** (Default high-contrast violet & cyan aesthetic)
   - **Electric Cyan** (Deep cybernetic neon blue)
   - **Matrix Emerald** (Dark hacker terminal green)
   - **Sunset Amber** (Warm obsidian & amber flame)
   - Persisted across reloads in `localStorage`.

5. **🚀 Pre-Connected Live Groq Hardware for Everyone**
   - **Out-of-the-Box Live API**: Ships pre-configured with a live community Groq API key so anyone visiting gets real-time LPU execution at 500+ T/s immediately without needing an account.
   - **Custom Key Option**: Supports custom Groq API keys (`gsk_...`) stored securely in your browser's `localStorage`.
   - **Streaming Chain-of-Thought**: Displays real-time step-by-step reasoning for reasoning models inside an expandable reasoning inspector.

---

## 🛠️ Supported Live Models

| Model | Context | Speed (LPU) | Purpose |
|---|---|---|---|
| `qwen/qwen3.8-27b` | 128k | ~520 T/s | Ultra-high throughput general reasoning & coding |
| `openai/gpt-oss-120b` | 128k | ~310 T/s | Flagship deep reasoning with real-time `<think>` analysis |
| `openai/gpt-oss-20b` | 128k | ~680 T/s | Ultra-fast reasoning & problem solving |
| `allam-2-7b` | 32k | ~780 T/s | Maximum throughput lightweight execution |
| `whisper-large-v3-turbo` | Audio | 216× RT | High-speed multilingual speech-to-text |
| `whisper-large-v3` | Audio | Real-time | Production-accuracy speech transcription |

---

## 💻 Quick Start

Run locally with any static web server:

```bash
# Using Python
python3 -m http.server 3000

# Using Node.js npx
npx serve .
```

Open your browser at `http://localhost:3000`.

---

## 👤 Author

- **Author**: Arman
- **GitHub**: [@gvtd6485-creator](https://github.com/gvtd6485-creator)
