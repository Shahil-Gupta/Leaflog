import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { logDevWarning } from '../utils/devLog';

const UPDATE_FEED_URL_KEY = 'leaflog_update_feed_url';
const EVENT_DOWNLOAD_PROGRESS = 'LeafLogUpdateDownloadProgress';

export const DEFAULT_GITHUB_RELEASE_URL =
  'https://api.github.com/repos/Shahil-Gupta/leaflog-release-apk/releases/latest';

export interface InstalledAppInfo {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  canInstallPackages: boolean;
  isPlayStoreBuild?: boolean;
  supportedAbis?: string[];
}

export interface UpdateDownloadProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

export interface ApkVerificationResult {
  valid: boolean;
  reason?: string;
  versionName?: string;
  versionCode?: number;
}

export type UpdateCheckStatus =
  | 'UP_TO_DATE'
  | 'UPDATE_AVAILABLE'
  | 'DIRECT_APK'
  | 'NO_RELEASES'
  | 'ERROR';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  installed: InstalledAppInfo;
  feedUrl: string;
  latestVersion?: string;
  latestVersionCode?: number;
  apkUrl?: string;
  apkName?: string;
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
          versionName: normalizeVersionLabel(String(info.versionName || '1.0.0')) || '1.0.0',
          versionCode: Number(info.versionCode || 1),
          canInstallPackages: Boolean(info.canInstallPackages ?? true),
          isPlayStoreBuild: Boolean(info.isPlayStoreBuild ?? false),
          supportedAbis: Array.isArray(info.supportedAbis) ? info.supportedAbis : undefined,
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
    supportedAbis: ['arm64-v8a'],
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
  if (typeof extraUrl === 'string' && extraUrl.trim()) {
    return extraUrl.trim();
  }
  return DEFAULT_GITHUB_RELEASE_URL;
}

export async function setUpdateFeedUrl(url: string): Promise<string> {
  const cleaned = url.trim();
  if (!cleaned || cleaned === DEFAULT_GITHUB_RELEASE_URL) {
    await AsyncStorage.removeItem(UPDATE_FEED_URL_KEY);
    return DEFAULT_GITHUB_RELEASE_URL;
  }
  await AsyncStorage.setItem(UPDATE_FEED_URL_KEY, cleaned);
  return cleaned;
}

export function normalizeVersionLabel(raw: string): string {
  return (raw || '').replace(/^v/i, '').trim();
}

/**
 * Supports standard semver ("1.0.2") as well as lettered patch tags ("1.0.2a", "1.3.2s")
 * and optional +build suffix ("1.0.2+3" -> compares base "1.0.2").
 */
export function parseVersionToNumber(vName: string): number {
  const clean = normalizeVersionLabel(vName).split('+')[0].trim();
  const match = clean.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?([a-zA-Z])?/);
  if (!match) return 0;

  const major = parseInt(match[1], 10) || 0;
  const minor = parseInt(match[2] || '0', 10) || 0;
  const patch = parseInt(match[3] || '0', 10) || 0;
  const suffixChar = match[4] ? match[4].toLowerCase().charCodeAt(0) - 96 : 0;
  const clampedSuffix = suffixChar >= 1 && suffixChar <= 26 ? suffixChar : 0;

  return major * 1_000_000 + minor * 10_000 + patch * 100 + clampedSuffix;
}

export function compareVersions(a: string, b: string): number {
  const va = parseVersionToNumber(a);
  const vb = parseVersionToNumber(b);
  if (va > vb) return 1;
  if (va < vb) return -1;
  return 0;
}

function extractVersionCodeFromText(...sources: Array<string | undefined>): number | undefined {
  for (const text of sources) {
    if (!text) continue;
    const plusMatch = text.match(/\+(\d+)\b/);
    if (plusMatch) {
      const n = parseInt(plusMatch[1], 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
    const labelMatch = text.match(/(?:versionCode|version_code|buildNumber|build)\s*[:=#]\s*(\d+)/i);
    if (labelMatch) {
      const n = parseInt(labelMatch[1], 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
    const parenMatch = text.match(/\((\d+)\)/);
    if (parenMatch) {
      const n = parseInt(parenMatch[1], 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return undefined;
}

function pickApkAsset(
  assets: any[],
  supportedAbis: string[] = []
): { url?: string; name?: string; size?: number; versionJsonUrl?: string } {
  if (!Array.isArray(assets) || assets.length === 0) return {};

  const versionJsonAsset = assets.find(
    (a) => typeof a?.name === 'string' && a.name.toLowerCase() === 'version.json'
  );
  const versionJsonUrl =
    typeof versionJsonAsset?.browser_download_url === 'string'
      ? versionJsonAsset.browser_download_url
      : undefined;

  const apks = assets.filter(
    (a) =>
      typeof a?.browser_download_url === 'string' &&
      String(a.name || a.browser_download_url).toLowerCase().endsWith('.apk')
  );
  if (apks.length === 0) return { versionJsonUrl };

  for (const abi of supportedAbis) {
    const cleanAbi = (abi || '').toLowerCase().trim();
    if (!cleanAbi) continue;
    const exactMatch = apks.find((a) =>
      String(a.name || a.browser_download_url).toLowerCase().includes(cleanAbi)
    );
    if (exactMatch) {
      return {
        url: exactMatch.browser_download_url,
        name: exactMatch.name,
        size: typeof exactMatch.size === 'number' ? exactMatch.size : undefined,
        versionJsonUrl,
      };
    }
    if (cleanAbi === 'arm64-v8a') {
      const arm64Match = apks.find((a) =>
        String(a.name || a.browser_download_url).toLowerCase().includes('arm64')
      );
      if (arm64Match) {
        return {
          url: arm64Match.browser_download_url,
          name: arm64Match.name,
          size: typeof arm64Match.size === 'number' ? arm64Match.size : undefined,
          versionJsonUrl,
        };
      }
    }
  }

  const arm64 = apks.find((a) => /arm64/i.test(String(a.name || a.browser_download_url)));
  const universal = apks.find((a) => /universal/i.test(String(a.name || a.browser_download_url)));
  const chosen = arm64 || universal || apks[0];
  return {
    url: chosen.browser_download_url,
    name: chosen.name,
    size: typeof chosen.size === 'number' ? chosen.size : undefined,
    versionJsonUrl,
  };
}

export async function checkForAppUpdate(overrideUrl?: string): Promise<UpdateCheckResult> {
  const installed = await getInstalledAppInfo();
  const feedUrl =
    overrideUrl !== undefined
      ? overrideUrl.trim() || DEFAULT_GITHUB_RELEASE_URL
      : await getUpdateFeedUrl();

  if (installed.isPlayStoreBuild) {
    return {
      status: 'UP_TO_DATE',
      installed,
      feedUrl,
      latestVersion: installed.versionName,
      latestVersionCode: installed.versionCode,
      message: 'Updates for this build are managed through Google Play.',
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

    if (res.status === 404 && feedUrl.includes('api.github.com/repos/')) {
      return {
        status: 'NO_RELEASES',
        installed,
        feedUrl,
        message:
          'No release published yet in Shahil-Gupta/leaflog-release-apk. Publish a GitHub Release with your arm64-v8a APK to enable 1-tap updates.',
      };
    }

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
    let apkName: string | undefined;
    let sizeBytes: number | undefined;
    let releaseNotes: string | undefined;

    if (typeof data?.tag_name === 'string' || Array.isArray(data?.assets)) {
      const rawTag = String(data.tag_name || data.name || '');
      latestVersion = normalizeVersionLabel(rawTag).split('+')[0].replace(/\(.*\)$/, '').trim();

      const asset = pickApkAsset(data.assets || [], installed.supportedAbis || ['arm64-v8a']);
      apkUrl = asset.url;
      apkName = asset.name;
      sizeBytes = asset.size;
      releaseNotes = typeof data.body === 'string' ? data.body.trim() : undefined;

      // Support version.json inside the release assets for explicit versionCode + versionName control
      if (asset.versionJsonUrl) {
        try {
          const vRes = await fetchWithTimeout(asset.versionJsonUrl, {}, 5000);
          if (vRes.ok) {
            const vJson = await vRes.json();
            const jsonVer = vJson?.versionName || vJson?.version;
            if (jsonVer) latestVersion = normalizeVersionLabel(String(jsonVer));
            const jsonCode = Number(vJson?.versionCode ?? vJson?.buildNumber ?? vJson?.build);
            if (Number.isFinite(jsonCode) && jsonCode > 0) latestVersionCode = jsonCode;
            if (!releaseNotes && typeof vJson?.releaseNotes === 'string') {
              releaseNotes = vJson.releaseNotes.trim();
            }
          }
        } catch (err) {
          logDevWarning('fetchReleaseVersionJson', err);
        }
      }

      if (latestVersionCode === undefined) {
        latestVersionCode = extractVersionCodeFromText(rawTag, data.name, releaseNotes);
      }
    } else {
      latestVersion = normalizeVersionLabel(
        String(data.version || data.versionName || data.latestVersion || '')
      );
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
    const codeIsNewer =
      latestVersionCode !== undefined && latestVersionCode > installed.versionCode;
    const isNewer =
      Boolean(apkUrl) && (versionCmp > 0 || (versionCmp >= 0 && codeIsNewer));

    if (isNewer) {
      return {
        status: 'UPDATE_AVAILABLE',
        installed,
        feedUrl,
        latestVersion,
        latestVersionCode,
        apkUrl,
        apkName,
        sizeBytes,
        releaseNotes,
        message:
          releaseNotes ||
          `LeafLog v${latestVersion}${latestVersionCode ? ` (Build ${latestVersionCode})` : ''} is available to download and install.`,
      };
    }

    return {
      status: 'UP_TO_DATE',
      installed,
      feedUrl,
      latestVersion: latestVersion || installed.versionName,
      latestVersionCode: latestVersionCode ?? installed.versionCode,
      apkUrl,
      apkName,
      sizeBytes,
      releaseNotes,
      message:
        'You are enjoying the latest version of LeafLog with all current features & improvements.',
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

export async function verifyDownloadedApk(filePath: string): Promise<ApkVerificationResult> {
  const native = getNativeModule();
  if (Platform.OS !== 'android' || !native?.verifyApkFile) {
    return { valid: true };
  }
  try {
    return await native.verifyApkFile(filePath);
  } catch (err: any) {
    return { valid: false, reason: err?.message || 'Could not verify downloaded APK.' };
  }
}

export async function canInstallApkPackages(): Promise<boolean> {
  const native = getNativeModule();
  if (Platform.OS !== 'android' || !native?.canInstallPackages) return true;
  try {
    return Boolean(await native.canInstallPackages());
  } catch {
    return false;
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
