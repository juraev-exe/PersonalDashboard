import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MAX_FILE_BYTES, TIME_LIMIT_MS, readCalendarFile } from './readCalendarFile';

let worker: FakeWorker | undefined;

class FakeWorker {
  onmessage?: (e: { data: unknown }) => void;
  onerror?: (e: unknown) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    worker = this;
  }
}

/** Starts reading a file and waits until the worker has its text. */
async function begin() {
  const outcome = readCalendarFile(new File(['the text'], 'timetable.ics'));
  outcome.catch(() => {}); // Each test checks it; this only avoids an "unhandled" warning.
  await vi.waitFor(() => expect(worker?.postMessage).toHaveBeenCalledWith('the text'));
  return { outcome, worker: worker! };
}

beforeEach(() => {
  worker = undefined;
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('gives back what the worker read, and closes the worker', async () => {
  const { outcome, worker } = await begin();
  const parsed = { events: [], endsAt: null };
  worker.onmessage!({ data: { parsed } });
  expect(await outcome).toEqual(parsed);
  expect(worker.terminate).toHaveBeenCalled();
});

it('passes on why the worker refused a file', async () => {
  const { outcome, worker } = await begin();
  worker.onmessage!({ data: { problem: 'That is not a calendar file.' } });
  await expect(outcome).rejects.toThrow('That is not a calendar file.');
  expect(worker.terminate).toHaveBeenCalled();
});

it('stops a file that never finishes', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { outcome, worker } = await begin();
  await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS);
  await expect(outcome).rejects.toThrow('took too long to read');
  expect(worker.terminate).toHaveBeenCalled();
});

it('says so when the worker itself breaks', async () => {
  const { outcome, worker } = await begin();
  worker.onerror!(new Event('error'));
  await expect(outcome).rejects.toThrow('could not be read');
  expect(worker.terminate).toHaveBeenCalled();
});

it('refuses a file that is too large without reading it', async () => {
  const file = new File(['x'], 'huge.ics');
  Object.defineProperty(file, 'size', { value: MAX_FILE_BYTES + 1 });
  await expect(readCalendarFile(file)).rejects.toThrow('larger than 5 MB');
  expect(worker).toBeUndefined();
});
