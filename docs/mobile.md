# The website on a phone

One website, one code base, the same addresses. Everything below 1024 px follows the phone rules on this page. From 1024 px on the approved laptop version is untouched.

Starting point: tag `before-mobile`. Work: branch `mobile`. Pictures: `qa/laptop-before`, `qa/laptop-after`, `qa/mobile-before` and `qa/mobile-after` (not published).

## Why it looked shrunk

| Suspected | Found |
|---|---|
| Viewport tag missing or wrong | No. It was right |
| Something wider than the screen | No page was wider. But on three pages single lines ran out of the window: Blog, Zyren, Automation |
| Fixed pixel widths and `min-width` | Not the cause |
| **Drawings and dashboards scaled down** | **Yes, the main cause.** They were sized by the width of the window (`cqw`, `em`, the view box of a drawing), so their words shrank with them: 3.3 to 11.8 px on nine pages |
| **Text sized only in `vw`** | Yes, in some headings and in the words inside the drawings |
| Also found | The laptop scenes were kept: a picture that holds still while text passes, with half a screen of nothing around it, three narrow columns, and a header and a footer built for a mouse (links 32 px high) |

## What was wrong, page by page

Seen in the pictures of 360x740, 390x844 and 430x932 (`qa/mobile-before`).

| Page | Problems |
|---|---|
| Every page | Footer in one narrow column, 2.5 screens long, links 32 px high. Header 80 px high. The menu was a list without a clear order |
| Home | The pump drawing shrunk until nothing could be read. Words of the showcase half hidden behind the shutter. The plan of nine blocks tiny |
| Products | Six products in three narrow columns. Words on the ring cut |
| Ayam | The opened motor tiny, its parts in two narrow columns. The label "Height" lost. Large gaps |
| Zyren | Words of her walk cut on both sides. The dial with empty space around it |
| Nimolink | Small motor, the three signals cut, one large gap |
| Eidos | Labels tiny. The note lay on "7 of 7 found" |
| Guardian | Companies and cards tiny, then a long empty stretch |
| Auraflow | Machine small, the drawing of its twin 1.9 times as wide as the screen. The two futures on two different screens |
| Agents | Pictures that hold still with empty areas beside them. Text too dim |
| Services | The emblem lay over the edge |
| Automation | The factory drawing tiny. Words on the laptop and the phone unreadable (about 5 px). The three choices in three narrow cells |
| Electrical | Words in the cabinet 7 to 11 px |
| Application | The lying screen unreadable |
| Research | The papers cut left and right |
| Blog | Lines of the list pushed out of the window. The hand of cards cut, its words hidden |
| Contact | Good already. The button was narrow |

## What a phone gets now

- **One column.** Text 16 px or more, nothing under 12 px, buttons and links at least 44 px high.
- **Header** 64 px: name, sound, menu. The menu fills the screen. Products and Services open on tap and show all six and all three. A choice closes it.
- **Pictures were built again for a standing screen**, not shrunk:
  - Home: the drawing from the pump to the app runs from top to bottom.
  - Ayam: the opened motor stands upright, with every part named beside it.
  - Zyren: one large line for each step of her decision, and the choices beside her.
  - Nimolink: name, motor, words, then three signals over the full width.
  - Eidos: the things stand on three shelves.
  - Guardian: a line down the page, with one company after the other.
  - Auraflow: machine, stream, twin, then the control.
  - Automation: five pictures instead of one long drawing. Four tabs change what the app shows.
  - Electrical: drawing, cabinet and gauges as three pictures.
  - Application: sketch, parts and data, one below the other.
  - Research: papers over the full width. Blog: the cards open downwards.
- **Scrolling is the phone's own.** No smooth scroll. Nothing holds still, except Zyren's six steps, for one extra screen.
- **Characters** are on the same pages as before, in a space of their own above or below the text. One calm action each, and their eyes follow the finger. One addition: Zyren stands in "It tells you, and then it is your turn", because the brief names her there. She is not there on a laptop.
- **Browser bars and notches**: heights use `svh`, and the edges keep the safe area free.
- **Speed**: pixel ratio 1.5 at most, fewer particles, a simpler background, characters are loaded shortly before they appear, and what is off the screen is not drawn.
- Reduced motion and phones without 3D get the same order with still pictures.

## The slow section: "It tells you, and then it is your turn"

Measured with `qa/smooth.mjs`, processor slowed four times.

