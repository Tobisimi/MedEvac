import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  getFirstAidGuidance,
  transcribeAudio,
} from "../../lib/aiAssistant";

const DISCLAIMER =
  "MedEvac AI provides first-aid guidance only and does not replace professional medical care.";

export default function PatientAIAssistant() {
  const [input, setInput] = useState("");
  const [transcript, setTranscript] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [awaitingVoiceConfirm, setAwaitingVoiceConfirm] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const sendToAssistant = async (message) => {
    if (!message.trim()) return;
    setLoading(true);
    setResponse("");
    try {
      const guidance = await getFirstAidGuidance(message.trim());
      setResponse(guidance);
      setInput("");
      setTranscript("");
      setAwaitingVoiceConfirm(false);
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setLoading(true);
        try {
          const text = await transcribeAudio(audioBlob);
          setTranscript(text);
          setAwaitingVoiceConfirm(true);
          if (!text) {
            alert(
              "We couldn't pick up clear words. Edit the text below or tap Re-record.",
            );
          }
        } catch (err) {
          alert(err.message);
        }
        setLoading(false);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      alert("Microphone access is required for voice input.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="bg-[#C0392B] text-white p-4">
        <Link to="/patient" className="text-sm opacity-90">
          ← Back
        </Link>
        <h1 className="text-xl font-bold mt-2">AI First-Aid Assistant</h1>
      </div>

      <div className="p-4 space-y-4">
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
          {DISCLAIMER}
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <label className="block font-medium mb-2">
            Describe what is happening (text)
          </label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="w-full border rounded p-3 min-h-[100px]"
            placeholder="e.g. My child is breathing fast and feels very hot..."
          />
          <button
            onClick={() => sendToAssistant(input)}
            disabled={loading || !input.trim()}
            className="mt-3 w-full bg-[#C0392B] text-white py-3 rounded font-bold disabled:opacity-50 min-h-[48px]"
          >
            {loading && !recording ? "Getting guidance..." : "Get First-Aid Help"}
          </button>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <p className="font-medium mb-2">
            Speak clearly. MedEvac understands Nigerian English.
          </p>
          <button
            onClick={recording ? stopRecording : startRecording}
            disabled={loading && !recording}
            className={`w-full py-4 rounded font-bold text-white min-h-[48px] ${
              recording ? "bg-gray-700" : "bg-[#1A1A2E]"
            }`}
          >
            {recording ? "Stop Recording" : "Hold to Record (Voice)"}
          </button>

          {awaitingVoiceConfirm && (
            <div className="mt-4 border rounded p-3 bg-gray-50">
              <p className="text-sm font-medium mb-1">
                We heard (edit if this isn&apos;t right):
              </p>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full border rounded p-2 min-h-[80px] mb-3 bg-white"
                placeholder="Type or correct what you said..."
              />
              <div className="flex gap-2">
                <button
                  onClick={() => sendToAssistant(transcript)}
                  disabled={loading || !transcript.trim()}
                  className="flex-1 bg-[#1E8449] text-white py-2 rounded font-bold disabled:opacity-50"
                >
                  Confirm & Send
                </button>
                <button
                  onClick={() => {
                    setTranscript("");
                    setAwaitingVoiceConfirm(false);
                  }}
                  className="flex-1 bg-gray-400 text-white py-2 rounded"
                >
                  Re-record
                </button>
              </div>
            </div>
          )}
        </div>

        {response && (
          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="font-bold text-lg mb-2">First-aid guidance</h2>
            <div className="whitespace-pre-wrap text-gray-800">{response}</div>
          </div>
        )}
      </div>
    </div>
  );
}
