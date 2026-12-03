# Chrome Web Store listing

**Name:** Curriculum Map for UC Student Portal

**Summary:** See which subjects hold up your graduation at UC, what failing one costs, and how to get back on track.

**Category:** Education

**Language:** English

## Description

See your University of the Cordilleras curriculum as a prerequisite map, and what each subject means for your graduation.

Log in to the student portal and open your curriculum once. Your residency evaluation is picked up when you log in. Then click the extension icon to see your map.

- See every subject by term, with arrows to the subjects it unlocks.
- Find the chain of subjects that can't slip without delaying graduation.
- Track what you've passed, failed and have left, and when you'll finish.
- Try "what if I fail this?" and see how late you'd graduate and how to catch up.
- Fix missing or wrong prerequisites and share the fixes with classmates.

Everything stays in your browser. No accounts, no servers, no tracking. Your name and student ID are never saved.

Not affiliated with or endorsed by the University of the Cordilleras.

## Dashboard Fields

**Single purpose:** Shows UC students their prerequisite chains and how failing or retaking a subject affects their graduation, using portal pages they open.

**Storage:** Saves the curriculum, evaluation and current term from the portal, plus the user's what-if changes. Stored locally only.

**Host access (`https://mystudentportal.uc-bcf.edu.ph/*`):** Reads the curriculum and menu pages when the user opens them. When the user opens the portal menu, it also loads their residency evaluation page from the portal, using their existing login. It also checks whether a portal curriculum tab is already open, so the "Open curriculum selection" button can switch to it instead of opening another one. No other sites.

**Remote code:** No.

**Privacy practices:** Website content only. Privacy policy URL: https://docs.jmrecondo.com/uc-curriculum-map/privacy/ (the site renders `chrome-web-store/PRIVACY.md`).

**Homepage URL:** https://docs.jmrecondo.com/uc-curriculum-map/

**Support URL:** https://github.com/jmrec/uc-curriculum-map/issues

## Assets

- Icon: `public/icon/128.png`
- Screenshots (1280×800): `chrome-web-store/screenshots/*.png`
- Promo tile (440×280, optional): `chrome-web-store/promo-440x280.png`
