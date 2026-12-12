import cozyVillageImg from '../assets/images/cozy_village_complete_1796909827407.jpg';
import dreamCityImg from '../assets/images/dream_city_diorama_1796831695159.jpg';
import enchantedForestImg from '../assets/images/magical_forest_diorama_1796831695206.jpg';
import oceanParadiseImg from '../assets/images/ocean_paradise_diorama_1796831695914.jpg';
import winterWonderlandImg from '../assets/images/winter_wonderland_diorama_1796909830597.jpg';
import zenGardenImg from '../assets/images/zen_garden_diorama_1796909831817.jpg';
import worldsJson from './worlds.json';
import {
  ArtworkDifficulty,
  WorldConfig,
  WorldId,
  WorldObjectConfig,
} from '../types';

export const WORLD_DIORAMA_IMAGES: Record<WorldId, string> = {
  'cozy-village': cozyVillageImg,
  'enchanted-forest': enchantedForestImg,
  'dream-city': dreamCityImg,
  'ocean-paradise': oceanParadiseImg,
  'winter-wonderland': winterWonderlandImg,
  'zen-garden': zenGardenImg,
};

export const WORLDS: WorldConfig[] = (worldsJson as WorldConfig[]).map((world) => ({
  ...world,
  dioramaImage: WORLD_DIORAMA_IMAGES[world.id],
}));

export const ALL_WORLD_IDS: WorldId[] = WORLDS.map((w) => w.id);

export function normalizeWorldId(rawId: string | undefined): WorldId {
  if (rawId === 'magical-forest') return 'enchanted-forest';
  const match = WORLDS.find((w) => w.id === rawId);
  return match ? match.id : 'cozy-village';
}

export function getWorldById(worldId: WorldId): WorldConfig {
  return WORLDS.find((w) => w.id === worldId) ?? WORLDS[0];
}

export function getAllWorldObjects(): WorldObjectConfig[] {
  return WORLDS.flatMap((w) => w.objects);
}

export function getWorldObjectById(objectId: string): WorldObjectConfig | undefined {
  for (const world of WORLDS) {
    const found = world.objects.find((obj) => obj.id === objectId);
    if (found) return found;
  }
  return undefined;
}

export function buildWorldObjectArtworkId(
  worldId: WorldId,
  objectId: string,
  difficulty: ArtworkDifficulty
): string {
  return `world:${worldId}:${objectId}:${difficulty}`;
}

export function parseWorldObjectArtworkId(
  artworkId: string
): { worldId: WorldId; objectId: string; difficulty: ArtworkDifficulty } | null {
  if (!artworkId.startsWith('world:')) return null;
  const parts = artworkId.split(':');
  if (parts.length !== 4) return null;
  const worldId = normalizeWorldId(parts[1]);
  const objectId = parts[2];
  const diff = parts[3] as ArtworkDifficulty;
  if (diff !== 'calm' && diff !== 'medium' && diff !== 'detailed') return null;
  return { worldId, objectId, difficulty: diff };
}

export function getWorldObjectsByArtworkId(artworkId: string): WorldObjectConfig[] {
  const parsed = parseWorldObjectArtworkId(artworkId);
  if (parsed) {
    const obj = getWorldObjectById(parsed.objectId);
    return obj ? [obj] : [];
  }
  return getAllWorldObjects().filter((obj) => obj.artworkId === artworkId);
}

export type WorldCompletionMap = Record<
  WorldId,
  { unlocked: number; total: number; percent: number; completed: boolean }
>;

export function getCompletedWorldCount(completionByWorld: WorldCompletionMap): number {
  let count = 0;
  for (const w of WORLDS) {
    if (completionByWorld[w.id]?.completed) count++;
  }
  return count;
}

/**
 * Evaluates a world's data-driven unlockRule against real user progress.
 * Never hardcoded per screen — adding a 7th world in worlds.json works automatically.
 */
export function isWorldUnlocked(
  world: WorldConfig,
  completionByWorld: WorldCompletionMap,
  isPremium = false
): boolean {
  if (isPremium) return true;
  const rule = world.unlockRule;
  if (rule.type === 'free') return true;
  if (rule.type === 'world-percent') {
    const ref = completionByWorld[rule.worldId];
    return (ref?.percent ?? 0) >= rule.minPercent;
  }
  if (rule.type === 'completed-worlds') {
    return getCompletedWorldCount(completionByWorld) >= rule.count;
  }
  return false;
}
