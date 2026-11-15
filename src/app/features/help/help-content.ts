import { IconName } from '../../shared/ui/icon/icons';

/**
 * The help guides, written for lecturers. Plain text only (rendered with interpolation,
 * never as HTML). Keep every statement true to what the product does; when a feature
 * changes, change its guide in the same change.
 */
export interface GuideSection {
  heading: string;
  paragraphs: string[];
  steps?: string[];
}

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  icon: IconName;
  minutes: number;
  kind: 'start' | 'topic';
  sections: GuideSection[];
  /** Where in the app the guide leads, if anywhere. */
  action?: { label: string; link: string };
}

export interface Question {
  question: string;
  answer: string;
}

export const GUIDES: Guide[] = [
  {
    slug: 'first-slides',
    title: 'Make your first slides',
    summary: 'Upload a deck, pick a look and download clean slides as PDF or PowerPoint.',
    icon: 'monitor',
    minutes: 3,
    kind: 'start',
    action: { label: 'Start with slides', link: '/projects/new' },
    sections: [
      {
        heading: 'What you get',
        paragraphs: [
          'Every slide stays a slide. SlideShift rewrites its layout in one clean, consistent look and keeps your words and numbers. Nothing on the slides becomes clickable, because the result is meant to be printed or shown as a PDF or PowerPoint.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'On Home, choose Start with slides.',
          'Upload a PDF or PowerPoint file of up to 50 MB and agree to have it processed.',
          'Pick the slides to convert. You do not have to convert the whole deck.',
          'Pick a look and the four course colours. SlideShift checks that text stays readable on them.',
          'Check the estimate and start. You can leave the page while it works.',
          'Review each slide in the editor, then download the PDF or PowerPoint.',
        ],
      },
      {
        heading: 'Good to know',
        paragraphs: [
          "The PowerPoint download is editable: its text, lists and tables are PowerPoint's own, and it opens in Google Slides too (File, then Import slides). Drawn diagrams and charts come as pictures.",
          'A slide marked Needs review passed the checks with a warning. Open it and compare it with the original before you share it.',
        ],
      },
    ],
  },
  {
    slug: 'first-lecture',
    title: 'Make your first interactive lecture',
    summary: 'Turn a deck into a web page with steps, cards and quizzes, then review each screen.',
    icon: 'sparkle',
    minutes: 4,
    kind: 'start',
    action: { label: 'Start a lecture', link: '/projects/new' },
    sections: [
      {
        heading: 'What you get',
        paragraphs: [
          'One page that works on phones and laptops. SlideShift plans sections such as steps, flip cards, tabs and quizzes from your slides, and draws them in your course colours.',
          'Students move through it one screen at a time, with Back and Next buttons, the arrow keys or a swipe. You choose whether it keeps the order of your slides or groups them freely.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'On Home, choose Start a lecture.',
          'Upload the deck and pick the slides.',
          'Choose the look, then which components the AI may use and whether it may add short explanations or quiz questions.',
          'Start the run and wait for it to finish.',
          'In the editor, open each screen. Use Compare to see it next to the slides it came from.',
          'Approve any text the AI wrote itself, then download the lecture as one HTML file.',
        ],
      },
      {
        heading: 'Text the AI wrote',
        paragraphs: [
          'Headings, card titles, explanations and quiz questions that are not on your slides are labelled on the page and listed under Needs your approval. The lecture is Ready only when you approved all of them.',
        ],
      },
    ],
  },
  {
    slug: 'set-up-course',
    title: 'Set up a course',
    summary: 'Save your colours, font and AI options once, so every new project starts with them.',
    icon: 'course',
    minutes: 2,
    kind: 'start',
    action: { label: 'Open courses', link: '/courses' },
    sections: [
      {
        heading: 'Why a course',
        paragraphs: [
          'A course keeps its four brand colours and its choices for new projects. Every project in it starts with the same look, so a whole module stays consistent.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'Open Courses and choose New course.',
          'Enter the code, the name and the term.',
          'Pick the four colours. SlideShift warns you when two of them make text hard to read.',
          "In the wizard of a new project, tick Save as course default to keep that project's choices for the next ones.",
        ],
      },
    ],
  },
  {
    slug: 'uploading-decks',
    title: 'Uploading decks',
    summary: 'PDF and PowerPoint, scanned slides, size limits.',
    icon: 'upload',
    minutes: 2,
    kind: 'topic',
    sections: [
      {
        heading: 'Files you can upload',
        paragraphs: [
          'PDF and PowerPoint (.pptx) files of up to 50 MB. Older .ppt files need to be saved as .pptx first.',
          'Your deck is private to you. It is read on the server and is never shared with other lecturers.',
        ],
      },
      {
        heading: 'What is read',
        paragraphs: [
          'The text, tables and pictures of each slide. Speaker notes never reach the AI.',
          'Slides that are only a scanned picture of text have no text to read. Check those slides by hand.',
          'Text or pictures hidden under a shape for an animation step are left out.',
        ],
      },
    ],
  },
  {
    slug: 'looks-and-templates',
    title: 'Looks and templates',
    summary: 'Slide looks, lesson templates, colours and fonts.',
    icon: 'customize',
    minutes: 2,
    kind: 'topic',
    sections: [
      {
        heading: 'Colours',
        paragraphs: [
          'Every project uses four colours: primary, secondary, text and background. They are locked: the AI never picks a colour. A check confirms that every colour on the page is one of yours.',
          'Ready made palettes are checked for readable contrast before they are offered.',
        ],
      },
      {
        heading: 'Templates',
        paragraphs: [
          'Slide and lesson templates will offer ready made looks. Until they arrive, each project uses the standard look in your course colours.',
        ],
      },
    ],
  },
  {
    slug: 'what-the-ai-may-do',
    title: 'What the AI may do',
    summary: 'Layouts, components, quizzes and AI written text.',
    icon: 'sparkle',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'What it decides',
        paragraphs: [
          'The AI decides what each slide or screen shows: which points go together, which component fits, which figure belongs where. It returns a short description, never HTML.',
          'SlideShift builds the page from fixed templates in your colours, so the AI can not change colours, positions or fonts.',
        ],
      },
      {
        heading: 'What it may add',
        paragraphs: [
          'Only what you allowed in the wizard: short explanations and quiz questions in a lecture. Everything it adds is labelled as AI written and waits for your approval.',
        ],
      },
    ],
  },
  {
    slug: 'checks-explained',
    title: 'The checks, explained',
    summary: 'What each check catches, in plain words.',
    icon: 'check-circle',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'Checked on every slide and screen',
        paragraphs: [
          'No lost text: every word and number from your slide is still there.',
          'No added text: nothing appears that is not on your slide, unless it is labelled as AI written.',
          'Brand colours: every colour used is one of your four.',
          'Layout: a real browser measures the page, so text that overflows its box or pictures that overlap are caught.',
          'Figures: every picture from the slide is placed, and rebuilt diagrams keep their labels.',
        ],
      },
      {
        heading: 'When a check fails',
        paragraphs: [
          'SlideShift sends the findings back to the AI and tries one repair. If the repair is worse, the earlier version is kept. A slide that still fails is marked Failed, so you never get a broken slide without knowing.',
        ],
      },
    ],
  },
  {
    slug: 'figures-and-ai-pictures',
    title: 'Figures and AI pictures',
    summary: 'Keep, rebuild, edit numbers, new pictures.',
    icon: 'image',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'Versions of a figure',
        paragraphs: [
          'Each figure keeps the original picture from your slide. A chart or diagram may also be rebuilt as a clean drawing in your colours. A rebuilt figure is Verified when every label and number in it was found in the original.',
          'In the Figures tab you choose which version is on the page. Nothing changes until you choose.',
        ],
      },
      {
        heading: 'Numbers and new pictures',
        paragraphs: [
          'For a rebuilt chart you can edit the numbers. The page then says the numbers are yours.',
          'New picture with AI asks an image model for a new picture from your prompt. It is one paid call, it becomes a new version, and nothing checks what it shows. AI pictures often get text and numbers wrong, so compare it with the original.',
        ],
      },
    ],
  },
  {
    slug: 'usage-and-limits',
    title: 'Usage and limits',
    summary: 'The monthly limit and what uses it.',
    icon: 'bar-chart',
    minutes: 2,
    kind: 'topic',
    action: { label: 'See your usage', link: '/usage' },
    sections: [
      {
        heading: 'What costs money',
        paragraphs: [
          'Runs, repairs, changes you ask for in words and new AI pictures each call a paid model. The wizard shows an estimate before a run starts.',
          'Opening projects, editing by hand, deleting slides, choosing figure versions and downloading are free.',
        ],
      },
      {
        heading: 'The monthly limit',
        paragraphs: [
          'Each lecturer has a monthly limit that resets on the 1st. When you reach it, new runs and AI changes pause until it resets. Your admin can raise it.',
        ],
      },
    ],
  },
];

export const QUESTIONS: Question[] = [
  {
    question: 'Why can I not accept a change I asked for?',
    answer:
      'Every change is checked like the first version. If your request drops or changes words or numbers from your slides, the No lost text check fails. SlideShift tries to repair it once, and if it still fails, your screen keeps its current version. Try asking for a change in layout instead of wording.',
  },
  {
    question: 'Does SlideShift change the facts on my slides?',
    answer:
      'It should not, and the checks are there to catch it. Every word and number from your slide must still be on the page, and anything new must be labelled as AI written and approved by you.',
  },
  {
    question: 'Who can see my slides?',
    answer:
      'Your decks and projects are private to your account, and students see only what you download and share yourself. Your SlideShift admins see the cost and result of each run, and can open the full record of a run to find a problem. That record includes the text the run read from your slides.',
  },
  {
    question: 'Can I edit the PowerPoint download?',
    answer:
      "Yes. It is rebuilt from each checked slide: the text, lists and tables are editable and sit where they sit on the slide, and it opens in Google Slides too. Drawn diagrams and charts are pictures. A line may wrap a word earlier if your computer lacks the slide's font.",
  },
  {
    question: 'What happens when I reach my monthly limit?',
    answer:
      'New runs, repairs and AI changes pause until the limit resets on the 1st. You can still open your projects, edit them by hand and download them. Your admin can raise your limit.',
  },
];

export function findGuide(slug: string | null | undefined): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

/** Case insensitive match on titles, summaries and text. Empty query matches everything. */
export function matches(query: string, ...texts: string[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return texts.some((t) => t.toLowerCase().includes(q));
}

export function guideText(guide: Guide): string[] {
  return [
    guide.title,
    guide.summary,
    ...guide.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.steps ?? [])]),
  ];
}
