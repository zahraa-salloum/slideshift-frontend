import { TemplateKind } from '../../../core/models/template.model';

const NAMED =
  /:\s*[^;{}]*\b(white|black|red|blue|green|gray|grey|yellow|orange|purple|pink|navy|teal|silver|gold|maroon|olive|lime|aqua|fuchsia|brown)\b/i;
const CONTENT_OK =
  /^(""|''|none|normal|counter\([^)]*\)|"(\\[0-9a-f]{2,6}\s?)+"|'(\\[0-9a-f]{2,6}\s?)+')$/i;
const SHAPE = /::?(before|after|marker)\s*$/i;
/** .strip, .rule and .bar are empty decorations wherever they are, ".hero .rule" too (row 224). */
const NO_WORDS = /^(?:.*[\s>+~])?(\.strip|\.rule|\.bar)$/;

/**
 * The rule breaks that can be read from a template's CSS while it is typed. The same rules as the
 * server's check (pipeline/template_check.py lint), which also renders the template and checks
 * fit, overlaps, text size, colours as drawn and that every word stays visible.
 */
export function lintTemplate(css: string, kind: TemplateKind): string[] {
  const out: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const unwrapped = text.replace(/@(media|supports)[^{]*\{/gi, '');
  const rules = [...unwrapped.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const values = rules.map((m) => m[2]).join(';');
  if (/#[0-9a-f]{3,8}\b/i.test(values))
    out.push('A colour code (#...) is used: use only the colour variables.');
  if (/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/i.test(values))
    out.push('A colour function such as rgb() is used: use only the colour variables.');
  const named = NAMED.exec(values);
  if (named) out.push(`A colour name ("${named[1]}") is used: use only the colour variables.`);
  if (/@import|url\s*\(|@font-face|image-set\s*\(/i.test(text))
    out.push('Something is loaded from outside (@import, url() or @font-face).');
  if (/font-family/i.test(text))
    out.push('font-family is set: the font is not part of a template.');
  if (/!important/i.test(text)) out.push('!important is used.');
  const content = [...values.matchAll(/(?<![-\w])content\s*:\s*([^;}]+)/gi)]
    .map((m) => m[1].trim())
    .find((v) => !CONTENT_OK.test(v));
  if (content)
    out.push(`content adds something other than a shape, a number or an arrow: ${content}`);
  const hidden = rules
    .filter((m) =>
      /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d])/i.test(m[2]),
    )
    .flatMap((m) => m[1].split(',').map((s) => s.trim()))
    .filter((s) => s && !SHAPE.test(s) && !NO_WORDS.test(s));
  if (hidden.length) out.push(`Hidden, but it can hold words: ${hidden.slice(0, 3).join(', ')}.`);
  if (kind === 'slides' && /position\s*:\s*fixed/i.test(values))
    out.push('position:fixed is not allowed on slides.');
  if (kind === 'slides' && /animation|@keyframes/i.test(text))
    out.push('Animations are not allowed on slides.');
  return out;
}
