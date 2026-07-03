import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Mic, Square, RefreshCw, Send } from "lucide-react";
import {
  getFirstAidGuidance,
  transcribeAudio,
} from "../../lib/aiAssistant";
import { useToast } from "../../context/ToastContext";
import PageHeader from "../../components/layout/PageHeader";
import Card, { CardTitle } from "../../components/ui/Card";
import Textarea from "../../components/ui/Textarea";
import Button from "../../components/ui/Button";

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
  const { toast } = useToast();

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
      toast(err.message, "error");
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
        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });
        setLoading(true);
        try {
          const text = await transcribeAudio(audioBlob);
          setTranscript(text);
          setAwaitingVoiceConfirm(true);
          if (!text) {
            toast(
              "We couldn't pick up clear words. Edit the text below or tap Re-record.",
              "warning",
            );
          }
        } catch (err) {
          toast(err.message, "error");
        }
        setLoading(false);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      toast("Microphone access is required for voice input.", "error");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="min-h-screen bg-surface pb-8">
      <PageHeader
        title="AI First-Aid Assistant"
        backTo="/patient"
      />

      <div className="p-4 space-y-4 max-w-lg mx-auto">
        <div className="bg-warning-light border border-warning/30 rounded-card p-3 text-sm text-warning">
          {DISCLAIMER}
        </div>

        <Card>
          <CardTitle className="mb-3">Describe what is happening</CardTitle>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. My child is breathing fast and feels very hot..."
          />
          <Button
            onClick={() => sendToAssistant(input)}
            disabled={loading || !input.trim()}
            variant="emergency"
            size="block"
            loading={loading && !recording}
            className="mt-3"
          >
            <Send className="w-4 h-4" aria-hidden />
            Get First-Aid Help
          </Button>
        </Card>

        <Card>
          <CardTitle className="mb-1">Voice input</CardTitle>
          <p className="text-sm text-muted mb-3">
            Speak clearly. MedEvac understands Nigerian English.
          </p>
          <Button
            onClick={recording ? stopRecording : startRecording}
            disabled={loading && !recording}
            variant={recording ? "secondary" : "primary"}
            size="block"
          >
            {recording ? (
              <>
                <Square className="w-4 h-4" aria-hidden />
                Stop Recording
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" aria-hidden />
                Record Voice Message
              </>
            )}
          </Button>

          {awaitingVoiceConfirm && (
            <div className="mt-4 pt-4 border-t border-border space-y-3">
              <p className="text-sm font-medium text-navy">
                We heard (edit if this isn&apos;t right):
              </p>
              <Textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Type or correct what you said..."
                className="min-h-[80px]"
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => sendToAssistant(transcript)}
                  disabled={loading || !transcript.trim()}
                  variant="success"
                  size="block"
                  className="flex-1"
                  loading={loading}
                >
                  Confirm & Send
                </Button>
                <Button
                  onClick={() => {
                    setTranscript("");
                    setAwaitingVoiceConfirm(false);
                  }}
                  variant="secondary"
                  size="block"
                  className="flex-1"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden />
                  Re-record
                </Button>
              </div>
            </div>
          )}
        </Card>

        {response && (
          <Card>
            <CardTitle className="mb-3">First-aid guidance</CardTitle>
            <div className="whitespace-pre-wrap text-navy leading-relaxed">
              {response}
            </div>
            <Link
              to="/patient"
              className="inline-block mt-4 text-sm text-info font-medium"
            >
              Back to home
            </Link>
          </Card>
        )}
      </div>
    </div>
  );
}
