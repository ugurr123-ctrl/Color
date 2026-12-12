import { SvgCanvasTemplate } from '../types';
import cozyFireplaceEasyTemplate from './catalog/cozyFireplaceEasy.json';
import cozyFireplaceMediumTemplate from './catalog/cozyFireplaceMedium.json';
import cozyFireplaceHardTemplate from './catalog/cozyFireplaceHard.json';

/**
 * Production consumer SVG paint-by-number & Living Art templates.
 * All consumer artworks are processed from detailed full-color illustrations
 * through Colorlune's Artwork Factory topological vectorization pipeline,
 * tuned for comfortable, uncluttered mobile coloring.
 *
 * Legacy primitive geometric drawings and the high-density 729-region stress
 * version are archived strictly as internal engine test fixtures in
 * `src/data/testFixtures.ts`.
 */
export const SVG_TEMPLATES: Record<string, SvgCanvasTemplate> = {
  'cozy-fireplace-easy': cozyFireplaceEasyTemplate as SvgCanvasTemplate,
  'cozy-fireplace': cozyFireplaceMediumTemplate as SvgCanvasTemplate,
  'cozy-fireplace-hard': cozyFireplaceHardTemplate as SvgCanvasTemplate,
};

/**
 * Allows dynamically registering any new SVG paint-by-number template at runtime
 * (e.g. from Artwork Factory or imported JSON) without modifying the coloring engine.
 */
export function registerSvgTemplate(template: SvgCanvasTemplate): SvgCanvasTemplate {
  SVG_TEMPLATES[template.id] = template;
  return template;
}

export function unregisterSvgTemplate(templateId: string): void {
  delete SVG_TEMPLATES[templateId];
}
