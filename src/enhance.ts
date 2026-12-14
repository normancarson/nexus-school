import { getPosts, INSTAGRAM_URL, type InstagramPost } from './services/instagram'
import { insertRow, type FormTable } from './services/supabase'

const FORMS: Record<string, { table: FormTable; success: string; email: string }> = {
  applicationForm: {
    table: 'applications',
    success: 'Application sent. Our admissions team will contact you within 48 hours.',
    email: 'admissions@niit.space',
  },
  contactForm: { table: 'contact_messages', success: 'Message sent. We will reply within 24 hours.', email: 'info@niit.space' },
}

/** Adds behaviour to page content, whether it is on a page or inside a campus panel. */
export function enhance(root: ParentNode) {
  for (const [id, config] of Object.entries(FORMS)) {
    const form = root.querySelector<HTMLFormElement>(`#${id}`)
    if (form) bindForm(form, config)
  }
  const gallery = root.querySelector<HTMLElement>('[data-instagram]')
  if (gallery) void renderGallery(gallery)
}

function bindForm(form: HTMLFormElement, { table, success, email }: (typeof FORMS)[string]) {
  const status = form.querySelector<HTMLElement>('.form-status')!
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const show = (text: string, state: 'busy' | 'ok' | 'error') => {
    status.textContent = text
    status.dataset.state = state
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.disabled) return
    const row = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value).trim()]))
    button.disabled = true
    show('Sending…', 'busy')
    try {
      await insertRow(table, row)
      show(success, 'ok')
      form.reset()
    } catch (error) {
      console.error(error)
      show(`We could not send this. Your answers are still in the form: try again, or write to ${email}.`, 'error')
    } finally {
      button.disabled = false
    }
  })
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const externalLink = (href: string, text: string) =>
  element('a', { href, target: '_blank', rel: 'noopener' }, text, element('span', { className: 'sr-only' }, ' (opens in a new tab)'))

async function renderGallery(root: HTMLElement) {
  const posts = await getPosts()
  if (posts.length) {
    root.replaceChildren(element('ul', { className: 'ig-grid' }, ...posts.map(postCard)))
    return
  }
  // No API access: offer Instagram's own profile embed, loaded only on request.
  const load = element('button', { type: 'button', className: 'btn btn-navy' }, 'Show the Instagram feed here')
  load.addEventListener('click', () => {
    const frame = element('iframe', { src: `${INSTAGRAM_URL}embed/`, title: 'Instagram profile of official_nexusiit', className: 'ig-embed' })
    load.replaceWith(frame)
  })
  root.replaceChildren(
    element(
      'div',
      { className: 'ig-fallback' },
      element('p', {}, 'See what is happening at NIIT on Instagram. Showing the feed here loads content from instagram.com.'),
      load,
      element('p', {}, externalLink(INSTAGRAM_URL, 'Open @official_nexusiit')),
    ),
  )
}

function postCard(post: InstagramPost) {
  const caption = post.caption || 'Instagram post'
  return element(
    'li',
    {},
    element('img', { src: post.image, alt: caption.slice(0, 140), loading: 'lazy', width: 480, height: 480 }),
    element('time', { dateTime: post.timestamp }, dateFormat.format(new Date(post.timestamp))),
    element('p', {}, caption),
    externalLink(post.permalink, 'View on Instagram'),
  )
}
