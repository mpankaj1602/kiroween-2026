/**
 * Class strings for the spec 4 look, built from the design tokens in index.css. One primary style
 * (filled marigold), one outline style, one text-link style; everything else is plain text.
 */
export const ui = {
  /** The one dominant action of a region: "Check in now", or the open form's submit. */
  primary:
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-primary border-0 bg-marigold px-5 min-h-[52px] text-[17px] font-bold leading-tight text-night shadow-primary hover:brightness-105 disabled:cursor-default disabled:opacity-60',
  /** Secondary actions. */
  outline:
    'inline-flex cursor-pointer items-center justify-center gap-[7px] rounded-control border-[1.5px] border-bone-muted bg-transparent px-3.5 min-h-11 text-sm font-bold leading-tight text-bone hover:bg-raised disabled:cursor-default disabled:opacity-60',
  /** Outline button in marigold, used for "+ Add" actions. */
  outlineMarigold:
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-control border-[1.5px] border-marigold bg-transparent px-3 min-h-12 text-[13px] font-bold leading-tight text-marigold no-underline hover:bg-raised',
  /** A button that looks like a link. */
  textButton:
    'inline-flex cursor-pointer items-center min-h-11 border-0 bg-transparent px-1 text-[13.5px] font-bold text-marigold underline underline-offset-[3px] hover:text-bone',
  eyebrow: 'm-0 text-xs font-bold uppercase tracking-[.09em] text-bone-muted',
  pillNew: 'inline-block rounded-full bg-marigold px-[7px] text-[11.5px] font-bold leading-normal tracking-[.04em] text-night',
  panel: 'rounded-panel border border-hairline bg-rail',
  input:
    'block w-full rounded-control border-[1.5px] border-bone-muted bg-night px-3 py-2.5 text-[15px] text-bone placeholder:text-bone-muted',
  label: 'block text-[14.5px] font-bold text-bone',
  error: 'm-0 text-[14px] text-coral',
  success: 'm-0 text-[14px] text-jade',
  sectionTitle: 'm-0 font-display soft text-[21px] font-semibold leading-tight text-bone',
  pageTitle: 'm-0 font-display soft text-[30px] font-semibold leading-[1.1] text-bone',
} as const;
