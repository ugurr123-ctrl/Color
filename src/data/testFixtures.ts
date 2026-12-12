import { decodePixelArtworkJson } from '../engine/pixelArtworkLoader';
import { DecodedPixelArtwork, PixelArtworkJson, SvgCanvasTemplate } from '../types';
import { SVG_TEMPLATES as LEGACY_SVG_FIXTURES } from './testFixturesSvg';
import cozyFireplaceHighComplexity729 from './fixtures/cozyFireplaceHighComplexity729.json';
import gingerKitten16 from './pixelArtworks/pixel_ginger_kitten_16.json';
import matchaLatte16 from './pixelArtworks/pixel_matcha_latte_16.json';
import moonlitLantern32 from './pixelArtworks/pixel_moonlit_lantern_32.json';
import wisteriaCottage64 from './pixelArtworks/pixel_wisteria_cottage_64.json';
import starlightSanctuary128 from './pixelArtworks/pixel_starlight_sanctuary_128.json';

/**
 * Internal coloring engine test fixtures.
 * Retained strictly for engine unit/regression verification (region detection,
 * high-density stress testing, Living Art layers, pixel bitsets, Art Color textures)
 * and excluded from the consumer-facing Colorlune artwork catalog.
 */
export const TEST_FIXTURE_SVG_TEMPLATES: Record<string, SvgCanvasTemplate> = {
  ...LEGACY_SVG_FIXTURES,
};

/**
 * Archived 729-region / 34-color dense stress-test version of Cozy Fireplace.
 * Kept strictly as an internal engine stress fixture, not consumer catalog content.
 */
export const TEST_FIXTURE_HIGH_COMPLEXITY_SVG_TEMPLATES: Record<string, SvgCanvasTemplate> = {
  'cozy-fireplace-729': cozyFireplaceHighComplexity729 as SvgCanvasTemplate,
};

const LEGACY_PIXEL_FIXTURE_JSONS: PixelArtworkJson[] = [
  gingerKitten16 as PixelArtworkJson,
  matchaLatte16 as PixelArtworkJson,
  moonlitLantern32 as PixelArtworkJson,
  wisteriaCottage64 as PixelArtworkJson,
  starlightSanctuary128 as PixelArtworkJson,
];

export const TEST_FIXTURE_PIXEL_TEMPLATES: Record<string, DecodedPixelArtwork> = Object.fromEntries(
  LEGACY_PIXEL_FIXTURE_JSONS.map((json) => [json.id, decodePixelArtworkJson(json)])
);
