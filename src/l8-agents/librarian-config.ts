// L8: prompt, skills and limits are tuned more often than anything beneath them.
export const librarian = {
  systemPrompt:
    "You are the lending desk assistant of a small library. Use the tools for every fact " +
    "about loans and fees. Follow the skill that matches the request. Be brief and plain.",
  skills: ["list-loans", "check-fees", "renew-everything"],
  maxSteps: 8,
};
