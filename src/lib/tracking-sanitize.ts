import type { IAppSettings, ITrackingSettings } from "@/models/app-setting";

/**
 * Removes server-only tracking secrets (`metaCapiAccessToken`, `metaTestEventCode`,
 * `ga4ApiSecret`) before sending `AppSetting` to the public storefront or
 * non-admin API callers.
 */
export function sanitizeTrackingForPublic(
  tracking?: ITrackingSettings | null
): ITrackingSettings | undefined {
  if (!tracking) return undefined;

  const {
    metaCapiAccessToken: _capiToken,
    metaTestEventCode: _testCode,
    ga4ApiSecret: _ga4Secret,
    ...publicFields
  } = tracking;

  return publicFields;
}

export function sanitizeSettingsForPublic<T extends Partial<IAppSettings> | null>(
  settings: T
): T {
  if (!settings || !settings.tracking) return settings;

  return {
    ...settings,
    tracking: sanitizeTrackingForPublic(settings.tracking),
  };
}
