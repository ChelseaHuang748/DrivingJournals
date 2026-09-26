import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import {
  buildAppBackup,
  serializeAppBackup,
} from "@/lib/backup/export-data";
import { importAppBackup, parseAppBackup } from "@/lib/backup/import-data";
import type { ImportMode, ImportResult } from "@/lib/backup/types";

function backupFilename(exportedAt: number): string {
  const stamp = new Date(exportedAt).toISOString().slice(0, 10);
  return `driving-journal-backup-${stamp}.json`;
}

export async function exportAndShareBackup(): Promise<{
  journeyCount: number;
}> {
  const backup = await buildAppBackup();
  const json = serializeAppBackup(backup);
  const filename = backupFilename(backup.exportedAt);

  if (Platform.OS === "web") {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return { journeyCount: backup.journeys.length };
  }

  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    throw new Error("File cache is unavailable on this device.");
  }

  const uri = `${cacheDir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, json, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error("Sharing is not available on this device.");
  }

  await Sharing.shareAsync(uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle: "Export Driving Journal backup",
  });

  return { journeyCount: backup.journeys.length };
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "application/json",
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  return result.assets[0]?.uri ?? null;
}

export async function readBackupFromUri(uri: string): Promise<string> {
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
}

export async function importBackupFromUri(
  uri: string,
  mode: ImportMode,
  options?: { importSettings?: boolean },
): Promise<ImportResult> {
  const raw = await readBackupFromUri(uri);
  const backup = parseAppBackup(raw);
  return importAppBackup(backup, mode, options);
}
