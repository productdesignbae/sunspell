// Built-in test inputs. All text here was written for Sunspell and is
// synthetic: no real customer, user or third-party conversation data.

export const SYSTEM_PROMPT =
  "You are a friendly voice assistant on a phone call. Reply in one or two short spoken sentences. Do not use lists, markdown or emoji.";

export const INPUTS: Record<string, { kind: "prompt" | "speech"; text: string }> = {
  // Prompts for LLM and chain suites (what the caller just said).
  "booking-question": {
    kind: "prompt",
    text: "Hi, I'd like to move my dentist appointment from Tuesday to later in the week. What do you have available?",
  },
  "order-status": {
    kind: "prompt",
    text: "Can you tell me where my order is? I placed it last Friday and I haven't had a shipping email yet.",
  },
  // Text for TTS suites (what the agent says back).
  "short-reply": {
    kind: "speech",
    text: "Sure, I can help with that. One moment while I check the schedule.",
  },
  "medium-reply": {
    kind: "speech",
    text: "Thanks for waiting. I found two openings later this week: Thursday at three in the afternoon, or Friday at ten thirty in the morning. Which one works better for you?",
  },
};

export function resolveInput(idOrText: string): { id: string; text: string } {
  const known = INPUTS[idOrText];
  return known ? { id: idOrText, text: known.text } : { id: "custom", text: idOrText };
}
