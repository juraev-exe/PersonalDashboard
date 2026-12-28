import { isAndroidApp } from './platform';

/** Gives the person a file: a download, or on Android the share sheet, which can save it anywhere. */
export async function saveFile(name: string, text: string, type: string): Promise<void> {
  if (isAndroidApp) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: name, files: [uri] });
    } catch (e) {
      // Closing the share sheet is not a problem.
      if (!/cancel/i.test(String((e as Error)?.message))) throw e;
    }
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Not at once: some browsers start reading it a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
