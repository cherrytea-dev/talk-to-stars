export type ChatLanguage = "ru" | "en";

/** The current chat presentation supports Russian/English; numeric replies retain context. */
export function chatLanguage(message: string, fallback = ""): ChatLanguage {
  if (/[а-яё]/i.test(message)) return "ru";
  if (/[a-z]/i.test(message)) return "en";
  return /[а-яё]/i.test(fallback) ? "ru" : "en";
}
