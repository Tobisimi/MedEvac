import { useEffect, useState } from "react";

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
      <div className="bg-[#1A1A2E] text-white p-3 flex items-center justify-between gap-2">
        <span className="text-sm">Add MedEvac to your phone</span>
        <div className="flex gap-2">
          <button
            onClick={handleInstall}
            className="bg-[#C0392B] px-3 py-1 rounded text-sm font-bold"
          >
            Install
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="text-sm opacity-70"
          >
            Later
          </button>
        </div>
      </div>
    );
  }

  if (showIosHint) {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 text-sm">
        Tap Share → Add to Home Screen to install MedEvac on iOS.
        <button
          onClick={() => setShowIosHint(false)}
          className="ml-2 underline"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return null;
}
