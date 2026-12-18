# Orari Set

👉 **Apri l'app: https://ildelu96.github.io/Orari/**

App web (PWA, installabile sul telefono) per segnare gli orari della giornata di set e inviarli:
produzione, prodotto, location con GPS, data, orari selezionabili (partenza/ritorno hotel, Movie People,
call, pause, wrap, voli…), spese giornaliere (pranzo, cena e altre voci), note.

- Invio rapido del messaggio: WhatsApp, email, copia, altre app
- Google Calendar (evento precompilato) e Google Sheets (tramite Apps Script, istruzioni in Impostazioni)
- Export CSV, riepilogo mensile, backup/ripristino
- Funziona offline; i dati restano sul dispositivo

Basta pubblicare la cartella con GitHub Pages: nessuna build necessaria.

## Sicurezza

- I dati restano nel browser del telefono (nessun server esterno). Le uniche richieste fuori dall'app sono
  l'indirizzo dalla posizione GPS (OpenStreetMap Nominatim, solo quando si tocca il tasto) e Google Sheets.
- Google Sheets: il codice Apps Script contiene una chiave segreta generata sul telefono; il foglio accetta
  solo le richieste con quella chiave, anche se qualcuno scopre il link `/exec`.
- Tutti i testi inseriti vengono mostrati come testo (mai come codice); il ripristino di un backup accetta
  solo i campi previsti con il formato giusto. Content Security Policy: solo script dell'app stessa.
- CSV e Google Sheets: un testo che inizia con `= + - @` resta testo e non diventa una formula.
- Il file di backup contiene anche il link e la chiave di Google Sheets: va tenuto privato.
