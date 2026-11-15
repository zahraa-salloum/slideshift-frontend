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
