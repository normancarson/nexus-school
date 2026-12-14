/** Exhibits in the AI lab. `page` links to the matching NIIT content where it exists. */
export interface Topic {
  id: string
  title: string
  summary: string
  points: string[]
  page?: { page: string; anchor: string; label: string }
  /** A small demo that really computes in the visitor's browser. */
  live?: 'network' | 'edges' | 'hash' | 'prompt'
}

export const TOPICS: Topic[] = [
  { id: 'ai', title: 'Artificial Intelligence', summary: 'Systems that perceive, reason and act on information in ways we associate with intelligence.', points: ['Search and planning find good actions among many options.', 'Learning systems improve from examples instead of fixed rules.', 'People remain responsible for goals, data and decisions.'], page: { page: 'ai-lab', anchor: '', label: 'The NIIT AI Learning Lab' } },
  { id: 'ml', title: 'Machine Learning', summary: 'Models learn a pattern from data by adjusting their parameters to reduce error.', points: ['Training repeats one idea: predict, measure the error, adjust.', 'A model is only as good as the examples it learned from.', 'Data analytics and AI/ML foundations are part of the Information Technology pathway.'], live: 'network', page: { page: 'programs', anchor: 'it', label: 'Information Technology pathway' } },
  { id: 'genai', title: 'Generative AI', summary: 'Models that produce new text, images, audio or code from a description.', points: ['Language models predict the next piece of text, again and again.', 'Output can sound right and still be wrong, so it needs checking.', 'Students use these tools for research, writing and prototypes.'], page: { page: 'ai-lab', anchor: 'productivity', label: 'Module 02: AI Productivity' } },
  { id: 'prompt', title: 'Prompt Engineering', summary: 'Giving an AI assistant the role, context and format it needs to be useful.', points: ['State who it should act as, and for whom.', 'Give the task, the context and the limits.', 'Say what a good answer looks like.'], live: 'prompt', page: { page: 'ai-lab', anchor: 'prompt', label: 'Module 01: Prompt Engineering' } },
  { id: 'automation', title: 'AI Automation', summary: 'Connecting tools so that routine steps run on their own.', points: ['A trigger starts the workflow, actions carry it out.', 'Tools without code, such as Zapier, Make and n8n, link services together.', 'Good automations ask a person before anything irreversible.'], page: { page: 'ai-lab', anchor: 'automation', label: 'Module 03: Automation Tools' } },
  { id: 'data', title: 'Data Analysis', summary: 'Turning raw records into evidence someone can act on.', points: ['Clean first: most errors come from the data, not the chart.', 'Compare like with like before drawing conclusions.', 'Show uncertainty as well as the result.'], page: { page: 'programs', anchor: 'it', label: 'Information Technology pathway' } },
  { id: 'vision', title: 'Computer Vision', summary: 'Extracting meaning from images, from simple edges up to whole scenes.', points: ['An image is a grid of numbers.', 'Small filters slide across it to find edges and textures.', 'Deeper layers combine those into shapes and objects.'], live: 'edges' },
  { id: 'research', title: 'AI Research', summary: 'Asking precise questions about how models behave, and testing the answers.', points: ['Start from a question that could turn out to be wrong.', 'Change one thing at a time and keep a baseline.', 'Publish enough detail for others to repeat the work.'], page: { page: 'ai-lab', anchor: 'projects', label: 'Module 04: AI Projects' } },
  { id: 'security', title: 'Cybersecurity', summary: 'Protecting systems and data, and noticing quickly when protection fails.', points: ['Store password hashes made with slow, salted algorithms, never passwords.', 'Give each person and program only the access it needs.', 'Cybersecurity and cloud computing are part of the Information Technology pathway.'], live: 'hash', page: { page: 'programs', anchor: 'it', label: 'Information Technology pathway' } },
  { id: 'forensics', title: 'Digital Forensics', summary: 'Recovering and preserving digital evidence so that its integrity can be proven.', points: ['Work on a copy, never on the original.', 'A cryptographic fingerprint shows whether evidence changed.', 'Record every step: who handled it, when and how.'], live: 'hash' },
]
