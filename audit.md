# Security Audit

Stand: 2026-11-28. Geprüft: `backend/` (Express + MongoDB), `frontend/` (Angular), `werckmeister-component` (Web Component), Lua-Ausführung im Compiler.
Nur Code-Review und lokale Tests, keine Anfragen gegen den Produktivserver.

| # | Schwere | Bereich | Thema |
| - | ------- | ------- | ----- |
| 1 | behoben (kritisch) | Backend | Path Traversal in `/styleTemplate/:id`, beliebige Dateien lesbar (inkl. `.env`) |
| 2 | akzeptiert | Backend | Workspaces ohne Besitzer: jeder kann fremde Workspaces überschreiben |
| 3 | behoben (mittel) | Component | XSS über Compiler-Fehlermeldungen im Snippet (`innerHTML`) |
| 4 | mittel | Backend | Kein Rate Limit, unbegrenztes Anlegen von Workspaces |
| 5 | niedrig | Backend | Vom Client gelieferte `metaData` werden ungeprüft gespeichert |
| 6 | niedrig | Backend | CORS komplett offen, `ALLOWED_ORIGIN` wird nicht genutzt |
| 7 | niedrig | Frontend | Keine Content Security Policy |
| 8 | niedrig | Compiler | Lua: Endlosschleifen blockieren den Browser-Tab |
| 9 | info | alle | Abhängigkeiten |

## 1. Path Traversal in `/styleTemplate/:id` (kritisch, behoben)

> Behoben in `resourcesScanner.js`: `loadTemplate` akzeptiert nur Dateinamen, die direkt in `style-templates/` liegen.
> Noch offen: Fix deployen, Server-Logs prüfen, ggf. Mongo-Passwort rotieren.

`backend/resourcesScanner.js`, `loadTemplate(id)`:
```js
const target = path.join(templateDir, id);
const data = fs.readFileSync(target);
```
Express dekodiert `%2F` im Parameter. Lokal geprüft:
`GET /styleTemplate/..%2F.env` → `id = "../.env"` → liest `backend/.env` (enthält `MONGODB_URI`).
Genauso `..%2F..%2F..%2Fetc%2Fpasswd` usw.: alles, was der Node-Prozess lesen darf.

**Fix:** nur Dateien zulassen, die `listTemplates()` liefert (Whitelist), oder
`path.basename(id) === id` prüfen und den aufgelösten Pfad gegen `templateDir` vergleichen.
Danach prüfen, ob die Mongo-Zugangsdaten schon abgeflossen sein könnten (Server-Logs nach `%2F` in `/styleTemplate/` durchsuchen), im Zweifel Passwort rotieren.

## 2. Workspaces ohne Besitzer (akzeptiertes Risiko)

> Bewusste Entscheidung: kein Login/User-Management, die Inhalte sind keine kritischen Daten.
> Wichtig bleibt, dass überschriebene Inhalte keinen Code bei anderen ausführen können, d. h. #3 beheben.

`POST /` macht ein Upsert auf die mitgeschickte `wid`:
```js
await workspaces.update({wid: workspace.wid}, {$set: workspace}, {upsert: true});
```
Wer eine `wid` kennt, kann den Workspace überschreiben. `wid`s stehen in geteilten Links (`/editor?wid=…`)
und lassen sich über `GET /creator/:creatorid` auflisten.
Folge: Vandalismus an geteilten Stücken, und eingeschleuster Inhalt wird anderen ausgeliefert (zusammen mit #3 ein Stored-XSS-Weg).

**Fix (Vorschlag):** beim ersten Speichern ein geheimes Edit-Token erzeugen und an den Client zurückgeben (z. B. im `localStorage`).
Speichern auf eine bestehende `wid` nur mit passendem Token, sonst als neuen Workspace (Fork) mit neuer `wid` anlegen.

## 3. XSS über Compiler-Fehlermeldungen (mittel, behoben)

> Behoben in `werckmeister-component` (`Snippet.ts`, `setMessage`): Text wird per `textContent` gesetzt.
> Wirksam erst mit neuem Release von `@werckmeister/components`.

`werckmeister-component/src/components/snippet/Snippet.ts:349`:
```ts
el.innerHTML = `<span class="${type}">${message}</span>`
```
`message` ist die Fehlermeldung des Compilers und damit vom Autor des Sheets steuerbar,
z. B. per Lua `error('<img src=x onerror="…">')` oder über Dateinamen/Text, der in Fehlermeldungen zitiert wird.

Lua selbst ist dabei nicht das Problem: Es läuft im mit Emscripten gebauten Compiler in der Wasm-Sandbox,
ohne Brücke zu JavaScript (kein `EM_ASM`, `EM_JS`, `emscripten_run_script` im Quellcode). `io`/`os` sehen nur das virtuelle Dateisystem.
Das Risiko entsteht erst, wenn die Ausgabe ungefiltert ins DOM geht.

Betroffen sind Snippets mit fremdem Inhalt, z. B. über `wm-workspace-url` (lädt Workspaces aus dem Backend) auf Seiten, die die Komponente einbetten.
Auf werckme.org enthalten die Snippets aktuell nur eigene Inhalte (Manual, Startseite).
Die Fehleranzeige im Online-Editor läuft über die ng-zorro-Notification; Angular bereinigt das HTML dort, Skripte werden nicht ausgeführt.

**Fix:** `textContent` statt `innerHTML` verwenden.

## 4. Kein Rate Limit (mittel)

- `POST /` und `GET /clone/:wid` legen ohne Begrenzung neue Dokumente an (bis 2 MB pro Request). Damit lässt sich die Datenbank füllen.
- `express-slow-down` ist installiert, wird aber nicht verwendet.
- `GET /clone/:wid` verändert Daten über GET; Crawler und Link-Vorschauen können damit Kopien erzeugen.

**Fix:** `express-slow-down` bzw. `express-rate-limit` auf die schreibenden Routen; `clone` auf POST umstellen; ggf. Gesamtgröße/Anzahl der Dateien pro Workspace begrenzen.

## 5. Ungeprüfte `metaData` (niedrig)

`workspaceSchema` erlaubt `metaData: yup.object()` mit beliebigem Inhalt. Hat der Workspace keine `main.sheet`, wird das mitgeschickte Objekt unverändert gespeichert.
Damit lassen sich z. B. `creatorid`, `title` oder `description` beliebig setzen. `CREATORID` kann auch über den Sheet-Header jeder angeben,
d. h. die Creator-Seite zeigt auch Workspaces Dritter an.
Die Beschreibung wird per `[innerHtml]` angezeigt; Angular bereinigt das, möglich ist also HTML-Injection (Links, Bilder), aber kein Skript.

**Fix:** `metaData` vom Client ignorieren und immer serverseitig aus der `main.sheet` erzeugen.

## 6. CORS offen (niedrig)

`app.use(cors())` erlaubt alle Origins. `.env-example` definiert `ALLOWED_ORIGIN`, der Code nutzt es nicht.
Da die API keine Cookies/Sessions verwendet, ist der Schaden gering; mit einem Edit-Token (#2) wird es relevanter.

**Fix:** `cors({ origin: process.env.ALLOWED_ORIGIN.split(/\s*,\s*/) })`.

## 7. Keine Content Security Policy (niedrig)

Weder `index.html` noch die `.htaccess` setzen eine CSP. Eine CSP würde XSS-Lücken wie #3 deutlich entschärfen.
Achtung: Der Wasm-Compiler braucht `'wasm-unsafe-eval'`, YouTube/SoundCloud-Embeds brauchen `frame-src`.

## 8. Lua: Endlosschleifen (niedrig)

Ein Sheet mit einer Lua-Endlosschleife blockiert den Tab, weil der Compiler synchron im Hauptthread läuft. Kein Sicherheitsproblem im engeren Sinn,
aber ein geteilter Link kann so den Browser des Empfängers einfrieren.
Optional: Compiler in einem Web Worker mit Timeout ausführen.

## 9. Abhängigkeiten (info)

- `npm audit --omit=dev`: Backend und Frontend 0 Funde.
- Backend nutzt alte Major-Versionen: `helmet` 4, `yup` 0.29, `nanoid` 3, `express` 4. `monk` wird nicht mehr gepflegt (Alternative: offizieller `mongodb`-Treiber).
- Die Dev-Datenbank (`npm run start-database`) läuft ohne Authentifizierung auf Port 27017; nur lokal unkritisch.
