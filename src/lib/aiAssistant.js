import { SYSTEM_PROMPT } from "./aiSystemPrompt.js";

async function readApiError(response) {
  try {
    const data = await response.json();
    if (data?.error) {
      return typeof data.error === "string" ? data.error : data.error.message;
    }
  } catch {
    // ignore
  }
  return `Request failed (${response.status})`;
}

async function callDevProxy(path, init) {
  const response = await fetch(`/api/openai${path}`, init);
  if (!response.ok) {
    throw new Error(await readApiError(response));
  }
  return response.json();
}

async function callProductionApi(body) {
  const response = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function getFirstAidGuidance(userMessage) {
  if (import.meta.env.DEV) {
    const data = await callDevProxy("/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o",
        temperature: 0.4,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage.trim() },
        ],
      }),
    });
    return data.choices?.[0]?.message?.content?.trim() || "";
  }

  const data = await callProductionApi({
    action: "chat",
    message: userMessage.trim(),
  });
  return data.text || "";
}

export async function transcribeAudio(audioBlob) {
  if (import.meta.env.DEV) {
    const formData = new FormData();
    formData.append("file", audioBlob, "recording.webm");
    formData.append("model", "whisper-1");

    const data = await callDevProxy("/v1/audio/transcriptions", {
      method: "POST",
      body: formData,
    });
    return data.text?.trim() || "";
  }

  const audioBase64 = await blobToBase64(audioBlob);
  const data = await callProductionApi({
    action: "transcribe",
    audioBase64,
  });
  return data.text?.trim() || "";
}
