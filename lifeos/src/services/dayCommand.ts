// ============================================
// LifeOS — Understanding what was asked for on the home page
// ============================================
// Fixed rules, no AI and nothing sent anywhere. Whatever is not a command is
// left to quick capture, which turns it into a task, event, expense or note.

export type DayCommand =
  | { kind: 'plan' }
  | { kind: 'late'; minutes: number | null }
  | { kind: 'first' }
  | { kind: 'close' }
  | { kind: 'move'; what: string; start: number }
  | { kind: 'focus'; what: string }
  | { kind: 'water'; glasses: number }
  | { kind: 'steps'; steps: number }
  | { kind: 'reading'; pages: number };

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const count = (word: string | undefined) => (word ? WORDS[word.toLowerCase()] ?? Number(word.replace(/[,\s]/g, '')) : 1);

/** "2pm", "14:30", "2.30 pm" or "2" as minutes since midnight. A bare 1 to 6 means the afternoon. */
export function parseClock(text: string): number | null {
  const match = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i.exec(text.trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (minutes > 59 || hours > (half ? 12 : 23) || (half && hours === 0)) return null;
  if (half) hours = (hours % 12) + (half === 'pm' ? 12 : 0);
  else if (!match[2] && hours >= 1 && hours <= 6) hours += 12;
  return hours * 60 + minutes;
}

function lateBy(text: string): number | null {
  if (/\bhalf an hour\b/i.test(text)) return 30;
  const hours = /\b(\d{1,2}|an|one|two)\s?(?:h|hours?)\b/i.exec(text);
  const minutes = /\b(\d{1,3})\s?(?:m|mins?|minutes?)\b/i.exec(text);
  const bare = /\b(\d{1,3})\b/.exec(text);
  const total = (hours ? count(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0) || (bare ? Number(bare[1]) : 0);
  return total > 0 && total <= 720 ? total : null;
}

export function parseCommand(input: string): DayCommand | null {
  const text = input.trim().replace(/[.!?]+$/, '');
  if (/^(?:please )?(?:plan|organi[sz]e|schedule) (?:my|the|today|rest of (?:my|the)) ?(?:day|today)?$/i.test(text)) return { kind: 'plan' };
  const late = /^(?:(?:i'?m |i am )(?:running |already )?|running )?(\S+ ?(?:min(?:ute)?s?|m|h|hours?) )?(?:late|behind)(?: today| by [\w ]+)?$/i.exec(text);
  if (late) {
    return { kind: 'late', minutes: lateBy(text) };
  }
  if (/^what(?:'s| is| should| do)?\b.*\b(?:next|now|first|do)$/i.test(text)) return { kind: 'first' };
  if (/^(?:close|end|finish|wrap up) (?:the|my) day$|^good ?night$/i.test(text)) return { kind: 'close' };

  const move = /^(?:move|shift|push|reschedule) (.+?) (?:to|at|until) (.+)$/i.exec(text);
  const start = move && parseClock(move[2]);
  if (move && start !== null) return { kind: 'move', what: move[1].replace(/^(?:the|my) /i, ''), start: start as number };

  const focus = /^(?:start )?(?:to )?focus(?:ing)? on (.+)$/i.exec(text);
  if (focus) return { kind: 'focus', what: focus[1] };

  const water = /^(?:i )?(?:drank|drink|had|log)?\s*(\d{1,2}|an?|one|two|three|four|five|six)?\s*glass(?:es)?(?: of water)?$/i.exec(text);
  if (water) return { kind: 'water', glasses: Math.min(12, Math.max(1, count(water[1]))) };

  const steps = /^(?:i )?(?:walked|did|log)?\s*(\d[\d,]{0,6})\s*steps(?: today)?$/i.exec(text);
  if (steps && count(steps[1]) > 0) return { kind: 'steps', steps: count(steps[1]) };

  const reading = /^(?:i )?(?:read|log)\s*(\d{1,4})\s*pages?(?: today)?$/i.exec(text);
  if (reading && Number(reading[1]) > 0) return { kind: 'reading', pages: Number(reading[1]) };
  return null;
}
