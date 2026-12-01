import { sentenceParts } from "@/lib/ui/sentence-parts.mjs";

/** Prefer whole sentences on a line; a sentence wider than the screen may still wrap at words. */
export default function SentenceText({ text }: { text: string }) {
  return <>{sentenceParts(text).map((sentence: string, i: number) => <span key={i} className="v2-sentence">{sentence}</span>)}</>;
}
