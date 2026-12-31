# Nudgeling

**The planner for the moment you can’t start.**

**[Try it now: nudgeling-2.vercel.app](https://nudgeling-2.vercel.app)** · on a phone or a computer, no account needed · [a sample day](https://nudgeling-2.vercel.app/?demo)

![Biscuit runs in, barks and sits down. He nudges a pile of books as high as the sky until one tiny step is left, and fetches a bone for starting](docs/biscuit.gif)

Most planners help you plan. For many students the hard part comes after that: beginning. Nudgeling turns “I can’t” into
one tiny step, sits with you for two minutes, and gives you a bone for **starting**, not for finishing. The one who sits
with you is a puppy called Biscuit.

## Try it in two minutes

1. Open the [live site](https://nudgeling-2.vercel.app), call Biscuit and press Start. An account is optional: “Continue without an account” is right there.
2. Let Biscuit show you around, or skip it. Then write down one thing you keep putting off.
3. Press “Start and fetch a bone”. That is the whole idea.

Short of time? The [sample day](https://nudgeling-2.vercel.app/?demo) is already filled. On a wide window it also has buttons for “Next morning” and “Come back after 5 days”, to see that nothing scolds you.

## What it does

1. **Empty your head.** Type everything in one messy go, or take a photo of the worksheet. Biscuit makes a short list of it. Worries stay thoughts, they don’t become tasks.
2. **Just 2 minutes.** Every task shows only its first tiny step, something your hands can do. Too much? “Smaller, please.”
3. **Start, and Biscuit fetches a bone.** You keep it, even if you stop early. Bones never reset, and they bring him fifteen things to wear, from a bow tie to a hero cape.

Can’t begin at all? **“I’m stuck”** asks what is in the way: too big, scared it will be bad, boring, too tired. Each answer has its own way in.

There is also a toolbox: a focus timer with your own minutes, study buddy, music, four ways to breathe, a place to park thoughts, tiny habits, and Biscuit picks a task when you can’t choose. Safe Corner, a private place to write things out, has its own tab.

![Four screens of Nudgeling: a sorted head, one tiny step, two minutes with Biscuit, and two puppies at one desk at night](docs/nudgeling.png)

## What makes it different

- **It starts with the feeling, not the plan.** Putting something off often has more to do with how it feels than with planning.
- **No guilt, by design.** No “overdue”, no red, no streaks to break. Missed days change nothing. After some days away it says “Good to see you”.
- **People before tasks.** Heavy words (“I want to die”) never become a to-do and are never sent to an AI. Biscuit stays, and shows who can listen right now, with a number for your country where we could check one. The phone knows such words in English and Hindi. For other languages the AI has the same rule: no list, but people to talk to.
- **Start together, without accounts.** A friend scans a code, two puppies sit at one desk, and both clocks end at the same second. The code itself holds the end time, so nothing goes through a server.
- **One living world.** The page never reloads. Biscuit walks from screen to screen, the hills move with him, the grass sways, and sometimes a butterfly lands on his nose. Day, evening and night follow your clock. Right now it is winter there: snow, a tree with gifts, and Biscuit in a Santa cap and a muffler. One switch in the settings brings the green meadow back, and the whole picture changes at once.
- **Biscuit explains it himself.** There is no manual. The first time, he plays it for you: a pile of books up to the sky, one nudge, one tiny step, one bone. Then he shows you the main things in a dozen or so short stops, points at each one with his paw and says what it is good for. You can skip it at any moment, and see it again from the settings. Later he says one short thing when you need it, and never twice.
- **As quiet or as lively as you like.** One sidebar has every setting: the sky, sounds, movement, hints, larger letters, the winter world, how long a round is, from one minute to three hours. Tools you don’t use can be put away, and what is in them stays safe. Safe Corner has its own tab and is always there.
- **Yours.** No tracking, works offline, can be installed. Without an account everything stays in your browser, unless you ask the AI. With one, the same day is on every device you log in to. What you write in the Safe Corner never leaves the device.

## Where AI helps, and where it doesn’t

An AI helps in three places. Each one also works without it. Only reading a photo needs the AI.

| | With the AI | Without |
|---|---|---|
| Empty your head | Understands a messy pile or a photo, finds dates, tells tasks from worries | Rules on the phone cut the pile into pieces |
| Smaller, please | Four steps for exactly this task | A smaller step that fits any task |
| I’m stuck, in your own words | Understands what is in the way, and answers to that | Eight reasons to tap |

- Who answers depends on the key the server has: an open model at [Groq](https://groq.com) (`openai/gpt-oss-120b`, for photos `qwen/qwen3.8-27b`), or Claude (`claude-opus-5-6`). The app says which one, and a yes for one company is no yes for another.
- It is **off** until someone who is 18 or older turns it on, after reading what is sent. That works in the settings, and with a switch right at “Make it tiny”. If you have been looking for a small enough step there for more than four minutes, a note offers the AI too. “Later” closes it, and once the AI was on, the note never comes back. Whoever signs up with an age under 18 never sees it: not on any screen, not in the settings, not in the tour. Safe Corner, habits and the rest of the list are never sent.
- You can write in your own language, or mix two. The answer comes back the same way. The app itself is in English.
- It helps to begin. It is told never to do the homework.
- Every answer is checked before it is shown, and labelled, for example “From an AI at Groq. It can be wrong.” You choose what stays.
- No key, no internet, a used-up limit, a declined or broken answer: the phone takes over. If an answer takes long, nobody has to wait for it.
- Every question goes through [`backend/biscuit.ts`](backend/biscuit.ts). It stores nothing and never logs what anyone wrote.

## An account, if you want one

- A name, an age and a password, no email. The age is there for one thing: under 18, the app has no AI. The page comes once, after the first one, and “Continue without an account” is always there. While you type the password, Biscuit covers his eyes.
- Everything still happens on the device first, so the app is as quick as before and works offline. A moment later it is saved. When two devices changed something at the same time, both are put together: a deleted task does not come back, and no bone gets lost.
- What is on the device before you sign up or log in comes along. The Safe Corner does not: it is never sent.
- The database holds no password, only what scrypt makes of it, and no secret of a session, only its fingerprint. Tasks are saved as readable text, so whoever runs the site could read them. Guessing passwords stops after a few tries.
- “Log out” is always in sight at the top of the settings, and leaves nothing on the device. Deleting the account takes everything from the server at once.
- On the live site the database is Postgres at [Neon](https://neon.com). A copy of this project without a database has no such page, and everything else works.

## Why we chose it this way

- Naming the reason, finding one easy subtask and adding a small reward made people a bit more likely to say they would do the task within a day ([Garg et al., 2025](https://doi.org/10.1186/s40359-025-03388-3), 1,035 adults). The effect is small, and it is about intention.
- In a later study a tiny “You did it!” made people want to go on ([Garg, thesis](https://escholarship.org/uc/item/1bq1w68p), 238 adults). They did not finish more often, so we don’t promise that.
- Broken streaks put people off ([Silverman and Barasch, 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions)). So there are none.
- Research on working side by side is [still thin](https://arxiv.org/abs/2509.12153). Many people like it, so it is here, without big words.

Nudgeling is not a medical product.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
```

- [`/?demo`](http://localhost:5180/?demo) opens a sample day with its own storage. On wide windows it has buttons for “Next morning” and “Come back after 5 days”.
- The AI is optional: copy `.env.example` to `.env` (Git ignores it) and add one key, `GROQ_API_KEY` or `ANTHROPIC_API_KEY`. On Vercel it is an environment variable with the same name.
- Accounts are optional too. They need a Postgres database at [Neon](https://neon.com), which is free to start. On Vercel: Storage, Neon, connect it to the project. That sets `DATABASE_URL`, and the tables are made by themselves the first time somebody signs up.
- To put it online, import the repository on Vercel. Nothing else has to be set.

```bash
npm run unit         # every rule of the app, and the server
npx playwright install chromium webkit
npm test             # the same, plus real browsers: Chrome and the engine of Safari
npm run test:built   # the finished site: offline, installing, security policy
```

The browser tests use a stand-in for the AI and a real Postgres that lives in memory, so they need no key and cost nothing. They also look at every screen on 17 window sizes, and measure each word against the pixels behind it, by day and by night.

## How it is built

React 19, TypeScript, Vite and plain CSS, two small functions on Vercel, and Postgres. No UI library and no animation library. The pictures are drawn in code, and so are the bells and the three pieces of music.

| Folder | What is in it |
|---|---|
| `frontend/src/app/` | The rules, without any screen: days, bones, steps, reasons, care, the friend’s code, and how two devices become one day |
| `frontend/src/world/` | Sky, hills, light and Biscuit: one drawing that moves from place to place |
| `frontend/src/screens/` | One file for each screen |
| `frontend/src/ui/` | Buttons, motion, sounds, music, addresses |
| `frontend/public/` | Icons, and what makes it an app on a phone |
| `backend/` | The server: asks the AI and checks its answers (`biscuit.ts`), signs up, logs in and saves (`account.ts`) |
| `database/` | The tables, and the way to the database |
| `api/` | Only the doors to `backend/`. Vercel looks for server functions in a folder with this name |
| `tests/` | Unit tests and browser tests |

What somebody writes is saved in their own browser first, by `frontend/src/app/store.ts`. With an account, `frontend/src/app/account.ts` takes it along.

Biscuit’s bark is a real small dog: [“Bark 1”](https://freesound.org/people/YUXUANZHAO/sounds/625274/) by YUXUANZHAO, CC0.

Fonts: [Fraunces](https://github.com/undercasetype/Fraunces) and [Nunito Sans](https://github.com/googlefonts/NunitoSans), both under the SIL Open Font License.
