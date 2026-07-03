import { useEffect, useState } from "react";
import Button from "./ui/Button";

export default function InstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone;

    if (isIos && !isStandalone) {
      setShowIosHint(true);
    }

    const handler = (e) => {
      e.preventDefault();
      setPromptEvent(e);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!promptEvent) return;
    promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
    setDismissed(true);
  };

  if (dismissed) return null;

  if (promptEvent) {
    return (
      <div className="bg-navy text-white p-3 flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Add MedEvac to your phone</span>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="emergency"
            size="sm"
            onClick={handleInstall}
          >
            Install
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/10"
            onClick={() => setDismissed(true)}
          >
            Later
          </Button>
        </div>
      </div>
    );
  }

  if (showIosHint) {
    return (
      <div className="bg-warning-light border-b border-warning/30 text-warning px-4 py-3 text-sm flex items-start justify-between gap-2">
        <span>
          Tap Share, then Add to Home Screen to install MedEvac on iOS.
        </span>
        <button
          type="button"
          onClick={() => setShowIosHint(false)}
          className="shrink-0 underline font-medium hover:opacity-80"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return null;
}
