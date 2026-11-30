export const config = {
  runtime: 'edge',
};

export default function handler() {
  return new Response(JSON.stringify({
    live: Boolean(process.env.GROQ_API_KEY),
    provider: 'Groq LPU Hardware',
    models: ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'allam-2-7b', 'whisper-large-v3-turbo']
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
    },
  });
}
