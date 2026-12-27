import { useState } from "react";
import { useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { BadgeIcon } from "./ui";

export default function AiInsight({ privacy }: { privacy: boolean }) {
  const generate = useAction(api.insights.generate);
  const [text, setText] = useState("");
  const [source, setSource] = useState<"ai" | "calculated" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return <article className="insight-detail ai-insight">
    <BadgeIcon name="Sparkles" />
    <h3>A small money insight</h3>
    <p>{privacy ? "Show amounts to generate an insight." : text || "A short observation based on your recorded activity."}</p>
    {source && !privacy && <small>{source === "ai" ? "Selected with GPT-5.6 Luna · facts calculated by FT$" : "Calculated insight"}</small>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button secondary" disabled={pending || privacy} onClick={async () => {
      setPending(true);
      setError("");
      try {
        const result = await generate({});
        setText(result.text);
        setSource(result.source);
      } catch {
        setError("Could not generate an insight. Try again.");
      } finally { setPending(false); }
    }}>{pending ? "Looking at your activity…" : text ? "Refresh insight" : "Generate insight"}</button>
  </article>;
}
