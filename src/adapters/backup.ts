import { Capacitor } from '@capacitor/core';
import type { State } from '../domain/types';
export async function exportBackup(state: State) {
  const text = JSON.stringify(state, null, 2),
    name = `signtalk-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const result = await Filesystem.writeFile({
      path: name,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({
        title: 'SignTalk backup',
        url: result.uri,
        dialogTitle: 'Save your SignTalk backup',
      });
    } finally {
      await Filesystem.deleteFile({ path: name, directory: Directory.Cache }).catch(() => {});
    }
  } else {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
