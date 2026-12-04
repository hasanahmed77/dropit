# ADR 0004: Present Office files through Microsoft's web viewer

- **Status:** Accepted (Sprint 5)
- **Supersedes:** the plan's LibreOffice conversion worker (J-01–J-03, since dropped with the whole background-jobs epic)

## Context

Students present PowerPoint decks and expect animations and transitions to work. Browsers can't
render Office files. The plan was a queue plus a LibreOffice worker converting to PDF, but a PDF has
no animations or transitions, LibreOffice's rendering isn't faithful, and the worker needs a host
outside Vercel.

## Decision

Word, PowerPoint and Excel files (`ppt`, `pptx`, `doc`, `docx`, `xls`, `xlsx`) present through
**Microsoft's free Office web viewer** (`view.officeapps.live.com/op/embed.aspx?src=…`) in an iframe
in present mode. Microsoft renders them with its own engine, and the embedded viewer plays
animations, transitions, audio and video. Keynote and OpenDocument files stay download-only, because
the viewer doesn't support them.

### The `token` problem, found by testing

Microsoft's servers fetch the file themselves, so the source URL must be publicly fetchable, with
no cookies. A Supabase signed URL would do, except that **the viewer refuses any source URL with a
query parameter named `token`**, and Supabase signed URLs are `…?token=…`. We tested it: `?x=1`
renders, while `?token=abc` and a real JWT-shaped token both fail with "the document is not publicly
accessible".

So present mode hands Microsoft **a link on our own domain** instead:

```
https://ezdeck.vercel.app/<user>/<folder>/files/<id>/<original name>?exp=…&sig=…
```

- **It's only minted after the normal checks.** The folder exists, hasn't expired, and the visitor
  holds its PIN cookie if it has one.
- **`sig` is an HMAC** of the file id, the expiry and the folder's **current PIN hash**, using a key
  derived from `PIN_SECRET`. Changing or removing the PIN invalidates links already handed out.
  Links expire after 5 minutes, and links claiming a longer lifetime are refused.
- **The route checks all of that again**, then 307-redirects to a Supabase signed URL, also valid
  for 5 minutes. The file name in the path lets the viewer tell the file type from the URL.
- **There's no `token` parameter**, and a unit test keeps it that way.

## Alternatives considered

- **LibreOffice to PDF (a worker):** loses animations and transitions, renders less faithfully, and
  needs a host. At first deferred for virus scanning; later dropped entirely, as that alone didn't justify hosting a worker.
- **Google Slides:** needs every file imported into a Google account, and supports only some
  animations.
- **Download and open in PowerPoint:** perfect fidelity, but it needs PowerPoint on the classroom PC
  and leaves the file there. It stays as the fallback (the Download button).

## Consequences

- **Microsoft's servers fetch the file** while it's shown, which belongs in the privacy notes. They
  get only a 5-minute link to one file.
- **Our keyboard shortcuts pause** while the viewer's iframe has focus. Present mode shows a hint
  and a visible back link.
- **We depend on a Microsoft service.** If it's down, Download still works.
- **Local development can't render Office files,** because Microsoft can't reach a local Supabase.
  E2E tests follow the link chain instead: the iframe, then our signed link, then a 307 to Storage.
  Real rendering is checked on production.
- **Size:** Microsoft documents no hard cap for viewing, beyond a 60-second fetch timeout and about
  100 MB for media embedded in a deck. Our 50 MB upload cap fits.
