# Logging a session

A session is one visit to the range with one firearm. Inside it are series,
and inside those are shots.

## The session header

The session's name is the title at the top of the screen, once. Under it, one
line says what the session was: the date it was shot, its type and its
discipline. The type is left out when a tag already says it, such as
_Träning_. A second line says what it was shot with and under: the match
format, your weapon group and class in words ("Weapon group C, class 2"), the
firearm, the ammunition and the competition. Your notes follow underneath. Both matter most for a session you did not type in yourself:
an import carries its own date and puts its explanation — which firearm, why a
session is flagged for review — in the notes.

Dates everywhere in the app, and on the web, read the way your language and
your phone's or browser's region write them: English on a Swedish phone shows
`12 Oct 2026`, on a US one `Oct 12, 2026`.

A session you leave unnamed is named by its type and date, such as
`Training — Oct 12, 2026`, in the language the app shows: switch to Swedish
and it reads `Träning — 12 okt 2026`. In a list, where the date has its own
place, it reads just `Training`. A name you type stays as you typed it. Clear
the name in **Edit Session** to go back to the automatic one.

Notes hold up to 2,000 characters and other text fields fewer, so that every
entry stays small enough to sync. If sync ever reports that an entry is too
large — an imported note can be longer than the app lets you type — shorten
that entry's notes and sync carries on.

Under that are the session's tags. Tags the app wrote for itself look like
`shotlog:review` or `shotledger:championship`, with a prefix and a colon; those
appear here but are left off the Home and logbook lists, where your own tags
would otherwise be pushed out of sight. You can still filter the logbook by
them.

## Changing the match format

Picked Full Match when you meant Free Format, or the other way round:

1. Open the session's **⋮** menu and choose **Edit Session**.
2. Pick the format under **Match Format** and tap **Save Changes**.

Edit Session leads with the name, date, firearm and ammunition lot; location,
notes, series entry and tags are folded under **Details**.

The series are laid out afresh for the new format, which is why this works
only until the first result: a shot, a photo waiting to be scored, or an
imported total. After that the row shows the format with a note that it can
no longer be changed.

## Series and shots

A **series** is a run of shots scored together — five shots in SPSF precision,
six in militär snabbmatch. A **shot** is one hole, worth whole points or
decimals depending on the program.

Tap a series to enter it. Everything you press sits at the bottom of the
screen, within reach of your thumb: the shot boxes, a row with **Photo**,
**Sighter** and **Delete**, the keys, and **Next Series**. The keypad moves to
the next box after each shot, even one that already has a value; typing
replaces it. After the last box it goes to the first empty box, or stops when
the series is full. To put a wrong shot right, tap its box and type the right
value. Nothing moves on until you say so.

**Next Series** saves the series and opens the next one. **Save Series** saves
it and takes you back to the session; on the last series of a full match it is
the only button. Going back without either keeps nothing you typed in the
series.

While you type, the screen keeps three numbers above the boxes: the
**Series** total, the **Session** total with this series counted as it stands,
and **Last Time** — the same series of your previous session in this
discipline. Each shows its inner tens, **0X** included. Last Time counts scored
series only, so the second scored series is compared with the second scored
series, sighter or not before it. It is left out for a sighter, when you have
not shot the discipline before, and when that session was scored differently
(whole points against decimals). The line under the title lists the session's
other series with their totals.

In precision, magnum precision and militär snabbmatch, the keypad marks a good
series as you finish it. Reaching the gold-series score turns the total gold
with a light buzz. Every shot in the 10 ring — 50 in a five-shot series — gets
gold rings and **Great Job!** A **perfect series** goes one further: every shot
an inner ten, or 10.9 with decimal scoring (54.5), and gets **Perfect Series!**
It plays only when you complete the series, never when you reopen one, and with
the phone's reduce-motion setting on you see only the text. In the session's
series list, a full-score total is shown on gold, with an extra ring for a
perfect series.

## A session with rounds only

A session created to log only the rounds you fired has no series. Its
**Extra Rounds (not scored)** field takes the count instead: a whole number
from 0 to 10 000, or empty for none, as when you created it and as on the web.
The count is saved when you leave the field, and your firearm's round counter
moves by the difference. Anything else is not saved and shows an error until
you correct it.

## Sighters

Mark a series as a **sighter** with **Sighter** above the keys while you enter
it, and it stops counting towards the session total. Its score is still shown,
beside the Sighter label and in quieter text, as **45 · not counted** — because
a sighter is deliberately unscored rather than missing a score, and what you
shot is still worth seeing.

With **Full Match**, the sighter series the program lays out starts marked.
If you did not shoot one, open it and turn **Sighter** off, or delete it.

A sighter is listed as **Sighter**, without a number, and the scoring series
are numbered from 1 in order. Delete a series, or turn **Sighter** off on one,
and the numbers close up. Each series keeps its time limit and stage, since
those belong to its place in the match.

That is the rule inside a session. Across sessions it changes — see
[How sighters count](../explanation/how-sighters-count.md).

## Field shooting

Field shooting is not scored in rings, so it is logged in **stations** instead
of series. Pick **Field Shooting** as the discipline (_fältskjutning_ in the
rule book) and the session asks one extra question: whether the competition is
run as **field** or **point field**. A field shooting session has no stopwatch
or sights buttons.

Each station is six shots. On one screen you tap **Hits** (0–6), **Figures
Hit**, and **Figures**, how many figures the station had: one tap on the
number for each. Five hits in three of
four figures reads **5/3 of 4**: you missed one shot or put two in the same
figure, and one figure went untouched. Leave Figures at **–** if you don't
know it; the station then reads **5/3**. The session's result is two labelled
numbers, **Hits** "26 of 30" and **Figures** "22": your hits out of the hits
possible, six per station, and the figures you hit. Scratched and shoot-off
stations count for neither. In point field it is one sum instead, where every
hit is a point and every figure hit is another. When every station has its
figures recorded, the figures add them up the same way: "22 of 24". Home, the
sessions list and Records write it on one line, "Hits 26 of 30 · Figures 22 of
24", and a session with no scoring station yet reads "No stations".

Where the organiser put out a **ringed figure**, type the points you scored
under **Points**, and what the figure was worth after "of" if you know it. A
station with points reads **6/3 of 4, 12p of 20p**. Leave Points empty on a
station without a ringed figure. There is no fixed
ring scheme in field shooting — organisers choose — so the app asks rather
than assumes. Those points never add to your result; they only separate two
shooters who are otherwise equal.

Two kinds of station stay in the round without counting towards the result:

- **Scratched** — the station was annulled, for a broken rule or a safety
  breach. You learn that afterwards, so the switch is on the station when you
  open it again to edit it, not when you first enter it. It stays in the round,
  struck through, and counts for nothing.
- **Shoot-off** — shot to separate equal results. It decides placement, never
  the score you recorded. Tap **Start Shoot-off** under the stations: the next
  station, and every station you add after it, is a shoot-off station, the way
  **Start Final** works in a ring session.

Both still count the six rounds you fired towards your firearm's round counter
and your ammunition, because you fired them.

## Reordering

Series can be dragged into a different order. Press and hold a series, then
drag: the row lifts above the others and the list shows where it will land.

This exists because you do not always enter series in the order you shot them
— a series entered late belongs where it happened, not at the end.

## Deleting a series

Swipe a series left to reveal the trash icon, then tap it. You are asked to
confirm before the series and its shots are removed.

## The stopwatch and sights

Two text buttons sit under the session's result, above the series list (not
in a field shooting session):

- **Stopwatch** — opens over the session. It keeps running when you close it,
  because it is timing your session rather than the panel. The buttons work
  like a phone stopwatch: **Lap** and **Start**, then **Lap** and **Stop**
  while it runs, then **Reset** and **Resume** once stopped. Laps are listed
  under the buttons, newest first.
- **Sights** — the sight settings for this session's firearm, so you can
  record a correction between series without leaving the session.

Both are buttons rather than permanent panels: plenty of shooters bring their
own timer, and a panel nobody uses is a panel pushing the series list off the
screen.

## What the summary tells you

The result comes first, right under the session's name, with the total in
large type. Totals are whole numbers with no suffix, the same on every screen;
an average keeps its decimal.

| Figure                | What it means                                                       |
| --------------------- | ------------------------------------------------------------------- |
| **Total**             | Every scoring series added up. Sighters are excluded.               |
| **Series average**    | The mean series score, for comparing sessions of different lengths. |
| **Inner tens**        | How many shots landed in the inner ten.                             |
| **Inner ten average** | Inner tens per series.                                              |

For a championship format the total is split into **before final** and
**final**, because they are judged separately.

## Compared with earlier sessions

Under the result, **Compared With Earlier** sets this session's total against
the sessions you shot before it that can fairly be compared with it: the same
discipline, match format, weapon group and scoring, the same shots per series,
the same number of scoring series, final included, and the same number of
shots, so a series saved short is only compared with sessions short the same
way. Sighters and empty series do not count.

- **Recent Average** is the mean total of the last five of those sessions, or
  of as many as there are.
- **Personal Record** is the best total among all of them, with its date. Two
  equal totals keep the earlier date.

Each line ends with this session's difference, such as _This session +3.6_; a
tie reads _±0_, or _±0.0_ where the figure has a decimal.
Only earlier sessions count, so an old session shows the comparison it had on
the day. With no comparable session before it, the card is not shown. Field
shooting has no card: its result is hits and figures, not a total.

## National Combined Match

A **Full Match** of Nationell helmatch arrives as three parts of four series:
**A · Precision** on the precision target, **B · Rapid Fire** on the rapid-fire
target, and **C · Figure Shooting** on the figure target at 18, 16, 14 and 12
seconds. A has a sighter before it and so has B; C has none. The total is out of
600, 200 for each part.

Under the summary, **Per Stage** shows each part on its own row: how many of its
series are scored, its total and its average per series. Sighters never count,
and a part you have not shot yet shows 0 and a dash. A program without parts
does not show it.

When two of your helmatch results are equal, the higher C ranks first, then the
higher B — the rule book's order. A is never used. Records and the statistics
report's best session follow it.

The standard medal in helmatch goes by placing alone: silver to the best ninth
of the field, bronze to the best third, per weapon group. One session cannot
work that out, so for a competition you record the medal the results list
gives: **Edit Session → Official Standard Medal**. It then shows under the
session's title.

The figure target is scored on the keypad only. **Figure Shooting** on its own
is part C as a training session: four series, no sighter, and statistics of its
own.

## Photographs

Any series can carry a photograph of its target. A series with a photo shows a
camera icon; tap it to see the picture. There, **⋮ → Score from This Photo**
scores the series from it — see [Scoring from a photo](scoring-from-a-photo.md).

Every photo you take also appears in the gallery under **Tools → Photos**,
where you can filter by discipline, firearm and weapon group. Press and hold a
photo to share, copy or save it.

A photo whose file is no longer on the phone shows as missing, in the gallery
and on its series. **Replace Photo** on the series adds it again.

## Session report

**⋮ → Session Report** makes a PDF of the session and hands it to the share
sheet, to print or send to a coach. It opens with the date, discipline and
firearm, then a session summary: the same results as the session screen (total,
average per series, inner tens, and any subtotals), the shot distribution, and
every hole from the series scored from a photo on one target, with the
group's windage, elevation, mean radius and max spread. From 20 holes up, a
heat map of the same holes sits beside it, as on the session screen. Sighters
are left out of the summary. When only some series have a photo, the target's caption says
how many it covers.

Below the summary the series sit side by side, three to a row: each one's total
and shot values and, for a series scored from a photo, its own target and group
figures. A series entered on the keypad shows its values only. Sighters and
final series are labelled.

The report is in the app's language. Field shooting sessions have none: they
are scored in hits on figures, with no rings to draw.

## Sharing or deleting a session from Home

On Home, swipe a session under **Recent** left to reveal two icons: share and
trash. Deleting
asks you to confirm first.

## Finding a session again

Home shows your last session and the nine before it under **Recent**. **All
Sessions**, beside that heading, opens the full logbook — every session you
have ever logged, newest first.

The logbook opens on the sessions themselves. Search is above them; everything
else is folded behind one **Filters** row, which shows what is currently
narrowing the list — so a filter is never working on you invisibly, and you are
never scrolling past six controls to reach a competition from a few weeks ago.

Filter by any combination of:

- **name** — free text, which ignores case and accents, so _traning_ finds
  _Träning_
- **when** — last 30 days, 6 or 12 months, all of it, or your own two dates.
  The same choices the [Statistics](statistics.md) tab offers, because it is the
  same question
- **training or competition**
- **series or rounds** — sessions logged as scored series, or as a count of
  rounds fired
- **discipline**
- **tag**
- **firearm**, including _No firearm recorded_ for sessions where none was set

Filters narrow together rather than widen: setting both _Competition_ and
_Milsnabb_ shows the sessions that are both. The count above the list always
says how many of your total you are looking at, so a filter that matches almost
nothing is visible as such rather than looking like an empty logbook.
