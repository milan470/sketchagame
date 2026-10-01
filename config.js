/* SKETCH·A·GAME — one place for every setting that changes at launch.
   Everything marked TODO must be filled in before the site goes live.
   See LAUNCH.md for the order to do it in. */
window.SAG = {

  /* The live domain. Used for canonical URLs, QR codes and share links.
     While sketchagame.com is unregistered this stays as the GitHub Pages URL. */
  siteUrl: 'https://milan470.github.io/sketchagame',

  /* Where sketches and questions go. TODO: works only once the domain is
     registered and a mailbox or forwarder exists on it. */
  contactEmail: 'hello@sketchagame.com',

  /* Stripe Payment Links. Create four in the Stripe dashboard (Products →
     Payment links), then paste the https://buy.stripe.com/... URLs here.
     Until a link is filled in, its button explains that checkout is not open
     yet rather than silently doing nothing. TODO. */
  stripe: {
    ruleMonthly: '',   // Rule Your World — £10/month
    ruleYearly:  '',   // Rule Your World — £50/year
    epicMonthly: '',   // Epic World — £15/month
    epicYearly:  ''    // Epic World — £75/year
  },

  /* The accounts + saves API (backend/worker.js). Empty until the Worker is
     deployed; while empty, the Grown-Up Desk and Arcade show their real
     empty state instead of pretending. TODO. */
  apiBase: '',

  /* Sole trader details for the legal pages and the footer.
     Consumer Contracts Regulations 2013 require a trading name and a
     geographic address to be given before a consumer buys. TODO. */
  trader: {
    name: 'Milan Ahmed',
    tradingAs: 'Sketch·A·Game',
    address: 'TODO — your trading address, in full',
    vatRegistered: false
  }
};
