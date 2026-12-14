import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/inter/index.css'
import { enhance } from './enhance'

enhance(document)

const header = document.querySelector<HTMLElement>('.site-header')!
const toggle = header.querySelector<HTMLButtonElement>('.menu-toggle')!

function setMenu(open: boolean) {
  header.classList.toggle('menu-open', open)
  toggle.setAttribute('aria-expanded', String(open))
  toggle.textContent = open ? 'Close' : 'Menu'
}
toggle.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')))
header.querySelector('nav')!.addEventListener('click', (e) => {
  if ((e.target as Element).closest('a')) setMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && header.classList.contains('menu-open')) {
    setMenu(false)
    toggle.focus()
  }
})

const here = location.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/')
header.querySelectorAll<HTMLAnchorElement>('.nav-menu > li > a').forEach((a) => {
  if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page')
})
