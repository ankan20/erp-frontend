# Event days that are done (for information only)

The app does not read this file. The real settings are in `events.config.js`.
Christmas (24 and 25 December, with snow and the dark theme all December and January) is separate, in `src/lib/season.js`.
On an event day or a birthday in those two months the event theme is shown instead; every other day stays Christmas.

On every page a theme also dresses the buttons, the page background and page corners (these scroll with the page), and
the side menu. The drawings are in `src/components/season/dress.js`; an event picks its set with `dress` in `events.config.js`.
Settings > Event Themes shows a small example page for the day that is playing.

## Days of the year (30 themes, 31 dates)

| Date | Day | Loading screen | Buttons and pages | Character | Try it |
|---|---|---|---|---|---|
| 1 Jan | New Year's Day | City at night: windows light up, fireworks | Fairy lights | Bear | `?day=1-1` |
| 12 Jan | National Youth Day | Portrait and a shower of marigold | Marigold garland | none, out of respect | `?day=1-12` |
| 23 Jan | Netaji's Birthday | Portrait and a shower of marigold | Swag in three colours, wheel and kites | none, out of respect | `?day=1-23` |
| 24 Jan | Day of the Girl | Field: flowers grow, then everything swirls out | Blossom | Hero | `?day=1-24` |
| 26 Jan | Republic Day | India Gate and a tricolour fly-past | Swag in three colours, wheel and kites | Tiger | `?day=1-26` |
| 21 Feb | Mother Language Day | Blackboard: chalk draws, a paper plane loops | Pencils and books | Owl | `?day=2-21` |
| 28 Feb | National Science Day | Blackboard: chalk draws, a paper plane loops | Bubbles and molecules | Robot | `?day=2-28` |
| 4 Mar | National Safety Day | Building site: a crane lifts the day's load, a floor drops in with sparks | Striped tape, helmets, gears | Builder | `?day=3-4` |
| 8 Mar | Women's Day (card for women) | Field: flowers grow, then everything swirls out | Blossom | Hero | `?day=3-8&gender=Female` |
| 20 Mar | Day of Happiness | Clouds: straight through them at the camera | Clouds and smiles | Bear | `?day=3-20` |
| 22 Mar | World Water Day | Lake at dawn: a fish leaps across | Water drops and ripples | Sprout | `?day=3-22` |
| 14 Apr | Ambedkar Jayanti | Portrait and a shower of marigold | Swag in three colours, wheel and kites | none, out of respect | `?day=4-14` |
| 22 Apr | Earth Day | Space: jump to light speed | Vine and leaves | Sprout | `?day=4-22` |
| 1 May | Labour Day | Building site: a crane lifts the day's load, a floor drops in with sparks | Bricks, helmets, gears | Builder | `?day=5-1` |
| 21 May | International Tea Day | Field: flowers grow, then everything swirls out | Vine and leaves | Sprout | `?day=5-21` |
| 5 Jun | World Environment Day | Field: flowers grow, then everything swirls out | Grass and flowers | Sprout | `?day=6-5` |
| 21 Jun | Yoga Day | Lake at dawn: a fish leaps across | Blossom and ripples | Sprout | `?day=6-21` |
| 1 Jul | Doctors' Day and CA Day | Blackboard: chalk draws, a paper plane loops | Heartbeat and plus signs | Owl | `?day=7-1` |
| 15 Aug | Independence Day | Red Fort, a tricolour fly-past and nine freedom fighters by name | Swag in three colours, wheel and kites | Tiger | `?day=8-15` |
| 23 Aug | National Space Day | Space: jump to light speed | Stars and planets | Astronaut | `?day=8-23` |
| 29 Aug | National Sports Day | Floodlit ground: a ball cracks the screen | Turf and balls | Tiger | `?day=8-29` |
| 5 Sep | Teachers' Day | Blackboard: chalk draws, a paper plane loops | Pencils and books | Owl | `?day=9-5` |
| 15 Sep | Engineers' Day | Building site: a crane lifts the day's load, a floor drops in with sparks | Ruler edge, set squares, gears | Robot | `?day=9-15` |
| 2 Oct | Gandhi Jayanti | Portrait and a shower of marigold | Marigold garland | none, out of respect | `?day=10-2` |
| 11 Oct | Day of the Girl | Field: flowers grow, then everything swirls out | Blossom | Hero | `?day=10-11` |
| 31 Oct | Halloween | Halloween night: witch on a broom, a ghost lunges | Cobweb, drips, bats | Witch | `?day=10-31` |
| 14 Nov | Children's Day | Clouds: straight through them at the camera | Icing, balloons, cake | Bear | `?day=11-14` |
| 19 Nov | Men's Day (card for men) | City at night: windows light up, fireworks | Striped tape, helmets, gears | Hero | `?day=11-19&gender=Male` |
| 26 Nov | Constitution Day | Portrait and a shower of marigold | Swag in three colours, wheel and kites | none, out of respect | `?day=11-26` |
| 14 Dec | Energy Conservation Day | City at night: windows light up, fireworks | Fairy lights, bulbs and leaves | Robot | `?day=12-14` |
| 31 Dec | New Year's Eve | City at night: windows light up, fireworks | Fairy lights | Bear | `?day=12-31` |

## Birthdays (9 themes)

Each person gets one theme of their group, chosen from who they are and the year.

| Theme | For | Loading screen | Buttons and pages | Character | Try it |
|---|---|---|---|---|---|
| Rose garden | Female | Field: flowers grow, then everything swirls out | Blossom | Sprout | `?day=birthday&gender=Female&theme=garden` |
| Moon and stars | Female | Space: jump to light speed | Stars and planets | Astronaut | `?day=birthday&gender=Female&theme=starlight` |
| Butterflies | Female | Field: flowers grow, then everything swirls out | Vine and leaves | Bear | `?day=birthday&gender=Female&theme=butterfly` |
| City at night | Male | City at night: windows light up, fireworks | Fairy lights | Robot | `?day=birthday&gender=Male&theme=highrise` |
| Lift-off | Male | Space: jump to light speed | Stars and planets | Astronaut | `?day=birthday&gender=Male&theme=rocket` |
| Floodlights | Male | Floodlit ground: a ball cracks the screen | Turf and balls | Tiger | `?day=birthday&gender=Male&theme=stadium` |
| Marigold | no gender given, or other | Theatre: curtain, spotlights, confetti cannons | Marigold garland | Bear | `?day=birthday&gender=Other&theme=marigold` |
| Hot-air balloon | no gender given, or other | Clouds: straight through them at the camera | Clouds and balloons | Bear | `?day=birthday&gender=Other&theme=balloon` |
| Funfair | no gender given, or other | Theatre: curtain, spotlights, confetti cannons | Icing, balloons, cake | Bear | `?day=birthday&gender=Other&theme=carnival` |

## How to check them

As a super admin open **Settings > Event Themes** and click any day or birthday. This browser tab reloads on that day:
loading screen, colours, card and character. Stop ends it; closing the tab does too. Nobody else sees anything.

Or add `?day=10-31` to any page address (the last column above); `?day=off` stops it. That also works on the login page.

It works on localhost and, on the live site, only for a super admin. For everybody else the address does nothing.
Birthday and gender need the backend with migration `a9d4c7e2b6f1`; the test bar works without it.

## Strong and weak devices

Every device gets the detailed drawings. The app then decides by itself (`src/lib/fxQuality.js`):

- **Full**: real light, smoke, fire, sparks and confetti, more flying pieces, a character that breathes.
- **Light**: fewer moving parts and nothing drawn per frame. The December snow and Santa also do less work.

A device that turns out too slow drops to Light while running and stays there for a week. "Reduce motion" and data saver
always mean Light. Settings > Event Themes has an **Effects** choice to compare both.

## Left out on purpose

- Festivals whose date moves every year: Diwali, Holi, Durga Puja, Eid, Ganesh Chaturthi and so on.
- Mother's, Father's, Friendship and Valentine's Day: not for a work application.
