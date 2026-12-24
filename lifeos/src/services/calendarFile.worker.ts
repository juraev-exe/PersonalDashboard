// Runs in the background: see readCalendarFile.ts.
import { parseCalendarFile } from './calendarFile';
import type { CalendarFileReply } from './readCalendarFile';

const reply = (message: CalendarFileReply) => self.postMessage(message);

self.onmessage = ({ data }: MessageEvent<string>) => {
  try {
    reply({ parsed: parseCalendarFile(data) });
  } catch (error) {
    reply({ problem: (error as Error).message });
  }
};
