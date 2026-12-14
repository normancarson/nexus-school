# NIIT: Nexus Institute of Innovation & Technology

The website of NIIT, a hybrid learning center in Kigali, Rwanda. Live at https://www.niit.space/.

Visitors explore an interactive 3D campus. Every page is also available as ordinary HTML (Classic View), which is what search engines, screen readers and devices without WebGL get.

NIIT Unified, the student platform, is a separate system at https://niitunified.space/. This site only links to it. It has no sign-in form and never handles student passwords.

## Run it

Requires Node 22.12 or newer.

```bash
npm install
npm run dev       # development server, including /api/instagram
npm test          # unit tests
npm run build     # type check and production build into dist/
npm run preview   # serve the production build
```

Vercel builds the site with the settings in `vercel.json`.

## Where things are

| Path | What it holds |
| --- | --- |
| `*.html` | The text of every page. Edit content here: Classic View and the campus panels both read it. |
| `partials/` | Shared header and footer |
| `src/home.ts` | Chooses between the campus and Classic View |
| `src/campus/scene/`, `robots/` | The 3D rooms and robots |
| `src/campus/student/` | The student robot: its body, walk, routes, lines and voice |
| `src/campus/world/` | Floor plan, tour route, movement, materials and textures |
| `src/campus/ui/` | Navigation, map, panels and live demos |
| `src/campus/content.ts` | Short labels, hotspots and directions used inside the campus |
| `api/instagram.ts` | Server function for the Instagram feed |
| `public/js/supabase-config.js` | Supabase project URL and public anon key |
| `public/admin.html`, `public/dashboard.html` | Existing staff pages |

The campus is an architectural interpretation of NIIT, not a replica of a real building.

## Instagram feed

"Live from NIIT" shows posts from [@official_nexusiit](https://www.instagram.com/official_nexusiit/). Set these in Vercel under Project > Settings > Environment Variables, then redeploy:

- `INSTAGRAM_ACCESS_TOKEN`: long-lived token with permission to read the account's media
- `INSTAGRAM_USER_ID`: only needed with a Facebook Login or system-user token

The token stays on the server and responses are cached for 15 minutes. Without a token, the site links to the Instagram profile instead. Never commit a token; see `.env.example`.

## Student robot

The robot greets visitors, walks them to class and sits down next to the visitor's chair. Captions always show; the voice plays only after a visitor selects "Hear me".

Its lines are in `src/campus/student/lines.json`. After changing one, record it again with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (open model, Apache 2.0), which also updates the caption timing:

    python build/voice/make_voice.py <folder with the model files>

## Forms

The application, contact and partner forms write to Supabase with the public anon key. Row Level Security must allow `INSERT` for anonymous visitors and deny them `SELECT`, `UPDATE` and `DELETE`.

## Useful addresses

- `/?view=classic` and `/?view=campus` choose a view, which the browser then remembers
- `/?quality=low|medium|high` fixes the rendering quality, which is otherwise adjusted automatically
