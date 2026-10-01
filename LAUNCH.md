# Launching Sketch·A·Game

Everything in this repo is built. What is left is the handful of things only
Milan can do: register a domain, create the Stripe links, and put a real
address on the legal pages.

The site is deliberately honest about its own state. With nothing configured it
says accounts are not open yet and the Arcade shows a dash instead of a play
count. Nothing anywhere invents a number, so it is safe to put in front of
people before the plumbing is finished.

---

## Blockers, in order

### 1. Register sketchagame.com

Nothing else can go live first. Every call to action points at
`hello@sketchagame.com`.

- Register the domain. Consider `sketcharcade.com` too, since `backend/worker.js`
  already treats it as a trusted origin.
- Put a mailbox or a forwarder on `hello@`.
- Point DNS at GitHub Pages: four `A` records on the apex
  (`185.199.108.153`, `.109.153`, `.110.153`, `.111.153`) and a `CNAME` on
  `www` to `milan470.github.io`.
- Add a `CNAME` file at the repo root containing `sketchagame.com`, then set
  the custom domain under Settings → Pages with **Enforce HTTPS** ticked.
- Update `siteUrl` and `contactEmail` in `config.js`.

Note that `robots.txt`, `sitemap.xml`, `site.webmanifest` and `404.html` use
absolute paths, so they are correct once the apex domain is live and slightly
wrong on the `milan470.github.io/sketchagame/` preview URL. That is the right
way round.

### 2. Create four Stripe Payment Links

Products → Payment links, one each for £10/mo, £50/yr, £15/mo, £75/yr. Paste
the `https://buy.stripe.com/...` URLs into `stripe` in `config.js`.

On each link: collect the customer's email, and set the confirmation page to
redirect to `https://sketchagame.com/start/?paid=1`. Turn on the Stripe customer
portal (Settings → Billing → Customer portal) so parents can cancel themselves,
which is what `legal/refunds.html` promises them.

Until a link is filled in, that button says "EMAIL US TO CLAIM" and opens an
email. No dead links either way.

### 3. Put a real address on the legal pages

Selling as a sole trader means the Consumer Contracts Regulations 2013 require
your identity and a geographic address to be given *before* a consumer buys.
Fill in `trader.name` and `trader.address` in `config.js` and the legal pages
pick them up. Confirm with an accountant whether this ought to sit under an
existing limited company instead: a sole trader carries personal liability, and
this business processes children's data.

---

## Then, to switch the machinery on

### Deploy the backend (optional at launch)

The site works without it — orders arrive by email. Deploy when you want real
accounts, saves and a live leaderboard. See `backend/README.md`. Once deployed,
put the Worker URL into `apiBase` in `config.js` and the Grown-Up Desk and
Arcade wake up on their own.

### Before the first paying customer

- [ ] Decide the real turnaround you can hold. `legal/terms.html` promises "up
      to one decree a day per world, usually overnight" and says out loud that
      it is not guaranteed. Ten subscribers is ten decrees a day, forever.
- [ ] Do a full test purchase in Stripe test mode, all the way through to the
      thank-you page.
- [ ] Send yourself a sign-in link and confirm it lands in an inbox rather than
      spam. That needs SPF and DKIM verified for the sending domain in Resend.
- [ ] Read `legal/terms.html`, `privacy.html`, `refunds.html` and `safety.html`
      end to end. They are written to be accurate, not to be decorative, and
      you are the one they bind.
- [ ] Register with the ICO as a data controller. It is around £40 a year and
      you are processing children's personal data.

### Worth doing early, not required to launch

- [ ] Wire the saves SDK into N-RUN so progress follows a child between devices
      and `POST /events` starts feeding real play counts to the Arcade.
- [ ] Create the `games` row for `n-run` so it appears on the leaderboard from
      real data instead of the hardcoded row in `arcade/index.html`.
- [ ] Decide whether free worlds should ever be published to the Arcade.

---

## Running it locally

```sh
npm run serve      # http://localhost:8080
npm test           # 16 tests against the Worker, no network needed
npm run assets     # regenerate favicon, touch icon and og.png
npm run kit        # regenerate creation-kit.pdf
```

## Checking nothing is half-configured

```sh
grep -rn "TODO" config.js backend/wrangler.toml
```

Anything that comes back is a thing a customer would hit.
