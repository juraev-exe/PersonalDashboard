// ============================================
// LifeOS — Reads an .ics file without freezing the page
// ============================================
// Some repeat rules ("every day, only on 30 February") keep the calendar library searching
// forever. Only a worker can be stopped from outside, so the file is read in one.

import type { ParsedCalendarFile } from './calendarFile';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const TIME_LIMIT_MS = 20_000;

/** What the worker answers: the events, or why it refused the file. */
export type CalendarFileReply = { parsed: ParsedCalendarFile } | { problem: string };

/** Rejects with a message that can be shown as it is. */
export async function readCalendarFile(file: File): Promise<ParsedCalendarFile> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That file is larger than 5 MB. Export a shorter period and try again.');
  }
  const text = await file.text();
  const worker = new Worker(new URL('./calendarFile.worker.ts', import.meta.url), { type: 'module' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<ParsedCalendarFile>((resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('That file took too long to read, so nothing was added.')),
        TIME_LIMIT_MS
      );
      worker.onmessage = ({ data }: MessageEvent<CalendarFileReply>) =>
        'parsed' in data ? resolve(data.parsed) : reject(new Error(data.problem));
      worker.onerror = () => reject(new Error('That file could not be read. Reload the page and try again.'));
      worker.postMessage(text);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
