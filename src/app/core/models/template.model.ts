/** Slides (template mode) or an interactive lecture (lesson mode). */
export type TemplateKind = 'slides' | 'lesson';

/** A built in look, from the pipeline's template registry. */
export interface Template {
  id: string;
  kind: TemplateKind;
  name: string;
  description: string;
  /** Codes of the lecturer's courses that start new projects with this template. */
  default_in: string[];
  /** The lecturer marked it with the heart. */
  favorite?: boolean;
  /** The palette its card shows, saved by the admin. */
  colors?: string[] | null;
}

/** One example slide (a layout) or the whole example lecture, as a self contained page. */
export interface ExamplePage {
  key: string;
  label: string;
  html: string;
}

export interface TemplateExample {
  template: Template;
  pages: ExamplePage[];
}

/** "Horizon" for "horizon": the name from the list, else the id written as a name. */
export function templateName(id: string, list: Template[] | undefined): string {
  return list?.find((t) => t.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);
}

/** The last check of an admin template's CSS. */
export interface TemplateCheck {
  passed: boolean;
  problems: string[];
  pages: number;
  /** False once the CSS changed after the check: check again before publishing. */
  current: boolean;
}

/** A template as the admin sees it: built in ones are read only. */
export interface AdminTemplate {
  /** The record id, or the key for a built in template. */
  id: string;
  kind: TemplateKind;
  key: string;
  name: string;
  description: string;
  css: string;
  built_in: boolean;
  published: boolean;
  /** The draft differs from what lecturers get now. */
  changed_since_publish: boolean;
  check: TemplateCheck | null;
  default_in: string[];
  /** The palette its card shows in the template lists, or null for SlideShift's (row 232). */
  colors?: string[] | null;
}

export interface AdminTemplateIn {
  kind: TemplateKind;
  key: string;
  name: string;
  description: string;
  css: string;
  colors?: string[] | null;
}

/** A template written by the model, not saved yet. */
export interface GeneratedTemplate {
  kind: TemplateKind;
  name: string;
  key: string;
  idea: string;
  description: string;
  css: string;
  /** The full check of this CSS, run while it was made. */
  check: TemplateCheck | null;
  calls: number;
}
