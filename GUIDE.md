# Sau-Khalti App - Setup Guide

Yo ek **working MVP (starting point)** ho — Nepal ko labor marketplace (Sau=Employer, Khalti/Kamdar=Worker) ko lagi. Yesma real signup/login, job post, apply, accept, ra rating ko basic system cha.

## 1. Timro computer ma chalaune (step by step)

### A. Node.js install garnus
1. https://nodejs.org bata **LTS version** download garnus ra install garnus.
2. Terminal/Command Prompt khollera check garnus:
   ```
   node --version
   npm --version
   ```
   Number dekhincha bhane thik cha.

### B. App ko folder kholnus
1. Yo `sau-khalti-app` folder timro computer ma copy garnus.
2. Terminal ma tyo folder bhitra janus:
   ```
   cd path/to/sau-khalti-app
   ```

### C. Dependencies install garnus
```
npm install
```
(Yesle 3 wota library install garcha: express, better-sqlite3, bcryptjs — internet chahincha)

### D. App chalaunus
```
npm start
```
Terminal ma "Sau-Khalti server chaldai cha: http://localhost:3000" dekhincha.

### E. Browser ma kholnus
`http://localhost:3000` browser ma type garnus — app dekhincha!

Register garnus (Worker ya Employer छान्नुहोस्), job post/apply garera test garnus.

---

## 2. Yo app ma k cha (features)

- Worker/Employer register + login (password securely hash garera store huncha)
- Employer le job post garne (title, category, location, budget, description)
- Worker le category anusar job herne/search garne
- Worker le job ma apply garne
- Employer le applicants herera ek worker accept garne
- Job complete mark garne
- Rating/review ko database structure (basic API cha, UI thap garna baki)
- SQLite database (`data.db` file automatically banchha — timro computer ma nai save huncha)

## 3. Testing tip

Duita browser tab (ya ek normal + ek incognito) kholera:
- Tab 1 ma Employer account le register garera job post garnus
- Tab 2 ma Worker account le register garera tyo job herera apply garnus
- Employer tab ma feri gayera "Applicants Herne" click garnus

---

## 4. Aba next steps (real startup banauna)

### Phase 1 — yo MVP lai improve garne
- [ ] Rating/review ko UI thap garne (backend API pahile नै cha)
- [ ] Photo upload (worker profile pic, job photos)
- [ ] SMS OTP verification (phone number verify garna) — Sparrow SMS jasto Nepal-based gateway use garna sakincha
- [ ] Search lai location-based (GPS/ward) banaune
- [ ] Notification (naya job post huda worker lai, apply huda employer lai)

### Phase 2 — production ma launch garna
- [ ] Yo code lai cloud ma deploy garne (Render.com, Railway.app, ya DigitalOcean jasto ठाउँमा — sabai free tier cha suru ma)
- [ ] Domain name kinne (jasto saukhalti.com)
- [ ] Better database (SQLite chai suru ko lagi thik cha, tara users badhepachi PostgreSQL ma sarna parcha)

### Phase 3 — mobile app
- [ ] Yehi backend API use garera **Flutter** ma mobile app banaune (Android + iOS duvai ek codebase le)
- [ ] Ya React Native use garna sakincha

### Business/legal
- [ ] Company register garne (Office of Company Registrar, Nepal)
- [ ] Payment feature (wallet/online payment) add garne bhaye Nepal Rastra Bank ko regulation herna parcha — suru ma "cash on completion" model le safe huncha
- [ ] Worker verification/background check process banaune (trust factor thulo huncha yesto app ma)

---

## 5. Kunai problem aayo bhane

Common errors:
- `npm install` ma error aaye — internet connection check garnus, ya Node.js version 18+ cha ki check garnus
- Port 3000 already in use bhanyo bhane — arko app le tyo port use gareko huna sakcha, computer restart garnus ya `server.js` ma PORT number change garnus

Yo starting point ho — feature thap garna, design change garna, ya kunai part ma error aaye, Claude lai feri sodhna sakinchha, code samet garna madat garcha.
