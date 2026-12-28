import { useDayStore } from '../../stores/dayStore';

/** Shown while the browser refuses to save what was logged, for example because its storage is full. */
export default function DaySaveNotice() {
  const saveFailed = useDayStore((s) => s.saveFailed);
  if (!saveFailed) return null;
  return (
    <div role="alert" className="tendly-subtile px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-foreground">
      <p>
        Your latest entries could not be saved in this browser and will be gone when you close or reload the page. Its storage may be full or blocked.
      </p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => useDayStore.getState().saveAgain()}>Try again</button>
    </div>
  );
}
