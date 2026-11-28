# Portfolio editor guide

Sign in with your Sanity account for project `oir24qey`. Use
[Preview Studio](https://devvachhani-hf9n54ak2-gipuzikawa.vercel.app/studio)
for staging edits in `development`. The production dataset is seeded.
Production editing at `https://devvachhani.com/studio` follows the deferred
domain cutover and Studio registration. Check the environment before publishing.

## Where to edit

| Studio item | What it controls |
| --- | --- |
| Home | The three hero lines and their emphasis, introductions and links, and the ordered featured projects |
| About | Biography, headings, toolkit and principles. A fact marked **Show on Home** also appears on Home. |
| Work archive | Archive heading, introduction, and filter and view labels |
| Writing index | Index copy and the ordered planned-writing entries |
| Site settings | Wordmark, contact email, footer sign-off, metadata, and ordered social links. Use a bare mailbox and HTTPS social links. The original `#` placeholders are accepted. |
| Projects | Archive card, disciplines, display order, and optional detail. Enable the detail only when that page is complete. |
| Articles | Title, slug, publication date, category, rich body and related project. Keep published slugs and article section IDs stable. |
| Disciplines | Work filters and their order |

Use a Heading block for article sections that need links in the contents list.
Use figures with alt text and captions for images. The **Content status**
controls the site's placeholder notice independently of whether a document is
published.

## Edit and preview

1. Open a document in **Structure**. Edits save as a draft.
2. Open **Presentation** in the direct Studio tab and select a document
   location. The portfolio's **Draft preview** banner confirms a signed
   session.
3. Select **Refresh preview** in the portfolio after an edit to see the
   latest draft. Use the viewport control or open the preview in a standalone
   tab in the same browser. Open the actual page and check its links.
4. Select **Exit preview** to clear that browser's signed session. After it
   expires or you exit, reload the direct Studio tab and reopen Presentation
   when you want a new session.

A Sanity Dashboard tab can open the Studio. For the portfolio iframe preview,
open the direct Studio URL in its own tab. Sign-in and preview cookies belong
to that exact origin. Share a clean portfolio URL for published content.

## Publish and confirm

1. Select **Publish** in the document editor. If validation stops publication,
   resolve the specific fields and preview again.
2. Check the relevant portfolio route in a browser profile without a preview
   session. The portfolio loads the published document from Sanity's CDN.
   Publishing may take time to appear in that cache.
3. Confirm any navigation, project detail, featured references, or TOC anchors
   touched by the change. Later draft edits remain private until published.

Use the existing [setup guide](setup.md) for local credentials and the
[verification record](verification.md) for the known browser and hosting checks.
Imports are for reviewed seed content. Existing published records and drafts
require conflict review before any migration update.
