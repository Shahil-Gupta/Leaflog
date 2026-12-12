import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { logDevWarning } from '../utils/devLog';

const UPDATE_FEED_URL_KEY = 'leaflog_update_feed_url';
const EVENT_DOWNLOAD_PROGRESS = 'LeafLogUpdateDownloadProgress';

export interface InstalledAppInfo {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  canInstallPackages: boolean;
}

export interface UpdateDownloadProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

export type UpdateCheckStatus =
  | 'UP_TO_DATE'
  | 'UPDATE_AVAILABLE'
  | 'DIRECT_APK'
  | 'NOT_CONFIGURED'
  | 'ERROR';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  installed: InstalledAppInfo;
  feedUrl: string;
  latestVersion?: string;
  latestVersionCode?: number;
  apkUrl?: string;
  sizeBytes?: number;
  releaseNotes?: string;
  message: string;
}

function getNativeModule(): any {
  return NativeModules.LeafLogNative || null;
}

export async function getInstalledAppInfo(): Promise<InstalledAppInfo> {
  const native = getNativeModule();
  if (Platform.OS === 'android' && native?.getAppVersionInfo) {
    try {
      const info = await native.getAppVersionInfo();
      if (info) {
        return {
          appName: String(info.appName || 'LeafLog'),
          packageName: String(info.packageName || 'com.reading.leaflog'),
          versionName: String(info.versionName || '1.0.0'),
          versionCode: Number(info.versionCode || 1),
          canInstallPackages: Boolean(info.canInstallPackages ?? true),
        };
      }
    } catch (err) {
      logDevWarning('getAppVersionInfo', err);
    }
  }

  return {
    appName: Constants.expoConfig?.name || 'LeafLog',
    packageName: Constants.expoConfig?.android?.package || 'com.reading.leaflog',
    versionName: Constants.expoConfig?.version || '1.0.0',
    versionCode: 1,
    canInstallPackages: true,
  };
}

export async function getUpdateFeedUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(UPDATE_FEED_URL_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch (err) {
    logDevWarning('getUpdateFeedUrl', err);
  }
  const extraUrl = (Constants.expoConfig?.extra as any)?.updateFeedUrl;
  return typeof extraUrl === 'string' ? extraUrl.trim() : '';
}

export async function setUpdateFeedUrl(url: string): Promise<string> {
  const cleaned = url.trim();
  if (!cleaned) {
    await AsyncStorage.removeItem(UPDATE_FEED_URL_KEY);
    return '';
  }
  await AsyncStorage.setItem(UPDATE_FEED_URL_KEY, cleaned);
  return cleaned;
}

function parseVersionParts(raw: string): number[] {
  const cleaned = raw.trim().replace(/^v/i, '').split(/[-+]/)[0];
  return cleaned.split('.').map((p) => {
    const num = parseInt(p.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(num) ? num : 0;
  });
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function pickApkAsset(assets: any[]): { url?: string; size?: number } {
  if (!Array.isArray(assets) || assets.length === 0) return {};
  const apks = assets.filter(
    (a) => typeof a?.browser_download_url === 'string' && a.browser_download_url.toLowerCase().endsWith('.apk')
  );
  if (apks.length === 0) return {};
  const arm64 = apks.find((a) => /arm64/i.test(String(a.name || a.browser_download_url)));
  const chosen = arm64 || apks[0];
  return {
    url: chosen.browser_download_url,
    size: typeof chosen.size === 'number' ? chosen.size : undefined,
  };
}

export async function checkForAppUpdate(overrideUrl?: string): Promise<UpdateCheckResult> {
  const installed = await getInstalledAppInfo();
  const feedUrl = overrideUrl !== undefined ? overrideUrl.trim() : await getUpdateFeedUrl();

  if (!feedUrl) {
    return {
      status: 'NOT_CONFIGURED',
      installed,
      feedUrl: '',
      message: `You are running LeafLog v${installed.versionName} (Build ${installed.versionCode}). Add an update manifest URL or direct APK link below to check & download updates in-app.`,
    };
  }

  if (!/^https?:\/\//i.test(feedUrl)) {
    return {
      status: 'ERROR',
      installed,
      feedUrl,
      message: 'Update URL must start with https:// or http://.',
    };
  }

  if (/\.apk(\?.*)?$/i.test(feedUrl)) {
    let sizeBytes: number | undefined;
    try {
      const headRes = await fetchWithTimeout(feedUrl, { method: 'HEAD' }, 6000);
      const cl = headRes.headers.get('content-length');
      if (cl) {
        const parsed = parseInt(cl, 10);
        if (Number.isFinite(parsed) && parsed > 0) sizeBytes = parsed;
      }
    } catch (err) {
      logDevWarning('directApkHead', err);
    }

    return {
      status: 'DIRECT_APK',
      installed,
      feedUrl,
      apkUrl: feedUrl,
      sizeBytes,
      message: 'Direct APK download link is ready. Tap Download APK to fetch and install.',
    };
  }

  try {
    const res = await fetchWithTimeout(
      feedUrl,
      {
        headers: {
          Accept: 'application/vnd.github+json, application/json',
          'User-Agent': 'LeafLogApp/1.0',
        },
      },
      10000
    );
    if (!res.ok) {
      return {
        status: 'ERROR',
        installed,
        feedUrl,
        message: `Update check failed (HTTP ${res.status}).`,
      };
    }

    const data = await res.json();

    let latestVersion: string | undefined;
    let latestVersionCode: number | undefined;
    let apkUrl: string | undefined;
    let sizeBytes: number | undefined;
    let releaseNotes: string | undefined;

    if (typeof data?.tag_name === 'string' || Array.isArray(data?.assets)) {
      latestVersion = String(data.tag_name || data.name || '').replace(/^v/i, '');
      const asset = pickApkAsset(data.assets);
      apkUrl = asset.url;
      sizeBytes = asset.size;
      releaseNotes = typeof data.body === 'string' ? data.body.trim() : undefined;
    } else {
      latestVersion = String(
        data.version || data.versionName || data.latestVersion || ''
      ).replace(/^v/i, '');
      const rawCode = data.versionCode ?? data.buildNumber ?? data.build;
      if (rawCode !== undefined && rawCode !== null) {
        const parsedCode = Number(rawCode);
        if (Number.isFinite(parsedCode)) latestVersionCode = parsedCode;
      }
      apkUrl = data.apkUrl || data.downloadUrl || data.url;
      if (typeof data.sizeBytes === 'number') sizeBytes = data.sizeBytes;
      releaseNotes =
        typeof data.releaseNotes === 'string'
          ? data.releaseNotes.trim()
          : typeof data.notes === 'string'
            ? data.notes.trim()
            : undefined;
    }

    const versionCmp = latestVersion ? compareVersions(latestVersion, installed.versionName) : 0;
    const isNewer =
      versionCmp > 0 ||
      (versionCmp === 0 &&
        latestVersionCode !== undefined &&
        latestVersionCode > installed.versionCode);

    if (isNewer) {
      return {
        status: 'UPDATE_AVAILABLE',
        installed,
        feedUrl,
        latestVersion,
        latestVersionCode,
        apkUrl,
        sizeBytes,
        releaseNotes,
        message: releaseNotes || `LeafLog v${latestVersion} is available to download and install.`,
      };
    }

    return {
      status: 'UP_TO_DATE',
      installed,
      feedUrl,
      latestVersion: latestVersion || installed.versionName,
      latestVersionCode: latestVersionCode ?? installed.versionCode,
      apkUrl,
      sizeBytes,
      releaseNotes,
      message: 'You are enjoying the latest version of LeafLog with all current features & improvements.',
    };
  } catch (err: any) {
    return {
      status: 'ERROR',
      installed,
      feedUrl,
      message: err?.message || 'Could not reach the update server.',
    };
  }
}

export async function downloadApkUpdate(
  apkUrl: string,
  onProgress: (progress: UpdateDownloadProgress) => void
): Promise<{ filePath: string; sizeBytes: number }> {
  const native = getNativeModule();
  if (Platform.OS !== 'android' || !native?.downloadApk) {
    throw new Error('In-app APK download is only supported on Android.');
  }

  const emitter = new NativeEventEmitter(native);
  const sub = emitter.addListener(EVENT_DOWNLOAD_PROGRESS, (evt: any) => {
    onProgress({
      downloadedBytes: Number(evt?.downloadedBytes || 0),
      totalBytes: Number(evt?.totalBytes || 0),
      percent: Number(evt?.percent || 0),
    });
  });

  try {
    const res = await native.downloadApk(apkUrl);
    return {
      filePath: String(res.filePath),
      sizeBytes: Number(res.sizeBytes || 0),
    };
  } finally {
    sub.remove();
  }
}

export async function installApkUpdate(
  filePath: string
): Promise<'STARTED' | 'NEEDS_PERMISSION'> {
  const native = getNativeModule();
  if (Platform.OS !== 'android' || !native?.installApk) {
    throw new Error('APK installation is only supported on Android.');
  }
  const status = await native.installApk(filePath);
  return status === 'NEEDS_PERMISSION' ? 'NEEDS_PERMISSION' : 'STARTED';
}

export function formatMegabytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0.0';
  return (bytes / (1024 * 1024)).toFixed(1);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
