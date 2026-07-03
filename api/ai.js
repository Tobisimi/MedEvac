const SYSTEM_PROMPT = `You are MedEvac's first-aid assistant. A patient or bystander is describing a medical emergency.
Provide calm, numbered, actionable first-aid steps they can take right now.
Do not diagnose any condition. Do not contradict or replace professional medical advice.
After every response, add this disclaimer on a new line:
"MedEvac AI provides first-aid guidance only and does not replace professional medical care."
End every response with: "Emergency transport has been contacted. Stay calm."`;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error:
        "OPENAI_API_KEY is not set on the server. Add it in Vercel → Settings → Environment Variables.",
    });
  }

  try {
    const { action, message, audioBase64 } = req.body || {};

    if (action === "chat") {
      if (!message?.trim()) {
        return res.status(400).json({ error: "Message is required." });
      }

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o",
          temperature: 0.4,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: message.trim() },
          ],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({
          error: data?.error?.message || "OpenAI chat request failed.",
        });
      }

      return res.status(200).json({
        text: data.choices?.[0]?.message?.content?.trim() || "",
      });
    }

    if (action === "transcribe") {
      if (!audioBase64) {
        return res.status(400).json({ error: "Audio is required." });
      }

      const binary = Buffer.from(audioBase64, "base64");
      const formData = new FormData();
      formData.append(
        "file",
        new Blob([binary], { type: "audio/webm" }),
        "recording.webm",
      );
      formData.append("model", "whisper-1");

      const response = await fetch(
        "https://api.openai.com/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          body: formData,
        },
      );

      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({
          error: data?.error?.message || "OpenAI transcription failed.",
        });
      }

      return res.status(200).json({ text: data.text?.trim() || "" });
    }

    return res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    return res.status(500).json({
      error: err.message || "Server error",
    });
  }
}
