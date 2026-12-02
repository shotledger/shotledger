# Other shooting apps

A comparison of ShotLedger with other target-shooting apps: what each does,
and which ideas are worth learning from. It informs product decisions; it
does not make them (`app/PRODUCT.md` and `docs/implementation-plan.md` do).

Checked 2026-12-02 from each app's store pages and website. No app was
installed. Prices are the listed store prices on that date (USD unless
marked). Apps change often: re-check before citing a detail.

## At a glance

| App         | Developer (country)       | Platforms          | Price                                     | Photo scoring                    | Sync                       | Swedish license activity |
| ----------- | ------------------------- | ------------------ | ----------------------------------------- | -------------------------------- | -------------------------- | ------------------------ |
| Shotlytic   | individual developer      | iPhone             | Free; Pro $3.99/mo, $22.99/yr             | No (photo stored)                | iCloud                     | Yes (FAP 551-3)          |
| LoggaSkott  | Nodux Media AB (SE)       | Android, iOS, web  | Free; Pro 349 kr/yr                       | No (hits marked by hand)         | Account                    | Yes (FAP 551-3)          |
| Skytteappen | not stated (SE)           | Android, iOS       | Free; Pro for AI analysis                 | AI feedback on a photo           | Account                    | License dates only       |
| Shotlog     | individual developer (NO) | Android, iOS       | Free; Pro $4.99/mo, $9.99/3 mo, $29.99/yr | Holes marked by hand             | Cloud; offline since 5.6.0 | No                       |
| Tirium      | Sequantir AI SAS (FR)     | Android, iPhone    | Free; Plus and Competition subscriptions  | Yes, plus live optical accessory | Account                    | No                       |
| TargetScan  | Deep Scoring Ltd          | iPhone, iPad       | $17.99 once                               | Yes, 230+ targets                | None (removed in 8.0.0)    | No                       |
| TargetLog   | B. Clean solutions (BE)   | Android, iOS       | Free core                                 | Yes, on device                   | Optional account           | No                       |
| Notch       | Drobinin Limited          | Apple, incl. Watch | Free; Pro $3.99 / $29.99                  | Yes, on device                   | None                       | No                       |
| ShotLedger  | (this project)            | Android, iOS, web  | —                                         | Yes (SPSF and ISSF targets)      | Optional                   | Yes (FAP 551-3)          |

## Swedish apps

### Shotlytic

- **Does:** SPSF Precision, Field Shooting, Military Rapid Fire, Rapid Fire,
  Air Pistol, Magnum Precision, practical drills; SvSF/ISSF 50 m, 10 m air,
  25 m rapid and standard pistol. Series keypad with 10/X. Stats by
  discipline, firearm and ammunition, including a per-ammunition
  consistency score. License check against FAP 551-3. Firearms with
  maintenance and license-expiry reminders; archived firearms keep their
  stats. PDF logbook (sessions with 15+ shots). Shooting locations with a
  radius, so a new series links to its range. On-device vault (Face ID) for
  license and membership cards, never synced. Age handicap for 70+.
- **Ideas:** range linked from the location at save time; score threshold
  that prompts a target photo; rearrangeable stats cards.
- **Differs:** iPhone only; no photo scoring; no CSV.

### LoggaSkott

- **Does:** quick log (range, firearm, shot count) or per series and shot.
  Target photo with hits marked by hand. "Licensbarometer": FAP 551-3
  activity per firearm over rolling six-month periods, with warnings and
  renewal reminders. Photos of license and pistol-shooter cards. Stats by
  firearm, discipline and period. PDF and CSV export of the whole logbook.
  Club selection (500+ clubs), internal club competitions. Shot timer and
  dry-fire drills with voice commands (Pro). Free tier covers two firearms;
  Pro (349 kr/yr) adds unlimited firearms, ammunition tracking,
  trends and custom reports.
- **Ideas:** one at-a-glance license-activity gauge per firearm; logging in
  under a minute as an explicit target.
- **Differs:** no ring scoring from photos; applies its own minimum of 15
  shots per session (the site says this is the app's rule, not the
  authority's). Offline use not stated.
- Same developer: **Fältskytteappen** (iPhone/iPad; field-shooting
  range-officer timer with voice commands per SHB, station library,
  competitions; runs fully on device) and **Pistolskyttekortet** (theory
  quiz).

### Skytteappen

- **Does:** sessions with a running timer and location; Precision,
  Snabbskjutning, Militär snabbmatch, Fältskytte, PPC, Nationell helmatch
  and hunting (own 5¹/5/4/3/T/O/X scoring; the other disciplines share one
  scoring model). AI feedback on a target photo, in Swedish (Pro). Firearm
  register with license dates and expiry reminders. Club calendar, internal
  competitions, leaderboard, automatic check-in at the range, member
  management. Range officer can witness and sign series and sessions
  (2.2.0, Aug 2026). CSV and PDF export.
- **Ideas:** a range officer signing a session as evidence of activity;
  club-level views.
- **Differs:** discipline-specific scoring not yet modelled; offline use not
  stated.

### Older Swedish apps

- **Prick** (Pine Enterprises AB): 25 m ISSF pistol photo scoring, markers
  sized by caliber. iPhone; last update 2023.
- **Shootstats** (Naveria AB): precision 10-shot series, test series
  excluded, gold-star marking, series lock. iPhone; last update 2022.

## Photo scoring

### TargetScan

- **Does:** automatic target and shot detection from camera or library,
  inner tens and decimals. Magnifier ("Eagle Eye") for close shots; swipe
  to move a shot, with haptics. Mean point of impact with windage/elevation
  for sight adjustment. Splits points lost to sight alignment from points
  lost to group size. Session summary target, heatmap over time, session
  replay. PDF, CSV, share image. 230+ targets (ISSF, NRA, CMP, DSB/BDS,
  NSRA, Swiss, SE 300 m).
- **Ideas:** magnifier while correcting; alignment-vs-grouping split;
  sight-correction from the group centre; a second phone or tablet as a
  light box behind the target.
- **Differs:** Apple only; no sync; no logbook rules or license features.

### TargetLog

- **Does:** on-device detection with a square framing guide; tap/drag or
  re-crop to correct. ISSF rings, X count, decimals; ISSF pistol and rifle,
  300 m, French TAR, German BDS. Calendar history, heatmap, group stats.
  Recap after each save (against recent average, best, trend). Armory with
  documents. Free printable ISSF targets with a calibration bar. 13
  languages.
- **Ideas:** post-save recap; printable targets with a scale check;
  framing guide.
- **Differs:** no Swedish disciplines; no license features.

### Notch

- **Does:** on-device ML scoring to 0.1, group size 5–90 mm. Live score in
  the Dynamic Island, Apple Watch with heart-rate zones. Aim-point bias,
  ring distribution, stage breakdown, a coaching hint per detected pattern.
  PDF reports. Full accessibility support (VoiceOver, larger text,
  differentiate without colour, reduced motion).
- **Ideas:** coaching hint tied to a shot pattern; accessibility checklist
  as a bar to meet.
- **Differs:** Apple only; no sync; no Swedish disciplines.

### Tirium

- **Does:** Live mode tracks shots in real time through an optical
  accessory (the Tirium Live Kit), with a video of impacts in order at the
  end. Scan mode scores a photographed target. Remote matches with live
  results. MRE, RMSE, CEP50, R95, heatmaps, session comparison. Equipment,
  maintenance, ammunition use and cost. AI assistant for error patterns,
  training plans and ammunition tests. Launched 2026.
- **Ideas:** shot replay in order; CEP50/R95 for ammunition tests.
- **Differs:** ISSF only; needs extra hardware for live mode.

### Other photo scorers

- **SportShooting: Target Scoring:** Swiss/ISSF pistol targets, heatmap,
  optional cloud AI marking. iPhone.
- **Surehand** (Trigama, CZ): 10 m air rifle and pistol. iPhone; last
  update 2021.

## Logbooks

### Shotlog

- **Does:** keypad entry (whole or decimal) with running total. Course of
  fire by stage and series slot, drag-and-drop between slots; sighters
  excluded. ISSF, Norway NSF, DSB, DFS, SvSF field, US national. TargetSnap:
  holes marked on a photo, ring overlay auto-aligns, mean radius, extreme
  spread, centre offset. Firearms with round count and service reminders.
  Par timer with ISSF presets. Tags; practice/competition type. CSV (one
  row per series). Eight languages, including Swedish.
- **Ideas:** ring overlay that aligns to the photo; par timer with presets;
  opt-in "no session lately" reminder.
- **Differs:** no SPSF disciplines; no license features; no web.

### Others

- **MyShootingBook** (FR): ISSF plus French, Swiss and historical
  disciplines; session planner; coach-athlete messaging. Free tier;
  $5.99/mo, $59.99/yr.
- **ZeroPoint** (US, practical shooting): ammunition inventory deducts
  rounds on save with low-stock warnings; cleaning reminders by round
  count; built-in drills. No scoring.
- **Ratakirja** (FI): no account, no cloud. Range-officer verification by QR
  code or signature; permit renewal dates; activity continuity (active
  months, gaps). $8.99/yr.
- **Air Shooting Diary:** tags sessions with condition (focus, anxiety,
  fatigue) and charts accuracy against them.
- **Schiesslog** (CH): German only, offline; sector lines and test shots.

## Ideas

Already in ShotLedger: shot magnifier when correcting marks, windage and
elevation from the group centre, points lost to position vs group size,
range matched from location, the Föreningsintyg PDF, license-expiry
reminders, personal records.

Candidates (each still needs an issue and a place in the plan):

1. Rounds on hand per ammunition lot, deducted as sessions are logged, with
   a low-stock hint (ZeroPoint). The lot's quantity is stored but never
   counted down.
2. Session recap after saving: the result against recent average and
   personal record (TargetLog). Plain comparison, no celebration.
3. Activity-shortfall reminder: a notification when a firearm's FAP 551-3
   activity falls behind (LoggaSkott warns in-app).
4. Shooting-timer presets per discipline, using SHB timings (Shotlog has
   ISSF presets).
5. CEP50 and R95 in the ammunition lot comparison (Tirium).

Considered, not proposed: range-officer signature on a session
(Skytteappen, Ratakirja; no basis in FAP 551-3, where the club issues the
Föreningsintyg), printable targets (SPSF targets are bought), coaching
hints from shot patterns (Notch; hard to get right).

Not adopted: ranks, badges, streaks, leaderboards and personal-best
animations (`app/PRODUCT.md`, principle 6).

## Sources

- Shotlytic: <https://apps.apple.com/us/app/shotlytic/id6754826416>
- LoggaSkott: <https://loggaskott.se/>, <https://loggaskott.se/om>
- Fältskytteappen: <https://faltskytteappen.se/>
- Skytteappen: <https://www.skytteappen.se/>
- Prick: <https://apps.apple.com/us/app/id6462697814>
- Shootstats: <https://apps.apple.com/it/app/shootstats/id1520981411>
- TargetScan: <https://apps.apple.com/us/app/targetscan-pistol-rifle/id448045769>
- TargetLog: <https://target-log.net/>
- Notch: <https://apps.apple.com/us/app/notch-target-scoring-tracker/id6747980153>
- Tirium: <https://play.google.com/store/apps/details?id=com.sequantir.tirium>,
  <https://apps.apple.com/us/app/tirium-live-target-scanner/id6759002020>
- SportShooting: <https://apps.apple.com/app/id6762528971>
- Surehand: <https://apps.apple.com/se/app/surehand/id1523545945>
- Shotlog: <https://play.google.com/store/apps/details?id=com.shotlog>,
  <https://apps.apple.com/app/id1445374487>
- MyShootingBook: <https://apps.apple.com/app/myshootingbook/id6447304742>
- ZeroPoint: <https://apps.apple.com/us/app/zeropoint-range-log/id6757300865>
- Ratakirja: <https://apps.apple.com/app/id6760729831>
- Air Shooting Diary: <https://apps.apple.com/us/app/-/id1641308480>
- Schiesslog: <https://apps.apple.com/th/app/schiesslog/id6751775923>
