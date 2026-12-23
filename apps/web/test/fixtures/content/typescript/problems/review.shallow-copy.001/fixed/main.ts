export interface Settings {
  language: string;
  alerts: { email: boolean; push: boolean };
}

export const defaults: Settings = {
  language: "en",
  alerts: { email: true, push: true },
};

export function settingsFor(language: string, quiet: boolean): Settings {
  const settings = {
    ...defaults,
    language,
    alerts: { ...defaults.alerts },
  };
  if (quiet) {
    settings.alerts.push = false;
  }
  return settings;
}
