# Diurnus

Planer jednego dnia: doba podzielona na 15-minutowe kwanty, dzienny log w duchu bullet
journal i backlog na wszystko, co nie jest na dziś. Działa w przeglądarce, bez konta
i bez serwera; dziennik może też synchronizować się z własnym prywatnym repozytorium
GitHub — **[github.com/placek/diurnus](https://github.com/placek/diurnus)**.

Aplikacja pokazuje **wyłącznie dziś**. Cała aktywna część dnia mieści się w jednym oknie bez
przewijania, każdy blok czasu jednym kliknięciem oznacza się jako wykonany, a upływ czasu
zmienia tylko kolor — nigdy stan. Wykonanie oznacza zawsze człowiek.

## Co potrafi

### Siatka dnia

- **Doba w kwantach.** Wiersz to godzina, pole to kwadrans; widać tylko aktywne godziny
  z ustawień, z porami dnia (rano, praca, dom…) na marginesie i linią „teraz".
- **Blok to 30 minut.** Klik w wolne pole otwiera pierścień kategorii — z podkategoriami
  podpisanymi nazwami — i stawia blok. Klik w blok przełącza wykonane ↔ otwarte, dwuklik
  albo prawy przycisk edytuje.
- **Przesuwanie.** Blok przeciąga się myszą albo `Shift` + strzałki / `HJKL`, i to wyłącznie
  na wolne miejsce w obrębie dnia; zajęte miejsce jest odmową z wyjaśnieniem.
- **Kolor mówi o czasie:** plan, trwa (z odliczaniem), minęło, wykonane.
- **Klawiatura.** Strzałki / `hjkl` prowadzą kursor, `Enter` działa jak klik, cyfry nadają
  kategorię, `E` edytuje, `Del` usuwa.
- **Powiadomienia** kwadrans przed blokiem i na jego starcie (opcjonalne, przy otwartej karcie).

### Lista dnia

- **Bullet journal:** zadanie `·`, wykonane `×`, nieudane `⊘`, notatka `–`. Pisze się od razu
  w pustym wierszu; `Enter` dodaje kolejny, `Tab` zmienia znacznik, `⌫` na pustym usuwa.
- **Nieudane** (`⊘`; wygląda jak wykonane, różni je tylko znacznik): każde zadanie można tak zamknąć — menu
  znacznika, `Tab` albo arkusz edycji; z backlogu trafia do dziś. Nieudanego nie odhacza się
  kliknięciem: najpierw wraca do zadań („Zadanie" w menu, „Przywróć" w arkuszu). Minięty slot
  to co innego — nadal odhacza się jednym kliknięciem. W pliku dnia to `* [-]`.
- **Opis** pod dowolną pozycją, na liście dnia i w backlogu: `Shift`+`Enter` schodzi linię
  niżej, do opisu, a w opisie dodaje kolejną linię. Na telefonie, bez `Shift`+`Enter`, opis
  otwiera „Opis" w menu znacznika (przytrzymanie), a ↵ w opisie dodaje linię. Opis nie ma limitu;
  poza edycją widać jego dwie pierwsze linie. Blok na siatce pokazuje go w podpowiedzi, a arkusz edycji pozwala go
  zmienić.
- **Kroki** zadania: lista do odhaczenia pod opisem — „spakować się, zatankować". `Ctrl`+`Enter`
  w tytule albo opisie dodaje krok (na telefonie „Dodaj krok" w menu znacznika), `Enter` w kroku
  dodaje następny, `Enter` w pustym kończy listę nową pozycją, `Tab` odhacza. Odhaczenie kroków nie
  odhacza zadania; licznik `2/3` stoi przy pozycji i na bloku siatki. Kopia powtarzalnego zadania
  dostaje kroki nieodhaczone, więc rutyna co dzień zaczyna od zera. Notatka kroków nie ma.
- **Jeden rekord.** Zadanie z godziną na liście to ten sam blok, co na siatce — ten sam tekst,
  kategoria i znacznik.
- **Kolejność:** na górze wykonane, w kolejności odhaczania; pod nimi zadania z godziną
  według godzin; potem reszta w kolejności, którą ustawia się przeciąganiem.
- **Czerwień to „teraz":** godzina na siatce, trwający blok, data i zegar — i czerwona kreska na
  liście dnia, która oddziela zamknięte (wykonane i nieudane) od tego, co jeszcze zostało.
- **Kategorie** widać jako ikonę na końcu wiersza; pozycja z godziną ma tło w kolorze
  kategorii, jak blok.

### Backlog

- **Wszystko poza dziś:** pozycje bez terminu, z datą, z datą i godziną oraz powtarzalne.
- **Bliski termin** w ciągu pięciu dni ma pogrubione „jutro", „za 3 dni"… w barwie od
  czerwieni do żółci.
- **Przyjścia o świcie.** Pozycja z terminem sama przychodzi do dziś w swoim dniu, z godziną;
  jeśli godzina jest zajęta, czeka dzień dłużej. Przeciąganiem można ją też wziąć na dziś
  wcześniej albo odłożyć zadanie z dziś do backlogu.
- **Termin i powtarzanie** nadaje „Wybierz datę…" w menu znacznika: dzień, godzina
  i powtarzanie.
- **Projekty.** Kategoria albo podkategoria oznaczona w ustawieniach jako „projekt" zbiera swoje
  pozycje backlogu we własnej sekcji pod resztą, z nagłówkiem i licznikiem. Pusty wiersz sekcji
  dodaje pozycję od razu do projektu, a `Enter` w pozycji projektu — następną w tym samym.
  W `BACKLOG.xit` sekcja to grupa z nazwą projektu jako tytułem.

### Powtarzanie

Wzorce to **reguły iCal (RFC 5545 RRULE)** z dokładnością do dnia: co N dni, tygodni,
miesięcy lub lat; wybrane dni tygodnia; 2. wtorek albo ostatni piątek miesiąca; ostatni dzień
lub ostatni dzień powszedni miesiąca; wybrane miesiące; koniec po N razach albo w dniu.

- W okienku są gotowe wzorce liczone od wybranego dnia i „własne…"; podgląd pokazuje opis po
  polsku, najbliższe daty i samą regułę.
- O świcie wzorzec przysyła **kopię** do dziś i zostaje w backlogu. Nowej kopii nie ma, dopóki
  poprzednia jest otwarta — niezrobione nie mnoży się z dnia na dzień.
- Seria z końcem znika z backlogu po ostatnim wystąpieniu; kopie zostają.

### Dni

Pod datą stoi jeden wiersz: medytacja po lewej, perykopa Jana pośrodku, różaniec po prawej.

- **Medytacja poranna**: rozdział *De Imitatione Christi* i dobrany Psalm na dzisiejszy
  dzień roku, z myślą przewodnią rozdziału — według planu rotacji (114 rozdziałów, indeks
  `(dzień_roku − 1) mod 114`, Psalmy w numeracji Wulgaty z hebrajską w nawiasie). Plan jest
  w `src/lib/meditation.ts`.
- **Perykopa Ewangelii według św. Jana** na ten tydzień — „Ioannes 44": numer 1–45 z numeru
  tygodnia ISO 8601 (od poniedziałku), a po 45. tygodniu cykl od nowa (tydzień 46 to 1).
  Liczy go `src/lib/pericope.ts`.
- **Tajemnice różańca** na dziś, po łacinie: część według dnia tygodnia (*Rosarium
  Virginis Mariae*: pon. i sob. *gaudiosa*, wt. i pt. *dolorosa*, śr. i nd. *gloriosa*, czw.
  *luminosa*), a pięć tajemnic — każda jednym słowem, gdzie się da — w podpowiedzi; na telefonie
  dotknięcie rozwija je w linii. Dane w `src/lib/rosary.ts`.

- **O północy** otwarte zadania przechodzą na nowy dzień (bez godziny), a wykonane, nieudane
  i notatki zostają w archiwum swojego dnia.
- Stan zapisany dawno dogania kalendarz dzień po dniu, z przyjściami każdego świtu po drodze.
- Wszystkie zmiany idą przez **deterministyczną maszynę stanów** — ten sam stan i to samo
  zdarzenie dają zawsze ten sam wynik, a przejście spoza grafu jest nazwaną odmową.

### Ustawienia i reszta

- **Kategorie** (`C`): nazwa, ikona, kolor, kolejność, podkategorie.
- **Dzień** (`D`): zakres godzin, pory dnia, powiadomienia i motyw — systemowy, jasny albo
  ciemny. Motyw jest wspólny dla urządzeń, jak kategorie i doba; powiadomienia — nie, bo
  zgodę daje każda przeglądarka osobno.
- **Układ** na trzy panele albo — na wąskim ekranie — jeden panel naraz, na start lista dnia,
  z przełącznikiem po lewej od daty.
- **Cofanie** każdej zmiany: „Cofnij" w komunikacie albo `Ctrl`+`Z`.
- **Pomoc** pod `?` opisuje każdą interakcję; w jej nagłówku jest link do tego repozytorium.
  Pasek ma po prawej tylko ustawienia i pomoc (oraz chmurę synchronizacji, gdy jest włączona).

### Dane

**W `localStorage` tej przeglądarki** (`diurnus.v1`, `diurnus.prefs`). Aplikacja nie ma
własnego serwera. Wyczyszczenie danych witryny kasuje wszystko bezpowrotnie — chyba że
dziennik jest pobrany z zakładki „Dane" albo synchronizowany.

**Synchronizacja z GitHubem** (Ustawienia → Dane → Synchronizacja) trzyma kopię dziennika
w **prywatnym repozytorium** i łączy urządzenia:

- Potrzebne jest repozytorium (może być puste) i token *fine-grained* ograniczony do niego,
  z uprawnieniem *Contents: Read and write*. Token zostaje wyłącznie w przeglądarce.
- Razem z pozycjami jadą **ustawienia** — `.diurnus.toml`: kategorie (z ikonami, kolorami,
  projektami i archiwum), zakres dnia, pory dnia i motyw. Drugie urządzenie podłączone do tego
  samego repozytorium dostaje je od razu. Na każdym urządzeniu osobno zostają tylko: połączenie
  z repozytorium i token, zgoda na powiadomienia oraz to, czy pomoc była już pokazana.
- **Repozytorium jest źródłem prawdy.** Zanim cokolwiek pójdzie do repozytorium, aplikacja
  sprawdza, czy nie ma w nim czegoś nowszego, i najpierw to pobiera. Zmiany idą 2 s po edycji;
  zmiany z innych urządzeń pojawiają się same w otwartej karcie najwyżej po 20 s (i od razu
  przy starcie albo powrocie do karty) — bez przerywania pisania w innej pozycji.
  Bez sieci wszystko działa i czeka na powrót połączenia.
- Ustawienia (i podpowiedź chmury w pasku) pokazują **ostatnią zmianę tutaj i w repozytorium**
  (datę ostatniego commita).
- Przy pierwszym połączeniu, gdy dziennik jest po obu stronach, aplikacja pyta, który zostaje.
- Konflikt (ten sam dokument zmieniony tu i gdzie indziej) wygrywa repozytorium, po cichu.
  Plik zapisany w repozytorium inaczej, niż zapisałaby go aplikacja (import kalendarza, ręczna
  poprawka, zmiana kategorii), nie jest edycją i nie wraca do repozytorium; idzie tam dopiero
  dokument, który ktoś tu naprawdę zmienił.
- Każda wersja każdego dnia zostaje w historii repozytorium. Chmura w pasku pokazuje stan
  synchronizacji; zarządza się nią w ustawieniach.

Szczegóły: [projekt synchronizacji](docs/superpowers/specs/2026-09-25-diurnus-sync-design.md).

Dziennik to archiwum ZIP ze zwykłymi plikami [[x]it!](https://xit.jotaen.net/), czytelnymi
i edytowalnymi w dowolnym edytorze (a podświetlanymi przez każde narzędzie [x]it!):

```
[x] Raport -> 2026-10-23T08:00 #praca
[~] Siłownia -> 2026-10-23T07:00
[ ] Czytanie -> 2026-10-23T09:00 #nauka
    rozdział 3, notatki na marginesie
    [x] wstęp
    [ ] streszczenie
[?] Notatka z rozmowy
[ ] Kupić chleb
```

`[ ]` to otwarte zadanie, `[x]` wykonane, `[~]` nieudane, `[?]` notatka; godzina to termin
z czasem (`-> 2026-10-23T09:00`), opis i kroki — linie wcięte czterema spacjami.
`RRRR-MM-DD.xit` na dziś i każdy miniony dzień, `BACKLOG.xit` (z regułami w tagu, np.
`#repeat="FREQ=WEEKLY;BYDAY=MO"`) oraz ustawienia `.diurnus.toml`. Format opisuje
[specyfikacja](docs/superpowers/specs/2026-10-23-diurnus-xit-files-design.md). Wczytać
można to archiwum, te pliki zaznaczone razem, starsze archiwum w Markdownie
([dawny format](docs/superpowers/specs/2026-09-25-diurnus-markdown-files-design.md)) albo kopię
JSON; plik, którego nie da się przedstawić jako stan, jest odrzucany w całości z numerem linii
i powodem. Repozytorium synchronizowane jeszcze w Markdownie przechodzi na [x]it! samo, jednym
commitem.

## Uruchomienie

```bash
nix develop          # albo: nix-shell
make dev             # http://localhost:5173/
```

| Cel | Działanie |
|---|---|
| `make dev` | serwer deweloperski z HMR |
| `make build` | produkcyjna budowa do `dist/` |
| `make serve` | podgląd zbudowanej aplikacji |
| `make test` | testy jednostkowe (Vitest, `TZ=Europe/Warsaw`) |
| `make check` | typy i komponenty (`svelte-check`) |
| `make fmt` | Prettier |
| `make clean` | usuwa `dist/` i `node_modules/` |

`make help` wypisuje tę listę.

## Struktura

- `src/lib/` — czysta logika, **zero importów ze Svelte**. Sercem jest `machine.ts`:
  deterministyczna maszyna stanów pozycji (dziś, backlog, przeszłość), opisana w
  [specyfikacji](docs/superpowers/specs/2026-09-25-diurnus-state-machine-design.md). Obok:
  odczyty dla widoku, arytmetyka doby, migracje schematu, skróty klawiszowe, kopia zapasowa
  i `rrule.ts` — wzorce powtarzania jako reguły iCal (RFC 5545 RRULE, podzbiór z dokładnością
  do dnia), a w `sync/` — synchronizacja dziennika z zewnętrznym magazynem
  ([projekt](docs/superpowers/specs/2026-09-25-diurnus-sync-design.md)). Testowana zwykłym
  `import`.
- `src/state.svelte.ts`, `src/actions.svelte.ts` — stan oparty na runach. Stan pozycji
  zmienia się wyłącznie zdarzeniami maszyny wysłanymi przez `dispatch()`.
  `src/sync.svelte.ts` podpina zegar synchronizacji do stanu i przeglądarki (działa tylko
  z połączonym magazynem).
- `src/components/` — render i podpięcie zdarzeń. Nic tu nie liczy.
- `src/components/list/` — dzienny log w duchu bullet journal (panel środkowy).
- `src/components/backlog/` — backlog: wszystko, co nie należy do dziś.
- `public/` — logo jako favicon: `favicon.svg` w barwach gruvbox (jasne albo ciemne według
  motywu systemu) i PNG zastępcze (`favicon-32.png`, `apple-touch-icon.png`). W pasku to samo
  logo rysuje `src/components/Logo.svelte` w zieleni bieżącego motywu.

Jeśli komponent zaczyna liczyć, logika należy do `src/lib/`.

## Wdrożenie

Push do `main` uruchamia `.github/workflows/pages.yml`: typy → testy → budowa → GitHub Pages.
W ustawieniach repozytorium **Settings → Pages → Source** musi być ustawione na
**GitHub Actions**.

Witryna projektowa żyje pod `/diurnus/`, więc budowa wdrożeniowa dostaje `BASE_PATH=/diurnus/`.
Lokalnie Makefile ustawia `/`. Przy domenie własnej albo repozytorium `<użytkownik>.github.io`
ustaw `BASE_PATH=/`.

## Dokumentacja

- [`PLAN.md`](PLAN.md) — specyfikacja: model danych, matematyka siatki, świadomie odłożone
  tematy (iCalendar, raporty, PWA) i docelowa faza z backendem.
- `docs/superpowers/plans/` — plan wdrożenia.
