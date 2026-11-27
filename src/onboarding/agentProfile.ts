import * as SecureStore from 'expo-secure-store';

const defaultAgentName = 'Field';

export function normalizeAgentName(name: string) {
  const value = name.trim().replace(/\s+/g, ' ');
  return Array.from(value).slice(0, 40).join('') || defaultAgentName;
}

function profileKey(accountId: string) {
  const encoded = Array.from(accountId, (character) => character.codePointAt(0)?.toString(16)).join('-');
  return `mmg.field.agent.${encoded}`;
}

export async function loadAgentName(accountId: string) {
  const storedName = await SecureStore.getItemAsync(profileKey(accountId));
  return storedName === null ? null : normalizeAgentName(storedName);
}

export async function saveAgentName(accountId: string, name: string) {
  const normalized = normalizeAgentName(name);
  await SecureStore.setItemAsync(profileKey(accountId), normalized);
  return normalized;
}
