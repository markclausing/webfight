# NACHTWACHT

*webfight — een beat'em up in de browser, 1 tot 4 spelers, three.js*

Een side-scrolling knokspel in de geest van de arcadeklassiekers. Het speelt zich af in één regenachtige nacht in Amsterdam, van 22:00 tot zonsopgang. Vier gewone Amsterdammers jagen op het gestolen schilderij de Nachtwacht, en worden onderweg zelf een nachtwacht.

Het speelveld is 2,5D: een smalle strook diepte waarin je op en neer loopt, met de camera van opzij. Alles is wel echt 3D: natte kinderkopjes waarin de lantaarns spiegelen, grachten, bruggen met lampjes en regen in het licht. Er zijn twee knoppen, slaan en springen, en samen geven ze een special, net als in het origineel. Je speelt **alleen**, **met 2 tot 4 rond één toetsenbord en gamepads**, of **online met 4** via een code van vier tekens.

De netcode, de kamers, de Worker en het scorebord werken zoals in webracing. Er is geen build-stap en geen `npm install`.

---

## 1. Het verhaal

> **Amsterdam, 22:00.** Galavond in het Rijksmuseum. Om 22:04 valt het licht
> negentig seconden uit. Als het terugkomt, hangt er in de Eregalerij een lege
> lijst.
>
> De politie jaagt op een busje over de A10, maar dat is een lokkertje. Het echte doek gaat
> de stad door, per fiets, per boot en per nachttrein, van bende naar bende, naar
> een schip dat bij zonsopgang van de NDSM-werf vertrekt.
>
> Achter alles zit **Maurits van der Gelt**, miljardair. Hij vindt dat de Gouden Eeuw
> toebehoort aan wie hem kan betalen, en heeft voor één nacht elke bende van de
> stad ingehuurd.
>
> Vier mensen zagen welke kant het doek op ging. Geen van hen is van de politie.
> Samen zijn ze wat de schutters op het schilderij ook waren: **een nachtwacht.**

**De klok is de rode draad.** Elke stage is een uur van de nacht. De lucht schuift
over de zes stages van inktzwart via diepblauw naar de dageraad. De eindbaas vecht
je terwijl de zon boven het IJ opkomt.

**Het einde.** Om 06:12 trekt de camera terug, en staan de spelers precies zoals Banninck
Cocq en zijn schutters, met het doek tussen hen in. De verslagen bazen en
handlangers staan als achtergrondfiguren in het tableau, met blauwe ogen. Op dat beeld komen
ook de scores in beeld. Het titelscherm is hetzelfde tableau, maar dan nog leeg.

---

## 2. De vier helden

Ze zijn bewust ongelijk, zodat vier spelers elk een eigen rol hebben. Wie welke held
neemt, kies je zoals in de arcade: elke held één keer per spel.

| | Wie | Speelt als | Special (slaan + springen) | Eigen trucje |
|---|---|---|---|---|
| **Bram** | Brugwachter, 120 kilo, ex-worstelaar. Zag vanuit zijn brughuisje een boot met een plat pakket onder zijn brug door gaan. | Traag en zwaar. Korte combo, maar elke klap komt aan. | Dubbele lariat: draait met gestrekte armen om zijn as. | Piledriver vanuit een greep. Trekt een **Amsterdammertje** uit de grond en gebruikt het als knuppel. |
| **Sanne** | Fietskoerier. Zat de dieven op de fiets achterna tot de Stadhouderskade. | De snelste, met lange trapcombo's en de beste sprong. | Radslag-trap. | Enige met een **luchtcombo**. Rent sneller, en haar dash-aanval gaat door een rij vijanden heen. |
| **Dex** | Suppoost. Had dienst toen het licht uitging en is nu verdachte nummer één. Hij wil zijn naam zuiveren. | De allrounder: goede combo, goede worp, uppercut. | Uppercut-wervel. | Kan het best met **wapens** overweg: bij hem breken ze niet en hij zwaait sneller. |
| **Oma Joke** | 71 jaar, oud-judokampioen. Deed de catering op het gala en heeft de bitterballen nog bij zich. | Loopt traag en slaat zwak (handtas), maar pakt vijanden van verder en gooit het verst. | Tasdraai: de handtas aan het hengsel in de rondte. | **Judo-counter**: druk springen op het moment dat je geraakt wordt, en ze gooit de aanvaller. Haar worpen raken alles wat op de lijn staat. |

Alle vier hebben evenveel leven. Dat houdt het scorebord eerlijk: de verschillen zitten in
hoe je speelt, niet in hoeveel je kunt hebben.

---

## 3. De tegenstanders

Elke handlanger krijgt een naam boven zijn levensbalk, zoals in het origineel. Die naam
komt per type uit een lijstje (HENK, RUUD, GERRIT, FREEK, SJAAK, BAS…), via de
simulatie-rng, zodat hij op alle machines hetzelfde is.

| Type | Vanaf | Gedrag |
|---|---|---|
| **Patser** (trainingspak) | 1 | Het voetvolk. Loopt aan, slaat, rent soms weg en komt terug. |
| **Fietsendief** | 1 | Snel, valt uitvallend aan met een kniptang. **Pakt eten en wapens van de grond en rent ermee weg** als je hem laat gaan. |
| **Uitsmijter** | 1 | Groot en traag. Wankelt niet van de eerste klap. Stormt op je af en pakt je in een berenknuffel. |
| **Glazenwasser** | 2 | Komt aan een touw langs de gevel naar beneden, valt van boven aan en zwaait met zijn emmer. |
| **Snorfietser** | 2 | Scheurt door de strook. Sla hem eraf, dan glijdt de brommer door en raakt alles op zijn pad. |
| **Vrijgezellen** (oranje shirts) | 2 | Komen met z'n vijven. Zwak en wankel, maar onvoorspelbaar en met veel tegelijk. |
| **Bollengooier** | 4 | Gooit van afstand tulpenbollen die in een wolk blaadjes ontploffen. |
| **Havenwerker** | 6 | Helm en ketting, gooit vaten. Zwaar, met een groot bereik. |

**Vijand-AI.** Goede beat'em up-AI draait niet om slimheid maar om
**beurten**. Per speler mag maar een beperkt aantal vijanden tegelijk aanvallen:
1 op EASY, 2 op NORMAL en 3 op HARD. De rest flankeert links en rechts op dezelfde diepte,
wacht aan de rand van het beeld of doet een schijnaanval. Daardoor voelt een groep van acht
als een gevecht in plaats van een kluwen.

---

## 4. De stages

| # | Tijd | Waar | Set-piece | Baas |
|---|---|---|---|---|
| 1 | 22:00 | **Museumplein** en de fietspassage onder het Rijks | De treden en het terras van het museum. In de passage stromen fietsers met bellen door de strook; ze kunnen jou omverrijden, maar ook de vijanden. | **Bolle Gijs**, de uitsmijter die de achterdeur openzette. Hij draagt de lege vergulde lijst als schild. |
| 2 | 23:00 | **Leidseplein** → club *De Kelder* | Trams kruisen het plein; over een stilstaande tram heen. De trap af de club in, waar lasers door de rook dansen op de maat. | **DJ Dropje**, hoog in zijn DJ-hokje. Alles gaat op de maat, en in de drop is er alleen UV-licht. |
| 3 | 00:30 | **De grachten** | Eerst de kade, dan **springen op de rondvaartboot terwijl hij vertrekt**, en vechten op het dek terwijl hij onder verlichte bruggen door glijdt. **Bukken voor lage bruggen**; handlangers springen van de brug op het dek. | **Schipper Sjors**, met een anker aan een ketting, op een dek dat overhelt als hij stampt |
| ★ | | *Bonus* | Sla in 30 seconden een lading nep-Delfts blauw en Van der Gelts vergulde sportwagen aan gruzelementen. | |
| 4 | 02:00 | **Albert Cuyp / De Pijp** | Over de kramen via verende luifels, een haringkar, en **Goudse kazen die rollen**. Daarna het hol van de fietsendieven met een berg gestolen fietsen. | **Tante Tang**, op haar bakfiets (van de fiets af te gooien met een kaas) en daarna boven op de fietsenberg |
| 5 | 04:00 | **Centraal Station** | De fietsenkelder onder het water in blauw licht, met hellingen en dubbele rekken; roltrappen; **op de trein springen voor hij vertrekt**, en dan op het dak. **Bukken voor portalen**, springen over de gaten tussen de wagons. | **De Controleurs**, een tweeling die elkaar overeind helpt ("Collega!"). Je moet ze allebei tegelijk neerkrijgen. |
| 6 | 05:30 | **NDSM-werf / haven** | Graffitihallen, **containerstapels als trappen**, kranen. Tijdens het gevecht breekt de dageraad aan. | **Maurits van der Gelt**, in het kostuum van de kapitein, met hellebaard en musket. Drie fasen: het duel op het dek (pareren), de kraan die containers door de arena zwaait, en de giek bij dageraad. |

**Hoogte.** Elke stage heeft dingen om op te springen, en op sommige plekken móét je
ergens op om verder te komen. Hoe dat werkt en waar het zit:
[GAMEPLAY.md §5b](GAMEPLAY.md). **Elke baas heeft een eigen spel** (een regel die
verandert hoe je speelt, een arena die meedoet, een beeldmoment):
[GAMEPLAY.md §6b](GAMEPLAY.md).

Een stage bestaat uit 2 of 3 scènes. Elke scène is een stuk straat met **scroll-locks**:
de camera stopt, er komen golven vijanden, en daarna verschijnt "GO →". Een stage is
**data** (`src/game/stages.js`). Een nieuwe stage maken betekent dus script en decor
schrijven, geen nieuwe code.

**Eten** brengt leven terug: kroket, frikandel, haring met uitjes en stroopwafel. Een
bord poffertjes vult alles. Het zit in vuilnisbakken, kratten, kramen en in de
automatenmuur op het Leidseplein, die je kapot kunt slaan.
**Punten** geven dukaten, diamanten, Delftse tegeltjes en kaas.

**Wapens**:

- Fietspomp en hockeystick: stomp.
- Paraplu.
- Kniptang: laat de fietsendief hem vallen.
- Klomp: om te gooien.
- **Goudse kaas**: rolt over de grond en gooit iedereen om.
- **Haring**: zwak, maar met een belachelijke terugslag.
- **Hellebaard** uit het museum: het langste bereik.

---

## 5. Hoe het speelt

**Besturing: twee knoppen**, zoals het origineel:

| | |
|---|---|
| Lopen | richting, vrij in x en in de diepte |
| Rennen | richting twee keer tikken. Slaan tijdens het rennen = dash-aanval |
| Combo | slaan, slaan, slaan, slaan (de vierde klap gooit om) |
| Greep | loop tegen een vijand aan. Daarna: slaan = knie (3×), richting + slaan = worp, springen = over hem heen naar de andere kant |
| In de lucht | springen + slaan = trap. Springen + omlaag + slaan = elleboog naar beneden |
| Special | slaan + springen tegelijk. Raakt alles om je heen, maar **kost wat leven als hij raakt** |
| Oppakken | slaan terwijl je op een wapen of eten staat |

Dat zijn precies de zes bits van het gedeelde inputmasker uit de serie (UP, DOWN, LEFT,
RIGHT, FIRE = slaan, SWITCH = springen). Daardoor kunnen `input.js` en
`touch.js` (stick plus twee knoppen) **ongewijzigd gedeeld** blijven, en reist er per tick nog
steeds één byte per speler over de lijn.

**Gevoel.** Een beat'em up valt of staat met de impact:

- **Hit-stop**: aanvaller en slachtoffer bevriezen 3 tot 6 ticks bij een treffer. Dat gebeurt per
  entiteit, zodat vier spelers die tegelijk raken het spel niet laten haperen.
- **Doorlopende combo's**: de volgende klap kan je al inzetten in het venster van de vorige.
- **Onkwetsbaar opstaan**: wie opstaat is even niet te raken, zodat je niet in een eindeloze lus belandt.
- **Gooien raakt**: een geworpen vijand raakt andere vijanden. Op HARD raakt hij ook je maten.

**Score en levens:**

- Punten krijg je per treffer, per knock-out (afhankelijk van het type), per worp en per item.
- Aan het eind van een stage komen er bonussen bij: tijdsbonus, geen-schade-bonus, en de **Hele Wacht-bonus** als in co-op niemand een leven verloor.
- Je hebt drie levens. **Doorgaan mag, maar dan gaat je score naar nul.** Een rij op het bord
  is dus altijd één credit.
- Met meer spelers komen er meer en taaiere vijanden, en valt er iets vaker eten.

---

## 6. De look: "Rembrandt-noir"

De richting is het licht van het schilderij, toegepast op een arcadestraat:
**clair-obscur**. Warme poelen van lantaarnlicht tegen diepe, groenblauwe schaduw,
nat glimmende straten en neon als accent. Geen fotorealisme maar een
geschilderde, iets overdreven wereld. Dat is mooier en het verbergt dat alles
procedureel is.

| Onderdeel | Hoe |
|---|---|
| **Renderer** | three.js r186, WebGL2, in `vendor/` met een importmap, net als webfiba. Het skelet van webfiba's renderer gaat mee: kwaliteitsniveaus low/medium/high/ultra die vanzelf terugschakelen als de framerate zakt. |
| **Post-keten** | render → GTAO (vanaf high) → bloom (neon, lantaarns, brugverlichting) → grade (warme hooglichten, teal schaduwen, vignet, korrel, chromatische aberratie bij harde klappen) → tonemapping → SMAA |
| **Natte straat** | Een vlakke reflectie op het grondvlak (de grond is plat, dus dit kan, zoals webfiba's vloer). Plassen komen uit een procedureel masker dat reflectie en ruwheid stuurt, met geanimeerde regenringen in de normal. |
| **Grachtenpanden** | `city.js` is een seeded gevelgenerator. Hij kent trap-, hals-, klok-, tuit- en lijstgevels, maakt panden van 2 tot 4 ramen breed en 3 tot 5 verdiepingen hoog, en laat ze licht voorover hangen ("op de vlucht"). Hij voegt hijsbalken, witte kozijnen en verlichte ramen toe (warm licht, of het blauwe flikkeren van een tv). Per chunk van ±20 m worden de panden samengevoegd tot een paar draw calls. Er staan 2 of 3 rijen achter elkaar, met torens als silhouet. |
| **Water** | Een tweede reflectievlak met golvende normals. Daarin spiegelen de ramen en de lampjes van de bruggen. |
| **Licht** | Weinig echte lampen. De maan is het richtlicht, en zijn schaduw-frustum volgt alleen het speelvenster, dus de schaduw is scherp. Lantaarnpoelen worden per chunk in een lichtkaart op de grond gebakken. Lichtkegels zijn additieve meshes met ruis. Neonborden zijn emissieve canvas-teksturen. |
| **Regen** | GPU-strepen die oplichten in de lichtkegels, plus spatten op de grond. |
| **Props** | Fietsen (honderden, instanced, procedureel), Amsterdammertjes, lantaarnpalen, iepen langs de gracht, tramrails met bovenleiding, bruggen met lampjessnoeren. |
| **Figuren** | Een rig met ±18 gewrichten en een lichaam uit lathe-ledematen en afgeronde blokken, zoals in webfiba, maar **gestileerd**: grote handen, voeten en hoofden, als speelgoedfiguren. Ze krijgen toon-shading (getrapt diffuus via `onBeforeCompile`), randlicht en een inkt-omtrek (inverted hull). Gezichten zijn canvas-teksturen met uitdrukkingen voor boos, geraakt en KO. Jassen, paardenstaarten en de handtas van oma hangen aan veren. |
| **Animatie** | **Keyframes in code, gekoppeld aan de sim-frames.** De simulatie zegt "move `combo3`, frame 7". `poses.js` zoekt daar exact die pose bij, zodat wat je ziet en de hitbox nooit uit elkaar lopen. Webfiba's veren zouden een klap hier te slap maken, dus die zijn alleen voor de secundaire beweging. |
| **Effecten** | Vonken, stof bij landen, scherven van props (alleen in de render). De slachtoffers lichten twee frames wit op. Er is cameraschok, na-beelden bij een dash, en **strip-onomatopee in het Nederlands**: PATS! KNAL! BOEM! KRAK! KLETS! |
| **Diepte leesbaar** | Het grootste probleem van 3D-beat'em ups is zien op welke diepte iemand staat. Daarom staat er onder elke figuur een contactschaduw, staat de camera iets hoger (±12°) met een lange lens (FOV ±30°, het diorama-gevoel), en is er een smalle z-tolerantie op treffers. |
| **HUD** | Een DOM/CSS-overlay, zoals in de serie. Per speler een portret (één keer uit het 3D-model naar een canvas gerenderd), levensbalk, levens en score. De vijand krijgt een naam, portret en balk. Verder "GO →", de klok (02:13) en een introkaart voor elke baas. |

**Camera.** Het speelvenster is een begrip van de simulatie: een vaste breedte in
wereldeenheden (±16 m). Spelers worden daarbinnen gehouden en het venster schuift op als
iemand tegen de rechterrand duwt, behalve tijdens een scroll-lock. De camera past
alleen zijn afstand aan zodat dat venster op elk scherm past; op een telefoon in portret
zie je meer lucht. Dit is dezelfde les als webracing ("measured along the road, not across
the screen"): een regel die afhangt van je venstergrootte zou vier machines het oneens maken.

**Budget.** Op high moet een gemiddelde laptop 60 fps halen met minder dan 300 draw calls. Een telefoon
start op medium. Webfiba's automatische terugschakeling doet de rest.

---

## 6b. De stad leeft

Er wordt gevochten midden in een stad die gewoon doorgaat. Dat is de helft van de
sfeer, en een deel ervan doet mee in het spel.

**Wat meedoet** (het zit in de simulatie, dus deterministisch en voor iedereen gelijk):

- **De brutale fietser.** Hij rijdt bellend door de strook en rijdt iedereen omver,
  vriend en vijand. Je kunt er een vijand voor gooien.
- **Snorfietsers** komen in stage 2 op straat. Wie je eraf slaat, laat een brommer
  achter die doorglijdt.
- **Duiven** vliegen op voor iedereen die rent, valt of geslagen wordt. Dat is een
  waarschuwing: zie je ze opvliegen, dan komt er iets aan van buiten beeld.
- **Plassen** geven een spat en een geluid als je erin landt of erin geslagen wordt.
- **De rondvaartboot** in stage 3 is het speelveld zelf.

**Wat alleen sfeer is** (alleen in de render, nooit in de simulatie):

- meeuwen op lantaarnpalen en boven het water, meerkoeten langs de kademuur
- een rondvaartboot met kielzog, woonboten met planten en een kachelpijp
- een fiets in de gracht, honderden geparkeerde fietsen met kratjes
- katten op vensterbanken, iemand die door een kamer loopt, een tv die flikkert,
  vitrage, planten
- neon dat het halverwege opgeeft
- iemand onder een paraplu die naar huis loopt, een snorfiets aan de overkant
- later: een hond die blaft, een vrijgezellenfeest dat in de verte zingt, een
  tram die op het Leidseplein belt, een haringkar met het luik dicht,
  regenpijpen die op straat gutsen, damp uit een rooster, bloembakken

**Nat worden.** Iedereen zonder paraplu wordt nat zolang het regent. Kleding en huid
worden donkerder en glimmen. Er lopen straaltjes water overheen, er liggen druppels
op schouders en hoofden, en van vuisten, kin en ellebogen druipt het. In het spel loopt
dat op met de tijd: een speler die net uit de club komt is nog droog, aan het eind van
de grachten is iedereen doorweekt. Wie een paraplu heeft blijft boven droog.

**Geluid.** Alles is gesynthetiseerd en heeft een plek: links, rechts, dichtbij of ver.

- regen (gesis en getik in de plassen) en water dat tegen de kademuur klotst
- het lage gerommel van de stad, en een regenpijp die gutst
- een café aan de overkant: stemmen en een draaiorgelwals achter glas
- meeuwen, en een carillon achter de daken
- wat voorbijkomt: de diesel van de boot, een snorfiets die je stereobeeld doorkruist
  (hoger als hij nadert), de fietsbel, duiven die opvliegen

Per stage een eigen geluidsbed: bas door de muur van de club, de tram op het plein,
marktkramen die klepperen in de wind, de nachttrein, en de haven met kranen en
scheepshoorns bij dageraad.

---

## 7. Hoe het gebouwd wordt

### Indeling

```
webfight/
├── index.html              importmap → vendor/three, menu, HUD-overlay
├── styles.css  manifest.webmanifest  package.json  README.md  LICENSE
├── vendor/three/           r186, gekopieerd uit webfiba
├── server/
│   ├── relay.js            statische files + kamers (4 stoelen) + /highscores   ← webracing
│   └── ws.js               ★
├── worker/                 Cloudflare Worker, Durable Object "Arena"             ← webracing
│   ├── index.js  announce.js  wrangler.toml  README.md
├── src/
│   ├── main.js             vaste 60 ticks/s, render met interpolatie
│   ├── config.js           DEFAULT_RELAY = 'wss://webfight.vibecoach.workers.dev'
│   ├── constants.js        BTN, ticks, eenheden
│   ├── util.js ★  input.js ★  touch.js ★  speech.js ★  nameEntry.js ★
│   ├── highscores.js       de vorm van webtype: punten + hoe ver
│   ├── audio.js            alles gesynthetiseerd, niets geladen
│   ├── net/signal.js ★
│   ├── net/transport.js    4-stoel lockstep                                     ← webracing
│   ├── game/               de simulatie: geen DOM, geen klok, draait in Node
│   │   ├── state.js        alle staat als platte data + hashState()
│   │   ├── sim.js          step(state, masks)
│   │   ├── heroes.js       de vier helden
│   │   ├── enemies.js      de handlangers en de bazen
│   │   ├── moves.js        framedata: opstart/actief/herstel, hitboxen, schade, hit-stop
│   │   ├── ai.js           aanvalsbeurten, flankeren, wachten aan de rand
│   │   ├── stages.js       scripts: scroll-locks, golven, gevaren, baas
│   │   └── collide.js      boxen in x/y, tolerantie in z
│   └── render/
│       ├── renderer.js     post-keten + kwaliteit                                ← webfiba
│       ├── camera.js  city.js  street.js  water.js  rain.js  sky.js
│       ├── fighter.js      rig, lichaam, toon + omtrek
│       ├── poses.js        keyframes per move
│       ├── fx.js           vonken, KNAL!, scherven, schok
│       └── hud.js
└── tools/
    ├── simtest.js          headless: regels, stages, scores
    ├── netcheck.js         vier echte clients door de echte relay              ← webracing
    ├── pagecheck.js        sim-zuiverheid, imports, elementen                   ← webreal
    ├── sync-shared.js      bewaakt de ★-bestanden tegen de buren
    ├── screenshot.js       headless Chrome
    └── make-icons.js
```

★ = hetzelfde bestand als in de andere games. `npm test` faalt als ze uit elkaar lopen,
precies zoals in webracing.

### De simulatie

- **60 ticks per seconde**, deterministisch en seeded (mulberry32 in `state.rng`).
- **Gehele getallen**: posities in millimeters, snelheden in mm per tick. Een
  2,5D-knokspel heeft geen enkele goniometrische functie nodig: kijken is links of rechts,
  bewegen gaat langs de assen, en een sprong is een parabool. De valkuil waar webreal omheen
  moest bouwen (`Math.sin` dat per engine in het laatste bit verschilt) bestaat hier dus niet.
  Hashen is triviaal.
- **Alle staat is platte data**: tick, rng, scroll, spelers, vijanden, items, props,
  projectielen en scores, zonder klassen met verborgen toestand. Dat maakt het hashen
  makkelijk, je kunt een snapshot opslaan als er een desync is, en het houdt twee deuren
  open: online later instromen en rollback.
- Entiteiten worden altijd **op id-volgorde** doorlopen. Ids komen uit een teller in de staat.
- **Hoogte**: een scène is een verzameling blokken (vlakken met een hoogte, hellingen,
  luifels, en bewegende vloeren zoals een boot of een trein). De grondhoogte onder een
  figuur is de hoogste bovenkant onder zijn voeten. De render bouwt zijn decor uit
  dezelfde blokken, zodat je altijd staat op wat je ziet.
- **Moves zijn data.** Eén tabel stuurt de hitboxen in de simulatie én de poses in de
  render. Met `?debug=boxes` teken je de boxen over het beeld. Tunen gebeurt in getallen,
  niet in code.
- **Treffers** worden geteld als de aanvalsbox de trefbox raakt in x/y, terwijl
  |Δz| kleiner is dan ±35 cm. Dat is de klassieke dieptestrook.

### Online: hetzelfde als webracing

- Je maakt een kamer of komt erin, met een code van vier tekens (zonder I/O/0/1) en maximaal
  vier stoelen. **De relay stempelt de stoel**, zodat niemand zelf zijn stoel kan noemen.
- Het is lockstep met inputvertraging die zichzelf afstemt (3 tot 14 ticks). De laatste 8 frames
  rijden met elk pakket mee, elke seconde worden hashes vergeleken, en er is ping/pong.
  `transport.js` komt vrijwel ongewijzigd uit webracing.
- De interface blijft `sample` / `ready` / `poll` / `afterStep`. De simulatie ziet geen verschil
  tussen lokaal en online.
- **Wat erbij komt** zijn twee berichten die de relay ongezien doorgeeft:
  - `pick`: een heldenkeuze in de lobby.
  - `start`: van de host, met `{seed, difficulty, picks, seats}`.
- **Verbeterpunt ten opzichte van webracing: vertrekken op een afgesproken tick.** Nu
  geeft elke machine een vertrokken stoel nullen vanaf het moment dat zíj het
  `peerleft`-bericht hoort, en dat moment kan per machine een paar ticks verschillen.
  Hier stuurt de host `drop {seat, tick}` met de tick een paar vertragingen vooruit, en
  gebruikt iedereen tot die tick de inputs die al binnen zijn. Dit is ook terug te zetten naar
  de andere games.
- **Wie vertrekt, laat zijn held achter als computerspeler.** In een racegame kan een
  auto met nullen doorrijden, maar een knokker die stilstaat gaat dood en
  sleept de rest mee. De AI draait toch al in de simulatie, dus die neemt het over,
  op elke machine identiek.
- **Later, niet nu:**
  - Online instromen tijdens een run. De host stuurt dan een snapshot, wat kan omdat de staat platte data is.
  - Rollback in plaats van vertraging, als een nieuwe transport. Dat is alleen nodig als vier ticks te sloom voelen.
    Tegen computer-vijanden is dat minder kritisch dan in een vechtspel tussen twee mensen.

Lokaal speel je met maximaal vier: twee op het toetsenbord en gamepads erbij, net als
webracing. Lokaal **kun je wel tijdens het spel instappen**: druk op slaan en er stapt een held in.

### Het scorebord: de vorm van webtype

- Elke rij is `{id, name, score, stage, at}`. Er staan tien rijen op een lijst, met de hoogste score bovenaan; bij gelijke stand
  wint wie hem het eerst haalde. `stage` (1 tot 6, of 7 als je het spel uitspeelt) staat ernaast.
- Lijsten: `solo:easy|normal|hard`, `crew:easy|normal|hard` en `crew:online`. Alleen
  spelen en met z'n vieren zijn verschillende spellen, net zoals webtype `solo` en `pair`
  scheidt.
- De opslagsleutel is `webfight.highscores.v1` in localStorage, omdat alle games op hetzelfde github.io-domein
  staan. Samenvoegen gaat op id, en `since`/`without` werken met de bezem van de Worker. Rijen die niet
  plausibel zijn overleven `cleanEntry` niet.
- **Elke speler voert zijn eigen drie letters in** met de gedeelde `nameEntry.js`, aangestuurd door
  zijn eigen masker. Online plaatst elke machine alleen de rij van haar eigen stoel. De score is op
  alle machines identiek, dus er ontstaan geen dubbele rijen.
- De Worker is een kopie van webracing: één Durable Object, `/highscores` met GET en POST, en
  `reset`/`remove` achter `ADMIN_KEY`. Hij krijgt een **eigen Worker** (`name = "webfight"`), omdat
  het bord anders met lap-tijden vermengd raakt. `GAME_URL` wordt
  `https://markclausing.github.io/webfight/`. De Discord-melding zegt zelf welk spel er
  praat:
  > **MJC** scored **148,200** and got as far as Centraal Station — crew of three, HARD

### Geluid

Alles wordt in de browser gesynthetiseerd, zoals in de hele serie:

- **Muziek**: per stage een eigen thema in synthwave of chiptune. Op de markt
  speelt een draaiorgelwals in synthwave-uitvoering.
- **Klappen**: gelaagd uit een ruisstoot, een gestemde dreun en een korte transient. Hoe zwaar het klinkt, volgt de schade.
- **Omroeper**: de gedeelde `speech.js` roept "GO!", "STAGE CLEAR" en de naam van de baas.

### Tests (`npm test`)

| | Wat het bewaakt |
|---|---|
| `test:sim` | Elke stage is uit te spelen door scripted spelers. Een speler die niets doet kan niets laten hangen en gaat game-over. Een scroll-lock gaat altijd weer open. Scores blijven binnen de grenzen van het bord. Een run met dezelfde seed geeft dezelfde hash. |
| `test:net` | Vier echte clients door de echte relay rekenen dezelfde run uit, inclusief een speler die halverwege weggaat. |
| `test:page` | Er zit geen DOM, `Math.random`, `Date` of goniometrie in `src/game/`. Elke import bestaat en elk element dat de code zoekt bestaat (van webreal). |
| `test:shared` | De ★-bestanden zijn nog gelijk aan die van de buren. |

---

## 8. Wat het lastigst wordt

1. **De figuren mooi krijgen zonder modellen.** Dit is het grootste risico. Webfiba laat zien dat
   procedurele figuren kunnen werken, maar een oma, een worstelaar en een koerier moeten karakter
   hebben. De gestileerde speelgoed-proporties plus toon-shading zijn de oplossing.
   **De deur blijft open**: de render vraagt alleen "welke move, welk frame". Een
   glTF-model met eigen animaties kan later een procedurele held vervangen zonder dat de
   simulatie iets merkt.
2. **Het vechten moet goed voelen.** Daar is een aparte mijlpaal voor, in grijze dozen,
   voordat er één gevel getekend wordt.
3. **Diepte lezen in 3D.** Contactschaduwen, camerahoek en de z-tolerantie moeten vroeg
   goed staan, niet aan het eind.
4. **Vier man lockstep.** Met vier stoelen is een stall drie keer zo waarschijnlijk. De delay
   stemt zich af, en de deur naar rollback blijft open.
5. **De telefoon.** Reflecties, regen en bloom zijn duur. De kwaliteitsniveaus en de automatische
   terugschakeling uit webfiba gaan vanaf dag één mee.
6. **De omvang.** Zes stages met zes bazen is veel. Daarom komt eerst één verticale plak,
   en zijn stages data.

---

## 9. Mijlpalen

Het werk staat als issues op GitHub, per mijlpaal; het overzicht is de
[roadmap (#76)](https://github.com/markclausing/webfight/issues/76). De look is al
gedaan, in de look-dev; wat overblijft:

| | Wat | Klaar als |
|---|---|---|
| **M0** Fundament | Relay, Worker, scorebord, tests, CI, de spelschil met een vaste 60 Hz-lus. | `npm test` is groen, en de spelschil rendert de kade vanuit de simulatie. |
| **M1** Zandbak & vechtgevoel | De simulatie (rollback-klaar), Dex, treffers, grepen, juice en geluid, en een zandbak met tuning, debug en replays. | Vechten met oefenpoppen voelt lekker. Zie [GAMEPLAY.md](GAMEPLAY.md). |
| **M2** Vijanden & de stad als wapen | Vijand-AI met aanzet en beurten, acht soorten handlangers, de gracht, fietsenrekken, wapens, de fietser, nat worden. | Een patser in de gracht gooien is het leukste wat je kunt doen. |
| **M3** Verticale plak | Stage-scripts, camera, HUD, score, menu's, lokaal 2–4 spelers, co-op-moves, de kade van begin tot eind. | Twee minuten ervan zijn leuk, alleen en met z'n vieren. |
| **M4** Online | Lobby, transport voor vier, vertrek op een afgesproken tick, desync-jacht, het gedeelde bord, de keuze rollback. | Vier browsers spelen samen zonder desync, en het voelt direct. |
| **M5** Alle helden | Bram, Sanne en Oma Joke; gezichten en de laatste schilderslag. | Elke held voelt anders in je handen. |
| **M6** De nacht | Zes stages, de bonus, de bazen, de nacht die verloopt, muziek, de levende stad, het verhaal. | Het spel is uit te spelen. |
| **M7** Afwerking | Telefoon, prestatie, opties, balans, release. | De ▶ Play it-link start het spel. |

---

## Keuzes die ik gemaakt heb (zeg het als je het anders wilt)

- **Teksten in het Engels**, zoals de rest van de serie, met Nederlands als smaak:
  KROKET +40, PATS!, "Kaartjes, alstublieft!". De titel is NACHTWACHT, met als ondertitel
  *One night. Four citizens. One stolen painting.*
- **Procedurele figuren, geen modelbestanden.** Dat past bij de serie (geen assets, niets laden),
  en de glTF-route blijft open.
- **Lockstep zoals de serie, geen rollback** om mee te beginnen.
- **Doorgaan zet je score op nul**, zodat het bord over één credit gaat.
