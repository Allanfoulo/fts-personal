import type { Preferences } from "./database.ts";

export function profileDetails(preferences: Preferences) {
  if (preferences.firstName !== undefined) {
    return {
      firstName: preferences.firstName,
      lastName: preferences.lastName ?? "",
      preferredName: preferences.preferredName ?? "",
    };
  }
  const legacyName = preferences.name.trim();
  const parts = legacyName === "You" ? [] : legacyName.split(/\s+/);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
    preferredName: preferences.preferredName ?? "",
  };
}

export function profileFullName(preferences: Preferences) {
  const { firstName, lastName } = profileDetails(preferences);
  return [firstName, lastName].filter(Boolean).join(" ");
}

export function homeGreeting(preferences: Preferences, hour: number) {
  const { firstName, preferredName } = profileDetails(preferences);
  const time = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const greetingName = preferredName || firstName;
  return `Good ${time}${greetingName ? `, ${greetingName}` : ""}`;
}
