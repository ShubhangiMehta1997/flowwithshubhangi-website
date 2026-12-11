# flowwithshubhangi.com

Website for Shubhangi's yoga practice (Mumbai + online), hosted on GitHub Pages.

## Editing

- Page content lives in `src/pages/*.html`; the shared header and footer are in `src/layout.html`.
- Styles: `styles.css` (brand colours at the top). Behaviour: `script.js`.
- Photos: `assets/img/NAME-sm.webp` and `NAME-lg.webp`; use them in a page as `{{img:NAME|alt text}}`.
- After editing anything in `src/`, rebuild, then commit and push:

```
python build.py
git add -A
git commit -m "Describe the change"
git push
```

GitHub Pages publishes the push within about a minute.

## Notes

- The booking form posts to FormSubmit (formsubmit.co) for `hello@flowwithshubhangi.com`. The first submission sends an activation email to that inbox, which must be confirmed once.
- `hello@flowwithshubhangi.com` is a Spaceship email-forwarding alias.
- DNS is at Spaceship: four A records for `@` (185.199.108-111.153) and `www` CNAME to `shubhangimehta1997.github.io`. The primary domain is `www.flowwithshubhangi.com` (the bare domain redirects to it). Keep the email-forwarding MX/TXT records intact.
