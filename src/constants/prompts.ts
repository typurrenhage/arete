export const ALL_PROMPTS: string[] = [
  "What's the most contrarian belief you hold that most people would disagree with?",
  "What's the thing you're working on that you can't stop thinking about?",
  "What's one thing you've changed your mind on in the last year?",
  "What does your ideal collaboration look like day-to-day?",
  "What problem are you most obsessed with solving right now?",
  "What's the best thing you've read or listened to recently?",
  "What's something you're trying to get better at?",
  "What's the project or idea you keep coming back to but haven't started yet?",
  "What would you work on if you knew it couldn't fail?",
  "How do you like to structure your work — are you a sprinter or a marathoner?",
  "What's your biggest current bottleneck?",
  "What's a skill you have that most people don't know about?",
  "What does success look like for you in the next 12 months?",
  "What kind of people bring out the best in you?",
  "What's the most useful framework you use to make decisions?",
  "What rabbit hole have you gone down recently?",
  "What's something you believe about your industry that most insiders wouldn't say out loud?",
  "What's your current morning/work routine?",
  "What are you trying to figure out right now?",
  "What's the conversation you wish someone would start with you?",
];

export function random3Prompts(): string[] {
  return [...ALL_PROMPTS].sort(() => Math.random() - 0.5).slice(0, 3);
}
