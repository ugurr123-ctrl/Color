import { decodePixelArtworkJson } from '../engine/pixelArtworkLoader';
import { DecodedPixelArtwork, PixelArtworkJson } from '../types';
import cozyFireplacePixel32 from './catalog/cozyFireplacePixel32.json';
import cozyFireplacePixel64 from './catalog/cozyFireplacePixel.json';
import cozyFireplacePixel128 from './catalog/cozyFireplacePixel128.json';

// Cute Animals (4 artworks x 3 optimized resolutions)
import pixelSleepyCat32 from './catalog/pixel/pixel-sleepy-cat-32.json';
import pixelSleepyCat64 from './catalog/pixel/pixel-sleepy-cat-64.json';
import pixelSleepyCat128 from './catalog/pixel/pixel-sleepy-cat-128.json';
import pixelRedPanda32 from './catalog/pixel/pixel-red-panda-32.json';
import pixelRedPanda64 from './catalog/pixel/pixel-red-panda-64.json';
import pixelRedPanda128 from './catalog/pixel/pixel-red-panda-128.json';
import pixelCozyCorgi32 from './catalog/pixel/pixel-cozy-corgi-32.json';
import pixelCozyCorgi64 from './catalog/pixel/pixel-cozy-corgi-64.json';
import pixelCozyCorgi128 from './catalog/pixel/pixel-cozy-corgi-128.json';
import pixelTeacupBunny32 from './catalog/pixel/pixel-teacup-bunny-32.json';
import pixelTeacupBunny64 from './catalog/pixel/pixel-teacup-bunny-64.json';
import pixelTeacupBunny128 from './catalog/pixel/pixel-teacup-bunny-128.json';

// Cozy Life (4 artworks x 3 optimized resolutions)
import pixelRainyDesk32 from './catalog/pixel/pixel-rainy-desk-32.json';
import pixelRainyDesk64 from './catalog/pixel/pixel-rainy-desk-64.json';
import pixelRainyDesk128 from './catalog/pixel/pixel-rainy-desk-128.json';
import pixelBookshelfNook32 from './catalog/pixel/pixel-bookshelf-nook-32.json';
import pixelBookshelfNook64 from './catalog/pixel/pixel-bookshelf-nook-64.json';
import pixelBookshelfNook128 from './catalog/pixel/pixel-bookshelf-nook-128.json';
import pixelBakeryPorch32 from './catalog/pixel/pixel-bakery-porch-32.json';
import pixelBakeryPorch64 from './catalog/pixel/pixel-bakery-porch-64.json';
import pixelBakeryPorch128 from './catalog/pixel/pixel-bakery-porch-128.json';
import pixelVinylCorner32 from './catalog/pixel/pixel-vinyl-corner-32.json';
import pixelVinylCorner64 from './catalog/pixel/pixel-vinyl-corner-64.json';
import pixelVinylCorner128 from './catalog/pixel/pixel-vinyl-corner-128.json';

// Fantasy (3 artworks x 3 optimized resolutions)
import pixelCrystalDragon32 from './catalog/pixel/pixel-crystal-dragon-32.json';
import pixelCrystalDragon64 from './catalog/pixel/pixel-crystal-dragon-64.json';
import pixelCrystalDragon128 from './catalog/pixel/pixel-crystal-dragon-128.json';
import pixelMushroomCottage32 from './catalog/pixel/pixel-mushroom-cottage-32.json';
import pixelMushroomCottage64 from './catalog/pixel/pixel-mushroom-cottage-64.json';
import pixelMushroomCottage128 from './catalog/pixel/pixel-mushroom-cottage-128.json';
import pixelPotionShelf32 from './catalog/pixel/pixel-potion-shelf-32.json';
import pixelPotionShelf64 from './catalog/pixel/pixel-potion-shelf-64.json';
import pixelPotionShelf128 from './catalog/pixel/pixel-potion-shelf-128.json';

// Food & Drinks (3 artworks x 3 optimized resolutions)
import pixelStrawberryCake32 from './catalog/pixel/pixel-strawberry-cake-32.json';
import pixelStrawberryCake64 from './catalog/pixel/pixel-strawberry-cake-64.json';
import pixelStrawberryCake128 from './catalog/pixel/pixel-strawberry-cake-128.json';
import pixelMatchaLatte32 from './catalog/pixel/pixel-matcha-latte-32.json';
import pixelMatchaLatte64 from './catalog/pixel/pixel-matcha-latte-64.json';
import pixelMatchaLatte128 from './catalog/pixel/pixel-matcha-latte-128.json';
import pixelRamenBowl32 from './catalog/pixel/pixel-ramen-bowl-32.json';
import pixelRamenBowl64 from './catalog/pixel/pixel-ramen-bowl-64.json';
import pixelRamenBowl128 from './catalog/pixel/pixel-ramen-bowl-128.json';

// Nature (3 artworks x 3 optimized resolutions)
import pixelSakuraBridge32 from './catalog/pixel/pixel-sakura-bridge-32.json';
import pixelSakuraBridge64 from './catalog/pixel/pixel-sakura-bridge-64.json';
import pixelSakuraBridge128 from './catalog/pixel/pixel-sakura-bridge-128.json';
import pixelSunflowerField32 from './catalog/pixel/pixel-sunflower-field-32.json';
import pixelSunflowerField64 from './catalog/pixel/pixel-sunflower-field-64.json';
import pixelSunflowerField128 from './catalog/pixel/pixel-sunflower-field-128.json';
import pixelLighthouseCove32 from './catalog/pixel/pixel-lighthouse-cove-32.json';
import pixelLighthouseCove64 from './catalog/pixel/pixel-lighthouse-cove-64.json';
import pixelLighthouseCove128 from './catalog/pixel/pixel-lighthouse-cove-128.json';

// Seasonal (3 artworks x 3 optimized resolutions)
import pixelAutumnLantern32 from './catalog/pixel/pixel-autumn-lantern-32.json';
import pixelAutumnLantern64 from './catalog/pixel/pixel-autumn-lantern-64.json';
import pixelAutumnLantern128 from './catalog/pixel/pixel-autumn-lantern-128.json';
import pixelWinterCabin32 from './catalog/pixel/pixel-winter-cabin-32.json';
import pixelWinterCabin64 from './catalog/pixel/pixel-winter-cabin-64.json';
import pixelWinterCabin128 from './catalog/pixel/pixel-winter-cabin-128.json';
import pixelSpringPicnic32 from './catalog/pixel/pixel-spring-picnic-32.json';
import pixelSpringPicnic64 from './catalog/pixel/pixel-spring-picnic-64.json';
import pixelSpringPicnic128 from './catalog/pixel/pixel-spring-picnic-128.json';

/**
 * Production consumer Pixel Color templates across visually optimized
 * Easy (32x32), Medium (64x64), and Detailed (128x128) resolutions.
 * Legacy primitive pixel templates are retained strictly as internal engine
 * test fixtures in `src/data/testFixtures.ts`.
 */
const RAW_JSON_ARTWORKS: PixelArtworkJson[] = [
  cozyFireplacePixel32 as PixelArtworkJson,
  cozyFireplacePixel64 as PixelArtworkJson,
  cozyFireplacePixel128 as PixelArtworkJson,

  // Cute Animals (4)
  pixelSleepyCat32 as PixelArtworkJson,
  pixelSleepyCat64 as PixelArtworkJson,
  pixelSleepyCat128 as PixelArtworkJson,
  pixelRedPanda32 as PixelArtworkJson,
  pixelRedPanda64 as PixelArtworkJson,
  pixelRedPanda128 as PixelArtworkJson,
  pixelCozyCorgi32 as PixelArtworkJson,
  pixelCozyCorgi64 as PixelArtworkJson,
  pixelCozyCorgi128 as PixelArtworkJson,
  pixelTeacupBunny32 as PixelArtworkJson,
  pixelTeacupBunny64 as PixelArtworkJson,
  pixelTeacupBunny128 as PixelArtworkJson,

  // Cozy Life (4)
  pixelRainyDesk32 as PixelArtworkJson,
  pixelRainyDesk64 as PixelArtworkJson,
  pixelRainyDesk128 as PixelArtworkJson,
  pixelBookshelfNook32 as PixelArtworkJson,
  pixelBookshelfNook64 as PixelArtworkJson,
  pixelBookshelfNook128 as PixelArtworkJson,
  pixelBakeryPorch32 as PixelArtworkJson,
  pixelBakeryPorch64 as PixelArtworkJson,
  pixelBakeryPorch128 as PixelArtworkJson,
  pixelVinylCorner32 as PixelArtworkJson,
  pixelVinylCorner64 as PixelArtworkJson,
  pixelVinylCorner128 as PixelArtworkJson,

  // Fantasy (3)
  pixelCrystalDragon32 as PixelArtworkJson,
  pixelCrystalDragon64 as PixelArtworkJson,
  pixelCrystalDragon128 as PixelArtworkJson,
  pixelMushroomCottage32 as PixelArtworkJson,
  pixelMushroomCottage64 as PixelArtworkJson,
  pixelMushroomCottage128 as PixelArtworkJson,
  pixelPotionShelf32 as PixelArtworkJson,
  pixelPotionShelf64 as PixelArtworkJson,
  pixelPotionShelf128 as PixelArtworkJson,

  // Food & Drinks (3)
  pixelStrawberryCake32 as PixelArtworkJson,
  pixelStrawberryCake64 as PixelArtworkJson,
  pixelStrawberryCake128 as PixelArtworkJson,
  pixelMatchaLatte32 as PixelArtworkJson,
  pixelMatchaLatte64 as PixelArtworkJson,
  pixelMatchaLatte128 as PixelArtworkJson,
  pixelRamenBowl32 as PixelArtworkJson,
  pixelRamenBowl64 as PixelArtworkJson,
  pixelRamenBowl128 as PixelArtworkJson,

  // Nature (3)
  pixelSakuraBridge32 as PixelArtworkJson,
  pixelSakuraBridge64 as PixelArtworkJson,
  pixelSakuraBridge128 as PixelArtworkJson,
  pixelSunflowerField32 as PixelArtworkJson,
  pixelSunflowerField64 as PixelArtworkJson,
  pixelSunflowerField128 as PixelArtworkJson,
  pixelLighthouseCove32 as PixelArtworkJson,
  pixelLighthouseCove64 as PixelArtworkJson,
  pixelLighthouseCove128 as PixelArtworkJson,

  // Seasonal (3)
  pixelAutumnLantern32 as PixelArtworkJson,
  pixelAutumnLantern64 as PixelArtworkJson,
  pixelAutumnLantern128 as PixelArtworkJson,
  pixelWinterCabin32 as PixelArtworkJson,
  pixelWinterCabin64 as PixelArtworkJson,
  pixelWinterCabin128 as PixelArtworkJson,
  pixelSpringPicnic32 as PixelArtworkJson,
  pixelSpringPicnic64 as PixelArtworkJson,
  pixelSpringPicnic128 as PixelArtworkJson,
];

export const PIXEL_TEMPLATES: Record<string, DecodedPixelArtwork> = Object.fromEntries(
  RAW_JSON_ARTWORKS.map((json) => [json.id, decodePixelArtworkJson(json)])
);

/**
 * Allows dynamically registering any new JSON pixel artwork definition at runtime
 * without modifying the Pixel Color rendering engine.
 */
export function registerPixelArtworkJson(json: PixelArtworkJson): DecodedPixelArtwork {
  const decoded = decodePixelArtworkJson(json);
  PIXEL_TEMPLATES[decoded.id] = decoded;
  return decoded;
}

export function unregisterPixelTemplate(templateId: string): void {
  delete PIXEL_TEMPLATES[templateId];
}
