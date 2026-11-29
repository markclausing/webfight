# NACHTWACHT

### ▶ [Play the sandbox](https://markclausing.github.io/webfight/sandbox.html) · [See the look-dev](https://markclausing.github.io/webfight/lookdev.html)

A beat'em up in the browser, one night in Amsterdam, up to four players. Somebody
has stolen the Night Watch from the Rijksmuseum during a gala; four people saw
which way it went, and none of them is a policeman. Between 22:00 and sunrise they
fight their way after it - across the Museumplein, through a club, along the
canals on the roof of a tour boat, through the Albert Cuyp, over the night train
and into the harbour as the sun comes up over the IJ.

There is **no game yet**. What is here is the look of it - the first scene of the
canals at half past midnight, in the rain, with the four of the night watch in the
middle of a brawl and the city carrying on round them - and **the sandbox**, where
Dex fights training dummies on the wet kade so the fighting can be tuned until it
feels right before anything else is built on it.

In the sandbox: W A S D to walk (tap twice to run), J to attack - four in rhythm
are jab, cross, elbow and a roundhouse kick; forward on the third is an uppercut
that launches, forward on the fourth a front kick that sends him into his mates;
back and J is an elbow behind you, and J again a back kick. K to jump. Walk into a dummy - along
the street or in depth - to take hold of him: J knees, the third knee or a
direction with J throws him into the others, K vaults over him. J and K together
(or L) is the special, a whirling uppercut that floors everybody round you and
nothing can touch while it turns - for a little of your life, if it hits. 1 adds a dummy,
2 makes them stand, walk or fight back, B shows the hitboxes, P pauses, N steps
one frame, 8 9 0 change the speed. A gamepad works too.

![A fight on a wet canal street at night: Oma Joke throwing a man over her shoulder, a cyclist ringing his bell straight through it, a punch landing with a KNAL!](docs/lookdev/fight.png)

## What is in the scene

- **The canal.** Step, neck, bell and spout gables leaning the way three hundred
  years on wooden piles make them lean; lit windows with net curtains, plants,
  a television, now and then a cat on the sill; a café across the water with its
  neon going; a humped brick bridge strung with bulbs over a side canal.
- **The wet.** Herringbone paving with puddles that are mirrors, a canal that
  breaks the lights of the far bank into long columns, rain that only shows where
  there is a lamp behind it.
- **The four.** Bram the bridge keeper in his high-visibility vest, Sanne the
  courier in teal, Dex the museum guard in his blazer and red tie, and Oma Joke,
  seventy-one, in purple with her black belt over her coat. Sculpted rather than
  assembled - simple solids melted into one body - and painted rather than
  rendered: light in bands, brush strokes on the band edges, an ink line round
  the outside. Out in the rain they get soaked: darker, shinier, water running
  down them and dripping off their fists.
- **The city carrying on.** Thijs cycling straight through the fight ringing his
  bell under a red umbrella, pigeons going up in front of him, gulls on the lamp
  posts, coots along the quay wall, a tour boat with its wake, somebody walking
  home under a yellow umbrella, a moped, a bike in the canal.
- **The sound.** Rain, water against the quay, a café's voices and a barrel-organ
  waltz through the glass, gulls, a carillon behind the roofs, the boat's diesel,
  the moped, the bell. All synthesised; click the page to start it.

![The four of the night watch side by side in the rain](docs/lookdev/lineup.png)

## Running it

```bash
npm start        # http://localhost:5173/
```

No `npm install` and no build step, like the rest of the family
([websoccer](https://github.com/markclausing/websoccer),
[webracing](https://github.com/markclausing/webracing),
[webfiba](https://github.com/markclausing/webfiba) and the others). The only
library is three.js, in `vendor/`.

| Key | |
| --- | --- |
| `←` `→` | walk the camera along the canal |
| `1`–`5` | fight camera, wide, low, the line-up, close |
| `Q` | quality: low, medium, high, ultra |
| `R` `D` | rain on and off; the sky towards dawn |
| `F` `M` `H` | figures, sound, the caption |

`npm test` checks the shared files, the pages and the simulation.
`node tools/shot.js out.png --q="view=wide"` photographs the scene in headless
Chrome; that is where the pictures above come from.

## The plan

The setting, the story, the characters and how the game is going to be built -
lockstep netcode for four and a shared score board, the same plumbing as
webracing - are in [DESIGN.md](DESIGN.md); how it should play and feel is in
[GAMEPLAY.md](GAMEPLAY.md). Both in Dutch.

## Roadmap

The look is done. Each milestone is a set of issues on GitHub; the whole list is
[#76](https://github.com/markclausing/webfight/issues/76).

| | Milestone | Done when |
| --- | --- | --- |
| ✓ | **Look-dev** - the canals at half past midnight | |
| ◐ | [**M0 Foundation**](https://github.com/markclausing/webfight/milestone/1) - relay, Worker, score board, tests, CI, the game shell | `npm test` is green and the shell draws the kade from the simulation |
| ◐ | [**M1 Sandbox & feel**](https://github.com/markclausing/webfight/milestone/2) - Dex, hits, holds, juice, sound, tuning, replays | fighting the dummies feels good |
| | [**M2 Enemies & the city**](https://github.com/markclausing/webfight/milestone/3) - AI, eight kinds of henchman, the canal, bike racks, weapons, height | throwing a thug in the canal is the best thing you can do |
| | [**M3 Vertical slice**](https://github.com/markclausing/webfight/milestone/4) - one stage start to finish, HUD, score, local co-op for two to four | two minutes of it are fun, alone and with four |
| | [**M4 Online**](https://github.com/markclausing/webfight/milestone/5) - lobby, four over the net, the shared board, maybe rollback | four browsers play together without desync, and it feels direct |
| | [**M5 All four**](https://github.com/markclausing/webfight/milestone/6) - Bram, Sanne and Oma Joke | each of them feels different in your hands |
| | [**M6 The night**](https://github.com/markclausing/webfight/milestone/7) - six stages and their bosses, the bonus stage, music, the story | the game can be played through |
| | [**M7 Release**](https://github.com/markclausing/webfight/milestone/8) - phone, performance, options, balance | the ▶ Play link starts the game |

**Now:** M1. The simulation, moves, hits, holds and throws and the special are in
the sandbox; the tuning panel, text replays, the rest of Dex's moves, the
automatic fight tests and a play round are next. Of M0, the relay, the Worker,
the score board and CI are still open.

## Licence

[MIT](LICENSE). An original game: no code, artwork or other parts of any existing
game, and no affiliation with their makers or rights holders.
