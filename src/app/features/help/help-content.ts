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
    summary: 'Upload a deck, pick a template and download clean slides as PDF or PowerPoint.',
    icon: 'monitor',
    minutes: 3,
    kind: 'start',
    action: { label: 'Start with slides', link: '/projects/new' },
    sections: [
      {
        heading: 'What you get',
        paragraphs: [
          'Every slide stays a slide. SlideShift rewrites its layout in one clean, consistent template and keeps your words and numbers. Nothing on the slides becomes clickable, because the result is meant to be printed or shown as a PDF or PowerPoint.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'On Home, choose Start with slides.',
          'Pick the course, upload a PDF or PowerPoint file of up to 50 MB and agree to have it processed.',
          'Pick the slides to convert. You do not have to convert the whole deck.',
          'Pick a slide template from the row of examples, then the four colours, the font and the footer. Preview opens the whole template in your colours.',
          'Choose how much may change, the layouts the AI may use, and what happens to figures and pictures.',
          'Check the estimate and start. You can leave the page while it works.',
          'Review each slide in the editor, then download the PDF or PowerPoint.',
        ],
      },
      {
        heading: 'Good to know',
        paragraphs: [
          "The PowerPoint download is editable: its text, lists and tables are PowerPoint's own, and it opens in Google Slides too (File, then Import slides). Drawn diagrams and charts come as pictures.",
          'A slide marked Needs review passed the checks with a warning. Open it and compare it with the original before you share it.',
          'If the course has a logo, SlideShift draws it on the slides for you. The AI never places it.',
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
          'Pick a lesson template from the row of examples, then the colours and the font.',
          'Choose which components the AI may use and whether it may add short explanations or quiz questions.',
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
    slug: 'first-creative',
    title: 'Make creative slides',
    summary: 'New slides written from the text of your deck, with AI pictures where they help.',
    icon: 'image',
    minutes: 4,
    kind: 'start',
    action: { label: 'Start creative slides', link: '/projects/new' },
    sections: [
      {
        heading: 'What you get',
        paragraphs: [
          'New slides, not a copy of your old ones. SlideShift reads the text of the slides you pick and plans a new deck: the lines about one idea go on one slide, an old slide with several ideas is split, and the slide order and count may change. Each new slide gets a short title.',
          'It uses your template, colours, font and course logo, and downloads as PDF or PowerPoint like any slides.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'On Home, choose Start creative slides, or Creative slides in the first step of New project.',
          'Upload the deck and pick the slides whose text to use.',
          'Pick the slide template, colours, font and footer.',
          'Choose whether to add AI pictures. Every point of your slides is kept, maybe shortened or merged, and the editor lists anything left out. A creative deck has about four new slides for every five of yours, or more when the text needs them.',
          'For AI pictures, set the most pictures allowed, a picture theme and, if you like, a few words about the look you want.',
          'Start, then review each new slide in the editor.',
        ],
      },
      {
        heading: 'Your text',
        paragraphs: [
          'Keep almost all of it asks for every line of your deck. Keep the main points lets details and long examples go, for fewer, shorter slides.',
          'Each new slide is checked against the lines it was given, so No lost text and No added text still work. Lines that ended up on no slide are listed in the Text tab of the editor: add one to a slide, or leave it out on purpose.',
          'In the editor, in place of the original slide, you see the lines this slide was written from and where each one is now.',
        ],
      },
      {
        heading: 'AI pictures',
        paragraphs: [
          'The AI gives a picture to the slides that need one, at most the number you allowed and never more. A slide gets at most one, and never one that already has a figure from your deck. Charts, diagrams and text are never drawn.',
          'Your words about the look go only to the image model, never to the model that writes the slides. With Ask me before using each AI picture on, a slide shows no picture until you approve one in the Pictures tab.',
        ],
      },
    ],
  },
  {
    slug: 'set-up-course',
    title: 'Set up a course',
    summary:
      'Save your colours, font, logo and AI options once, so every new project starts with them.',
    icon: 'course',
    minutes: 3,
    kind: 'start',
    action: { label: 'Open courses', link: '/courses' },
    sections: [
      {
        heading: 'Why a course',
        paragraphs: [
          'A course keeps its four colours, its logo and its choices for new projects. Every project in it starts with the same look, so a whole module stays consistent.',
        ],
      },
      {
        heading: 'Steps',
        paragraphs: [],
        steps: [
          'Open Courses and choose New course.',
          'Enter the code, the name and the term.',
          'Open the course and choose Edit defaults.',
          'Set the colours and font, upload a logo, and choose the defaults for slides, interactive lectures and creative slides. Then choose Save defaults.',
        ],
      },
      {
        heading: 'Good to know',
        paragraphs: [
          'Defaults apply to new projects only. Existing projects keep their settings.',
          "On the last step of the wizard, tick Use these settings as the default to keep a project's choices for the course's next projects.",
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
    summary: 'Slide and lesson templates, colours, ready made palettes and fonts.',
    icon: 'customize',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'Templates',
        paragraphs: [
          'A template sets how every slide or screen looks: headings, markers, tables and the cover. In the wizard and in Course defaults the templates show as a row of examples in your colours; use the arrows to see more. Preview opens every layout of a template.',
          'Slide templates and Lesson templates in the menu list them all, with the courses that use each one as their default. Your admin can add more. Mark the ones you like with the heart to find them under Favourite templates in your profile menu, and use Start a project with this template on a preview to begin with it.',
        ],
      },
      {
        heading: 'Colours',
        paragraphs: [
          'Every project uses four colours: main, second, text and background. They are locked: the AI never picks a colour. A check confirms that every colour on the page is one of yours.',
          'Take them from your slides, from the course, from one of more than 200 ready made palettes, or type your own. Every palette offered passes the readability check, and SlideShift warns you when your own colours make text hard to read.',
        ],
      },
      {
        heading: 'Font and footer',
        paragraphs: [
          'Inter, Plus Jakarta Sans or Source Serif 4, for titles and text. The footer shows the slide number, or the course and the chapter with the number. SlideShift writes the footer, never the AI.',
        ],
      },
    ],
  },
  {
    slug: 'course-logo',
    title: 'Your course logo',
    summary: 'Upload a logo once and choose where it goes on slides.',
    icon: 'course',
    minutes: 2,
    kind: 'topic',
    action: { label: 'Open courses', link: '/courses' },
    sections: [
      {
        heading: 'Adding a logo',
        paragraphs: [
          'Open a course, choose Edit defaults and go to Logo. Upload a PNG or JPEG of up to 2 MB. Remove background takes away a plain background around it, and Restore background brings it back.',
        ],
      },
      {
        heading: 'Where it goes',
        paragraphs: [
          'Cover and footer puts it big on the first slide and small in the footer of every other slide. You can also choose Cover only, Footer only or Not on slides. An interactive lecture shows it above its title.',
          'SlideShift draws the logo itself, in the same place on every slide. If your deck already has the logo on its slides, those copies are left out, so it is not shown twice.',
        ],
      },
    ],
  },
  {
    slug: 'editing-slides',
    title: 'Editing your slides',
    summary: 'Change the text, ask for a change in words, delete, undo and download.',
    icon: 'pencil',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'Change the text yourself',
        paragraphs: [
          'Edit text opens every text of the slide or screen. Change what you need and save: the slide is built and checked again, with no AI call and no cost. A Your text note lists the texts you changed.',
          'If the new text does not fit its box, SlideShift says so before you save. You can still save; the Layout check then shows a warning until you shorten it.',
        ],
      },
      {
        heading: 'Ask for a change in words',
        paragraphs: [
          'Change this slide sends your request to the AI, for example "Make the step titles shorter". The result is checked like the first version and shown next to the current one, and you accept it or keep the current one. It is one paid call.',
        ],
      },
      {
        heading: 'Delete, undo and download',
        paragraphs: [
          'Delete a slide or screen you do not want, and use Undo to take back the last edit. Every edit can be undone.',
          'Download slides as PDF, as PowerPoint, or only the slide you are on as a PDF. An interactive lecture downloads as one HTML file.',
        ],
      },
    ],
  },
  {
    slug: 'what-the-ai-may-do',
    title: 'What the AI may do',
    summary: 'Layouts, components, quizzes, AI written text and pictures.',
    icon: 'sparkle',
    minutes: 3,
    kind: 'topic',
    sections: [
      {
        heading: 'What it decides',
        paragraphs: [
          'The AI decides what each slide or screen shows: which points go together, which layout or component fits, which figure belongs where. It returns a short description, never HTML.',
          'For creative slides it also plans the new deck: which lines of your slides go on which new slide, a short title for each, and which slides need a picture.',
          'SlideShift builds the page from fixed templates in your colours, so the AI can not change colours, positions or fonts.',
        ],
      },
      {
        heading: 'What it may add',
        paragraphs: [
          'Only what you allowed in the wizard: short explanations and quiz questions in a lecture, and AI pictures when you turn them on. Text it adds is labelled as AI written and waits for your approval. AI pictures wait for your approval too, unless you chose otherwise.',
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
        heading: 'Other notes you may see',
        paragraphs: [
          'Your text: the texts you changed with Edit text. It is a note, not a problem.',
          'AI pictures: an AI picture waits for your approval.',
          'Text left out, on creative slides: a line of your deck is on no new slide yet. Add it to a slide or leave it out in the Text tab.',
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
    summary: 'Keep, rebuild, crop, edit numbers, new pictures.',
    icon: 'image',
    minutes: 4,
    kind: 'topic',
    sections: [
      {
        heading: 'Versions of a figure',
        paragraphs: [
          'Each figure keeps the original picture from your slide. A chart or diagram may also be rebuilt as a clean drawing in your colours. A rebuilt figure is Verified when every label and number in it was found in the original. When it could not be checked, compare it with the original and press Looks right.',
          'In the Figures tab you choose which version is on the page. Nothing changes until you choose.',
        ],
      },
      {
        heading: 'Crop, background and numbers',
        paragraphs: [
          'Open a figure to crop it, or to remove a plain background around it. Both apply to the version you are looking at, and both can be undone.',
          'For a rebuilt chart you can change the numbers with Edit numbers. The page then says the numbers are yours.',
        ],
      },
      {
        heading: 'New pictures with AI',
        paragraphs: [
          'New picture with AI asks an image model for a new picture from your prompt. Write it for me drafts a prompt for you, and the style buttons add a look such as Clean and flat or Realistic photo. It is one paid call, it becomes a new version, and nothing checks what it shows.',
          'In the wizard you can also have the photos and drawings of your slides made again by AI; charts and diagrams are never replaced. These pictures wait in the editor until you choose Approve, Keep original or Try again. A picture made by AI carries a small AI image tag on the page.',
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
          'Runs, repairs, changes you ask for in words and AI pictures each call a paid model. An AI picture is one image model call. The wizard shows an estimate before a run starts, with the most the AI pictures can cost.',
          'Opening projects, editing text yourself, deleting slides, choosing figure versions, cropping and downloading are free.',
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
      'Every change is checked like the first version. If your request drops or changes words or numbers from your slides, the No lost text check fails. SlideShift tries to repair it once, and if it still fails, your screen keeps its current version. Try asking for a change in layout instead of wording, or change the words yourself with Edit text.',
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
  {
    question: 'Some of my text is missing from my creative slides. Why?',
    answer:
      'Creative slides group your lines into new slides, and a line can end up on none, most often with Keep the main points. Every such line is listed in the Text tab of the editor, where you can add it to a slide or leave it out on purpose. Nothing is dropped without being listed.',
  },
  {
    question: 'Will the AI pictures show text or numbers from my slides?',
    answer:
      'No. AI pictures are asked to contain no writing at all, and they never replace charts or diagrams. Nothing can check what a picture shows, so look at each one before you approve it.',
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
