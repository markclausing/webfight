# Het vechtboek

*Hoe NACHTWACHT speelt, en hoe we het leuk krijgen.*

Dit document gaat over één vraag: **voelt het goed om op die knop te drukken?** Over het
verhaal, de stages en de techniek gaat [DESIGN.md](DESIGN.md); hier gaat het om de
seconde tussen je duim en de klap.

---

## 1. Wat "leuk" betekent

Vijf dingen, en een move die er één mist, voelt fout. Ook als niemand precies kan zeggen
waarom.

| | Wat | Hoe je het merkt als het ontbreekt |
|---|---|---|
| **Direct** | De knop doet meteen iets: binnen 3 frames (50 ms) zie je beweging. Een druk tijdens de vorige klap wordt onthouden. | "Stroperig", "hij luistert niet". |
| **Raak** | Een treffer *stopt de tijd* even, laat het slachtoffer schokken, spat, kraakt en klinkt. Hoe zwaarder de klap, hoe meer van alles. | "Ik sla door ze heen", "papier". |
| **Leesbaar** | Je ziet altijd wie waar staat, wat er aan komt (een vijand *zet aan* voor hij slaat) en waarom je geraakt werd. | "Ik ging dood en weet niet waardoor." |
| **Expressief** | Er is meer dan één manier om een groep op te ruimen, en de ene is mooier dan de andere. Elke held voelt anders in je handen. | "Ik ram op één knop." |
| **Gul** | De wereld reageert royaal: vijanden vliegen, glijden over de natte klinkers, belanden in de gracht, nemen een fietsenrek mee. | "Het klopt, maar het is saai." |

De vijfde is de makkelijkste om te vergeten en de leukste om te maken. Amsterdam is een
speelplaats vol dingen om iemand tegenaan, in of overheen te gooien.

---

## 2. De besturing

**Twee knoppen**, zoals het origineel: **slaan (A)** en **springen (J)**. Samen geven ze de
**special**. Voor wie dat lastig vindt is er ook een aparte special-toets, die beide
bits tegelijk zet. Het past allemaal in het gedeelde inputmasker van de serie.

Richting plus knop geeft variatie zonder meer knoppen:

| Invoer | Wat | Waarom het erin zit |
|---|---|---|
| A, A, A, A | **De combo**: jab, directe, elleboog, roundhouse-trap. De laatste gooit om. | Het ritme van het hele spel, en vanzelf afwisseling: vuisten, elleboog, been. |
| → + A als 3e klap | **Uppercut**: hij gaat omhoog. | Een keuze midden in de combo: omverslaan of de lucht in voor een juggle. |
| → + A als 4e klap | **Doortrap**: hij vliegt laag en ver, en neemt zijn maten mee. | Kiezen wie je waarheen trapt. |
| ← + A, A | **Elleboog naar achter**, en bij raak **een trap naar achter** die omgooit. | Omsingeld zijn is het hele genre; dit is je antwoord. |
| zware klap (finisher, trap) | **Wie wegvliegt, gooit om wie hij raakt.** | Eén goede trap ruimt een rij op. |
| →→ | **Rennen.** | Afstand overbruggen, en de opmaat tot: |
| rennen + A | **Dash-aanval**, gooit om. | Een groep openbreken. |
| J, dan A | **Sprongtrap.** Met → erbij een vliegende trap die omgooit. | Van buiten het gedrang naar binnen. |
| J, ↓ + A | **Duik/elleboog** op wie ligt. | Wie ligt is niet veilig. |
| tegen een vijand aan lopen (ook op de diepte-as, van boven of onder) | **Greep.** | De greep is de ziel van een Final Fight-achtige. Op de diepte-as hoef je hem niet eerst op één lijn te krijgen. |
| in greep: A | **Knie** (2×; de 3e wordt een worp). | |
| in greep: richting + A | **Worp** die kant op. **Geworpen vijanden raken andere vijanden.** | Bowlen met handlangers. |
| in greep: J | **Over hem heen springen**, achterlangs pakken. | Daarna kun je achterwaarts werpen of suplexen. |
| A + J (binnen 2 frames, in elke volgorde) | **Special.** Raakt alles om je heen, en niets raakt jou zolang hij draait. Kost een beetje leven als hij raakt, maar slaat je nooit knock-out. | Noodknop. De prijs maakt het een keuze. |
| A op een voorwerp | **Oppakken**: eten of wapen. | |

**Invoerbuffer: 10 frames.** Wie te vroeg drukt, krijgt de klap alsnog op het
eerste moment dat het kan. Dat is het verschil tussen "ritmisch" en "frustrerend".

**Ketenen alleen bij raak.** Een combo die mist, loopt zijn herstel volledig uit. Zo
voelt raken als winst, en is wild rammen in de lucht een fout die je voelt.

---

## 3. De vier, in je handen

Elke held heeft een **gevoel** (de woorden die een speler zou gebruiken), een paar
**getallen** die dat gevoel maken, en **één ding dat alleen zij kan**.

### Bram: zwaar, en dat moet je voelen

- **Gevoel:** traag aan, maar alles wat raakt *kraakt*. De grond trilt als hij landt.
- **Getallen:**
  - lopen 1,8 m/s
  - combo van 3 klappen in plaats van 4
  - schade ×1,5, maar 2 frames trager op gang
  - hit-stop +3 frames
  - grijpt van 0,8 m
  - worpen tot 5 m
- **Alleen Bram:**
  - **Piledriver.** In de greep springen, en hij slaat neer met een schokgolf die alles in de buurt omver gooit.
  - Tijdens zijn **schouderloop** (rennen + A) laat hij zich niet onderbreken.
  - Hij **trekt een Amsterdammertje uit de grond** en gebruikt het als knots.
- **Special:** de dubbele lariat; hij draait zo langzaam weg dat je hem kunt sturen.

### Sanne: snel, licht, en in de lucht thuis

- **Gevoel:** vlug, stuiterend; je hebt het gevoel dat je de vijanden voor bent.
- **Getallen:**
  - lopen 2,6 m/s, rennen 5,2 m/s
  - combo van 5 trappen
  - schade ×0,7, maar 1 frame sneller op gang
  - springt hoger
- **Alleen Sanne:**
  - een **luchtcombo** (A A A in de sprong): wie gelanceerd is, houdt ze in de lucht.
  - **Lantaarnpaal-trap:** springen tegen een paal of een Amsterdammertje, en ze zet zich af in een vliegende trap de andere kant op.
  - Haar **slidetrap** (rennen + A) gaat onder aanvallen door.
- **Special:** de radslag-trap, die vooruit door een rij heen gaat.

### Dex: de allrounder, met gereedschap

- **Gevoel:** alles werkt; hij is de held voor wie het spel leert.
- **Getallen:** de basis. De frametabel in §7 is van hem.
- **Alleen Dex:**
  - **wapens breken bij hem niet**, en elk wapen heeft bij hem een extra slag
  - **de zaklamp:** ↓ + A verblindt wat voor hem staat een seconde (sterretjes), en dat is het begin van een combo
  - zijn **lanceerder** is de hoogste van de vier
- **Special:** de wervelende uppercut: uit een hurk omhoog en één keer rond, de vuist op hoofdhoogte.

### Oma Joke: wie haar aanvalt, ligt

- **Gevoel:** je speelt *op de vijand*. Je wacht, leest, en dan vliegt er iemand.
- **Getallen:**
  - lopen 1,6 m/s
  - combo van 3 tasklappen, schade ×0,6
  - grijpt van 1,0 m: de handtas haakt
  - worpen doen ×1,6 schade en **raken alles op de lijn**
- **Alleen Oma Joke:**
  - **De judo-counter.** Druk J binnen 6 frames voordat een klap landt, en ze gooit de aanvaller, met een eigen slow-motion-moment.
  - **De bitterbal.** ↓ + J naast een maat geeft die een bitterbal: een klein beetje leven. Eén per stage.
- **Special:** de tasdraai, de handtas aan het hengsel in de rondte.

---

## 4. Vijanden zijn je instrumenten

Het plezier van een move zit voor de helft in de reactie van wie hem incasseert. Elk type
vijand reageert anders, en dat maakt dezelfde klap vijf verschillende klappen.

| Type | Gewicht | Reactie | Waar hij voor dient |
|---|---|---|---|
| **Patser** | licht | Vliegt ver, glijdt lang over nat, stuitert. | Het speelgoed: hierop leer je je combo's. |
| **Fietsendief** | licht en vlug | Duikt weg, pakt je eten en rent ermee weg. | Haast: jaag hem na of je bent je kroket kwijt. |
| **Uitsmijter** | zwaar | Wankelt niet van de eerste klap. Valt pas bij een finisher. Vangt en knuffelt. | Dwingt grepen, worpen en geduld. |
| **Glazenwasser** | middel | Komt van boven. Zijn emmer vliegt mee als hij valt. | Kijk omhoog. |
| **Snorfietser** | op de brommer | Raak hem eraf, dan glijdt de brommer door en raakt alles. | Een kogel die jij afvuurt. |
| **Vrijgezellen** | heel licht | Vallen als dominostenen op elkaar. | Een groep om in één keer weg te bowlen. |

**Waarschuwen voor het slaan.** Elke aanval van een vijand begint met een aanzet: hij
trekt terug, er glimt iets, hij roept iets. Die aanzet duurt 12 tot 24 frames, afhankelijk
van de moeilijkheid. Wie geraakt wordt, had het moeten zien aankomen; dat is het
verschil tussen eerlijk en goedkoop.

**Beurten.** Per speler valt maar een beperkt aantal vijanden tegelijk aan (1, 2 of 3
naar moeilijkheid). De rest cirkelt, flankeert en wacht. Zo voelt acht tegen één als een
choreografie, niet als een kluwen.

---

## 5. De stad als wapen

Hier wordt NACHTWACHT iets eigens. Alles wat in de look-dev staat, doet straks mee.

| Wat | Wat het doet | Woord |
|---|---|---|
| **De gracht** | Wie over de kade-rand vliegt, ligt erin: in één keer uitgeschakeld, plus een flinke plons en bonuspunten. Valt een speler erin, dan klimt hij eruit met wat minder leven en nog natter. | PLONS! |
| **Fietsenrekken** | Gooi iemand ertegen en de fietsen gaan om als dominostenen. Wie er staat ligt mee om. | KLETTER! |
| **Lantaarnpalen, Amsterdammertjes** | Knal ertegen en je stuitert terug, recht in de volgende klap. Bram trekt ze eruit, Sanne zet zich ertegen af. | BOING! |
| **Plassen** | Je glijdt verder en het spat. Een worp in een plas is een glijbaan. | PLETS! |
| **De fietser** | Rijdt iedereen omver. Gooi er een vijand voor en je krijgt een bonus, plus een "HÉ, KIJK UIT!". | TRING! |
| **Kratten, kliko's, haringkar** | Breekbaar; eten en wapens eruit. | KRAK! |
| **Duiven** | Vliegen op voor wat er van buiten beeld aan komt: een waarschuwing. | – |

**Wapens** hebben elk één eigen eigenschap, niet alleen meer schade:

- **Fietspomp:** snelle tikken.
- **Hockeystick:** een brede zwaai.
- **Paraplu:** open = blok tegen projectielen.
- **Klomp:** gooien.
- **Goudse kaas:** rollen als een bowlingbal.
- **Haring:** zwak, maar met een absurde terugslag.
- **Kniptang:** grijpen van ver.

---

## 5b. Hoogte: erop, eraf, eroverheen

Hoogte is een derde manier van bewegen, naast links-rechts en de diepte in. Je kunt
ergens op, je kunt eraf, je moet soms ergens overheen om verder te komen, en je kunt
iemand ergens af slaan.

**Vergevingsgezind.** Klauteren is in een vechtspel een middel, geen doel:

- Je hoeft nooit pixelprecies te springen. Wie met zijn handen bij een rand komt,
  trekt zich op.
- Je gaat nooit dood door een val; hooguit lig je in de gracht.
- Een sprong die je moet halen om verder te komen, is ruim te halen.

**Leesbaar.** In 3D is hoogte het eerste wat onduidelijk wordt, dus:

- Recht onder iedereen ligt altijd een schaduw, op het vlak waar hij zou landen,
  niet op de straat eronder.
- De randen van alles waar je op kunt staan krijgen een streep licht, en wat er hoog
  uitziet maar waar je niet op kunt, ziet er ook niet zo uit.
- De camera stijgt mee als het gevecht omhoog gaat, maar de breedte van het venster
  blijft gelijk.

| Wat | Hoe |
|---|---|
| **Opstapje** | Tot 30 cm loop je gewoon op: stoep, tree, drempel. |
| **Erop springen** | Een sprong komt 1,0 m hoog. Tot 1,6 m trek je je op aan de rand (0,4 s, in die tijd kwetsbaar). |
| **Kontje** | Hoger dan 1,6 m kan alleen samen. Sta naast de rand, je maat springt van je handen af en komt 2,4 m hoog. Zo vind je in co-op de geheime plekken. |
| **Eraf** | Stap eraf, of ↓ + J om door een luifel naar beneden te zakken. |
| **Luifels** | Eenrichting: van onderen spring je erdoor. De luifels van de markt veren als een trampoline. |
| **Trappen en hellingen** | Gewoon lopen: de bult van een brug, de treden van het museum, een roltrap die meeloopt. |
| **Bewegende vloeren** | Boot, trein, tram, kraanhaak: je beweegt mee. Wie van iets bewegends springt, houdt die snelheid. |
| **Vallen** | Tot 1,5 m land je gewoon; tot 3 m struikel je; daarboven ga je omver met wat schade. Water: plons. |
| **Vechten in de hoogte** | Wie hoger staat heeft de duik; wie lager staat de lanceerder die omhoog raakt. Wie je van een richel slaat, valt, en dat geeft een bonus (KLABAM!). Vijanden springen van richels naar beneden als ze opkomen. |

**Waar je ergens op móét om verder te komen:**

| Stage | Wat |
|---|---|
| 1 Museumplein | De treden en het terras van het museum, de rand van de vijver, het dak van een cateringwagen van het gala. |
| 2 Leidseplein | Over een stilstaande tram heen (de bovenleiding vonkt). De trap naar beneden, de club in. Het podium van de DJ, via de speakertorens. |
| 3 Grachten | De kadetrap af naar een steiger, en **van de kade op de rondvaartboot springen terwijl hij vertrekt**. Van woonbootdak naar woonbootdak. |
| 4 Markt | Over de kramen, via de verende luifels; de stapels kaas; de berg gestolen fietsen, die schuift als je erop staat. |
| 5 Centraal | De hellingen en het dubbele fietsenrek van de stalling, de roltrappen, **op de trein springen voor hij vertrekt**, en de gaten tussen de wagons. |
| 6 Haven | Containerstapels als trappen, de loopplank van het schip, de kraan. |

---

## 6. Samen

Co-op moet meer zijn dan vier mensen die naast elkaar vechten.

- **Doorgeven.** Gooi een vijand naar je maat; die kan hem in de lucht raken voor een
  bonus. Dat gebeurt vanzelf, omdat geworpen vijanden een treffer zijn die je kunt raken.
- **Wensbeen.** Grijpen twee spelers dezelfde vijand van twee kanten, dan trekken ze. Dat
  doet veel schade en is grappig.
- **Overeind helpen.** Druk A naast een gevallen maat en hij staat direct op, een
  moment onkwetsbaar.
- **Kontje.** Sta naast een hoge rand en je maat springt van je handen af, hoger dan hij
  alleen zou komen (zie §5b).
- **De bitterbal** van Oma Joke.
- **Elkaar raken** doet geen schade (behalve op HARD), maar duwt wel. Dat is chaos zonder
  frustratie.

---

## 6b. Bazen: elk een eigen spel

Een baas is geen vijand met meer leven. Elke baas heeft:

- **één regel** die verandert hoe je speelt, en die je moet doorzien
- **een arena** die meedoet, vaak met hoogte
- **een beeldmoment** waar je een screenshot van wilt maken
- **fasen**, elk met een duidelijke aanzet voor elke aanval
- een gevecht dat werkt met één tot vier spelers (meer leven en hulpjes, nooit meer
  onontwijkbare aanvallen)
- **een einde om om te lachen**

### Tussenbaas: Grote Gerrit, de fietsengooier (de kade)
- **De regel:** hij rukt fietsen uit de rekken en gooit ze in een boog. Waar ze landen
  zie je aan de schaduw. Hoe meer je hém tegen de rekken slaat, hoe sneller ze leeg
  zijn; met lege rekken is hij gewoon een grote man.
- **Beeld:** fietsen die door de lucht tollen en wielen die eraf springen.
- **Einde:** hij wordt aan zijn jas aan een fietsenrek vastgezet.

### Stage 1: Bolle Gijs en de gouden lijst
- **De regel:** hij draagt de lege vergulde lijst van de Nachtwacht. Van voren is dat
  een schild, en hij zwaait er breed mee.
  - Je moet achter hem komen, of hem met worpen de lijst uit handen slaan.
  - In de fietspassage komen golven fietsers, aangekondigd door bellen. Lok hem in die
    stroom en hij wankelt.
- **Fase 2:** de lijst breekt; hij gaat los, sneller en bozer.
- **Beeld:** het goud van de lijst in het lamplicht; bij het breken stuift er
  bladgoud door de tunnel.
- **Einde:** de lijst valt over hem heen en blijft om zijn nek hangen. *"Bolle Gijs,
  olieverf op doek."*

### Stage 2: DJ Dropje, alles op de maat
- **De regel:** de muziek heeft een tempo, en dat tempo zit in de simulatie. Zijn aanvallen
  landen op de tel.
  - De dansvloer licht een tel van tevoren op waar de volgende bas-drop inslaat.
  - Wie zelf op de tel slaat, doet meer schade: OP DE MAAT!
- **Hoogte:** hij staat hoog in zijn DJ-hokje, en je komt er via de speakertorens.
  Basgolven duwen je eraf.
- **Fase 2, de drop:** het licht gaat uit, alleen UV. Wat wit is gloeit paars, en je ziet de
  vijanden aan hun witte strepen. Stroboscoop.
- **Beeld:** lasers door de rook, UV, stroboscoop. Stroboscoop en flitsen kun je dempen
  ([#73](https://github.com/markclausing/webfight/issues/73)).
- **Einde:** de naald krast, de muziek stopt, de zaal joelt hem uit.

### Stage 3: Schipper Sjors, het schommelende dek
- **De regel:** het dek beweegt.
  - Als hij stampt, helt de boot over en glijdt iedereen naar de lage kant, naar het
    water. Houd je vast aan de reling of de plantenbakken.
  - Zijn anker aan een ketting zwaait in een boog, met een schaduw op het dek als
    aankondiging. Het kan een speler haken en binnenhalen; rammen om los te komen.
  - Er gaan lage bruggen over: bukken, of je ligt in de gracht. Hij bukt ook, behalve als
    je hem op het verkeerde moment raakt.
- **Hoogte:** het dak van zijn woonboot, met de plantenbakken, en het dek eronder.
- **Beeld:** een brug vol lampjes die over het gevecht schuift, en water dat over het dek
  slaat.
- **Einde:** hij raakt verstrikt in zijn eigen ankerketting en gaat met anker en al
  overboord. Bellen.

### Stage 4: Tante Tang, de bakfiets en de fietsenberg
- **De regel:** ze rijdt rondjes over het marktplein op haar bakfiets, en zolang ze rijdt is ze
  niet te raken.
  - Je krijgt haar eraf door een Goudse kaas voor haar wielen te rollen, of door
    haar een kraam in te lokken.
  - Te voet heeft ze een kniptang van een meter, die grijpt van ver.
- **Fase 2:** ze klimt op de berg gestolen fietsen en gooit fietsen naar beneden. Je klimt
  haar achterna over een berg die verschuift.
- **Beeld:** de fietsenberg die aan het eind instort in een lawine van fietsen en bellen.
- **Einde:** bedolven; alleen de kniptang steekt nog uit de berg.

### Stage 5: De Controleurs, de tweeling op de trein
- **De regel:** ze zijn met z'n tweeën en werken samen.
  - De een pakt je vast ("Kaartje!"), de ander slaat.
  - Gaat er een neer, dan heeft de ander acht seconden om hem overeind te helpen
    ("Collega!"). Je moet ze allebei binnen dat venster neerkrijgen: verdeel het werk.
- **De arena:** het dak van de rijdende nachttrein.
  - Seinen kondigen portalen aan: rood licht betekent bukken.
  - Er zijn gaten tussen de wagons.
  - Een tunnel maakt het donker, op de langsflitsende lampen na.
- **Beeld:** wind en snelheidsstrepen. De stroomafnemer vonkt blauwwit en verlicht alles in
  flitsen.
- **Einde:** het laatste portaal veegt ze allebei van het dak. *"Volgende station…"*

### Stage 6: Maurits van der Gelt, drie fasen tot de dageraad
1. **Op het dek: het duel.** Een hellebaard met een lang bereik, een musket van afstand
   (de kruitdamp neemt het zicht weg). Zijn zware stoten zijn te **pareren**: slaan op
   precies het goede moment, en hij wankelt (PAREER!). De enige baas die je beloont voor
   precieze timing.
2. **De kraan.** Hij klimt in de cabine en bestuurt de kraan.
   - Containers zwaaien door de arena, met hun schaduw als aankondiging.
   - Sommige vallen en worden een nieuw platform.
   - Jullie klimmen de containerstapels op, onder vuur, naar de kraan.
3. **Op de giek, bij dageraad.** Hoog boven het IJ komt de zon op. Alles wordt goud (de
   Gouden Eeuw, eindelijk). Het doek bungelt aan de haak.
- **Beeld:** de zonsopgang. Silhouetten tegen de lucht, lange schaduwen, meeuwen, en de
  laatste klap in slow motion met de zon die erdoorheen breekt.
- **Einde:** hij valt in het IJ (PLONS!) en de politieboot vist hem op. Een speler vangt het
  doek. Daarna het tableau.

---

## 7. De getallen

Startwaarden, bij 60 ticks per seconde. **Deze getallen zijn gokjes.** Ze zijn er om
mee te beginnen en worden in de zandbak (§9) bijgesteld tot het goed voelt.

**Dex, de basis:**

| Move | Opstart | Actief | Herstel | Schade | Hit-stop | Slachtoffer |
|---|---|---|---|---|---|---|
| Jab 1, 2 | 4 | 2 | 10 | 4 | 4 | 18 frames stun, 0,15 m terug |
| Hoek (3) | 6 | 3 | 14 | 7 | 6 | 22 stun, 0,3 m |
| Finisher (4) | 8 | 4 | 22 | 12 | 10 | omver: 2,5 m vlucht, stuit, glijdt |
| Lanceerder (→A op 3) | 7 | 4 | 20 | 10 | 8 | 1,4 m de lucht in |
| Achterwaarts (←A) | 5 | 3 | 14 | 6 | 5 | 0,6 m |
| Dash (rennen + A) | 6 | 8 | 18 | 10 | 8 | omver, 2 m |
| Sprongtrap | 3 | 12 | tot landing | 8 | 6 | omver |
| Knie (greep) | 5 | 2 | 12 | 5 | 5 | blijft in greep |
| Worp | 10 | – | 20 | 14 (+8 bij botsing) | 10 | 3,5 m vlucht |
| Special | 2 | 10 | 20 | 10 | 8 | omver, alles rondom; onkwetsbaar frame 1-12; kost 6 leven bij raak |

- **Leven:** de helden 100, een patser 35, de uitsmijter 90.
- **Lopen:** 2,2 m/s, rennen 4,5 m/s.
- **Sprong:** 0,85 s lang, 1,0 m hoog.

**Natte klinkers glijden.** Een omvergeslagen figuur glijdt verder dan op droge
straat. Dat is de wrijving die de stage instelt, en het kenmerk van dit spel.

---

## 8. Wat een klap raak maakt

De lijst die elke move moet afvinken voor hij af is:

1. **Aanzet → contact → uitloop** in de animatie. De aanzet mag kort zijn, maar moet er zijn.
   Op de snelste frames rekt het lijf uit en trekt een **snelheidsstreep** achter vuist of
   voet aan, als in een strip.
2. **Hit-stop** voor aanvaller en slachtoffer, en alleen voor hen. Hoe zwaarder de klap,
   hoe langer.
3. **Het slachtoffer:**
   - het hoofd schokt in de richting van de klap
   - hij licht twee frames wit op
   - een zware klap brengt **sterretjes**
4. **Water spat** van elke treffer, want iedereen is nat. Hoe zwaarder de klap, hoe groter
   de spat. Dat is ons handschrift.
5. **Camera:** een schok in de richting van de klap, kort. Bij een finisher zoomt hij een
   fractie in. Bij de laatste vijand van een golf gaat alles even in **slow motion**.
6. **Geluid in lagen:**
   - een zwiep bij de uithaal
   - een plof bij elke treffer
   - een kraak erbij bij een finisher
   - een plets erbij als het slachtoffer nat is
   - een kreun van wie geraakt wordt
7. **Het woord**, oplopend in kracht: PATS → KLETS → KNAL → BOEM → KRAK. Plus de woorden
   van de wereld: PLONS, KLETTER, BOING.
8. **De combo-teller**, die van kleur verschiet en waarvan de toon oploopt naarmate hij
   hoger komt.

---

## 9. Hoe we het leuk krijgen: de zandbak

Leuk ontwerp je niet op papier, je **speelt het en stelt het bij**. Dus het eerste wat we
bouwen is geen stage maar een **zandbak**: `sandbox.html`, op de natte kade uit de look-dev.

**Wat erin zit:**

- **De simulatie zelf:** 60 ticks per seconde, deterministisch, alle staat platte data.
  Vanaf de eerste regel zoals de echte game; geen weggooiprototype.
- **Dex** met zijn volledige moveset, en **oefenpoppen**: patsers die alleen staan,
  of lopen, of op een toets aanvallen.
- **Een tuningpaneel:** schuiven voor elke opstart, hit-stop, schade, terugslag,
  zwaartekracht, wrijving en camerashock. De waarden blijven bewaard en zijn te
  exporteren als JSON, die zo terug kan in `moves.js`.
- **Debug:**
  - de hitboxen over het beeld
  - de framenummers van de lopende move
  - een invoergeschiedenis zoals in vechtspellen
- **Slow motion en frame voor frame.** De simulatie is deterministisch, dus pauzeren en één
  tick verder zetten is gratis.
- **Replays als tekst.** De laatste 30 seconden zijn alleen knopdrukken, dus een replay
  past in een paar honderd tekens. Voelde iets fout, dan stuur je mij die tekst. Ik speel
  hem headless af en zie frame voor frame wat er gebeurde. Zo kan ik werken aan
  gevoel dat ik zelf niet kan voelen.

**De lus:**

1. Ik zet een versie live op github.io (een minuut na de wijziging).
2. Jij speelt tien minuten, met toetsenbord en/of gamepad.
3. Je zegt wat je voelt, in gewone woorden ("de jab voelt slap", "ik raak hem niet
   terwijl het lijkt dat ik hem raak"), eventueel met een replay erbij.
4. Ik vertaal dat naar getallen, en terug naar stap 1.

**Wat ik meet**, als controle op het gevoel:

- **Hoe snel een knop iets doet:** van druk tot zichtbare beweging maximaal 3 frames
  lokaal. Online meten we apart (§10).
- **Of combo's sluiten:** een automatische test speelt A-A-A-A tegen elke vijandsoort en
  controleert dat de keten heel blijft. Een andere test controleert dat er geen oneindige
  combo bestaat: iedereen staat ooit weer op.
- **Hoe lang een gevecht duurt:** een patser moet 3 tot 6 seconden overleven, een golf
  30 tot 60.
- **Geraakt van buiten beeld:** dat moet nul keer gebeuren.

---

## 10. Online, en waarom dat ertoe doet voor het gevoel

De serie speelt online met **lockstep en inputvertraging** (3 tot 14 ticks). Voor
voetbal en racen is dat prima. Voor een vechtspel betekent het dat je knop pas 50 tot 230 ms
later iets doet, en "direct" (§1) is dan weg.

Mijn voorstel:

- **Lokaal** speel je met nul vertraging, altijd.
- **De simulatie wordt vanaf de eerste regel rollback-klaar gebouwd:** een snapshot per
  tick, terugzetten, opnieuw doorrekenen. Dat is weinig extra werk zolang de staat platte
  data is, en bijna niet meer in te bouwen als dat niet zo is.
- **Online** beginnen we met de lockstep van de serie (dat werkt meteen met de relay en
  de Worker). We meten het gevoel met echte mensen. Als het stroperig is, komt er een
  rollback-transport achter dezelfde interface. Dan voelt je eigen knop direct, en
  wordt een late klap van een ander achteraf rechtgezet.

---

## 11. De volgorde

1. **Het vechtboek** (dit document): kijk het na en zeg wat je anders wilt.
2. **De zandbak:** Dex, oefenpoppen, tuningpaneel, debug, replays. Speelbaar op
   github.io.
3. **Spelen en bijstellen** tot de combo van Dex lekker zit. Dit is de belangrijkste stap
   en hij mag lang duren.
4. **Vijanden die terugvechten:** patser en uitsmijter met aanzet en beurten, de gracht
   en een fietsenrek als wapen. Mijlpaal: is twee minuten hiervan leuk?
5. **De andere drie helden**, elk in de zandbak afgesteld op hun eigen gevoel.
6. **Samen:** twee spelers lokaal, en de co-op-moves.
7. **Online:** vier spelers, meten, en de keuze lockstep of rollback.
