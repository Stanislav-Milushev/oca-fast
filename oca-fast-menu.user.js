// ==UserScript==
// @name         OCA Fast Menu – Delta-Update, Teil-Neuaufbau, billigeres Reload (v0.6.2)
// @namespace    https://ngc-pro-oca-internal.its.hpecorp.net/oca-fast
// @version      0.6.3
// @description  OCA-Menü (menu_widget.js + menu_utils.js): Leerlauf-Filter, gezielte Updates, R1 (nur betroffene Auswahl über menu_widget_choice), R2/R3, D1/D2, C1–C5, Watchdog, Leistungswächter, vollständiges Protokoll (Schritte, langsame Aktionen, Long Tasks, Fehler). Läuft mit altem und neuem OCA-Stand. Alles lokal.
// @match        https://ngc-pro-oca-internal.its.hpecorp.net/oca/*
// @run-at       document-start
// @noframes
// @sandbox      JavaScript
// @grant        unsafeWindow
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @connect raw.githubusercontent.com 
// @updateURL https://raw.githubusercontent.com/Stanislav-Milushev/oca-fast/main/oca-fast-menu.user.js 
// @downloadURL https://raw.githubusercontent.com/Stanislav-Milushev/oca-fast/main/oca-fast-menu.user.js
// ==/UserScript==

/*
 * CHANGELOG 0.6.3 – Server-Seite messen und entlasten (keine neuen Berechtigungen im Kopf)
 *  NEW  Netzwerk-Messung (immer an, nur Messung): jede XHR-/fetch-Anfrage der Seite mit Methode (method_name-
 *       Header, JSON-/Form-Parameter oder op=), Dauer, Antwortgröße, Status, gleichzeitig offenen Anfragen,
 *       synchron ja/nein und Protokoll (HTTP/1.1, h2, h3). Anfragen bis 1,5 s nach einer Eingabe zählen als
 *       Klick-Anfrage. Jedes Update-Ereignis bekommt die letzte Klick-Anfrage (Serverzeit) dazu.
 *       Synchrone Anfragen (Browser eingefroren) ab 200 ms als Ereignis "sync-xhr".
 *  NEW  T1 (Standard aus) Kurzzeit-Cache für Lesedaten: get_lead_time / get_showleadtime / get_catalog_data,
 *       gleiche Anfrage innerhalb von 10 Minuten -> Antwort aus dem Cache (Kopie), kein Server-Aufruf.
 *  NEW  O1 (Standard aus) Sofort-Rückmeldung: die angeklickte Position wird bis zur Server-Antwort als
 *       „wird gespeichert“ markiert (max. 15 s). Werte werden nicht verändert.
 *  NEW  Q1 (Standard aus, wirkt nur bei HTTP/1.1) Hintergrund-Abfragen (Lieferzeit, Katalog, Upsell,
 *       Telemetrie) starten erst, wenn keine Klick-Anfrage mehr läuft (max. 3 s).
 *  NEW  Befundbericht: Server-Methoden nach Gesamtzeit inkl. synchroner Anfragen.
 *
 * CHANGELOG 0.6.2
 *  NEW  Zentrale Updates über einen Webserver: @updateURL/@downloadURL (Tampermonkey-Autoupdate) plus eigene
 *       Prüfung alle 12 Stunden (2x täglich) und Knopf „Nach Updates suchen“ im Panel/Tampermonkey-Menü.
 *       Neue Version -> Hinweis im Panel, „Update installieren“ öffnet den Tampermonkey-Installationsdialog.
 *       Adresse steht nur im Kopf (UPDATE-SERVER ersetzen); das Skript liest sie über GM_info.
 *
 * CHANGELOG 0.6.1 (Fall: Smart Chassis auf-/zuklappen laggt; Export lief im Modus "Schatten")
 *  FIX  Standardmodus ist jetzt "Aktiv" (vorher "Schatten" -> nach Neuinstallation wirkte nichts).
 *       Einmalig: gespeicherter Modus "Schatten" wird auf "Aktiv" umgestellt (Hinweis im Panel).
 *  NEW  B3 Auf-/Zuklappen ohne Ladesperre: Abschnitts-, Auswahl- und Meldungs-Toggles laufen in OCA über
 *       wrapFnWithBlock -> blockUI-Overlay über die ganze Seite + Ausführung erst im nächsten Timer.
 *       Jeder Klick auf einen Abschnittskopf löste das ZWEIMAL aus (attachEvents + attachEventsAdhoc).
 *       B3 führt die reine Anzeige-Änderung direkt aus. Klicks, die während der Arbeit eingegangen sind
 *       (Zeitstempel vor Ende), werden verworfen – wie bisher durch das Overlay.
 *
 * CHANGELOG 0.6.0 (Grundlage: JS-Sammlung 02.12. – oca_common.js, extended_overview_widget.js; Log 01.12. 16:11)
 *  NEW  J1 jQuery ohne Stilberechnung (global): jQuery.css(el,"display") – genutzt von .show()/.toggle()
 *       (isHiddenWithinTree) und vielen OCA-Stellen – liefert einen gelernten Wert je Element-Signatur
 *       (Tag, ID, Klassen, Inline-Display, Eltern-Tag/-Klassen) statt getComputedStyle. Jede Signatur wird
 *       erst 3x echt gemessen; weicht ein Wert ab, wird sie dauerhaft gesperrt. Stichprobe 1/50 bleibt echt.
 *       Log: isHiddenWithinTree 7 s/Sitzung, extended_overview_widget update/handleShowPower/handleExpertBOM.
 *  NEW  J2 Dropdown-Klick (oca_common.js, dropdown.hide bei JEDEM Klick + vor jedem Öffnen):
 *       "$(document).find('.dropdown:visible')" wird ohne Layout beantwortet (offene Dropdowns haben Inline-
 *       Display, geschlossene display:none per CSS). Log: 0,2–0,7 s pro Klick, Dropdowns öffnen verzögert.
 *  NEW  I1 Eingaben haben Vorrang: Callbacks von get_config_info, upsellStateCheck, Lieferzeit werden
 *       zurückgestellt, solange in den letzten 800 ms geklickt/getippt wurde (max. 3 s, Reihenfolge bleibt).
 *  NEW  B1 (Standard aus) Whatfix drosseln: Whatfix-Timer laufen erst, wenn 1,5 s keine Eingabe war.
 *  NEW  B2 (Standard aus) New-Relic-Hülle um Timer umgehen (native setTimeout/setInterval/rAF).
 *  NEW  Messung: Eingabe-Verzögerung je Klick/Taste (Event Timing: Warten, Verarbeitung, bis Bild) mit Ziel
 *       und blockierendem Skript (LoAF).
 *
 * CHANGELOG 0.5.9 – Performance-Durchsicht des Skripts selbst (keine Funktion entfernt)
 *  PERF Logo-Suche: nach 5 erfolglosen Versuchen nur noch bei Seitenwechsel/Tab sichtbar (vorher alle 1,5 s
 *       105 Punkte abgetastet + Stil/Größe gelesen -> dauerhaft erzwungenes Layout, v. a. auf der Startseite).
 *  PERF Speichern: Lerndaten und Einklapp-Cache nur noch, wenn geändert. C7-Cache (seit 0.5 stillgelegt) wird
 *       nicht mehr geladen/gespeichert (alter Speicher wird einmalig geleert).
 *  PERF Template-Messung nur für menu_widget / menu_widget_choice (nicht mehr für jedes Item-Template).
 *  PERF L1: Zellen je Zeile einmal ermitteln (Cache für alle Loader), Verschachtelungsprüfung linear.
 *  PERF R1: Event-Übernahme in einem Baumdurchlauf (Anker wird mitgeführt statt pro Element gesucht).
 *  CHG  P1 Layout-Profiler Standard aus (einmalig auch für bestehende Einstellungen); bei Bedarf einschalten.
 *  FIX  N1: nur noch für Preis/Lieferzeit/Konfig-Info/TAA/Kosten/CO2; wartende Aufrufe werden nach 4 s selbst
 *       gesendet, falls die erste Anfrage nicht zurückkommt (vorher bis 60 s hängend – Verdacht für hängende
 *       Konfig-History und erstes Menü-Laden). N1 und K1 erst nach dem ersten vollständigen Menü-Laden.
 *  FIX  K1: verschobene Telemetrie gibt ein Promise zurück (vorher undefined).
 *  PERF Ein gemeinsamer Start-Timer statt vier (Zähler-Timer lief bis zu 10 min).
 *  CLEAN Fünf identische Loader-Hooks aus einer Vorlage.
 *  PERF Panel wird nicht gezeichnet, solange es eingeklappt ist.
 *  PERF Handler-Zählung nach Updates in Leerlaufzeit.
 *
 * CHANGELOG 0.5.8 (Grundlage: Log 01.12. 15:49)
 *  NEW  R5 Komplett-Ersatz in Änderungen umrechnen (Standard an, aktiv): Schickt der Server die ganze
 *       Konfiguration (changes = {n: cp}), wird sie mit dem aktuellen Modell verglichen. Gleiche Abschnitte,
 *       Auswahlen, Positionen und Zähler (gleiche IDs, gleiche Reihenfolge) und keine Änderung außerhalb der
 *       bekannten Felder -> Änderungsliste, die über gezielt/R1 läuft statt Komplett-Reload. Sonst Reload wie
 *       bisher (Grund im Protokoll, Statistik r5Reasons).
 *  NEW  P1 Layout-Profiler: misst während Updates, Server-Callbacks und Klicks jede Layout-Abfrage
 *       (offset-, client-, scroll-Werte, getBoundingClientRect, getClientRects, innerText, focus, jQuery.css) ab 2 ms
 *       und ordnet sie dem aufrufenden OCA-Code zu (an nrWrapper/jQuery vorbei). Top-Verursacher pro Update/Klick.
 *  NEW  A1 (Standard aus) Abschnitte beim Öffnen einer Konfiguration eingeklappt -> weniger sichtbare Knoten.
 *  NEW  N1 Gleiche Server-Leseanfragen (Preis, Lieferzeit, Konfig-Info …), die schon laufen, werden
 *       zusammengeführt: der zweite Aufruf bekommt dieselbe Antwort.
 *  FIX  Z2 griff nie (z2Fast=0): Plugin wird jetzt am jQuery-Objekt des Zählers selbst gepatcht.
 *  FIX  Logo: ursprüngliche HPE-Größe wird gemerkt, Fehlmessungen (80x61) werden verworfen.
 *  FIX  Server-Callbacks, die bis 10 s nach einem Update eintreffen, werden diesem Update zugeordnet (cbLate).
 *  CHG  R1: Zuordnung über eine Karte der neuen Zeilen statt getElementById pro Position.
 *
 * CHANGELOG 0.5.7
 *  FIX  Logo verfärbt sich in der Konfiguration: OCA färbt das (dunkle) HPE-Logo dort per CSS-Filter
 *       um (z. B. invert/hue-rotate für die dunkle Kopfzeile). Der Filter wirkte auch auf das eigene Bild.
 *       Jetzt filter/mix-blend-mode/opacity am Logo-Element neutralisiert. Liegt der Filter auf einem
 *       Vorfahren, wird er für den Logo-Bereich ebenfalls aufgehoben, sofern dieser nur das Logo enthält;
 *       sonst wird er protokolliert (Ereignis "logo-filter").
 *
 * CHANGELOG 0.5.6
 *  NEW  Eigenes Bild direkt im Panel wählen („Bild wählen…“): beliebige Bilddatei von der Festplatte,
 *       auch animierte GIFs. Die Datei wird unverändert als data:-URL gespeichert (bis 2 MB) und bleibt
 *       über Seiten hinweg erhalten. Umgeht den Upload-Weg, der GIFs in JPEG-Standbilder umwandelt.
 *       „Standardbild“ stellt das eingebettete PNG wieder her.
 *
 * CHANGELOG 0.5.5 (Grundlage: Log 01.12. 14:51, menu_widget/menu_utils/counter_oca vom 01.12.)
 *  FIX  L1 bei R1: Zellen werden nur noch in den neu gebauten Zeilen wiederhergestellt (vorher Durchlauf
 *       über alle ~1.665 Zeilen, l1:restore 72–100 ms + erneutes Laden). Neue Zeilen ohne alten Inhalt
 *       -> Loader läuft (vorher blieben sie leer).
 *  NEW  C13 Abschnittsmeldungen ohne Stilberechnung: menu_utils.showSectionMessages ruft msgDiv.show()
 *       (jQuery liest den berechneten Stil) -> nur Inline-Stil setzen. Log: h:sections.explanatoryMessages 327 ms.
 *  NEW  Z2 Zähler ohne jQuery-Animation (counter_oca): updateSliderPosition nutzt animate(width,"slow"),
 *       die Wertfelder effect("highlight") – beides liest pro Aufruf den berechneten Stil. Z2 setzt Breite
 *       und Text direkt (kein Aufblinken). Log: z1:flush noch 397 ms.
 *  NEW  Zeit je Server-Callback im Update-Ereignis (cb:<Methode>, z. B. get_config_info 250–865 ms).
 *
 * CHANGELOG 0.5.4 (Grundlage: Log 01.12. 14:21)
 *  NEW  C12 Einklapp-Cache für Meldungen: Die Entscheidung „mehrzeilig/einklappbar“ hängt nur am HTML der
 *       Meldungszeile (innerText enthält nur harte Umbrüche). C10 merkt sich das Ergebnis je Zeile
 *       (Schlüssel: Klasse + HTML), aber nur, wenn die Zeile beim Lesen sichtbar war. Sind alle Zeilen
 *       bekannt, entfällt der Lesedurchgang und damit die erzwungene Layout-Berechnung komplett.
 *       Log: r1:messages 240–738 ms pro R1, 14 s Lesezeit gesamt. Seitenübergreifend gespeichert.
 *  NEW  Z1 Zähler (Schieberegler) nach dem Bild aktualisieren: OCAs counter_oca-Aufrufe aus
 *       handleDeltas (sliderPosition/currentValue/min/max) werden je Zähler gesammelt und nach dem
 *       nächsten Bildaufbau ausgeführt – dann ist das Layout schon berechnet. Nur der letzte Wert
 *       zählt. Log: h:sections.counters.sliderPosition 930–960 ms pro Update.
 *  FIX  R1: keine Zuordnung über das ganze Menü mehr als Rückfall (r1:mapElements bis 191 ms).
 *
 * CHANGELOG 0.5.3
 *  CHG  Eigenes Logo größer: OCA-Logo ist 80x23 px (#hpe-logo-dark / #logo-oca). Das Bild wird jetzt per
 *       transform:scale vergrößert (Standard x2,2, im Panel 1–4 einstellbar). Der Platz im Layout bleibt
 *       wie beim HPE-Logo, nichts verschiebt sich; die Klickfläche wächst mit. Vorfahren mit
 *       overflow:hidden werden geöffnet (beim Ausschalten zurückgesetzt).
 *
 * CHANGELOG 0.5.2
 *  NEW  Eigenes Logo statt HPE-Logo (Schalter, Erkennung, „Logo wählen“, eingebettetes Bild).
 *  FIX  L1 Preis: Delta-Preis-Option lud trotz ausgeblendeter Spalte jedes Mal neu.
 *
 * CHANGELOG 0.5.1 (Grundlage: Log 01.12. 12:33)
 *  FIX  L1 Preis: loadPrice lief bei jedem Update (14x), weil die Spalten für Extended-/Delta-Preis
 *       immer im Template stehen. Jetzt: neu laden nur, wenn diese Spalten tatsächlich sichtbar sind
 *       (einmal nach dem Aufbau in Leerlaufzeit geprüft, ohne erzwungenes Layout im Update) UND sich
 *       eine Auswahl geändert hat. Delta-Preis-Option (show_priceDelta) -> wie bisher immer.
 *  NEW  Messpunkte in update(): Scroll-Stabilisierung (offset() nach allen DOM-Änderungen, Verdacht
 *       für die 1–3 s Layout nach jedem Update) und die Schritte nach processUpdates.
 *  NEW  Klick-Messung: Zeit aller Klick-Handler je Ziel (Zeile, Meldung, Dokument …) bis zum Ende der
 *       Ereignisverarbeitung.
 *  NEW  Zeit je Handler in handleDeltas (gezielte Updates): h:<Feldpfad>.
 *  CHG  R1: Zuordnung (mapElements) nur für die neu gebauten Auswahlen statt für das ganze Menü.
 *  NEW  Server: jede Anfrage einzeln (Methode, Start relativ zum Update, Dauer, gleichzeitig offene
 *       Anfragen). K1 (Standard aus): log_kibana erst in Leerlaufzeit senden.
 *
 * CHANGELOG 0.5.0 (Grundlage: Log 01.12. 08:26, menu_widget.js/menu_utils.js vom 01.12.)
 *  NEW  C10 Meldungen in drei Durchgängen: erst alle Meldungslisten schreiben, dann alle innerText
 *       in einem Zug lesen (ein Layout statt eines pro Meldungszeile), dann Klassen/Buttons/Handler.
 *       Gleiche Logik und gleiche Handler wie OCA. Ersetzt C2, C7 und R2 (entfernt).
 *       Log: showChoiceMessagesAll im Reload 6,35 s bei 29 Meldungen.
 *  NEW  L1 Spalten-Cache (Preis, Kosten, TAA, Lieferzeit, CO2): gezielte Updates rufen die Loader nicht
 *       mehr auf (Zeilen bleiben bestehen); bei R1/Reload werden die vorhandenen Zellinhalte samt
 *       jQuery-Handlern in die neuen Zeilen verschoben und der Loader entfällt, wenn alle Zeilen
 *       versorgt sind. Delta-Preis-Spalte -> loadPrice läuft immer. Spart u. a. displayLeadTime
 *       (O(n²): $.grep über alle Positionen pro Zeile) und den colspan-Fehler ("12"+1 -> "121").
 *  NEW  S1 searchAdHoc überspringen, wenn Suche leer, Ad-Hoc unverändert (D2 übersprungen) und
 *       Auf/Zu-Zustand gleich (Log: 0,43–0,57 s pro Update).
 *  NEW  R4 (experimentell, Standard aus) Strukturänderungen innerhalb bestehender Auswahlen ohne
 *       Komplett-Reload: updateObject wie OCA, preprocessChoicePoint, Zustände zurück, R1 der
 *       betroffenen Auswahlen. Neue/entfernte Abschnitte oder Auswahlen -> Reload. Jede
 *       Strukturänderung wird klassifiziert (Statistik "R4-fähig"), auch wenn R4 aus ist.
 *  CHG  C4 nur noch auf den Positionstabellen (content-visibility), nicht auf Meldungen.
 *  CHG  R3 entfernt (bei offenen Abschnitten wirkungslos). D2 und R1 Standard an.
 *  NEW  Messung: Long Animation Frames (> 1 s) mit Skript-Zuordnung (wer blockiert außerhalb des
 *       Add-ons, z. B. Whatfix), Serverzeit pro Anfrage (getServerData) je Methode.
 *  CHG  Neuer Schlüssel für die OCA-Versionserkennung (Ausgangsstand wird beim ersten Start neu gesetzt).
 *  NOTE C11 (feste Spaltenbreiten) bewusst nicht umgesetzt: ohne verlässliche Spaltenbreiten aus dem
 *       Template würde table-layout:fixed die Darstellung verändern.
 *
 * CHANGELOG 0.4.3 (Grundlage: Log 19.11. 15:33, menu_widget.js/menu_utils.js vom 19.11.)
 *  NEW  C6 Pfeil ohne Animation: changeToggleImage setzt die Klassen direkt statt fadeOut/fadeIn
 *       (jQuery liest dabei pro Pfeil den berechneten Stil der ganzen Seite: 0,3–1 s je Pfeil).
 *  NEW  D3 keine doppelte Arbeit vor dem Reload: braucht ein Update ein Reload, wird nur das Modell
 *       aktualisiert (modellrelevante Handler-Teile: choice.show, dnq_value, Abschnittsmeldungen),
 *       die DOM-Handler, deren Ergebnis das Reload sofort verwirft, laufen nicht. Updates mit
 *       items[].view (OCA-Handler wirft) laufen weiter original.
 *  NEW  C7 Meldungs-Cache: Ergebnis von innerText je Meldungszeile (Schlüssel: Klasse + HTML) wird
 *       gemerkt – nur wenn die Zeile beim Messen sichtbar war. Wiederholte Reloads rendern dieselben
 *       Meldungen; ab dem zweiten Mal entfällt das erzwungene Layout. Seitenübergreifend gespeichert.
 *  NEW  C8 resize bündeln: mehrere resize()-Aufrufe im selben Ablauf -> einer (Microtask).
 *  CHG  C5 ist jetzt Standard an (beim Aufklappen 747 ms -> 7 ms im Test, im Log 855 Fälle ohne jQuery).
 *  NEW  C9 (Standard aus) kein automatisches Scrollen zum Ad-Hoc-Bereich während eines Updates.
 *  FIX  R1: Auswahl-Handler werden nicht mehr gelöscht, sondern durch Modell-Varianten ersetzt
 *       (visible -> choice.show, selected_value -> dnq_value), wie im Original vor dem Reload.
 *  FIX  Watchdog schaltet nur noch ab, wenn > 50 % der Zeit in Add-on-Schritten lag; sonst Ereignis
 *       "watchdog-skipped" (Zeit liegt in OCA). Vorher schaltete ein langsames OCA-Reload alles ab.
 *  FIX  D2: Zeilenzähler ohne Ad-Hoc-Titel-/Kopfzeilen (vorher nie übersprungen).
 *  FIX  Protokoll: Schalterkombination wird beim Start einer Aktion festgehalten (nicht beim Loggen),
 *       Konfigurationsgröße (Positionen, Auswahlen, Meldungen, DOM-Knoten, zugeklappte Abschnitte)
 *       bei jedem Reload, Add-on-Anteil bei langsamen Aktionen.
 *  NEW  OCA-Versionserkennung (Prüfsumme menu_widget/menu_utils). Ändert sich der OCA-Code, fällt das
 *       Add-on auf Profil „Wie 0.3“ zurück (Knopf „Schalter zurück“ stellt die vorherigen wieder her).
 *  NEW  Befundbericht (.md) fürs OCA-Team: OCA-Ursachen mit Fundstelle im aktuellen Code und Messwert.
 *
 * CHANGELOG 0.4.2 (Grundlage: Log 19.11. 14:55, menu_widget.js/menu_utils.js/Templates vom 19.11.)
 *  NEW  C5 Gruppen-Sichtbarkeit ohne Stilberechnung: showHideChoice (menu_widget) und refreshTable
 *       (menu_utils) rufen pro nicht verfügbarer Position $(tr).closest(".uavailableTable_tr").show().
 *       jQuery liest dabei den berechneten Stil direkt nach einer Schreiboperation -> eine Stilberechnung
 *       über das ganze Menü pro Position. Wahrscheinliche Ursache des 119-s-Hängers beim Auf-/Zuklappen.
 *       C5 setzt nur den Inline-Stil (gleiche Logik wie jQuery, ohne Lesezugriff); Vergleich prüft jeden Fall.
 *  CHG  R1 rendert nur noch das Template "menu_widget_choice" der betroffenen Auswahlen (vorher ganzes
 *       Menü, ~3,4 MB HTML pro Klick). Teilschritte werden gemessen (Render, Parsen, Events, Zuordnung …).
 *  NEW  Langsame Aktionen (>1 s) werden mit Aufschlüsselung protokolliert (z. B. showHideSection mit
 *       Abschnitt und Unterschritten), Long Tasks (>2 s) über PerformanceObserver, JS-Fehler des Add-ons.
 *  NEW  Watchdog: Aktion >10 s im Modus Aktiv -> alle nicht-sicheren Schalter aus, Protokoll + Hinweis.
 *  NEW  Leistungswächter: wird R1 im Schnitt langsamer als das normale Reload, schaltet R1 sich ab.
 *  NEW  Profil "Wie 0.3" (gezielte Updates + C1 + C3 + D1) als Standard und per Knopf.
 *  FIX  R2 nur mit gelerntem C2; unbekannte Meldungen werden nach dem Einblenden mit echtem innerText
 *       für genau diese Auswahl neu berechnet (vorher 57 ungelernte Entscheidungen).
 *  FIX  D2 Fingerabdruck nur über Ad-Hoc-relevante Daten (vorher nie übersprungen); Grund protokolliert.
 *  FIX  Protokoll: letzter Patch-Stand wird gespeichert (Export auch von Seiten ohne Menü aussagekräftig),
 *       sofortiges Speichern bei Seitenwechsel, Zählung verworfener Ereignisse, Messung mit gepuffertem
 *       Schalterschlüssel (weniger Eigenaufwand).
 *  C4   bleibt experimentell und ist beim Watchdog als Erstes betroffen.
 */

(function () {
  'use strict';

  const W = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;
  const VERSION = '0.6.3';
  const K = { mode: 'ocafast4.mode', opts: 'ocafast4.opts', log: 'ocafast4.log', ui: 'ocafast4.ui', learn: 'ocafast4.learn', ver: 'ocafast5.ver', optsPrev: 'ocafast4.optsPrev', mcache: 'ocafast4.mcache' };
  const MODES = { off: 'Aus (Original)', shadow: 'Schatten (nur messen)', compare: 'Vergleich (Test)', on: 'Aktiv' };
  const now = () => W.performance.now();
  const r1 = (n) => Math.round(n * 10) / 10;
  const NATIVE = { setTimeout: W.setTimeout, setInterval: W.setInterval, clearTimeout: W.clearTimeout, clearInterval: W.clearInterval, rAF: W.requestAnimationFrame };
  const ST = W.setTimeout.bind(W);
  const SI = W.setInterval.bind(W);
  const RAF = (W.requestAnimationFrame || ((f) => ST(f, 16))).bind(W);
  const RIC = W.requestIdleCallback ? W.requestIdleCallback.bind(W) : (f) => ST(() => f({ timeRemaining: () => 8, didTimeout: false }), 50);
  const SLOW_MS = 1000, WATCHDOG_MS = 10000, LONGTASK_MS = 2000, EVENT_CAP = 700;

  let mode = GM_getValue(K.mode, 'on');
  if (!MODES[mode]) mode = 'on';
  let migNote = null;
  if (!GM_getValue('ocafast5.mig061', false)) {               // 0.6.1: Standard "Aktiv"
    if (mode === 'shadow') { mode = 'on'; GM_setValue(K.mode, 'on'); migNote = 'Modus war „Schatten (nur messen)“ – auf „Aktiv“ umgestellt.'; }
    GM_setValue('ocafast5.mig061', true);
  }
  const modeAtLoad = mode;
  const PROFILE_03 = { fast: true, fx: true, vis: true, d1: true, liText: false, c5: false, d2: false, contain: false, r1: false, r2: false, r3: false,
    c6: false, c7: false, c8: false, c9: false, d3: false, c10: false, l1: false, s1: false, r4: false, k1: false, r5: false, n1: false, a1: false, p1: false, j1: false, j2: false, i1: false, b1: false, b2: false, b3: false, t1: false, o1: false, q1: false };
  const NEW_043 = { c6: true, c8: true, d3: true, c5: true, c9: false, c10: true, l1: true, s1: true, d2: true, r1: true, r4: false, c12: true, z1: true, c13: true, z2: true, r5: true, n1: true, a1: false, p1: false, j1: true, j2: true, i1: true, b1: false, b2: false, b3: true, t1: false, o1: false, q1: false };
  const RETIRED = ['liText', 'c7', 'r2', 'r3'];   // in 0.5 entfernt (ersetzt durch C10 bzw. wirkungslos)
  const SAFE_KEYS = ['fast', 'fx', 'vis', 'd1', 'c6', 'c8', 'c10', 's1', 'p1', 'a1', 'b3'];
  const opts = Object.assign({}, PROFILE_03, NEW_043, GM_getValue(K.opts, {}));
  RETIRED.forEach((k) => { opts[k] = false; });
  Object.keys(NEW_043).forEach((k) => { if (GM_getValue(K.opts, {})[k] === undefined) opts[k] = NEW_043[k]; });
  if (!GM_getValue('ocafast5.mig059', false)) {               // 0.5.9: Profiler standardmäßig aus, alter C7-Speicher leer
    opts.p1 = false; GM_setValue(K.opts, opts); GM_setValue(K.mcache, null); GM_setValue('ocafast5.mig059', true);
  }

  const avail = {}; const availWhy = {};
  function setAvail(k, ok, why) { avail[k] = !!ok; if (!ok) availWhy[k] = why; else delete availWhy[k]; invalidateKey(); }

  let refRun = false;
  let inReload = 0, inFast = 0, r2Hidden = false;
  const act = (k) => !refRun && (mode === 'on' || mode === 'compare') && !!opts[k] && avail[k] !== false &&
    (k !== 'd2' || (opts.d1 && avail.d1 !== false)) && (k !== 'r2' || (opts.liText && opts.vis && avail.liText !== false && avail.vis !== false));

  const P = 'sections[].sectionElements[].';
  const SAFE_FIELDS = new Set([
    'status', 'explanatoryMessages',
    'sections[].status', 'sections[].explanatoryMessages',
    P + 'status', P + 'messages', P + 'visible', P + 'max',
    P + 'items[].selected_value', P + 'items[].MS_SELECTED_VALUE',
    P + 'items[].values',
    P + 'items[].messages', P + 'items[].messages(deleted)',
    'sections[].counters[].sliderPosition', 'sections[].counters[].currentValue',
    'sections[].counters[].minValue', 'sections[].counters[].maxValue',
  ]);
  const KNOWN_HIDE = ['hide-custom', 'hide-extprod', 'dqe-hidden', 'hide-limited'];

  // ---------------------------------------------------------------------------
  // State / log / learning
  // ---------------------------------------------------------------------------
  const saved = GM_getValue(K.log, null);
  const S = saved && saved.version === VERSION ? saved : null;
  const freshStats = () => ({
    updates: 0, serverRefresh: 0, structural: 0, unsafe: 0, noopOnly: 0, fastCapable: 0, fast: 0, fallback: 0, errors: 0,
    r1Capable: 0, r1: 0, r1Fallback: 0, r2: 0, r2SkippedNoLearn: 0, r2Rerun: 0, r3Deferred: 0, r3Flushed: 0, r3IdleFlushed: 0,
    d1Removed: 0, d2Skip: 0, d2Render: 0, d2Reasons: {}, refilterChanged: 0,
    c5Fast: 0, c5Jq: 0, c5JqMs: 0, c5Checks: 0, c5Mismatch: 0,
    slowCalls: 0, longTasks: 0, watchdog: 0, guardOff: 0, jsErrors: 0, evDropped: 0,
    fieldReal: {}, fieldNoop: {}, unsafeReasons: {}, unknownFields: {}, fallbackReasons: {},
    reloadMs: [], fastMs: [], fastPaintMs: [], r1Ms: [], r1PaintMs: [], shadowCapableReloadMs: [], cmpFastMs: [], cmpReloadMs: [],
    reloadByOpts: {}, reloadPaintByOpts: {}, updatePaintByOpts: {}, stepsByOpts: {},
    compares: 0, compareDiffs: 0, compareHiddenOnly: 0, compareInterrupted: 0, reloadCompares: 0, reloadCompareDiffs: 0,
    liChecks: 0, liMismatch: 0, liUnknown: 0, liUnknownHidden: 0, visChecks: 0, visMismatch: 0, visFastHidesVisible: 0,
    leakLast: null, leakMax: {},
    c6Fast: 0, c7Hit: 0, c7Miss: 0, c7Store: 0, c8Skipped: 0, c9Skipped: 0, d3Runs: 0, d3Errors: 0, watchdogSkipped: 0, versionChanged: 0,
      c10Runs: 0, c10Lis: 0, c10ReadMs: 0, c12Hit: 0, c12Miss: 0, c12Skipped: 0, z1Deferred: 0, z1Flushed: 0, z1Ms: 0, c13Fast: 0, z2Fast: 0, r1MapFallback: 0, r5: 0, r5Fallback: 0, r5Reasons: {}, r5Ms: [], r5Fields: 0, n1Merged: 0, layoutProf: {}, profMs: 0, a1Collapsed: 0, cbLate: {}, l1Skipped: {}, l1Restored: 0, l1Ran: {}, s1Skipped: 0, s1Ran: 0,
      r4Capable: 0, r4Reasons: {}, r4: 0, r4Fallback: 0, r4Ms: [], r4PaintMs: [], loaf: 0, server: {},
      srvCalls: [], clicks: {}, k1Deferred: 0, priceExtVisible: null,
      net: {}, netCalls: [], netSync: 0, netSyncMs: 0, netProto: {}, t1Hit: 0, t1Store: 0, o1Marked: 0, q1Deferred: 0, q1MaxWait: 0, b3Runs: 0, b3Dropped: 0, b3Ms: 0, j1Fast: 0, j1Real: 0, j1Blocked: 0, j1Keys: 0, j2Fast: 0, j2Real: 0, i1Deferred: 0, i1MaxWait: 0, b1Deferred: 0, b2: false, inputs: [], inputAgg: {},
  });
  const stats = Object.assign(freshStats(), (S && S.stats) || {});
  const events = (S && S.events) || [];
  let lastPatch = (S && S.lastPatch) || null;
  const learnSaved = GM_getValue(K.learn, null);
  const learn = learnSaved && learnSaved.v === 2 ? learnSaved : { v: 2, hideCls: {}, visCls: {}, txtHideCls: {}, txtVisCls: {}, ws: {} };
  let patchStatus = 'wartet auf menu_widget.js';
  let patchNotes = [];
  let utilsNotes = [];
  let utilsStatus = 'wartet auf menu_utils.js';
  let templateNames = [];
  const have = {};
  let errorsThisPage = 0;
  let saveTimer = null;
  let apiFactory = null, apiCache = null;
  let panelNote = null;
  // C7: innerText-Cache je Meldungszeile
  const MCACHE_CAP = 1500;
  const mcache = new Map();          // nur noch im Speicher (C7 stillgelegt)
  let learnDirty = false, dDirty = false;
  function c7Key(el) { const h = el.innerHTML; return fnv(el.className + '|' + h) + ':' + h.length; }
  // C12: Einklapp-Entscheidung je Meldungszeile (Schlüssel: Klasse + HTML vor der Bearbeitung)
  const DCACHE_CAP = 4000;
  const dcache = new Map(Object.entries((() => { const m = GM_getValue('ocafast5.dcache', null); return m && m.v === 1 ? m.e : {}; })()));
  function dKey(li) { const h = li.innerHTML; return fnv(li.className + '|' + h) + ':' + h.length; }
  function dStore(k, v) { if (dcache.has(k)) return; dcache.set(k, v ? 1 : 0); dDirty = true; while (dcache.size > DCACHE_CAP) dcache.delete(dcache.keys().next().value); }
  function c7Store(k, v) {
    if (mcache.has(k)) return;
    mcache.set(k, v); stats.c7Store++;
    while (mcache.size > MCACHE_CAP) mcache.delete(mcache.keys().next().value);
  }

  function snapshot() {
    return { version: VERSION, stats, events, lastPatch };
  }
  function flushNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try {
      ['reloadMs', 'fastMs', 'fastPaintMs', 'r1Ms', 'r1PaintMs', 'shadowCapableReloadMs', 'cmpFastMs', 'cmpReloadMs'].forEach((k) => { if (stats[k].length > 500) stats[k] = stats[k].slice(-500); });
      if (stats.srvCalls.length > 300) stats.srvCalls = stats.srvCalls.slice(-300);
      if (stats.netCalls.length > 300) stats.netCalls = stats.netCalls.slice(-300);
      [stats.reloadByOpts, stats.reloadPaintByOpts, stats.updatePaintByOpts].forEach((m) => Object.keys(m).forEach((k) => { if (m[k].length > 300) m[k] = m[k].slice(-300); }));
      while (events.length > EVENT_CAP) { events.shift(); stats.evDropped++; }
      GM_setValue(K.log, snapshot());
      if (learnDirty) { learnDirty = false; GM_setValue(K.learn, learn); }
      if (dDirty) { dDirty = false; GM_setValue('ocafast5.dcache', { v: 1, e: Object.fromEntries(dcache) }); }
    } catch (e) { /* ignore */ }
  }
  function persist() {
    if (saveTimer) return;
    saveTimer = ST(() => { saveTimer = null; RIC(() => flushNow(), { timeout: 2000 }); }, 2000);
  }
  const OPT_LABEL = { fast: 'F', fx: 'C1', liText: 'C2', vis: 'C3', contain: 'C4', c5: 'C5', c6: 'C6', c7: 'C7', c8: 'C8', c9: 'C9', c10: 'C10', c12: 'C12', c13: 'C13', z1: 'Z1', z2: 'Z2', r5: 'R5', n1: 'N1', a1: 'A1', p1: 'P1', j1: 'J1', j2: 'J2', i1: 'I1', b1: 'B1', b2: 'B2', b3: 'B3', t1: 'T1', o1: 'O1', q1: 'Q1', d1: 'D1', d2: 'D2', d3: 'D3', l1: 'L1', s1: 'S1', r1: 'R1', r2: 'R2', r3: 'R3', r4: 'R4', k1: 'K1' };
  let keyCache = null;
  function invalidateKey() { keyCache = null; }
  const optsKey = () => keyCache || (keyCache = (mode === 'on'
    ? Object.keys(OPT_LABEL).filter((k) => opts[k] && avail[k] !== false).map((k) => OPT_LABEL[k]).join('+') || 'keine'
    : (mode === 'compare' ? 'Vergleich' : 'original')));
  function logEvent(e) { e.t = new Date().toISOString(); e.mode = mode; if (!e.opts) e.opts = optsKey(); e.page = W.location.pathname.slice(-40); events.push(e); persist(); refreshPanel(); }
  const inc = (map, k, n) => { map[k] = (map[k] || 0) + (n || 1); };
  const uniq = (a) => [...new Set(a)];
  const countBy = (a) => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
  const pushByOpts = (map, ms, key) => { const k = key || optsKey(); (map[k] = map[k] || []).push(r1(ms)); };
  // Prüfsumme (OCA-Versionserkennung, Cache-Schlüssel)
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
  let mwSrc = '', muSrc = '', mwHash = null, muHash = null;

  // ---------------------------------------------------------------------------
  // 1a. menu_widget.js source patch
  // ---------------------------------------------------------------------------
  const CORE_LOCAL = ['processUpdates', 'cpUpdateSpec', 'getChoicePoint', 'getWidgetData', 'getOptions', 'reload'];
  const CORE_ANY = ['needsRefresh', 'handleDeltas'];
  const NAMES = ['getChoicePoint', 'cpUpdateSpec', 'needsRefresh', 'updateObject', 'handleDeltas', 'reload', 'load', 'getWidgetData', 'getOptions',
    'showChoiceMessages', 'showChoiceMessagesAll', 'showItemMessages', 'showItemMessagesAll', 'applyDateFilter', 'show_custom_products',
    'show_extended_products', 'show_limited_products', 'process_showmore', 'loadTAA', 'loadCost', 'loadPrice', 'loadleadtime', 'loadCarbonFootprint',
    'addDetail', 'addAdHoc', 'searchAdHoc', 'displaySelectionCount', 'updateTableBackground', 'attachEventsAdhoc', 'setItemPrevVals', 'showHideAdHoc',
    'showHideChoice', 'showHideSection', 'mapElements', 'refreshTable', 'restoreViewMore', 'preProcessMessages', 'resize', 'searchInMenu', 'expandAll',
    'changeToggleImage', 'scrollToVisible', 'preprocessChoicePoint'];
  const WRAP = ['load', 'reload', 'addDetail', 'addAdHoc', 'searchAdHoc', 'displaySelectionCount', 'updateTableBackground', 'attachEventsAdhoc',
    'setItemPrevVals', 'refreshTable', 'loadTAA', 'loadCost', 'loadPrice', 'loadleadtime', 'loadCarbonFootprint', 'resize', 'mapElements',
    'showChoiceMessagesAll', 'showItemMessagesAll', 'attachEvents', 'show_custom_products', 'show_extended_products', 'process_showmore',
    'preprocessChoicePoint', 'showSectionMessagesAll', 'showHideAllFromStoredValues', 'applyDateFilter', 'restoreViewMore', 'searchInMenu',
    'showHideSection', 'showHideChoice', 'expandAll', 'changeToggleImage', 'scrollToVisible', 'showHideAdHoc'];
  const LEAKS = [
    ['$(window).on("keydown",function(event){', '$(window)', 'wkd'],
    ['$("#extended_overview_menu").on("mousemove",function(event){', '$("#extended_overview_menu")', 'emm'],
    ['$("#extended_overview_menu").on("click",".view-btn",function(evt){', '$("#extended_overview_menu")', 'evb'],
    ['$(".nav_to_wizard").on("click",function(){', '$(".nav_to_wizard")', 'nav'],
    ['$("#imgToolTip").on({', '$("#imgToolTip")', 'itt'],
    ['self.find("a.err-lnk").on("click",', 'self.find("a.err-lnk")', 'err'],
    ['self.find("tr.section_header").on("click",wrapFnWithBlock(function(){var uid=this.id.substr("section_header_".length),section=widgetData.cp.uidToSection[uid];if(uid==="adhoc_section")', 'self.find("tr.section_header")', 'ash'],
    ['self.find(".section_msg_toggle_adhoc").on("click",', 'self.find(".section_msg_toggle_adhoc")', 'amt'],
  ];
  const WRAPSHOW = '$(item.tr).closest(".uavailableTable_tr").show()';
  const hasFn = (src, n) => src.indexOf('function ' + n + '(') >= 0;
  const utilsHas = (n) => !!(W.menu_utils && typeof W.menu_utils[n] === 'function');
  let p3Done = false, p4Done = false, p7Done = 0, leakSites = 0, p13Done = false, p9Done = 0;

  function patchLeaks(src, list, notes, label) {
    let total = 0; const per = [];
    list.forEach(([needle, obj, key]) => {
      const parts = src.split(needle);
      if (parts.length < 2) return;
      let out = parts[0];
      for (let i = 1; i < parts.length; i++) out += 'window.__ocaFast.d1(' + obj + ',"' + key + i + '")' + needle.slice(obj.length) + parts[i];
      src = out; total += parts.length - 1; per.push(key + '×' + (parts.length - 1));
    });
    notes.push(label + ': ' + total + ' (' + per.join(', ') + ')' + (total ? ': ok' : ''));
    return { src, total };
  }

  function patchSource(src) {
    const missing = CORE_LOCAL.filter((n) => !hasFn(src, n));
    if (missing.length) throw new Error('Kernfunktionen nicht gefunden: ' + missing.join(', '));
    const missAny = CORE_ANY.filter((n) => !hasFn(src, n) && !utilsHas(n));
    if (missAny.length) throw new Error('weder lokal noch in menu_utils: ' + missAny.join(', '));
    const PU = 'function processUpdates(';
    if (src.split(PU).length !== 2) throw new Error('processUpdates nicht eindeutig gefunden');
    mwSrc = src; mwHash = fnv(src) + ':' + src.length;
    templateNames = uniq(Array.from(src.matchAll(/maui\.template\.apply\(\s*["'`]([^"'`]+)["'`]/g)).map((m) => m[1]));
    NAMES.forEach((n) => {
      const calledViaUtils = src.indexOf('menu_utils.' + n + '(') >= 0;
      have[n] = calledViaUtils && utilsHas(n) ? 'utils' : hasFn(src, n) ? 'local' : utilsHas(n) ? 'utils' : null;
    });
    let out = src;
    let wrapped = 0;
    WRAP.forEach((n) => {
      const a = 'function ' + n + '(';
      if (out.split(a).length - 1 !== 1) return;
      out = out.replace(a, 'function ' + n + '(){return window.__ocaFast.call("' + n + '",__ocaO_' + n + ',this,arguments)}function __ocaO_' + n + '(');
      wrapped++;
    });
    patchNotes.push('P5 Messpunkte lokal: ' + wrapped + ': ok');
    const localNames = NAMES.filter((n) => hasFn(src, n));
    const api = ';try{window.__ocaFast.setApi(__ocaFast_API)}catch(e){};function __ocaFast_API(){return{orig:__ocaOrig_processUpdates,' +
      'classForStatus:typeof classForStatus!=="undefined"?classForStatus:null,dataTag:typeof dataTag!=="undefined"?dataTag:"menu_widget_data",' +
      'collapsible:function(){return typeof collapsible_messages_enabled!=="undefined"?collapsible_messages_enabled:true},' +
      'hpeRec:function(){return typeof HPERECOMMENDED!=="undefined"?HPERECOMMENDED:undefined},' + localNames.map((n) => n + ':' + n).join(',') + '}}' +
      'function processUpdates(delta,self){var F=window.__ocaFast;if(F&&F.process)return F.process(delta,self,__ocaFast_API());return __ocaOrig_processUpdates(delta,self)}';
    out = out.replace(PU, api + 'function __ocaOrig_processUpdates(');
    patchNotes.push('P1 processUpdates: ok');
    const U = 'update:function(updateData){';
    if (out.split(U).length === 2) { out = out.replace(U, U + 'try{window.__ocaFast&&window.__ocaFast.onUpdate&&window.__ocaFast.onUpdate(updateData,this)}catch(e){}'); patchNotes.push('P2 update: ok'); }
    else patchNotes.push('P2 update: nicht gefunden');
    const c3 = out.split('list_item.innerText').length - 1;
    if (c3) { out = out.split('list_item.innerText').join('window.__ocaFast.liText(list_item)'); patchNotes.push('P3 Meldungstext (lokal): ok'); p3Done = true; }
    const VIS = '$(this).css("display")!="none"';
    const c4 = out.split(VIS).length - 1;
    if (c4) { out = out.split(VIS).join('window.__ocaFast.vis(this)'); patchNotes.push('P4 Sichtbarkeit (lokal): ok'); p4Done = true; }
    const c7 = out.split(WRAPSHOW).length - 1;
    if (c7) { out = out.split(WRAPSHOW).join('window.__ocaFast.showWrap(item.tr)'); patchNotes.push('P7 Gruppen-Sichtbarkeit (lokal): ' + c7 + ': ok'); p7Done += c7; }
    else patchNotes.push('P7 Gruppen-Sichtbarkeit (lokal): 0');
    const STAB1 = 'toStabilize&&(savedVPos=toStabilize.offset().top-$(window).scrollTop())';
    const STAB2 = '$("#menu_content > div.menu_table").scrollTop($("#menu_content > div.menu_table").scrollTop()+(toStabilize.offset().top-$(window).scrollTop()-savedVPos))';
    let p8 = 0;
    if (out.split(STAB1).length === 2) { out = out.replace(STAB1, 'window.__ocaFast.timed("stabilize:vorher",function(){' + STAB1 + '})'); p8++; }
    if (out.split(STAB2).length === 2) { out = out.replace(STAB2, 'window.__ocaFast.timed("stabilize:nachher",function(){' + STAB2 + '})'); p8++; }
    patchNotes.push('P8 Scroll-Stabilisierung: ' + p8 + (p8 === 2 ? ': ok' : ''));
    const lk = patchLeaks(out, LEAKS, patchNotes, 'P6 Leck-Stellen');
    out = lk.src; leakSites += lk.total;
    // P9 (B3): Toggle-Handler ohne blockUI
    const B3_RX = /((?:self\.find\("(?:tr\.section_header|\.section_msg_toggle|\.section_msg_toggle_adhoc)"\)|self\.find\("tr\.choice_column_titles"\)\.not\("\.adhoc_column_titles"\))(?:,"[a-z0-9]+"\))?\.on\("click",)wrapFnWithBlock\(/g;
    out = out.replace(B3_RX, (m, a) => { p9Done++; return a + 'window.__ocaFast.nb(wrapFnWithBlock,'; });
    patchNotes.push('P9 Toggles ohne Ladesperre: ' + p9Done + (p9Done ? ': ok' : ''));
    return out;
  }

  // ---------------------------------------------------------------------------
  // 1b. menu_utils runtime patch (object methods)
  // ---------------------------------------------------------------------------
  const UTIL_WRAP = ['refreshTable', 'showChoiceMessagesAll', 'showItemMessagesAll', 'show_extended_products', 'show_limited_products',
    'process_showmore', 'preprocessChoicePoint', 'showSectionMessagesAll', 'applyDateFilter', 'applyFilters', 'updateTableBackground', 'handleDeltas'];
  const UTIL_CLOSURE = /\b(_getOptions|_getWidgetData|_getChoicePoint|wrapFnWithBlock|methods|getById|replaceById|thisSelector)\b/;

  function recompile(obj, name, edits) {
    const f = obj[name];
    if (typeof f !== 'function') return 'fehlt';
    let src = Function.prototype.toString.call(f);
    if (UTIL_CLOSURE.test(src)) return 'nutzt interne Variablen';
    let n = 0;
    for (const [a, b] of edits) { const c = src.split(a).length - 1; if (c) { src = src.split(a).join(b); n += c; } }
    if (!n) return 'Fundstelle nicht gefunden';
    let g = null;
    try { g = (0, W.eval)('(' + src + ')\n//# sourceURL=oca-fast/menu_utils.' + name + '.js'); } catch (e) { /* shorthand method */ }
    if (typeof g !== 'function') { try { g = (0, W.eval)('({' + src + '})')[name]; } catch (e) { return 'Kompilierung: ' + String(e.message || e).slice(0, 80); } }
    if (typeof g !== 'function') return 'Kompilierung ergab keine Funktion';
    obj[name] = g;
    return n;
  }

  function installUtils(u) {
    if (!u || typeof u !== 'object' || u.__ocaFast || mode === 'off') return;
    u.__ocaFast = true;
    utilsNotes = [];
    try { muSrc = Object.keys(u).filter((k) => typeof u[k] === 'function').map((k) => k + ':' + Function.prototype.toString.call(u[k])).join('\n'); muHash = fnv(muSrc) + ':' + muSrc.length; } catch (e) { /* ignore */ }
    try {
      const r3x = recompile(u, 'showChoiceMessages', [['list_item.innerText', 'window.__ocaFast.liText(list_item)']]);
      utilsNotes.push('U-P3 Meldungstext: ' + (typeof r3x === 'number' ? r3x + ': ok' : r3x)); if (typeof r3x === 'number') p3Done = true;
      const r4x = recompile(u, 'refreshTable', [['$(this).css("display")!="none"', 'window.__ocaFast.vis(this)'],
        ['currentTr.find("table .choice_header_msg ").css("display")!="none"', 'window.__ocaFast.visFirst(currentTr.find("table .choice_header_msg "))'],
        [WRAPSHOW, 'window.__ocaFast.showWrap(item.tr)']]);
      utilsNotes.push('U-P4/P7 Sichtbarkeit: ' + (typeof r4x === 'number' ? r4x + ': ok' : r4x));
      if (typeof r4x === 'number') { p4Done = true; if (Function.prototype.toString.call(u.refreshTable).indexOf('__ocaFast.showWrap') >= 0) p7Done++; }
      const r13 = recompile(u, 'showSectionMessages', [['msgDiv.show();', 'window.__ocaFast.showEl(msgDiv);']]);
      utilsNotes.push('U-P13 Abschnittsmeldungen: ' + (typeof r13 === 'number' ? r13 + ': ok' : r13)); if (typeof r13 === 'number') p13Done = true;
      const r6x = recompile(u, 'updateTableBackground', [['$("#imgToolTip").on({', 'window.__ocaFast.d1($("#imgToolTip"),"ittU").on({']]);
      utilsNotes.push('U-P6 #imgToolTip: ' + (typeof r6x === 'number' ? r6x + ': ok' : r6x)); if (typeof r6x === 'number') leakSites += r6x;
      let w = 0;
      UTIL_WRAP.forEach((n) => {
        const orig = u[n];
        if (typeof orig !== 'function' || orig.__ocaW) return;
        const wr = function () { return W.__ocaFast.call(n, orig, this, arguments); };
        wr.__ocaW = true; u[n] = wr; w++;
      });
      utilsNotes.push('U-P5 Messpunkte: ' + w + ': ok');
      utilsStatus = 'aktiv';
    } catch (e) { utilsStatus = 'Fehler: ' + String(e && e.message || e).slice(0, 120); }
    computeAvail();
    recordPatch();
    refreshPanel();
  }

  function hookUtils() {
    if (Object.prototype.hasOwnProperty.call(W, 'menu_utils')) { if (W.menu_utils) installUtils(W.menu_utils); else utilsStatus = 'menu_utils leer'; return; }
    let cur;
    try {
      Object.defineProperty(W, 'menu_utils', {
        configurable: true, enumerable: true,
        get() { return cur; },
        set(v) { cur = v; try { installUtils(v); } catch (e) { /* ignore */ } },
      });
    } catch (e) { utilsStatus = 'Hook nicht möglich'; }
  }

  function wrapTemplate() {
    try {
      const T = W.maui && W.maui.template;
      if (!T || T.__ocaFast || typeof T.apply !== 'function') return;
      const orig = T.apply;
      T.apply = function (name, data) {
        if (name !== 'menu_widget' && name !== 'menu_widget_choice') return orig.call(this, name, data);
        const t = now();
        try {
          if (name === 'menu_widget' && !r1Rendering && data && data.widgetData) lastMenuData = data;
          return orig.call(this, name, data);
        } finally { recStep('tpl:' + name, now() - t); }
      };
      T.__ocaFast = true;
    } catch (e) { /* ignore */ }
  }

  function computeAvail() {
    const H = (n) => !!have[n];
    const L = (n) => have[n] === 'local' || (have[n] === 'utils' && W.menu_utils && W.menu_utils[n] && W.menu_utils[n].__ocaW);
    setAvail('liText', p3Done, 'Meldungstext-Stelle (innerText) nicht patchbar');
    setAvail('vis', p4Done, 'Sichtbarkeits-Stelle (css display) nicht patchbar');
    setAvail('c5', p7Done > 0, 'Gruppen-Sichtbarkeit (.show) nicht gefunden');
    setAvail('d1', leakSites > 0, 'keine Leck-Stelle gefunden');
    setAvail('d2', have.addDetail === 'local' && have.addAdHoc === 'local', 'addDetail/addAdHoc nicht lokal');
    setAvail('r3', L('showChoiceMessagesAll') && L('showItemMessagesAll') && have.showHideSection === 'local' && have.showHideChoice === 'local', 'Meldungs-/Aufklappfunktionen nicht hookbar');
    setAvail('r2', have.reload === 'local' && H('resize'), 'reload/resize fehlt');
    setAvail('r1', H('mapElements') && H('showHideChoice') && H('showChoiceMessages') && H('preProcessMessages'), 'mapElements/showHideChoice/Meldungsfunktionen fehlen');
    setAvail('fast', H('handleDeltas'), 'handleDeltas fehlt');
    setAvail('c6', have.changeToggleImage === 'local', 'changeToggleImage nicht lokal');
    setAvail('c7', p3Done, 'Meldungstext-Stelle (innerText) nicht patchbar');
    setAvail('c8', have.resize === 'local', 'resize nicht lokal');
    setAvail('c9', have.scrollToVisible === 'local', 'scrollToVisible nicht lokal');
    setAvail('d3', H('handleDeltas') && H('updateObject') && have.reload === 'local', 'handleDeltas/updateObject/reload fehlen');
    setAvail('c10', L('showChoiceMessagesAll'), 'showChoiceMessagesAll nicht hookbar');
    setAvail('c12', L('showChoiceMessagesAll'), 'braucht C10');
    setAvail('z1', true, '');
    setAvail('c13', p13Done, 'showSectionMessages nicht patchbar');
    setAvail('r5', H('handleDeltas'), 'handleDeltas fehlt');
    setAvail('n1', true, ''); setAvail('p1', true, '');
    setAvail('a1', have.showHideSection === 'local', 'showHideSection nicht lokal');
    setAvail('z2', true, '');
    ['j1', 'j2', 'i1', 'b1', 'b2'].forEach((k) => setAvail(k, true, ''));
    ['t1', 'o1', 'q1'].forEach((k) => setAvail(k, true, ''));
    setAvail('b3', p9Done > 0, 'Toggle-Handler (wrapFnWithBlock) nicht gefunden');
    setAvail('l1', ['loadTAA', 'loadCost', 'loadPrice', 'loadleadtime', 'loadCarbonFootprint'].some((n) => have[n] === 'local'), 'Loader nicht lokal');
    setAvail('s1', have.searchAdHoc === 'local', 'searchAdHoc nicht lokal');
    setAvail('r4', H('updateObject') && H('preprocessChoicePoint') && avail.r1 !== false, 'updateObject/preprocessChoicePoint fehlen');
    RETIRED.forEach((k) => setAvail(k, false, 'in 0.5 entfernt'));
    apiCache = null;
  }

  // OCA-Versionserkennung: geänderter Code -> zurück auf Profil "Wie 0.3"
  function verCheck() {
    if (!mwHash) return;
    const curV = { mw: mwHash, mu: muHash || 'none' };
    const prev = GM_getValue(K.ver, null);
    if (prev && (prev.mw !== curV.mw || prev.mu !== curV.mu)) {
      stats.versionChanged++;
      GM_setValue(K.optsPrev, Object.assign({}, opts));
      Object.assign(opts, PROFILE_03); GM_setValue(K.opts, opts); invalidateKey();
      logEvent({ decision: 'oca-version-changed', prev, now: curV });
      panelNote = 'OCA-Code hat sich geändert – Profil „Wie 0.3“ aktiv. „Schalter zurück“ stellt die vorherigen wieder her.';
    }
    GM_setValue(K.ver, curV);
  }

  // letzter Patch-Stand wird im Protokoll gespeichert (Export von jeder Seite aussagekräftig)
  function recordPatch() {
    if (patchStatus.indexOf('wartet') === 0 && utilsStatus.indexOf('wartet') === 0) return;
    lastPatch = { at: new Date().toISOString(), page: W.location.pathname, patchStatus, patchNotes: patchNotes.slice(), utilsStatus, utilsNotes: utilsNotes.slice(),
      have: Object.assign({}, have), avail: Object.assign({}, avail), availWhy: Object.assign({}, availWhy), templateNames: templateNames.slice(),
      ocaVersion: { menu_widget: mwHash, menu_utils: muHash } };
    persist();
  }

  function installHook() {
    hookUtils();
    if (Object.prototype.hasOwnProperty.call(W, 'menu_widget')) { patchStatus = 'zu spät – menu_widget.js war schon geladen (F5)'; return; }
    let current;
    try {
      Object.defineProperty(W, 'menu_widget', {
        configurable: true, enumerable: true,
        get() { return current; },
        set(fn) {
          current = fn;
          if (typeof fn !== 'function' || fn.__ocaFast) return;
          if (W.menu_utils && !W.menu_utils.__ocaFast) installUtils(W.menu_utils);
          try {
            patchNotes = [];
            const src = Function.prototype.toString.call(fn);
            const patched = (0, W.eval)('(' + patchSource(src) + ')\n//# sourceURL=oca-fast/menu_widget.patched.js');
            if (typeof patched !== 'function') throw new Error('Kompilierung ergab keine Funktion');
            patched.__ocaFast = true;
            current = patched;
            patchStatus = 'aktiv';
            wrapTemplate();
            try { verCheck(); } catch (e) { /* ignore */ }
          } catch (e) {
            current = fn;
            patchStatus = 'nicht aktiv (Original läuft): ' + String(e && e.message || e).slice(0, 200);
            logEvent({ decision: 'patch-failed', error: patchStatus });
          }
          computeAvail();
          recordPatch();
          refreshPanel();
        },
      });
    } catch (e) { patchStatus = 'Hook nicht möglich: ' + String(e.message || e).slice(0, 120); }
  }

  // ---------------------------------------------------------------------------
  // 1c. API: lokale Funktionen + menu_utils-Adapter
  // ---------------------------------------------------------------------------
  function getApi() {
    if (apiCache) return apiCache;
    if (!apiFactory) return null;
    const raw = apiFactory();
    const A = Object.assign({}, raw);
    const Uo = () => W.menu_utils;
    NAMES.forEach((n) => {
      if (have[n] === 'utils' && utilsHas(n)) A[n] = function () { const u = Uo(); return u[n].apply(u, arguments); };
    });
    const isU = (n) => have[n] === 'utils';
    if (isU('applyDateFilter')) A.applyDateFilter = (self, wd) => Uo().applyDateFilter(self, raw.dataTag, wd);
    if (isU('showChoiceMessages')) A.showChoiceMessages = (c, coll) => Uo().showChoiceMessages(c, coll === undefined ? raw.collapsible() : coll);
    if (isU('showChoiceMessagesAll')) A.showChoiceMessagesAll = (self, wd, coll) => Uo().showChoiceMessagesAll(self, wd, coll === undefined ? raw.collapsible() : coll);
    if (!A.classForStatus && Uo() && Uo().getClassForStatus) A.classForStatus = Uo().getClassForStatus();
    const scmOrig = A.showChoiceMessages;
    if (scmOrig) A.showChoiceMessages = (c, coll) => (act('c10') ? c10Render([c], coll === undefined ? raw.collapsible() : coll) : scmOrig(c, coll));
    if (isU('preprocessChoicePoint')) A.preprocessChoicePoint = (cp, o) => Uo().preprocessChoicePoint(cp, o);
    A.has = (n) => typeof A[n] === 'function';
    apiCache = A;
    return A;
  }

  // ---------------------------------------------------------------------------
  // 2. Delta analysis: real vs. no-op, optional pruning, affected choices
  // ---------------------------------------------------------------------------
  // eq(old, new): new ⊆ old (OCA hängt eigene Felder an Modellobjekte an; die ignorieren wir)
  function eq(a, b, d) {
    if (a === b) return true;
    if (d > 10 || a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(b)) {
      if (!Array.isArray(a) || a.length !== b.length) return false;
      for (let i = 0; i < b.length; i++) if (!eq(a[i], b[i], d + 1)) return false;
      return true;
    }
    for (const k in b) if (!eq(a[k], b[k], d + 1)) return false;
    return true;
  }
  const isEmpty = (o) => { for (const k in o) return false; return true; };
  const getById = (arr, id) => { if (!arr) return undefined; for (let i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) return arr[i]; return undefined; };

  function analyze(spec, cp, f, prune) {
    const real = [], noop = [], unknown = [], choices = new Set();
    (function walk(sp, obj, d, path, choice) {
      for (const k in d) {
        const d1 = d[k]; const field = sp.fields && sp.fields[k];
        const p = path ? path + '.' + k : k;
        if (!field) { unknown.push(p); continue; }
        if (!d1 || typeof d1 !== 'object') { real.push(p + '(?)'); if (choice) choices.add(choice); continue; }
        if (d1.n !== undefined) {
          if (obj && eq(obj[k], d1.n, 0)) { noop.push(p); if (prune) delete d[k]; }
          else { real.push(k === 'messages' && obj && path.endsWith('items[]') && !obj.available ? p + '(unavailable)' : p); if (choice) choices.add(choice); }
        } else if (d1.f !== undefined) {
          walk(field, obj ? obj[k] : undefined, d1.f, p, choice);
          if (prune && isEmpty(d1.f)) delete d[k];
        } else if (d1.i) {
          const arr = obj ? obj[k] : undefined;
          for (const id in d1.i) {
            const d2 = d1.i[id] && d1.i[id].u;
            if (!d2) { real.push(p + '[](insert/delete)'); continue; }
            if (d2.n !== undefined) { real.push(p + '[](replace)'); continue; }
            const child = getById(arr, id);
            walk(field, child, d2.f || {}, p + '[]', p === 'sections[].sectionElements' ? child : choice);
            if (prune && d2.f && isEmpty(d2.f)) delete d1.i[id];
          }
          if (prune && isEmpty(d1.i)) delete d[k];
        } else {
          if (obj && obj[k] === undefined) { noop.push(p + '(deleted)'); if (prune) delete d[k]; }
          else { real.push(k === 'messages' && obj && path.endsWith('items[]') && !obj.available ? p + '(deleted)(unavailable)' : p + '(deleted)'); if (choice) choices.add(choice); }
        }
      }
    })(spec, cp, f, '', null);
    const unsafe = real.filter((l) => !SAFE_FIELDS.has(l));
    const r1Capable = unsafe.length > 0 && unsafe.every((l) => l.indexOf(P) === 0 && l.indexOf('[](') < 0 && l.indexOf('(?)') < 0) && choices.size > 0;
    return { real, noop, unknown, unsafe, safe: unsafe.length === 0, choices: [...choices].filter(Boolean), r1Capable };
  }

  // ---------------------------------------------------------------------------
  // 3. Targeted update helpers
  // ---------------------------------------------------------------------------
  function statusHandlerFor(API) {
    return function (o) {
      const el = o && o.status_img;
      if (!el) return;
      const keep = Array.from(el.classList).filter((c) => !/^img-/.test(c));
      el.className = [API.classForStatus && API.classForStatus[o.status]].concat(keep).filter(Boolean).join(' ');
    };
  }
  // Meldungen einer Auswahl neu aufbauen: altes div entfernen (OCA bindet Klicks sonst doppelt), Anzeige erhalten
  function rebuildChoiceMsg(c, API, coll) {
    const $ = W.jQuery;
    const old = $(c.header_tr).find('div.choice_messages');
    const disp = old.length ? old[0].style.display : null;
    old.remove();
    API.showChoiceMessages(c, coll);
    const nd = $(c.header_tr).find('div.choice_messages');
    if (nd.length) nd[0].style.display = disp != null ? disp : (c.titles_tr ? c.titles_tr.style.display : '');
  }
  // Z1: Zähler-Aktualisierung nach dem nächsten Bild (je Zähler + Feld nur der letzte Wert)
  const z1q = new Map(); let z1Timer = false;
  function z1Flush() {
    z1Timer = false;
    const t = now();
    const items = [...z1q.values()]; z1q.clear();
    for (const it of items) for (const f in it.calls) { try { it.calls[f](); stats.z1Flushed++; } catch (e) { /* wie Original */ } }
    const d = now() - t; stats.z1Ms = r1(stats.z1Ms + d); recStep('z1:flush', d);
  }
  function wrapCounters(spec) {
    try {
      const C = spec.fields.sections.fields.counters;
      if (!C || !C.fields) return;
      ['sliderPosition', 'currentValue', 'minValue', 'maxValue'].forEach((f) => {
        const fld = C.fields[f]; if (!fld || typeof fld.handler !== 'function') return;
        const h = fld.handler;
        fld.handler = function (o) {
          const self = this, args = arguments;
          let e = z1q.get(o); if (!e) { e = { calls: {} }; z1q.set(o, e); }
          if (act('z2') && o && o.my_div && o.my_div.jquery) wrapCounterPlugin(Object.getPrototypeOf(o.my_div));
          e.calls[f] = () => h.apply(self, args);
          stats.z1Deferred++;
          if (!z1Timer) { z1Timer = true; RAF(() => ST(z1Flush, 0)); }
        };
      });
    } catch (e) { /* Struktur anders -> Original */ }
  }
  function wrapSpec(spec, self, API) {
    const sh = statusHandlerFor(API);
    if (act('z1')) wrapCounters(spec);
    try {
      if (spec.fields.status) spec.fields.status.handler = sh;
      const sec = spec.fields.sections.fields;
      if (sec.status) sec.status.handler = sh;
      const ch = sec.sectionElements.fields;
      if (ch.status) ch.status.handler = sh;
      const fld = ch.messages;
      const h = fld.handler;
      if (!h) return;
      fld.handler = function (o) {
        if (o && o.uid) r3.pendingMsg.delete(o.uid);
        if (o && o.header_tr && API.getOptions(self).show_choice_messages) {
          if (API.has('preProcessMessages') && o.messages) API.preProcessMessages(o.messages);
          rebuildChoiceMsg(o, API);
          return undefined;
        }
        return h.apply(this, arguments);
      };
    } catch (e) { /* structure changed -> unwrapped handlers */ }
  }
  // Modell-Varianten der OCA-Handler: nur das, was das Original vor dem Reload am Modell ändert
  // level 'choice' (R1): nur Auswahl-/Positionsebene ersetzen, obere Ebenen behalten DOM-Handler
  // level 'all'    (D3): alles ersetzen (DOM wird anschließend vom Reload neu gebaut)
  function modelOnlyHandlers(spec, API, self, level) {
    const opt = () => API.getOptions(self) || {};
    const pp = (m) => { if (m && API.has('preProcessMessages')) API.preProcessMessages(m); };
    const strip = (f) => { if (!f || !f.fields) return; for (const k in f.fields) { delete f.fields[k].handler; strip(f.fields[k]); } };
    const set = (node, h) => { if (node) node.handler = h; };
    const F = spec.fields, S = F.sections.fields, C = S.sectionElements.fields, I = C.items.fields;
    if (level === 'all') {
      strip(spec);
      set(F.explanatoryMessages, function (cp, f, v) { const sec = cp.uidToSection && cp.uidToSection.explanatoryMessages; if (!sec || !opt().show_section_messages) return; pp(v); sec.messages = v; });
      set(S.explanatoryMessages, function (sec) { if (!opt().show_section_messages) return; pp(sec.explanatoryMessages); sec.messages = sec.explanatoryMessages; });
      set(C.messages, function (ch, f, v) { if (!opt().show_choice_messages) return; pp(v); });
    } else strip(F.sections.fields.sectionElements);
    set(C.visible, function (ch, f, v) { const sh = v === undefined ? true : v; ch.show = sh && true; });
    set(I.selected_value, function (it, f, qty, d) { if (!it.tr) return; it.dnq_value = d && d.dnq_value !== undefined ? d.dnq_value.n : (it.dnq_value || 0); });
  }
  // Zeit je Handler (h:<Feldpfad>)
  function timeHandlers(spec) {
    (function walk(f, path) {
      if (!f || !f.fields) return;
      for (const k in f.fields) {
        const fld = f.fields[k], p = path ? path + '.' + k : k;
        if (typeof fld.handler === 'function' && !fld.handler.__ocaT) {
          const h = fld.handler;
          fld.handler = function () { const t = now(); try { return h.apply(this, arguments); } finally { recStep('h:' + p, now() - t); } };
          fld.handler.__ocaT = true;
        }
        walk(fld, p);
      }
    })(spec, '');
  }
  function stripChoiceHandlers(spec, API, self) {
    try { modelOnlyHandlers(spec, API, self, 'choice'); return true; } catch (e) { return false; }
  }
  // D3: Modell aktualisieren wie das Original, dann Reload – ohne die verworfenen DOM-Handler
  function deltaHas(d, key, depth) {
    if (!d || typeof d !== 'object' || (depth || 0) > 12) return false;
    for (const k in d) { if (k === key) return true; if (deltaHas(d[k], key, (depth || 0) + 1)) return true; }
    return false;
  }
  function d3Run(delta, self, API) {
    const spec = API.cpUpdateSpec(self);
    modelOnlyHandlers(spec, API, self, 'all');
    const cp = API.getChoicePoint(self);
    if (API.needsRefresh(spec, delta)) {
      if (delta.f) API.updateObject(cp, spec, delta.f);
      else if (delta.n) API.getWidgetData(self).cp = delta.n;
    } else if (delta.f) API.handleDeltas(cp, spec, delta.f);
    API.reload(self);
  }

  // C10: Meldungen in drei Durchgängen (schreiben – lesen – schreiben)
  function c10Render(choices, coll) {
    const $ = W.jQuery;
    const A = getApi();
    const cfs = (W.menu_utils && W.menu_utils.getClassForStatus) ? W.menu_utils.getClassForStatus() : (A && A.classForStatus);
    const work = [];
    for (const c of choices) {
      if (!c || !c.header_tr) continue;
      const headerTd = $(c.header_tr).find('td.choice_header');
      let msgDiv = headerTd.find('div.choice_messages');
      if (!c.messages || c.messages.length === 0) { if (msgDiv.length) msgDiv.empty(); continue; }
      if (!msgDiv.length) msgDiv = $('<div>').addClass('choice_messages').appendTo(headerTd);
      if (!$.fn.messageList) continue;
      msgDiv.empty().messageList({ style: 'ul', stateless: false, messages: c.messages, getSectionId: undefined, getInstanceId: undefined,
        switchSectionCallback: undefined, useIconFonts: true, iconClassByStatus: cfs });
      $('.menu-clic-tag', msgDiv).makeTooltip();
      if (coll) work.push({ msgDiv, lis: Array.from($('li', msgDiv)) });
    }
    if (!work.length) return;
    stats.c10Runs++;
    const useC12 = act('c12');
    if (useC12) {
      for (const w of work) w.keys = w.lis.map((li) => dKey(li));
      let missing = 0;
      for (const w of work) w.known = w.keys.map((k) => { const v = dcache.get(k); if (v === undefined) { missing++; return null; } return v; });
      if (!missing) {
        stats.c12Skipped++;
        for (const w of work) w.texts = w.lis.map((li, i) => ({ col: !!w.known[i], ex: li.querySelector('.menu-clic-sf') != null }));
        stats.c12Hit += work.reduce((a, w) => a + w.lis.length, 0);
        return c10Apply(work);
      }
    }
    // Wie beim Reload messen: dort sind Kopfzeile und Meldungsbereich beim Lesen sichtbar
    // (preprocessChoicePoint setzt show=true, versteckt wird erst danach). Inline versteckte
    // Elemente werden für den einen Lesedurchgang sichtbar gemacht und danach zurückgesetzt.
    const unhide = [];
    for (const w of work) {
      const div = w.msgDiv[0], tr = div.closest('tr');
      for (const el of [tr, div]) if (el && el.style.display === 'none') { unhide.push(el); el.style.display = ''; }
    }
    const t = now();
    try {
      for (const w of work) w.texts = w.lis.map((li, i) => {
        const ex = li.querySelector('.menu-clic-sf') != null;
        if (useC12 && w.known && w.known[i] != null) { stats.c12Hit++; return { col: !!w.known[i], ex }; }
        const tx = li.innerText.trim();
        const col = tx.includes('\n') && tx.split('\n').at(-1).trim().length > 2;
        if (useC12) { stats.c12Miss++; if (li.getClientRects().length) dStore(w.keys[i], col); }
        return { col, ex };
      });
    } finally { unhide.forEach((el) => { el.style.display = 'none'; }); }
    stats.c10ReadMs = r1(stats.c10ReadMs + now() - t);
    return c10Apply(work);
  }
  function c10Apply(work) {
    const $ = W.jQuery;
    for (const w of work) {
      w.lis.forEach((li, i) => {
        stats.c10Lis++;
        const { col, ex } = w.texts[i];
        if (col) {
          li.classList.add('collapsible-message-li');
          if (!ex) li.classList.add('collapsed-message');
          const lvl = li.querySelector('i');
          $(lvl).after('<i class="expand-btn" title="Expand/collapse message"></i>');
        }
      });
      w.msgDiv.off('click.ocaC10').on('click.ocaC10', '.collapsible-message-li', function (evt) {
        if (evt.target.classList.contains('menu-clic-sf')) return;
        const sel = W.getSelection(); const selection = sel.toString();
        const dragging = selection && $(sel && sel.focusNode && sel.focusNode.parentNode, this).length > 0;
        if (!dragging) this.classList.toggle('collapsed-message');
      }).on('click.ocaC10', '.menu-clic-sf:not(.dqe-disabled)', function () { $.fn.smart_form('callSmartForm'); });
    }
  }

  // L1: Spalteninhalte (inkl. jQuery-Handler) aus alten Zeilen in neue Zeilen verschieben
  const L1_CELLS = {
    loadTAA: ['td.item_taa', 'td.item_taaAlternate'],
    loadCost: ['.text_right_cost'],
    loadPrice: ['.text_right', '.item_price', '.item_price_extendedPrice', '.item_price_gb', '.item_price_deltaPrice'],
    loadleadtime: ['td.show_lead_time'],
    loadCarbonFootprint: ['.carbon_footprint_data'],
  };
  const L1_ALL = [].concat(...Object.values(L1_CELLS)).join(',');
  const l1 = { snap: null, ctx: null };
  function l1Cells(row, cache) {
    if (cache) { const c = cache.get(row); if (c) return c; }
    const all = row.querySelectorAll(L1_ALL);
    const occ = {}; const out = []; let last = null;
    for (let i = 0; i < all.length; i++) {
      const e = all[i];
      if (last && last.contains(e)) continue;          // Dokumentreihenfolge: verschachtelt liegt direkt hinter dem Äußeren
      last = e;
      const k = e.tagName + '.' + Array.from(e.classList).sort().join('.'); const n = occ[k] = (occ[k] || 0) + 1;
      out.push({ key: k + '#' + n, e });
    }
    if (cache) cache.set(row, out);
    return out;
  }
  function l1Take(rows, full) {
    const t = now();
    const map = new Map();
    for (const row of rows) {
      if (!row.id || row.classList.contains('adhoc_item_tr')) continue;
      const cells = {};
      for (const { key, e } of l1Cells(row)) {
        if (e.querySelector('._loading, .\\._loading')) { cells[key] = null; continue; }
        const frag = W.document.createDocumentFragment();
        while (e.firstChild) frag.appendChild(e.firstChild);
        cells[key] = frag;
      }
      map.set(row.id, cells);
    }
    recStep('l1:take', now() - t);
    return { map, full: !!full, colspanCh: W.jQuery('td.choice_header').attr('colspan'), colspanSec: W.jQuery('td.section_header').attr('colspan'),
      leadTitle: W.jQuery('.lead_time_header span.img-question').prop('title'), used: new Set(), cells: new WeakMap() };
  }
  // true = alle Zeilen für diesen Loader versorgt -> Loader kann entfallen
  function l1Restore(self, loader) {
    const snap = l1.snap; if (!snap) return false;
    const sels = L1_CELLS[loader]; const t = now();
    let ok = true, any = false;
    const rows = snap.rows || self[0].querySelectorAll('.content_area table .item_tr:not(.adhoc_item_tr), table.menu_table .item_tr:not(.adhoc_item_tr)');
    const seen = new Set();
    for (const row of rows) {
      if (seen.has(row)) continue; seen.add(row);
      const cells = l1Cells(row, snap.cells).filter(({ e }) => sels.some((sl) => e.matches(sl)));
      if (!cells.length) continue;
      const src = snap.map.get(row.id);
      if (!src) { if (snap.full || snap.rows) ok = false; continue; }
      for (const { key, e } of cells) {
        const f = src[key];
        if (f === undefined || f === null) { if (!snap.used.has(row.id + key)) ok = false; continue; }
        e.textContent = ''; e.appendChild(f); src[key] = undefined; snap.used.add(row.id + key); any = true; stats.l1Restored++;
      }
    }
    if (loader === 'loadleadtime' && ok) {
      if (snap.colspanCh != null) W.jQuery('td.choice_header').prop('colspan', snap.colspanCh);
      if (snap.colspanSec != null) W.jQuery('td.section_header').prop('colspan', snap.colspanSec);
      if (snap.leadTitle) W.jQuery('.lead_time_header span.img-question').prop('title', snap.leadTitle);
    }
    if (loader === 'loadCarbonFootprint' && ok) {
      try { W.jQuery('.carbon_footprint_header span.img-question').prop('title', W._.escape(W.locale.get('mw.carbonFootprintTooltip'))).makeTooltip(); } catch (e) { /* ignore */ }
    }
    recStep('l1:restore', now() - t);
    return ok && (any || !snap.full);
  }

  // L1: Sind Extended-/Delta-Preis-Spalten sichtbar? Einmal in Leerlaufzeit nach dem Aufbau prüfen.
  let priceCheckPending = false;
  function schedulePriceCheck(self) {
    if (priceCheckPending || !self || !self[0]) return;
    priceCheckPending = true;
    RIC(() => {
      priceCheckPending = false;
      try {
        const cells = self[0].querySelectorAll('.item_price_extendedPrice, .item_price_deltaPrice');
        let vis = false;
        for (let i = 0; i < cells.length && i < 30 && !vis; i++) if (cells[i].offsetParent !== null && cells[i].getClientRects().length) vis = true;
        if (stats.priceExtVisible !== vis) logEvent({ decision: 'price-columns', extendedOrDeltaVisible: vis, cells: cells.length });
        stats.priceExtVisible = vis;
      } catch (e) { /* ignore */ }
    }, { timeout: 4000 });
  }

  // R4: Strukturänderung nur innerhalb bestehender Auswahlen?
  function r4Plan(spec, cp, delta) {
    if (!delta || delta.n || !delta.f) return { ok: false, reason: 'komplett' };
    const choices = new Set(); let reason = null;
    (function walk(sp, obj, d, path, choice) {
      for (const k in d) {
        if (reason) return;
        const d1 = d[k], fld = sp.fields && sp.fields[k];
        const p = path ? path + '.' + k : k;
        if (!fld || !d1 || typeof d1 !== 'object') continue;
        if (d1.n !== undefined) { if (fld.needsRefresh && !choice) { reason = 'ersetzt:' + p; return; } if (choice) choices.add(choice); continue; }
        if (d1.f !== undefined) { walk(fld, obj && obj[k], d1.f, p, choice); continue; }
        if (d1.i) {
          for (const id in d1.i) {
            const u = d1.i[id] && d1.i[id].u;
            const child = getById(obj && obj[k], id);
            const isChoiceArr = p === 'sections.sectionElements';
            if (!u || u.n !== undefined) {
              if (choice) { choices.add(choice); continue; }
              reason = (u ? 'ersetzt:' : 'einfügen/löschen:') + p; return;
            }
            if (isChoiceArr && !child) { reason = 'unbekannte Auswahl'; return; }
            walk(fld, child, u.f || {}, p, isChoiceArr ? child : choice);
          }
          continue;
        }
        if (choice) choices.add(choice); else { reason = 'gelöscht:' + p; return; }
      }
    })(spec, cp, delta.f, '', null);
    if (reason) return { ok: false, reason };
    const list = [...choices].filter(Boolean);
    if (!list.length) return { ok: false, reason: 'keine Auswahl betroffen' };
    return { ok: true, choices: list };
  }

  // R5: Komplett-Ersatz -> Änderungsliste
  const R5_IGNORE = new Set(['uid', 'show', 'hasSelection', 'isDynamicSection', 'header_tr', 'status_img', 'titles_tr', 'tr', 'tr_detail', 'choice', 'section',
    'inSearch', 'inFilter', 'showDetail', 'hasNoneItem', 'required_calc', 'my_div', 'showMsg', 'uidToItem', 'uidToChoice', 'uidToSection', 'idToItem',
    'filters', 'extraColCount', 'searchTxt', 'status_img']);
  function looseEq(a, b, d) {
    if (a === b) return true;
    if (a == null || b == null) return a == b;
    if (typeof a !== 'object' || typeof b !== 'object') return String(a) === String(b);
    if (d > 12) return false;
    if (Array.isArray(b)) { if (!Array.isArray(a) || a.length !== b.length) return false; for (let i = 0; i < b.length; i++) if (!looseEq(a[i], b[i], d + 1)) return false; return true; }
    for (const k in b) { if (R5_IGNORE.has(k)) continue; if (!looseEq(a[k], b[k], d + 1)) return false; }
    return true;
  }
  const r5Key = (x) => (x == null ? null : (x.id != null ? x.id : x.name));
  function r5Convert(spec, oldCp, newCp, API) {
    let reason = null, fields = 0;
    const pp = (m) => { if (Array.isArray(m) && API.has('preProcessMessages')) API.preProcessMessages(m); };
    function diff(sp, o, n, path) {
      const f = {};
      if (!o || !n || typeof n !== 'object') { reason = 'objekt fehlt:' + path; return null; }
      for (const k in n) {
        if (reason) return null;
        if (R5_IGNORE.has(k)) continue;
        const fld = sp.fields && sp.fields[k], nv = n[k], ov = o[k], p = path ? path + '.' + k : k;
        if (!fld) {
          if (k === 'dnq_value' && /items\[\]$/.test(path)) { if (!looseEq(ov, nv, 0)) { f.dnq_value = { n: nv }; } continue; }
          if (k === 'title' && /counters\[\]$/.test(path)) continue;          // von preprocessChoicePoint gekürzt
          if (!looseEq(ov, nv, 0)) { reason = 'feld:' + p; return null; }
          continue;
        }
        if (fld.fields && Array.isArray(nv)) {
          if (!Array.isArray(ov) || ov.length !== nv.length) { reason = 'anzahl:' + p; return null; }
          const i = {};
          for (let j = 0; j < nv.length; j++) {
            const kn = r5Key(nv[j]), ko = r5Key(ov[j]);
            if (kn == null || kn !== ko) { reason = 'ids:' + p; return null; }
            const sub = diff(fld, ov[j], nv[j], p + '[]');
            if (reason) return null;
            if (sub && Object.keys(sub).length) i[ko] = { u: { f: sub } };
          }
          if (Object.keys(i).length) f[k] = { i };
          continue;
        }
        if (fld.fields && nv && typeof nv === 'object') {
          const sub = diff(fld, ov, nv, p); if (reason) return null;
          if (sub && Object.keys(sub).length) f[k] = { f: sub };
          continue;
        }
        if (k === 'messages' || k === 'explanatoryMessages') pp(nv);
        const same = looseEq(ov, nv, 0) && !(Array.isArray(ov) && Array.isArray(nv) && ov.length !== nv.length);
        if (!same) { f[k] = { n: nv }; fields++; }
      }
      if (sp.fields) for (const k in sp.fields) {
        if (k in n || o[k] === undefined) continue;
        if (sp.fields[k].fields) { reason = 'fehlt:' + (path ? path + '.' : '') + k; return null; }
        f[k] = {}; fields++;
      }
      if (f.dnq_value) { delete f.dnq_value; if (!f.selected_value) f.selected_value = { n: n.selected_value }; f.dnq_value = { n: n.dnq_value }; fields++; }
      return f;
    }
    const f = diff(spec, oldCp, newCp, '');
    return reason ? { ok: false, reason } : { ok: true, f, fields };
  }

  function navIcon(st) {
    if (st === 'CONFIGURATION_STATUS_WARNING') return 'img-warning';
    if (st === 'CONFIGURATION_STATUS_OK' || st === 'CONFIGURATION_STATUS_INFORMATION') return 'img-info';
    return 'img-alert';
  }
  function syncSectionIcons(cp) {
    const d = W.document;
    let n = 0;
    (cp.sections || []).forEach((s) => {
      const uid = s.uid;
      if (!uid) return;
      const ic = navIcon(s.status);
      const btn = d.getElementById('button_' + uid);
      const nav = btn && (btn.querySelector('i[id^="section_status_icon_"]') || btn.querySelector('i'));
      if (nav && nav.className !== ic) { nav.className = ic; n++; }
      const hdr = d.getElementById('section_header_' + uid);
      const dq = hdr && hdr.querySelector('.section_header_div > i.dqe-status-icon-14');
      if (dq) {
        if (ic === 'img-warning' || ic === 'img-alert') {
          dq.className = ic + ' dqe-status-icon-14';
          dq.style.visibility = ''; dq.style.pointerEvents = '';
          dq.title = ic === 'img-warning' ? 'Warning' : 'Error';
        } else {
          dq.className = 'img-alert dqe-status-icon-14';
          dq.style.visibility = 'hidden'; dq.style.pointerEvents = 'none';
          dq.removeAttribute('title');
        }
      }
    });
    return n;
  }

  // Auswahl-Flags wie preprocessChoicePoint; true = Add-on-Modus würde aktiviert (-> Reload)
  function computeSelFlags(cp, options) {
    let addonTrigger = false;
    cp.sections.forEach((s) => {
      if (s.msgOnly) return;
      s.hasSelection = false;
      (s.sectionElements || []).forEach((el) => {
        el.hasSelection = false;
        (el.items || []).forEach((it) => {
          if (it.selected_value > 0 && it.id !== 'none_item') {
            el.hasSelection = true; s.hasSelection = true;
            if (!options.addon_mode && it.dnq_value > 0 && el.enabled) addonTrigger = true;
          }
        });
      });
    });
    return addonTrigger;
  }

  // Filter wie in load(): preprocessChoicePoint setzt inFilter=true, danach nur Datumsfilter
  function refilterAll(cp, options) {
    let ref = null;
    if (options.filter_by_date) {
      const ls = W.localStorage.getItem('changeDate');
      ref = (options.filter_date ? new Date(options.filter_date) : ls ? new Date(ls) : new Date()).getTime();
    }
    let ch = 0;
    for (const uid in cp.uidToItem) {
      const it = cp.uidToItem[uid];
      if (!it) continue;
      const v = !(ref != null && !it.selected_value && (it.startDate > ref || it.endDate < ref));
      if (it.inFilter !== v) { it.inFilter = v; ch++; }
    }
    return ch;
  }

  function fastFinish(self, an, API, isR1) {
    const wd = API.getWidgetData(self), cp = wd.cp, options = API.getOptions(self);
    if (computeSelFlags(cp, options)) return 'fallback:addon_mode';
    syncSectionIcons(cp);
    const selChanged = an.real.some((l) => /items\[\]\.(selected_value|MS_SELECTED_VALUE)$/.test(l));
    if (selChanged || isR1) {
      if (API.has('show_custom_products')) API.show_custom_products(self, wd.showMainstreamOnly);
      if (API.has('show_limited_products')) API.show_limited_products(self, wd);
      if (API.has('show_extended_products')) API.show_extended_products(self, options.show_extended_products);
      const ch = refilterAll(cp, options);
      if (ch) { stats.refilterChanged += ch; if (!isR1 && API.has('refreshTable')) ST(() => { try { API.refreshTable(self, cp); } catch (e) { /* ignore */ } }, 1); }
    }
    l1.ctx = isR1 ? 'r1' : 'fast'; l1.selChanged = selChanged || isR1;
    try {
      if (wd.isTaaRequired && API.has('loadTAA')) API.loadTAA(self, wd);
      if (wd.show_cost && API.has('loadCost')) API.loadCost(self, wd);
      if (wd.show_price && API.has('loadPrice')) API.loadPrice(self, wd);
      if (wd.showLeadTime && API.has('loadleadtime')) API.loadleadtime(self, wd);
      if (wd.showCarbonFootprint && API.has('loadCarbonFootprint')) API.loadCarbonFootprint(self, wd);
    } finally { l1.ctx = null; if (isR1) l1.snap = null; }
    try {
      const ss = W.sessionStorage;
      if (ss.getItem('UpdateConfiguration') != null && typeof W.getServerData === 'function') {
        const logs = { event: 'UpdateConfiguration', 'Initial Product': ss.getItem('productid'), 'Initial Product Description': ss.getItem('productdesc'),
          Product: ss.getItem('productNo'), Quantity: ss.getItem('newQty'), elapsedTime: Date.now() - ss.getItem('UpdateConfiguration') };
        ss.removeItem('UpdateConfiguration'); ss.removeItem('productNo'); ss.removeItem('newQty');
        W.getServerData({ method: 'log_kibana', log: logs }, function () {}, { dontBlock: true });
      }
    } catch (e) { /* ignore */ }
    return 'fast';
  }

  function afterUpdate(API, showAdHoc) {
    ST(() => { try { if (API.has('showHideAdHoc')) API.showHideAdHoc(showAdHoc, true); } catch (e) { /* ignore */ } }, 0);
  }

  function postSteps(self, API) {
    const $ = W.jQuery, wd = API.getWidgetData(self);
    const c = (n, ...a) => { if (API.has(n)) API[n](...a); };
    c('addDetail', self, wd, false);
    if (wd.isAdHocEnabledForUserRole || !wd.isGLSCConfig) c('addAdHoc', self, true);
    c('searchAdHoc', self, (self.find('input#menu_search').val() || '').trim());
    c('displaySelectionCount', self);
    c('updateTableBackground', self);
    c('attachEventsAdhoc', $('#extended_overview_menu'), wd);
    c('setItemPrevVals', self, wd);
  }

  // ---------------------------------------------------------------------------
  // 4. C2/C3/C5: layout-free text / visibility with learning
  // ---------------------------------------------------------------------------
  const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TR|UL)$/;
  const learnedHide = (map, vis, c) => (map[c] || 0) > 0 && !vis[c];
  const DYN_CLS = new Set(['has_toggle', 'selected_item', 'unavailable', 'editing', 'hide-custom', 'hide-extprod', 'hide-limited', 'dqe-hidden', 'overflow-row',
    'selected', 'extended', 'view-btn-expanded', 'collapsible-message-li', 'collapsed-message', 'last-visible', 'hide-custom_msg']);
  const sigOf = (e) => e.tagName + '.' + Array.from(e.classList).filter((c) => !DYN_CLS.has(c)).sort().join('.');
  const wsMode = (v) => (/^(pre|pre-wrap|break-spaces)$/.test(v) ? 'pre' : v === 'pre-line' ? 'line' : 'normal');
  function emuText(root) {
    let out = '', unknown = false;
    (function rec(n) {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          const m = learn.ws[sigOf(n)];
          if (!m) unknown = true;
          out += m === 'pre' ? c.data : m === 'line' ? c.data.replace(/[ \t]+/g, ' ') : c.data.replace(/\s+/g, ' ');
        } else if (c.nodeType === 1) {
          const t = c.tagName;
          if (t === 'SCRIPT' || t === 'STYLE' || t === 'TEMPLATE' || c.hidden || c.style.display === 'none') continue;
          let skip = false;
          for (const cl of c.classList) if (learnedHide(learn.txtHideCls, learn.txtVisCls, cl)) { skip = true; break; }
          if (skip) continue;
          if (t === 'BR') { out += '\n'; continue; }
          const b = BLOCK.test(t);
          if (b) out += '\n';
          rec(c);
          if (b) out += '\n';
        }
      }
    })(root);
    return { text: out, unknown };
  }
  const collapses = (t) => { t = String(t).trim(); return t.includes('\n') && t.split('\n').at(-1).trim().length > 2; };
  function learnText(el) {
    [el].concat(Array.from(el.querySelectorAll('*'))).forEach((e) => {
      const cs = W.getComputedStyle(e);
      learn.ws[sigOf(e)] = wsMode(cs.whiteSpace || cs.whiteSpaceCollapse || 'normal'); learnDirty = true;
      if (e === el) return;
      const hidden = cs.display === 'none' || cs.visibility === 'hidden';
      for (const cl of e.classList) inc(hidden ? learn.txtHideCls : learn.txtVisCls, cl);
    });
  }
  function fastVis(el) {
    if (el.style.display === 'none' || el.hidden) return false;
    for (const cl of el.classList) {
      if (KNOWN_HIDE.indexOf(cl) >= 0 || learnedHide(learn.hideCls, learn.visCls, cl)) return false;
    }
    if (el.classList.contains('unavailable')) { const t = el.closest('table.hide_unavailable'); if (t) return false; }
    return true;
  }
  // C5: was jQuery .show() mit dem Inline-Stil machen würde, ohne den berechneten Stil zu lesen
  function c5Predict(w) {
    if (w.style.display !== 'none') return w.style.display;
    return W.jQuery._data(w, 'display') || '';
  }
  let liSamples = 0, visSamples = 0, c5Samples = 0;

  // ---------------------------------------------------------------------------
  // 5. DOM signature for compare mode (no layout reads)
  // ---------------------------------------------------------------------------
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  function wrapperOf(node) { return node && node.closest ? node.closest('.uavailableTable_tr, .availableTable') : null; }
  function signature(self) {
    const root = self[0]; const m = new Map();
    if (!root) return m;
    root.querySelectorAll('tr[id]').forEach((tr) => {
      const cls = Array.from(tr.classList).filter((c) => c !== 'editing').sort().join('.');
      const w = wrapperOf(tr);
      const pv = tr.previousElementSibling;
      let v = cls + '|d=' + (tr.style.display || '') + '|prev=' + (pv ? pv.id || norm(pv.className) || pv.tagName : '-') +
        '|wrap=' + (w ? (w.classList.contains('uavailableTable_tr') ? 'U' : 'A') + ':' + (w.style.display || '') : '-');
      const id = tr.id;
      let hiddenStatus = null;
      if (id.startsWith('item_tr_')) {
        ['td.item_qty', 'td.item_qty_quoted', 'td.item_qty_dnq', 'span.product_messages'].forEach((s) => { const e = tr.querySelector(s); if (e) v += '|' + s + '=' + txt(e); });
      } else if (id.startsWith('adhoc_item_tr_')) {
        v += '|tds=' + Array.from(tr.cells || []).map((td) => txt(td)).join('¦');
      } else if (id.startsWith('choice_header_')) {
        const md = tr.querySelector('div.choice_messages'), st = tr.querySelector('div.choice_status');
        if (st && st.style.display === 'none') hiddenStatus = st;
        v += '|msg=' + txt(md) + '|msgD=' + (md ? md.style.display : '-') + '|stD=' + (st ? (st.style.display || '') : '-');
        if (md) v += '|coll=' + md.querySelectorAll('li.collapsible-message-li').length + '/' + md.querySelectorAll('li.collapsed-message').length;
        const ml = tr.querySelector('.max_label'); if (ml) v += '|max=' + txt(ml);
      }
      tr.querySelectorAll('i[id*="status_icon_"]').forEach((i) => { v += '|' + (hiddenStatus && hiddenStatus.contains(i) ? 'h:' : '') + i.id + '=' + i.className; });
      m.set(id, v);
    });
    ['num_selections_value', 'required_count_value'].forEach((id) => { const e = W.document.getElementById(id); if (e) m.set('#' + id, txt(e)); });
    W.document.querySelectorAll('button.category_buttons[id]').forEach((b) => m.set('btn#' + b.id, b.className + '|' + (b.querySelector('i') ? b.querySelector('i').className : '') + '|d=' + b.style.display));
    W.document.querySelectorAll('[id^="section_header_"] .section_header_div > i.dqe-status-icon-14').forEach((i) => {
      const h = i.closest('[id^="section_header_"]'); m.set('dqe#' + h.id, i.className + '|v=' + i.style.visibility);
    });
    return m;
  }
  const canonical = (s) => (s == null ? s : s.replace(/\|stD=(none|-)/g, '').replace(/\|h:[^|]*/g, ''));
  function diffSig(a, b) {
    const out = [];
    for (const k of new Set([...a.keys(), ...b.keys()])) {
      const x = a.get(k), y = b.get(k);
      if (x === y) continue;
      let at = -1;
      if (x != null && y != null) { at = 0; while (at < x.length && x[at] === y[at]) at++; }
      out.push({
        key: k, hiddenOnly: x != null && y != null && canonical(x) === canonical(y), firstDiffAt: at,
        fast: x === undefined ? '(fehlt)' : x.slice(0, 4000), original: y === undefined ? '(fehlt)' : y.slice(0, 4000),
        fastAt: x != null && at >= 0 ? x.slice(Math.max(0, at - 60), at + 120) : null, originalAt: y != null && at >= 0 ? y.slice(Math.max(0, at - 60), at + 120) : null,
      });
      if (out.length >= 60) break;
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 6. Template diagnostics v2
  // ---------------------------------------------------------------------------
  function templateDiag() {
    const T = W.maui && W.maui.template;
    const out = { tool: 'oca-fast-template-diag', version: VERSION, exportedAt: new Date().toISOString(), page: W.location.pathname,
      templateNamesUsedByMenuWidget: templateNames, sourceNames: null, compiledNames: null, templates: {},
      lastMenuDataKeys: lastMenuData ? Object.keys(lastMenuData) : null,
      note: 'Quelltext der Templates (Code/Markup, keine Konfigurationsdaten). Nur im Team verwenden.' };
    if (!T) { out.error = 'maui.template fehlt'; return out; }
    if (!templateNames.length) out.warning = 'Kein Menü auf dieser Seite geladen – Diagnose bitte auf der Konfigurationsseite ausführen.';
    try { out.sourceNames = T.list('source'); } catch (e) { out.sourceNames = 'Fehler: ' + e; }
    try { out.compiledNames = T.list(); } catch (e) { out.compiledNames = 'Fehler: ' + e; }
    const names = uniq([].concat(Array.isArray(out.sourceNames) ? out.sourceNames : [], templateNames)).filter((n) => /menu_widget|adhoc|item_detail/i.test(n));
    names.forEach((n) => {
      try {
        const f = T.get(n);
        const src = f && typeof f.source === 'string' ? f.source : null;
        out.templates[n] = { chars: src ? src.length : 0, source: src ? src.slice(0, 1500000) : null,
          note: src ? null : 'kompilierte Funktion ohne .source – Funktionstext: ' + String(f).slice(0, 300) };
      } catch (e) { out.templates[n] = { error: String(e).slice(0, 300) }; }
    });
    return out;
  }

  // ---------------------------------------------------------------------------
  // 7. Timing: steps (G2/G3), top-level frames (slow actions), watchdog, long tasks
  // ---------------------------------------------------------------------------
  let cur = null;               // laufendes update()
  let lastUpd = null, inSrvCb = 0, menuReady = false;
  let frame = null;             // laufende Aktion auf oberster Ebene
  const recentFrames = [];      // für Long-Task-Zuordnung
  let lastMenuData = null, r1Rendering = false;
  const r3 = { snap: null, pendingMsg: new Map(), pendingItem: new Map(), idle: false };
  const d2 = { parts: null, tbody: null, rows: -1, saved: null };
  const d1reg = {};
  let longTasksThisPage = 0;
  const r2Unknown = new Set();     // Auswahlen mit ungelerntem Meldungstext während R2
  let lastSize = null, c8Pending = false, s1Last = null;

  function recStep(name, ms) {
    if (refRun) return;
    const ph = inReload > 0 ? 'reload' : (inFast > 0 ? 'fast' : 'update');
    const ok = optsKey();
    const byO = stats.stepsByOpts[ok] || (stats.stepsByOpts[ok] = {});
    const m = byO[ph] || (byO[ph] = {});
    const a = m[name] || (m[name] = { n: 0, total: 0, max: 0 });
    a.n++; a.total = r1(a.total + ms); if (ms > a.max) a.max = r1(ms);
    if (cur) { const k = ph + ':' + name; cur.steps[k] = r1((cur.steps[k] || 0) + ms); }
    if (frame && frame.name !== name) { frame.children[name] = r1((frame.children[name] || 0) + ms); frame.childN[name] = (frame.childN[name] || 0) + 1; }
  }

  function argInfo(name, args) {
    try {
      if (name === 'showHideSection') return { section: args[0] && args[0].uid, show: args[1], noAnimate: !!args[2], restore: !!args[3], collapsed: !!args[4],
        choices: args[0] && args[0].sectionElements ? args[0].sectionElements.length : null,
        items: args[0] && args[0].sectionElements ? args[0].sectionElements.reduce((s, c) => s + (c.items ? c.items.length : 0), 0) : null };
      if (name === 'showHideChoice') return { choice: args[0] && args[0].uid, show: args[1], items: args[0] && args[0].items ? args[0].items.length : null };
      if (name === 'searchInMenu') return { search: true };
    } catch (e) { /* ignore */ }
    return null;
  }

  // Aktion auf oberster Ebene beginnen/beenden (wrapped calls und processUpdates)
  function beginFrame(name, info) {
    if (frame) return null;
    frame = { name, info, t0: now(), children: {}, childN: {}, c5: stats.c5Jq, c5f: stats.c5Fast, c6f: stats.c6Fast, opts: optsKey(), addonMs: 0 };
    return frame;
  }
  function endFrame(f) {
    if (!f || frame !== f) return;
    frame = null;
    const ms = now() - f.t0;
    recentFrames.push({ name: f.name, t0: f.t0, t1: f.t0 + ms }); if (recentFrames.length > 40) recentFrames.shift();
    if (ms < SLOW_MS || refRun) return;
    stats.slowCalls++;
    const top = Object.entries(f.children).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, v, f.childN[k]]);
    const addonMs = (f.addonMs || 0) + Object.entries(f.children).filter(([k]) => k.indexOf('r1:') === 0).reduce((x, [, v]) => x + v, 0);
    logEvent({ decision: 'slow-action', action: f.name, ms: r1(ms), addonMs: r1(addonMs), info: f.info, children: top, size: lastSize,
      c5JqShows: stats.c5Jq - f.c5, c5FastShows: stats.c5Fast - f.c5f, c6Fast: stats.c6Fast - f.c6f, opts: f.opts });
    if (ms >= WATCHDOG_MS) {
      if (addonMs / ms > 0.5) watchdog(f.name, ms);
      else { stats.watchdogSkipped++; logEvent({ decision: 'watchdog-skipped', action: f.name, ms: r1(ms), addonMs: r1(addonMs), reason: 'Zeit liegt in OCA, nicht im Add-on', opts: f.opts }); }
    }
  }

  function watchdog(name, ms) {
    stats.watchdog++;
    const off = [];
    if (mode === 'on') Object.keys(opts).forEach((k) => { if (opts[k] && SAFE_KEYS.indexOf(k) < 0) { opts[k] = false; off.push(OPT_LABEL[k]); } });
    if (off.length) { GM_setValue(K.opts, opts); invalidateKey(); applyAll(); }
    logEvent({ decision: 'watchdog', action: name, ms: r1(ms), disabled: off });
    panelNote = 'Watchdog: ' + name + ' brauchte ' + Math.round(ms / 1000) + ' s' + (off.length ? ' – abgeschaltet: ' + off.join(', ') : ' (nur sichere Schalter aktiv)');
    flushNow();
    refreshPanel(panelNote);
  }

  // Leistungswächter: R1 darf im Schnitt nicht langsamer sein als das normale Reload
  function perfGuard() {
    const rp = [].concat(...Object.values(stats.reloadPaintByOpts)).slice(-10);
    const r1p = stats.r1PaintMs.slice(-6);
    if (!opts.r1 || r1p.length < 3 || rp.length < 2) return;
    const a = (x) => x.reduce((s, v) => s + v, 0) / x.length;
    if (a(r1p) > a(rp)) {
      opts.r1 = false; GM_setValue(K.opts, opts); invalidateKey(); stats.guardOff++;
      logEvent({ decision: 'guard', disabled: ['R1'], r1AvgPaintMs: r1(a(r1p)), reloadAvgPaintMs: r1(a(rp)) });
      panelNote = 'Leistungswächter: R1 war langsamer als Reload und wurde abgeschaltet.';
      refreshPanel(panelNote);
    }
  }

  try {
    if (W.PerformanceObserver && (W.PerformanceObserver.supportedEntryTypes || []).indexOf('longtask') >= 0) {
      new W.PerformanceObserver((list) => {
        if (mode === 'off') return;
        for (const e of list.getEntries()) {
          if (e.duration < LONGTASK_MS || longTasksThisPage >= 40) continue;
          longTasksThisPage++; stats.longTasks++;
          const t1 = e.startTime + e.duration;
          const hits = recentFrames.filter((f) => f.t0 < t1 && f.t1 > e.startTime).map((f) => f.name + ' ' + r1(f.t1 - f.t0) + 'ms');
          logEvent({ decision: 'longtask', ms: r1(e.duration), overlaps: uniq(hits).slice(0, 8), inAddonAction: hits.length > 0 });
        }
      }).observe({ type: 'longtask', buffered: false });
    }
  } catch (e) { /* ignore */ }
  W.addEventListener('error', (ev) => {
    try {
      const st = String(ev.error && ev.error.stack || ev.message || '');
      if (!/oca-fast|__ocaFast|__ocaO_|__ocaOrig/.test(st + (ev.filename || ''))) return;
      stats.jsErrors++; logEvent({ decision: 'js-error', error: st.slice(0, 800) });
    } catch (e) { /* ignore */ }
  });
  let loafThisPage = 0;
  try {
    if (W.PerformanceObserver && (W.PerformanceObserver.supportedEntryTypes || []).indexOf('long-animation-frame') >= 0) {
      new W.PerformanceObserver((list) => {
        if (mode === 'off') return;
        for (const e of list.getEntries()) {
          if (e.duration < SLOW_MS || loafThisPage >= 40) continue;
          loafThisPage++; stats.loaf++;
          const t1 = e.startTime + e.duration;
          const hits = recentFrames.filter((f) => f.t0 < t1 && f.t1 > e.startTime).map((f) => f.name);
          const scripts = (e.scripts || []).slice().sort((a, b) => b.duration - a.duration).slice(0, 6).map((sc) => ({
            src: String(sc.sourceURL || '').split('/').slice(-2).join('/').split('?')[0], fn: sc.sourceFunctionName || '', invoker: String(sc.invoker || '').slice(0, 80),
            ms: r1(sc.duration), layoutMs: r1(sc.forcedStyleAndLayoutDuration || 0) }));
          logEvent({ decision: 'loaf', ms: r1(e.duration), blockingMs: r1(e.blockingDuration || 0), renderMs: r1(e.renderStart ? t1 - e.renderStart : 0),
            styleLayoutMs: r1(e.styleAndLayoutStart ? t1 - e.styleAndLayoutStart : 0), overlaps: uniq(hits).slice(0, 6), scripts });
        }
      }).observe({ type: 'long-animation-frame', buffered: false });
    }
  } catch (e) { /* ignore */ }
  // Serverzeit je Methode (getServerData)
  const T1_METHODS = /^(get_lead_time|get_showleadtime|get_catalog_data)$/;
  const T1_TTL = 10 * 60 * 1000;
  const t1Cache = new Map();
  const Q1_BG = /^(get_lead_time|get_showleadtime|get_catalog_data|upsellStateCheck|log_kibana|get_in_app_status_data)$/;
  const q1Pass = new WeakSet();
  let gsdMethod = null;
  function wrapServer() {
    try {
      const g = W.getServerData;
      if (typeof g !== 'function' || g.__ocaFast) return !!(g && g.__ocaFast);
      let inflight = 0; const k1Pass = new WeakSet();
      const pend = new Map();
      const N1_READ = /^(get_price|get_showleadtime|get_lead_time|get_config_info|getTAA|getTaa|get_cost|get_carbon_footprint)$/;
      const n1Pass = new WeakSet();
      const w = function (params, cb) {
        const m = (params && params.method) || '?';
        // T1: Lesedaten aus dem Kurzzeit-Cache
        if (menuReady && act('t1') && typeof cb === 'function' && T1_METHODS.test(m)) {
          let key = null; try { key = m + '|' + JSON.stringify(params); } catch (e) { key = null; }
          const hit = key && t1Cache.get(key);
          if (hit && now() - hit.t < T1_TTL) {
            stats.t1Hit++;
            const self = this; let data; try { data = JSON.parse(hit.json); } catch (e) { data = null; }
            const D = W.jQuery && W.jQuery.Deferred ? W.jQuery.Deferred() : null;
            if (data != null) {
              ST(() => { try { cb.call(self, data); } catch (e) { /* wie Original */ } if (D) D.resolve(data); }, 0);
              return D ? D.promise() : undefined;
            }
          }
          if (key) {
            const ocb = cb;
            cb = function (data) {
              try { if (data && typeof data === 'object' && !data.error && !data.errors) { const json = JSON.stringify(data); if (json.length < 2e6) { t1Cache.set(key, { t: now(), json }); stats.t1Store++; while (t1Cache.size > 200) t1Cache.delete(t1Cache.keys().next().value); } } } catch (e) { /* ignore */ }
              return ocb.apply(this, arguments);
            };
            arguments[1] = cb;
          }
        }
        // Q1: Hintergrund-Abfrage zurückstellen, solange eine Klick-Anfrage läuft (nur HTTP/1.1)
        if (menuReady && act('q1') && Q1_BG.test(m) && netClickInflight() && netIsH1() && !q1Pass.has(params)) {
          stats.q1Deferred++;
          const self = this, a0 = Array.prototype.slice.call(arguments), t0q = now();
          const D = W.jQuery && W.jQuery.Deferred ? W.jQuery.Deferred() : null;
          const go = () => {
            if (netClickInflight() && now() - t0q < 3000) { NATIVE.setTimeout.call(W, go, 100); return; }
            stats.q1MaxWait = Math.max(stats.q1MaxWait, r1(now() - t0q));
            q1Pass.add(params);
            try { const r = w.apply(self, a0); if (D) { if (r && typeof r.then === 'function') r.then(D.resolve, D.reject); else D.resolve(r); } } catch (e) { if (D) D.reject(e); }
          };
          NATIVE.setTimeout.call(W, go, 100);
          return D ? D.promise() : undefined;
        }
        let n1Key = null;
        if (menuReady && act('n1') && typeof cb === 'function' && N1_READ.test(m) && !n1Pass.has(params) && !(arguments[2] && Object.values(arguments[2]).some((v) => typeof v === 'function'))) {
          try { n1Key = m + '|' + JSON.stringify(params); } catch (e) { n1Key = null; }
          const e = n1Key && pend.get(n1Key);
          if (e && !e.done && now() - e.t0 < 4000) { e.waiters.push({ self: this, args: Array.prototype.slice.call(arguments) }); stats.n1Merged++; return e.ret; }
          if (n1Key) {
            const entry = { waiters: [], ret: undefined, t0: now(), done: false };
            pend.set(n1Key, entry);
            // Kommt die erste Antwort nicht (Abbruch/Fehler), senden die Wartenden nach 4 s selbst
            ST(() => {
              if (pend.get(n1Key) === entry) pend.delete(n1Key);
              if (entry.done) return;
              entry.done = true;
              for (const wt of entry.waiters) { try { n1Pass.add(wt.args[0]); w.apply(wt.self, wt.args); } catch (ex) { /* wie Original */ } }
              entry.waiters = [];
            }, 4000);
            const ocb = cb;
            cb = function () {
              if (pend.get(n1Key) === entry) pend.delete(n1Key);
              const late = entry.done; entry.done = true;
              const r = ocb.apply(this, arguments);
              if (!late) for (const wt of entry.waiters) { try { wt.args[1].apply(wt.self, arguments); } catch (ex) { /* wie Original: Fehler im Callback */ } }
              entry.waiters = [];
              return r;
            };
            arguments[1] = cb;
            n1Key = entry;
          }
        }
        if (m === 'log_kibana' && menuReady && act('k1') && !k1Pass.has(params)) {
          stats.k1Deferred++;
          const self = this, a0 = Array.prototype.slice.call(arguments);
          k1Pass.add(params);
          const D = W.jQuery && W.jQuery.Deferred ? W.jQuery.Deferred() : null;
          RIC(() => {
            try { const r = w.apply(self, a0); if (D) { if (r && typeof r.then === 'function') r.then(D.resolve, D.reject); else D.resolve(r); } }
            catch (e) { if (D) D.reject(e); } finally { k1Pass.delete(params); }
          }, { timeout: 8000 });
          return D ? D.promise() : undefined;
        }
        const t = now();
        const rec = { m, at: new Date().toISOString().slice(11, 23), rel: cur ? r1(t - cur.t0) : null, inflight: inflight };
        inflight++;
        const args = Array.prototype.slice.call(arguments);
        let done = false;
        const fin = () => { if (done) return; done = true; inflight = Math.max(0, inflight - 1); rec.ms = r1(now() - t); stats.srvCalls.push(rec); };
        if (typeof cb !== 'function') ST(fin, 0);
        if (typeof cb === 'function') cb = i1Wrap(m, cb);
        if (typeof cb === 'function') args[1] = function () {
          fin();
          const ms = now() - t;
          const a = stats.server[m] || (stats.server[m] = { n: 0, total: 0, max: 0 });
          a.n++; a.total = r1(a.total + ms); if (ms > a.max) a.max = r1(ms);
          if (cur) { cur.server = cur.server || {}; cur.server[m] = r1(ms); }
          const t2 = now();
          n1Pass.delete(params);
          inSrvCb++;
          try { return cb.apply(this, arguments); } finally {
            inSrvCb--;
            const d2 = now() - t2; recStep('cb:' + m, d2);
            if (cur) { cur.cb = cur.cb || {}; cur.cb[m] = r1((cur.cb[m] || 0) + d2); }
            else if (lastUpd && now() - lastUpd.t1 < 10000) {
              const ev = lastUpd.ev; ev.cbLate = ev.cbLate || {}; ev.cbLate[m] = r1((ev.cbLate[m] || 0) + d2);
              const a2 = stats.cbLate[m] || (stats.cbLate[m] = { n: 0, total: 0, max: 0 }); a2.n++; a2.total = r1(a2.total + d2); if (d2 > a2.max) a2.max = r1(d2);
              persist();
            }
          }
        };
        gsdMethod = m;
        let ret;
        try { ret = g.apply(this, args); } finally { gsdMethod = null; }
        if (n1Key && typeof n1Key === 'object') n1Key.ret = ret;
        return ret;
      };
      w.__ocaFast = true;
      W.getServerData = w;
      return true;
    } catch (e) { return false; }
  }

  // Klick-Messung: von der Capture-Phase am window bis zum Ende der Bubble-Phase am window
  let clickT0 = 0, clickSig = null;
  function clickSigOf(el) {
    try {
      const n = el && el.closest ? el.closest('tr.item_tr, li, tr.choice_header, tr.section_header, button, a, input, select, td') || el : el;
      if (!n || !n.tagName) return 'window';
      return n.tagName.toLowerCase() + (n.classList && n.classList.length ? '.' + Array.from(n.classList).slice(0, 2).join('.') : '');
    } catch (e) { return '?'; }
  }
  W.addEventListener('click', (e) => { if (mode === 'off') return; clickT0 = now(); clickSig = clickSigOf(e.target); clickProf = {}; }, true);
  W.addEventListener('click', () => {
    if (mode === 'off' || !clickT0) return;
    const ms = now() - clickT0; clickT0 = 0;
    const a = stats.clicks[clickSig] || (stats.clicks[clickSig] = { n: 0, total: 0, max: 0 });
    a.n++; a.total = r1(a.total + ms); if (ms > a.max) a.max = r1(ms);
    if (ms >= 300) logEvent({ decision: 'click', target: clickSig, ms: r1(ms), layout: clickProf ? profTop(clickProf, 6) : null });
    clickProf = null;
  }, false);
  // Z2: counter_oca ohne animate/highlight (beide lesen den berechneten Stil)
  function wrapCounterPlugin(fnObj) {
    const $ = W.jQuery;
    const FN = fnObj || ($ && $.fn);
    if (!FN || typeof FN.counter_oca !== 'function') return false;
    if (FN.counter_oca.__ocaFast) return true;
    const orig = FN.counter_oca;
    const SEL = { updateCurrentValue: '.counter_value_oca', updateMinValue: '.counter_min_value_oca', updateMaxValue: '.counter_max_value_oca' };
    const w = function (method, val) {
      if (!act('z2') || typeof method !== 'string') return orig.apply(this, arguments);
      if (method === 'updateSliderPosition') {
        const pct = Math.max(0, Math.min(100, Math.round(val * 100))) + '%';
        this.find('.counter_position_oca').each(function () { try { W.jQuery(this).stop(true); } catch (e) { /* ignore */ } this.style.width = pct; });
        stats.z2Fast++; return this;
      }
      if (SEL[method]) { this.find(SEL[method]).text(val); stats.z2Fast++; return this; }
      return orig.apply(this, arguments);
    };
    w.__ocaFast = true;
    FN.counter_oca = w;
    return true;
  }
  // Zähler eines Modells: Plugin am jQuery-Prototyp des Zähler-Elements patchen
  function z2Scan(cp) {
    try {
      for (const s of cp.sections || []) for (const c of s.counters || []) if (c && c.my_div && c.my_div.jquery) { wrapCounterPlugin(Object.getPrototypeOf(c.my_div)); return; }
    } catch (e) { /* ignore */ }
  }

  W.addEventListener('pagehide', flushNow);
  W.document.addEventListener('visibilitychange', () => { if (W.document.visibilityState === 'hidden') flushNow(); });

  // R3 helpers
  function r3FlushChoice(c) {
    if (!c || !c.uid) return;
    const A = getApi(); if (!A) return;
    if (r3.pendingMsg.has(c.uid)) { const coll = r3.pendingMsg.get(c.uid).coll; r3.pendingMsg.delete(c.uid); try { A.showChoiceMessages(c, coll); stats.r3Flushed++; } catch (e) { /* ignore */ } }
    if (r3.pendingItem.has(c.uid)) { r3.pendingItem.delete(c.uid); try { (c.items || []).forEach((it) => A.showItemMessages(it)); } catch (e) { /* ignore */ } }
  }
  function r3FlushSection(s) { (s && s.sectionElements || []).forEach(r3FlushChoice); }
  const r3Pending = () => uniq([...[...r3.pendingMsg.values()].map((x) => x.c), ...r3.pendingItem.values()]);
  function r3FlushAll() { const all = r3Pending(); all.forEach(r3FlushChoice); return all.length; }
  function r3ScheduleIdle() {
    if (r3.idle || (!r3.pendingMsg.size && !r3.pendingItem.size)) return;
    r3.idle = true;
    RIC(function step(dl) {
      const all = r3Pending();
      let i = 0;
      while (i < all.length && (dl.timeRemaining() > 4 || i < 3)) { r3FlushChoice(all[i]); stats.r3IdleFlushed++; i++; }
      if (r3.pendingMsg.size || r3.pendingItem.size) RIC(step, { timeout: 3000 }); else r3.idle = false;
    }, { timeout: 3000 });
  }

  // D2: Fingerabdruck nur über Ad-Hoc-relevante Daten
  const D2_OPT = ['show_price', 'show_cost', 'addon_mode', 'edit_mode', 'show_dates', 'show_obsolete_date', 'show_plc_source', 'include_uds'];
  const D2_WD = ['isAdHocEnabledForUserRole', 'isGLSCConfig', 'hide_ad_hoc', 'nimble_flag', 'contains_c2b', 'isAdhocForC2bVisibleFlagEnabled', 'currency', 'show_plc_source'];
  function d2Parts(wd, options, firstTime) {
    const pick = (o, ks) => ks.map((k) => (o ? o[k] : undefined));
    try {
      return { items: JSON.stringify(wd.adHocItems || null), msgs: JSON.stringify(wd.adHocMessages || null),
        opts: JSON.stringify(pick(options, D2_OPT)), wd: JSON.stringify(pick(wd, D2_WD)), first: String(!!firstTime) };
    } catch (e) { return { err: String(Math.random()) }; }
  }
  function d2Restore(saved) {
    for (let i = saved.length - 1; i >= 0; i--) {
      const s = saved[i];
      if (!s.parent || !s.parent.isConnected) continue;
      s.parent.insertBefore(s.e, s.next && s.next.parentNode === s.parent ? s.next : null);
    }
  }

  const HOOKS = {
    reload(fn, th, args) {
      const self = args[0], fromServer = args[1];
      const A = getApi();
      if (!A || !self || !self[0]) return fn.apply(th, args);
      const wd = A.getWidgetData(self);
      r3.pendingMsg.clear(); r3.pendingItem.clear();
      r3.snap = null;
      if (act('r3') && !fromServer && wd && wd.cp) { r3.snap = {}; wd.cp.sections.forEach((s) => { r3.snap[s.uid] = s.show !== false; }); }
      let useR2 = act('r2') && !fromServer;
      if (useR2 && !Object.keys(learn.ws).length) { useR2 = false; stats.r2SkippedNoLearn++; }
      let prev = null, winX = 0, winY = 0, scTop = null, showAdHoc = true;
      if (useR2) {
        r2Unknown.clear();
        showAdHoc = !W.jQuery('#section_header_adhoc_section').data('hide');
        const sc = W.document.querySelector('#menu_content > div.menu_table'); scTop = sc ? sc.scrollTop : null;
        winX = W.scrollX; winY = W.scrollY;
        prev = self[0].style.display; self[0].style.display = 'none'; r2Hidden = true; stats.r2++;
      }
      const closed = wd && wd.cp ? wd.cp.sections.filter((x) => x.show === false).length : null;
      l1.snap = null;
      if (act('l1') && !fromServer) { try { l1.snap = l1Take(self[0].querySelectorAll('.item_tr'), true); } catch (e) { l1.snap = null; } }
      inReload++;
      try { return fn.apply(th, args); }
      finally {
        inReload--;
        try {
          const cp2 = A.getWidgetData(self).cp;
          let msgs = 0; for (const u in cp2.uidToChoice) { const c = cp2.uidToChoice[u]; if (c && c.messages) msgs += c.messages.length; }
          lastSize = { items: Object.keys(cp2.uidToItem || {}).length, choices: Object.keys(cp2.uidToChoice || {}).length, msgs,
            sections: cp2.sections.length, closedSections: closed, dom: self[0].getElementsByTagName('*').length };
          if (cur) cur.size = lastSize;
        } catch (e) { /* ignore */ }
        r3.snap = null;
        if (useR2) {
          self[0].style.display = prev; r2Hidden = false;
          // ungelernte Meldungen mit echtem innerText neu berechnen (nur diese Auswahlen)
          if (r2Unknown.size) {
            const wd2 = A.getWidgetData(self);
            r2Unknown.forEach((uid) => { const c = wd2 && wd2.cp && wd2.cp.uidToChoice[uid]; if (c && c.header_tr) { try { rebuildChoiceMsg(c, A); W.jQuery(c.header_tr).find('div.choice_status').hide(); stats.r2Rerun++; } catch (e) { /* ignore */ } } });
            r2Unknown.clear();
          }
          try { if (A.has('resize')) A.resize(); } catch (e) { /* ignore */ }
          try { if (A.has('showHideAdHoc')) A.showHideAdHoc(showAdHoc, true); } catch (e) { /* ignore */ }
          try { W.scrollTo(winX, winY); } catch (e) { /* ignore */ }
          const sc2 = W.document.querySelector('#menu_content > div.menu_table');
          if (sc2 && scTop != null) { sc2.scrollTop = scTop; ST(() => { const s3 = W.document.querySelector('#menu_content > div.menu_table'); if (s3) s3.scrollTop = scTop; }, 0); }
        }
        r3ScheduleIdle();
        l1.snap = null;
        schedulePriceCheck(self);
      }
    },
    showChoiceMessagesAll(fn, th, args) {
      if (act('c10')) {
        const self = args[0], wd = args[1]; const A = getApi();
        const coll = args.length > 2 && args[2] !== undefined ? args[2] : (A && A.collapsible ? A.collapsible() : true);
        const list = []; const map = wd.cp.uidToChoice;
        for (const uid in map) if (map[uid]) list.push(map[uid]);
        c10Render(list, coll);
        self.find('div.choice_status').hide();
        return undefined;
      }
      if (!r3.snap || inReload <= 0) return fn.apply(th, args);
      const self = args[0], wd = args[1], coll = args[2]; const A = getApi();
      const map = wd.cp.uidToChoice;
      for (const uid in map) {
        const c = map[uid];
        if (!c) continue;
        if (c.section && r3.snap[c.section.uid] === false) { r3.pendingMsg.set(uid, { c, coll }); stats.r3Deferred++; } else A.showChoiceMessages(c, coll);
      }
      self.find('div.choice_status').hide();
    },
    showItemMessagesAll(fn, th, args) {
      if (!r3.snap || inReload <= 0) return fn.apply(th, args);
      const wd = args[1]; const A = getApi();
      const map = wd.cp.uidToItem;
      for (const uid in map) {
        const it = map[uid];
        if (!it) continue;
        const c = it.choice;
        if (c && c.section && r3.snap[c.section.uid] === false) r3.pendingItem.set(c.uid, c); else A.showItemMessages(it);
      }
    },
    showHideSection(fn, th, args) { if (args[1] || args[4]) r3FlushSection(args[0]); return fn.apply(th, args); },
    showHideChoice(fn, th, args) { if (args[1] !== false || args[4]) r3FlushChoice(args[0]); return fn.apply(th, args); },
    searchInMenu(fn, th, args) { r3FlushAll(); return fn.apply(th, args); },
    // S1: searchAdHoc überspringen, wenn sich nichts geändert hat
    searchAdHoc(fn, th, args) {
      const self = args[0], txt = args[1];
      const showing = !!(self && self.find && !self.find('#section_header_adhoc_section').data('hide'));
      if (act('s1') && txt === '' && cur && (cur.d2 === 'skip' || !cur.adhocCalled) && s1Last && s1Last.txt === '' && s1Last.showing === showing && inReload <= 0) {
        stats.s1Skipped++; return undefined;
      }
      s1Last = { txt, showing }; stats.s1Ran++;
      return fn.apply(th, args);
    },
    // C6: Pfeil ohne fadeOut/fadeIn (gleiche Klassen-/active-Logik wie im Animations-Callback)
    changeToggleImage(fn, th, args) {
      const curEl = args[0], up = args[1], noAnimate = args[2];
      if (!act('c6') || noAnimate || !curEl || !curEl.jquery || !curEl.length) return fn.apply(th, args);
      if (curEl.hasClass('icon-angle-down') !== up) return undefined;
      stats.c6Fast++;
      if (up) curEl.removeClass('icon-angle-down'); else curEl.addClass('icon-angle-down');
      try {
        let id;
        if (!curEl.context || curEl.context.id == undefined) { const p = curEl.parent().parent().parent()[0]; id = p && p.id; } else id = curEl.context.id;
        if (id) W.jQuery('#' + id + ' td.section_header').toggleClass('active', !!up);
      } catch (e) { /* wie im Original: ungültige ID -> keine active-Klasse */ }
      return undefined;
    },
    // C8: mehrere resize() im selben Ablauf -> einer
    resize(fn, th, args) {
      if (!act('c8')) return fn.apply(th, args);
      if (c8Pending) { stats.c8Skipped++; return undefined; }
      c8Pending = true;
      Promise.resolve().then(() => { c8Pending = false; const t = now(); try { fn.apply(th, args); } catch (e) { /* ignore */ } recStep('resize(gebündelt)', now() - t); });
      return undefined;
    },
    // C9: kein Auto-Scroll zum Ad-Hoc-Bereich während eines Updates
    scrollToVisible(fn, th, args) {
      if (act('c9') && cur) { stats.c9Skipped++; return undefined; }
      return fn.apply(th, args);
    },
    expandAll(fn, th, args) { r3FlushAll(); return fn.apply(th, args); },
    addDetail(fn, th, args) {
      if (!act('d2') || inReload > 0) return fn.apply(th, args);
      const els = Array.from(W.document.querySelectorAll('#section_header_adhoc_section, #error_section_msg_adhoc_section, .adhoc_column_titles'));
      d2.saved = els.map((e) => ({ e, parent: e.parentNode, next: e.nextSibling }));
      els.forEach((e) => { if (e.parentNode) e.parentNode.removeChild(e); });
      return fn.apply(th, args);
    },
    addAdHoc(fn, th, args) {
      const A = getApi(); const self = args[0];
      if (!A || !self || !self[0]) return fn.apply(th, args);
      const wd = A.getWidgetData(self), options = A.getOptions(self);
      if (cur) cur.adhocCalled = true;
      const parts = d2Parts(wd, options, args[1]);
      const tbody = self.find('table.menu_table > tbody')[0] || null;
      const rows = () => Array.from(self[0].querySelectorAll('.adhoc_item_tr, .adhoc_item_tr_disabled'))
        .filter((e) => !e.matches('.adhoc_column_titles, #section_header_adhoc_section, #error_section_msg_adhoc_section, #choice_column_titles_text_adhoc_section')).length;
      if (act('d2') && inReload <= 0 && d2.saved) {
        const why = [];
        if (!d2.parts) why.push('erstes Mal'); else Object.keys(parts).forEach((k) => { if (parts[k] !== d2.parts[k]) why.push(k); });
        if (!tbody || tbody !== d2.tbody || !tbody.isConnected) why.push('tbody');
        else if (rows() !== d2.rows) why.push('zeilen');
        if (!why.length) {
          d2Restore(d2.saved); d2.saved = null; stats.d2Skip++;
          if (cur) cur.d2 = 'skip';
          return undefined;
        }
        why.forEach((w) => inc(stats.d2Reasons, w));
        if (cur) cur.d2 = 'render: ' + why.join(',');
      }
      d2.saved = null;
      const r = fn.apply(th, args);
      d2.parts = parts; d2.tbody = tbody; d2.rows = rows(); stats.d2Render++;
      return r;
    },
  };

  // L1: Loader-Hooks aus einer Vorlage (TAA, Kosten, Preis, Lieferzeit, CO2)
  ['loadTAA', 'loadCost', 'loadPrice', 'loadleadtime', 'loadCarbonFootprint'].forEach((name) => {
    HOOKS[name] = function (fn, th, args) {
      if (!act('l1')) return fn.apply(th, args);
      // Preis: Extended-/Delta-Spalte sichtbar (oder unbekannt) -> bei Auswahländerung immer laden
      const needAlways = name === 'loadPrice' && stats.priceExtVisible !== false && (l1.ctx !== 'fast' || l1.selChanged);
      if (l1.ctx === 'fast' && !needAlways) { inc(stats.l1Skipped, name); return undefined; }
      if ((l1.ctx === 'r1' || inReload > 0) && l1.snap && !needAlways && l1Restore(args[0], name)) { inc(stats.l1Skipped, name); return undefined; }
      inc(stats.l1Ran, name);
      return fn.apply(th, args);
    };
  });
  function callWrapped(name, fn, th, args) {
    if (mode === 'off') return fn.apply(th, args);
    const f = refRun ? null : beginFrame(name, argInfo(name, args));
    const t0 = now();
    try {
      const h = !refRun && HOOKS[name];
      return h ? h(fn, th, args) : fn.apply(th, args);
    } finally { recStep(name, now() - t0); if (f) endFrame(f); if (name === 'load' && args && args[0]) { menuReady = true; schedulePriceCheck(args[0]); if (inReload <= 0) a1Collapse(args[0]); } }
  }

  // D1
  function offArgs(args) {
    if (args[0] && typeof args[0] === 'object') return typeof args[1] === 'string' ? [args[0], args[1]] : [args[0]];
    const fn = args[args.length - 1];
    return typeof args[1] === 'string' ? [args[0], args[1], fn] : [args[0], fn];
  }
  function d1(jq, key) {
    try {
      const prevRegs = d1reg[key];
      if (act('d1') && prevRegs && prevRegs.length) {
        prevRegs.forEach((r) => { try { r.jq.off.apply(r.jq, r.args); } catch (e) { /* ignore */ } });
        stats.d1Removed += prevRegs.length;
        d1reg[key] = [];
      }
    } catch (e) { /* ignore */ }
    return {
      on() {
        try { (d1reg[key] = d1reg[key] || []).push({ jq, args: offArgs(Array.prototype.slice.call(arguments)) }); if (d1reg[key].length > 200) d1reg[key].shift(); } catch (e) { /* ignore */ }
        return jq.on.apply(jq, arguments);
      },
    };
  }

  function leakCount() {
    try {
      const $ = W.jQuery; const D = $ && $._data;
      if (!D) return null;
      const c = (el, type, sel) => {
        if (!el) return 0; const ev = D(el, 'events'); if (!ev || !ev[type]) return 0;
        return sel === undefined ? ev[type].length : ev[type].filter((h) => h.selector === sel).length;
      };
      const d = W.document;
      const eom = d.getElementById('extended_overview_menu'), itt = d.getElementById('imgToolTip'), nav = d.querySelector('.nav_to_wizard');
      let errMax = 0; d.querySelectorAll('a.err-lnk').forEach((a) => { errMax = Math.max(errMax, c(a, 'click')); });
      const adh = d.getElementById('section_header_adhoc_section');
      const sh = d.querySelector('tr.section_header:not(#section_header_adhoc_section)');
      return { windowKeydown: c(W, 'keydown'), menuMousemove: c(eom, 'mousemove'), viewBtnClick: c(eom, 'click', '.view-btn'),
        imgToolTipEnter: c(itt, 'mouseenter') + c(itt, 'mouseover'), navWizardClick: c(nav, 'click'), errLinkMax: errMax,
        adhocHeaderClick: c(adh, 'click'), sectionHeaderClick: c(sh, 'click') };
    } catch (e) { return { error: String(e).slice(0, 100) }; }
  }

  function finalizeUpdate(c) {
    c.untilPaintMs = r1(now() - c.t0);
    if (cur === c) cur = null;
    d2.saved = null;
    (stats.updatePaintByOpts[c.opts] = stats.updatePaintByOpts[c.opts] || []).push(c.untilPaintMs);
    const top = Object.entries(c.steps).sort((a, b) => b[1] - a[1]).slice(0, 16);
    const lcn = lastClickNet && now() - lastClickNet.end < 3000 && lastClickNet.end <= c.t0 + 50 ? lastClickNet : null;
    if (act('o1')) o1Clear();
    const ev = { decision: 'update', clickRequest: lcn ? { method: lcn.m, serverMs: lcn.ms, bytes: lcn.bytes } : null, kind: c.kind || '(ohne Änderungen)', untilPaintMs: c.untilPaintMs, steps: Object.fromEntries(top), d2: c.d2 || null, size: c.size || null, server: c.server || null, cb: c.cb || null, leaks: null, opts: c.opts };
    if (c.prof) ev.layout = profTop(c.prof, 8);
    logEvent(ev);
    lastUpd = { ev, t1: now() };
    RIC(() => {
      const lk = leakCount();
      ev.leaks = lk;
      if (lk && !lk.error) {
        stats.leakLast = lk;
        Object.keys(lk).forEach((k) => { if (typeof lk[k] === 'number') stats.leakMax[k] = Math.max(stats.leakMax[k] || 0, lk[k]); });
      }
    }, { timeout: 3000 });
  }

  // ---------------------------------------------------------------------------
  // 8. R1: nur die betroffenen Auswahlen über das Template "menu_widget_choice" neu aufbauen
  // ---------------------------------------------------------------------------
  const BOUND = (el) => !!(el && el.tagName === 'TR' && /^(choice_header_|section_header_|section_msg_|error_section_msg_)/.test(el.id || ''));
  function blockOf(header) { const rows = [header]; let n = header.nextElementSibling; while (n && !BOUND(n)) { rows.push(n); n = n.nextElementSibling; } return { rows, next: n }; }
  const SKIP_SEL = '.subconfig_tr, .item_detail_toggle, div.choice_messages, span.product_messages';
  const NO_COPY_SEL = '.hpeRecommendedTooltip, .costReliefTooltip, .menu-clic-tag';
  function collectKeys(rows) {
    const byKey = new Map(), bySig = new Map(), counters = new Map();
    const visit = (e, anchor) => {
      const s = sigOf(e);
      const ck = anchor + '|' + s;
      const n = counters.get(ck) || 0; counters.set(ck, n + 1);
      byKey.set(ck + '#' + n, e);
      const l = bySig.get(s); if (l) l.push(e); else bySig.set(s, [e]);
      for (let c = e.firstElementChild; c; c = c.nextElementSibling) {
        if (c.matches(SKIP_SEL)) continue;               // ganzer Teilbaum wie im Original übersprungen
        visit(c, c.id || anchor);
      }
    };
    for (const row of rows) {
      if (row.matches(SKIP_SEL)) continue;
      visit(row, row.id || ('row:' + sigOf(row)));
    }
    return { byKey, bySig };
  }
  function hasEv(e) { const ev = W.jQuery._data(e, 'events'); return !!(ev && Object.keys(ev).length); }
  function planEvents(oldRows, newRows) {
    const O = collectKeys(oldRows), N = collectKeys(newRows);
    const ops = [];
    let byKey = 0, byExemplar = 0, none = 0;
    const exemplar = (s) => { const l = O.bySig.get(s) || []; for (const e of l) if (hasEv(e)) return e; return null; };
    for (const [key, ne] of N.byKey) {
      if (ne.matches(NO_COPY_SEL)) continue;
      const oe = O.byKey.get(key);
      if (oe && oe.tagName === ne.tagName) { ops.push({ from: oe, to: ne, data: true }); byKey++; continue; }
      const ex = exemplar(sigOf(ne));
      if (ex) { ops.push({ from: ex, to: ne, data: false }); byExemplar++; } else none++;
    }
    return { ops, byKey, byExemplar, none };
  }
  function applyEventOps(ops) {
    const $ = W.jQuery;
    let n = 0;
    for (const op of ops) {
      const ev = $._data(op.from, 'events');
      if (ev) for (const type in ev) for (const h of ev[type]) { $(op.to).on(h.origType + (h.namespace ? '.' + h.namespace : ''), h.selector || null, h.data, h.handler); n++; }
      if (op.data) {
        const dd = $.data(op.from);
        if (dd) for (const k in dd) { if (/^ui|tooltip|widget/i.test(k)) continue; $.data(op.to, k, dd[k]); }
      }
    }
    return n;
  }

  function r1Rebuild(self, choices, API) {
    const $ = W.jQuery;
    const wd = API.getWidgetData(self), cp = wd.cp;
    if (cp.searchTxt && cp.searchTxt.length) return { reason: 'search-active' };
    const LD = lastMenuData;
    if (!LD || LD.widgetData !== wd) return { reason: 'no-template-data' };
    const options = LD.options || API.getOptions(self);
    if (options.show_filters) return { reason: 'filters-shown' };
    if (!W.maui || !W.maui.template) return { reason: 'no-template' };
    const st = {};
    const step = (k, t) => { const d = now() - t; st[k] = r1((st[k] || 0) + d); recStep('r1:' + k, d); };
    const lives = [];
    for (const c of choices) {
      if (!c.header_tr || !c.header_tr.isConnected) return { reason: 'no-live-header' };
      lives.push(blockOf(c.header_tr));
    }
    const extraColCount = options.show_extra_columns ? Math.max(cp.extraColCount, 2) : 2;
    let t = now();
    const htmls = [];
    r1Rendering = true;
    try {
      for (const c of choices) {
        htmls.push(W.maui.template.apply('menu_widget_choice', { section: c.section, element: c, widgetData: wd, menuFn: LD.menuFn,
          options, extraColCount, HpeRecommended: LD.HpeRecommended }));
      }
    } finally { r1Rendering = false; }
    step('render', t);
    t = now();
    const doc = W.document.implementation.createHTMLDocument('oca-fast-r1');
    const fresh = [];
    let chars = 0;
    for (let i = 0; i < choices.length; i++) {
      chars += htmls[i].length;
      const tb = doc.createElement('tbody');
      const tbl = doc.createElement('table'); tbl.appendChild(tb); doc.body.appendChild(tbl);
      tb.innerHTML = htmls[i];
      const rows = Array.from(tb.children);
      if (!rows.length) return { reason: 'choice-not-rendered' };
      if (rows[0].id !== choices[i].header_tr.id) return { reason: 'header-mismatch' };
      if (rows.slice(1).some(BOUND)) return { reason: 'unexpected-boundary' };
      fresh.push(rows);
    }
    step('parse', t);
    t = now();
    const plans = fresh.map((rows, i) => planEvents(lives[i].rows, rows));
    step('planEvents', t);
    const viewMore = [];
    lives.forEach((L) => L.rows.forEach((r) => r.querySelectorAll('.view-btn.view-btn-expanded').forEach((b) => { const f = b.getAttribute('for'); if (f) viewMore.push(f); })));
    t = now();
    if (act('l1')) { try { const rows = []; lives.forEach((L) => L.rows.forEach((r) => { if (r.classList.contains('item_tr')) rows.push(r); else r.querySelectorAll('.item_tr').forEach((x) => rows.push(x)); })); l1.snap = l1Take(rows, false); } catch (e) { l1.snap = null; } }
    const newRowsAll = [];
    for (let i = 0; i < choices.length; i++) {
      const L = lives[i];
      const parent = L.rows[0].parentNode;
      const nodes = fresh[i].map((r) => W.document.adoptNode(r));
      const frag = W.document.createDocumentFragment();
      nodes.forEach((n) => frag.appendChild(n));
      parent.insertBefore(frag, L.rows[0]);
      L.rows.forEach((r) => r.remove());
      newRowsAll.push(nodes);
      (choices[i].items || []).forEach((it) => { it.tr_detail = null; });
    }
    if (l1.snap) l1.snap.rows = [].concat(...newRowsAll.map((ns) => [].concat(...ns.map((n) => (n.classList.contains('item_tr') && !n.classList.contains('adhoc_item_tr') ? [n] : Array.from(n.querySelectorAll('.item_tr:not(.adhoc_item_tr)')))))));
    step('replace', t);
    t = now();
    const copied = plans.reduce((s, p) => s + applyEventOps(p.ops), 0);
    step('applyEvents', t);
    t = now();
    {
      const d = W.document;
      const idMap = new Map();
      for (const ns of newRowsAll) for (const nd of ns) { if (nd.id) idMap.set(nd.id, nd); nd.querySelectorAll('[id]').forEach((x) => { if (!idMap.has(x.id)) idMap.set(x.id, x); }); }
      const gid = (id) => idMap.get(id) || d.getElementById(id);
      for (const c of choices) {
        c.header_tr = gid('choice_header_' + c.uid);
        c.titles_tr = gid('choice_column_titles_' + c.uid);
        c.status_img = gid('choice_status_icon_' + c.uid);
        (c.items || []).forEach((it) => { it.tr = gid('item_tr_' + it.uid); });
      }
      stats.r1MapFallback += choices.filter((c) => !c.header_tr).length;   // Auswahl ohne Zeilen (Template leer) – wie OCA: null
    }
    step('mapElements', t);
    t = now();
    const wopts = API.getOptions(self);
    for (let i = 0; i < choices.length; i++) {
      const c = choices[i], rows = newRowsAll[i];
      r3.pendingMsg.delete(c.uid); r3.pendingItem.delete(c.uid);
      if (wopts.show_choice_messages && !act('c10')) { API.showChoiceMessages(c); $(c.header_tr).find('div.choice_status').hide(); }
      if (wopts.show_item_messages) (c.items || []).forEach((it) => API.showItemMessages(it));
      if (wd.show_plc_source) { const cs = $('#section_header_adhoc_section').find('td').attr('colspan'); $(rows).find('td.choice_header').addBack('td.choice_header').prop('colspan', cs); }
      try {
        if ($.fn.makeTooltip) {
          const HR = API.hpeRec && API.hpeRec();
          if (HR && W.locale) {
            const tip = `
        <div class="hpeRecommendedTooltipContent">
            ${Object.entries(HR).filter(([rName]) => rName.toUpperCase() !== 'NONE').map(([, r]) => `<div> 
                        <div><span class="hpe_recommended ${r.class}" ></span></div>
                        <span> ${W.locale.get('mw.hperecommended.' + r.name)}</span>
                    </div>`).join(' ')}
        </div>
        `;
            $(rows).find('.hpeRecommendedTooltip').addBack('.hpeRecommendedTooltip').makeTooltip(tip);
          }
          $(rows).find('.costReliefTooltip').addBack('.costReliefTooltip').makeTooltip();
        }
      } catch (e) { /* tooltips are cosmetic */ }
    }
    if (wopts.show_choice_messages && act('c10')) { c10Render(choices, API.collapsible ? API.collapsible() : true); choices.forEach((c) => $(c.header_tr).find('div.choice_status').hide()); }
    step('messages', t);
    t = now();
    for (const c of choices) {
      const sec = c.section;
      if (sec && sec.show === false) API.showHideChoice(c, false, true, true);
      else API.showHideChoice(c, c.show, true, false);
    }
    step('showHide', t);
    return { ok: true, viewMore, htmlChars: chars, steps: st,
      events: { copied, byKey: plans.reduce((s, p) => s + p.byKey, 0), byExemplar: plans.reduce((s, p) => s + p.byExemplar, 0), unmatched: plans.reduce((s, p) => s + p.none, 0) } };
  }

  // ---------------------------------------------------------------------------
  // 9. Controller
  // ---------------------------------------------------------------------------
  let seq = 0;
  let procTouched = false;
  let b3BusyUntil = 0;
  const afterPaint = (cb) => ST(() => RAF(() => cb(now())), 5);

  function runOriginal(delta, self, API, ev) {
    procTouched = true;
    const key = optsKey(); ev.opts = key;
    const useD3 = act('d3') && delta && !deltaHas(delta, 'view');
    const t0 = now();
    if (useD3) {
      ev.d3 = true; stats.d3Runs++;
      let reloaded = false;
      try {
        const A = Object.assign({}, API, { reload: (s) => { reloaded = true; return API.reload(s); } });
        d3Run(delta, self, A);
      } catch (e) {
        if (reloaded) throw e;                        // Fehler im OCA-Reload -> unverändert weitergeben
        stats.d3Errors++; ev.d3Error = String(e && e.message || e).slice(0, 200);
        API.orig(delta, self);                        // Fehler vor dem Reload -> Original
      }
    } else API.orig(delta, self);
    const ms = now() - t0;
    stats.reloadMs.push(r1(ms));
    pushByOpts(stats.reloadByOpts, ms, key);
    ev.syncMs = r1(ms);
    if (lastSize) ev.size = lastSize;
    afterPaint((t) => { ev.untilPaintMs = r1(t - t0); pushByOpts(stats.reloadPaintByOpts, t - t0, key); logEvent(ev); });
    return ms;
  }

  function compareAgainstReference(self, API, my, ev, label) {
    ST(() => {
      if (my !== seq) { stats.compareInterrupted++; refRun = true; try { API.reload(self); postSteps(self, API); } finally { refRun = false; } logEvent({ decision: label + ' interrupted' }); return; }
      const flushed = r3FlushAll();
      let sigA;
      try { sigA = signature(self); } catch (e) { sigA = new Map(); }
      const t1 = now();
      refRun = true;
      try { API.reload(self); postSteps(self, API); } finally { refRun = false; }
      const refMs = now() - t1;
      ST(() => {
        let diffs = [];
        try { diffs = diffSig(sigA, signature(self)); } catch (e) { diffs = [{ key: 'signature-error', fast: String(e), original: '' }]; }
        const realDiffs = diffs.filter((x) => !x.hiddenOnly);
        Object.assign(ev, { decision: label, referenceReloadMs: r1(refMs), r3FlushedBeforeCompare: flushed, diffCount: realDiffs.length, hiddenOnlyCount: diffs.length - realDiffs.length, diffs });
        if (label === 'compare-reload') { stats.reloadCompares++; if (realDiffs.length) stats.reloadCompareDiffs++; }
        else { stats.compares++; stats.cmpReloadMs.push(r1(refMs)); if (realDiffs.length) stats.compareDiffs++; else if (diffs.length) stats.compareHiddenOnly++; }
        logEvent(ev);
      }, 80);
    }, 80);
  }

  function setKind(k) { if (cur) cur.kind = k; }

  // R4: Strukturänderung innerhalb von Auswahlen -> Modell wie OCA, dann nur diese Auswahlen neu
  function r4Run(delta, self, API, plan, my) {
    procTouched = true;
    const t0 = now();
    const wd = API.getWidgetData(self), cp = wd.cp, options = API.getOptions(self);
    const shows = {}; cp.sections.forEach((s) => { shows['s:' + s.uid] = s.show; (s.sectionElements || []).forEach((c) => { shows['c:' + s.uid + ':' + c.id] = c.show; }); });
    const addon0 = options.addon_mode, extra0 = cp.extraColCount;
    const spec = API.cpUpdateSpec(self);
    wrapSpec(spec, self, API);
    stripChoiceHandlers(spec, API, self);
    let res = null, rr = null;
    inFast++;
    try {
      API.updateObject(cp, spec, delta.f);
      API.preprocessChoicePoint(cp, options);
      cp.sections.forEach((s) => { if (('s:' + s.uid) in shows) s.show = shows['s:' + s.uid]; (s.sectionElements || []).forEach((c) => { const k = 'c:' + s.uid + ':' + c.id; if (k in shows) c.show = shows[k]; }); });
      if (options.addon_mode !== addon0) res = 'r4:addon_mode';
      else if (cp.extraColCount !== extra0) res = 'r4:extraCols';
      else {
        const list = plan.choices.map((c) => cp.uidToChoice[c.uid] || c).filter((c) => c && c.header_tr);
        rr = r1Rebuild(self, list, API);
        res = rr.ok ? fastFinish(self, { real: ['sections[].sectionElements[].items[].selected_value'] }, API, true) : 'r4:' + rr.reason;
        if (res === 'fast' && rr.viewMore.length && API.has('restoreViewMore')) API.restoreViewMore(rr.viewMore);
        if (res === 'fast' && API.has('refreshTable')) ST(() => { try { API.refreshTable(self, cp); } catch (e) { /* ignore */ } }, 1);
      }
    } catch (e) {
      res = 'error';
      stats.errors++; errorsThisPage++;
      logEvent({ decision: 'error', where: 'r4', error: String(e && e.stack || e).slice(0, 800) });
      autoOff();
    } finally { inFast--; }
    if (res !== 'fast') {
      stats.r4Fallback++; inc(stats.fallbackReasons, res);
      const key = optsKey(); const t = now();
      try { API.reload(self); } catch (e) { /* wie Original */ }
      const ms = now() - t; stats.reloadMs.push(r1(ms)); pushByOpts(stats.reloadByOpts, ms, key);
      const ev = { decision: 'fallback', reason: res, syncMs: r1(ms), opts: key };
      afterPaint((tt) => { ev.untilPaintMs = r1(tt - t); pushByOpts(stats.reloadPaintByOpts, tt - t, key); logEvent(ev); });
      return true;
    }
    afterUpdate(API, !W.jQuery('#section_header_adhoc_section').data('hide'));
    const ms = now() - t0;
    stats.r4++; stats.r4Ms.push(r1(ms));
    const ev = { decision: mode === 'on' ? 'r4' : 'compare-r4', choices: plan.choices.length, syncMs: r1(ms), r1Steps: rr.steps };
    if (mode === 'on') { afterPaint((t) => { ev.untilPaintMs = r1(t - t0); stats.r4PaintMs.push(ev.untilPaintMs); logEvent(ev); }); return true; }
    compareAgainstReference(self, API, my, ev, 'compare-r4');
    return true;
  }
  function autoOff() { if (errorsThisPage >= 3 && mode === 'on') { mode = 'off'; invalidateKey(); GM_setValue(K.mode, 'off'); logEvent({ decision: 'auto-off nach 3 Fehlern' }); flushNow(); } }

  function choiceUidOf(el) {
    const h = el && el.closest && el.closest('tr[id^="choice_header_"]');
    return h ? h.id.slice('choice_header_'.length) : null;
  }

  function process(delta, self, rawApi) {
    const my = ++seq;
    const API = getApi() || rawApi;
    if (mode === 'off' || !delta || !API.handleDeltas || !API.needsRefresh) return API.orig(delta, self);
    stats.updates++;
    const spec0 = API.cpUpdateSpec(self);
    if (act('z2')) z2Scan(API.getChoicePoint(self));
    const reloadCompare = mode === 'compare' && (opts.d2 || opts.d3 || opts.c8 || opts.c10 || opts.l1 || opts.s1);
    if (delta.n && !delta.f && act('r5')) {
      const t5 = now(); let r;
      try { r = r5Convert(spec0, API.getChoicePoint(self), delta.n, API); } catch (e) { r = { ok: false, reason: 'fehler:' + String(e && e.message || e).slice(0, 80) }; }
      const ms5 = r1(now() - t5); stats.r5Ms.push(ms5); if (stats.r5Ms.length > 200) stats.r5Ms.shift();
      recStep('r5:convert', ms5);
      if (r.ok) { stats.r5++; stats.r5Fields += r.fields; delta = { f: r.f }; logEvent({ decision: 'r5', ok: true, fields: r.fields, ms: ms5 }); }
      else { stats.r5Fallback++; inc(stats.r5Reasons, r.reason.split(':')[0]); logEvent({ decision: 'r5', ok: false, reason: r.reason.slice(0, 200), ms: ms5 }); }
    }

    if (API.needsRefresh(spec0, delta) || !delta.f) {
      stats.structural++; setKind('structural');
      let plan = null;
      try { plan = r4Plan(spec0, API.getChoicePoint(self), delta); } catch (e) { plan = { ok: false, reason: 'fehler' }; }
      if (plan.ok) stats.r4Capable++; else inc(stats.r4Reasons, plan.reason.split(':')[0]);
      if (plan.ok && act('r4') && r4Run(delta, self, API, plan, my)) return;
      runOriginal(delta, self, API, { decision: 'structural', r4: plan.ok ? 'fähig (' + plan.choices.length + ' Auswahlen)' : plan.reason });
      if (reloadCompare) compareAgainstReference(self, API, my, { decision: 'compare-reload', cause: 'structural' }, 'compare-reload');
      return;
    }
    const cp = API.getChoicePoint(self);
    const pruneNow = mode === 'on' || mode === 'compare';
    const an = analyze(spec0, cp, delta.f, pruneNow);
    an.real.forEach((l) => inc(stats.fieldReal, l));
    an.noop.forEach((l) => inc(stats.fieldNoop, l));
    an.unknown.forEach((u) => inc(stats.unknownFields, u));
    const realSummary = countBy(an.real), noopCount = an.noop.length;
    const showAdHoc = !W.jQuery('#section_header_adhoc_section').data('hide');

    function runReloadFallback(reason) {
      procTouched = true;
      stats.fallback++; inc(stats.fallbackReasons, reason);
      const key = optsKey();
      const t = now();
      try { API.reload(self); } catch (e) { /* same as original failure */ }
      const ms = now() - t;
      stats.reloadMs.push(r1(ms)); pushByOpts(stats.reloadByOpts, ms, key);
      const ev = { decision: 'fallback', reason, syncMs: r1(ms), opts: key };
      afterPaint((tt) => { ev.untilPaintMs = r1(tt - t); pushByOpts(stats.reloadPaintByOpts, tt - t, key); logEvent(ev); });
    }

    // ---- Reload nötig: R1 oder Reload
    if (!an.safe) {
      if (an.r1Capable) stats.r1Capable++;
      if (an.r1Capable && act('r1')) {
        setKind('r1');
        const spec = API.cpUpdateSpec(self);
        wrapSpec(spec, self, API);
        if (!stripChoiceHandlers(spec, API, self)) { stats.r1Fallback++; inc(stats.fallbackReasons, 'r1:spec'); runOriginal(delta, self, API, { decision: 'fallback', reason: 'r1:spec' }); return; }
        inFast++;
        const t0 = now();
        let res, rr = null;
        try {
          procTouched = true;
          API.handleDeltas(cp, spec, delta.f);
          an.choices.forEach((c) => { if (c.messages && API.has('preProcessMessages')) API.preProcessMessages(c.messages); });
          if (computeSelFlags(cp, API.getOptions(self))) res = 'fallback:addon_mode';
          else {
            rr = r1Rebuild(self, an.choices, API);
            res = rr.ok ? fastFinish(self, an, API, true) : 'r1:' + rr.reason;
          }
          if (res === 'fast' && rr.viewMore.length && API.has('restoreViewMore')) API.restoreViewMore(rr.viewMore);
          if (res === 'fast' && API.has('refreshTable')) ST(() => { try { API.refreshTable(self, cp); } catch (e) { /* ignore */ } }, 1);
        } catch (e) {
          res = 'error';
          stats.errors++; errorsThisPage++;
          logEvent({ decision: 'error', where: 'r1', error: String(e && e.stack || e).slice(0, 800) });
          autoOff();
        } finally { inFast--; }
        if (res !== 'fast') { stats.r1Fallback++; runReloadFallback(res); return; }
        afterUpdate(API, showAdHoc);
        const ms = now() - t0;
        stats.r1++; stats.r1Ms.push(r1(ms));
        const ev = { decision: mode === 'on' ? 'r1' : 'compare-r1', real: realSummary, noop: noopCount, choices: an.choices.length, syncMs: r1(ms), htmlChars: rr.htmlChars, r1Steps: rr.steps, events: rr.events };
        if (mode === 'on') { afterPaint((t) => { ev.untilPaintMs = r1(t - t0); stats.r1PaintMs.push(ev.untilPaintMs); logEvent(ev); perfGuard(); }); return; }
        compareAgainstReference(self, API, my, ev, 'compare-r1');
        return;
      }
      stats.unsafe++; setKind('unsafe');
      uniq(an.unsafe).forEach((u) => inc(stats.unsafeReasons, u));
      runOriginal(delta, self, API, { decision: 'unsafe', r1Capable: an.r1Capable, r1Active: act('r1'), reasons: uniq(an.unsafe).slice(0, 8), real: realSummary, noop: noopCount });
      if (reloadCompare) compareAgainstReference(self, API, my, { decision: 'compare-reload', cause: 'unsafe' }, 'compare-reload');
      return;
    }

    if (!an.real.length) stats.noopOnly++;
    stats.fastCapable++;

    if (mode === 'shadow' || (mode === 'on' && !act('fast'))) {
      setKind('fast-capable');
      const ms = runOriginal(delta, self, API, { decision: mode === 'shadow' ? 'fast-capable (shadow)' : 'fast-capable (fast off)', real: realSummary, noop: noopCount });
      if (mode === 'shadow') stats.shadowCapableReloadMs.push(r1(ms));
      return;
    }

    // ---- Aktiv / Vergleich: gezieltes Update
    setKind('fast');
    const spec = API.cpUpdateSpec(self);
    wrapSpec(spec, self, API);
    timeHandlers(spec);
    const t0 = now();
    let res;
    inFast++;
    try {
      procTouched = true;
      API.handleDeltas(cp, spec, delta.f);
      res = fastFinish(self, an, API, false);
      if (frame) frame.addonMs = (frame.addonMs || 0) + (now() - t0);
    } catch (e) {
      res = 'error';
      stats.errors++; errorsThisPage++;
      logEvent({ decision: 'error', where: 'fast', error: String(e && e.stack || e).slice(0, 800) });
      autoOff();
    } finally { inFast--; }
    if (res !== 'fast') { runReloadFallback(res); return; }
    afterUpdate(API, showAdHoc);
    const fastMs = now() - t0;
    if (mode === 'on') {
      stats.fast++; stats.fastMs.push(r1(fastMs));
      const ev = { decision: 'fast', real: realSummary, noop: noopCount, syncMs: r1(fastMs) };
      afterPaint((t) => { ev.untilPaintMs = r1(t - t0); stats.fastPaintMs.push(ev.untilPaintMs); logEvent(ev); });
      return;
    }
    stats.cmpFastMs.push(r1(fastMs));
    compareAgainstReference(self, API, my, { real: realSummary, noop: noopCount, fastMs: r1(fastMs) }, 'compare');
  }

  W.__ocaFast = {
    version: VERSION,
    setApi(f) { apiFactory = f; apiCache = null; },
    call: callWrapped,
    d1,
    // C13: jQuery .show() ohne Lesen des berechneten Stils (gleiche Logik wie C5)
    showEl(jq) {
      if (!act('c13')) { jq.show(); return; }
      for (let i = 0; i < jq.length; i++) { const el = jq[i]; const v = c5Predict(el); if (el.style.display !== v) el.style.display = v; stats.c13Fast++; }
    },
    // B3: Toggle direkt statt blockUI + setTimeout; Klicks aus der Arbeitszeit verwerfen (wie das Overlay)
    nb(wrap, fn) {
      const wrapped = wrap(fn);
      return function (evt) {
        if (!act('b3')) return wrapped.apply(this, arguments);
        if (evt && typeof evt.timeStamp === 'number' && evt.timeStamp > 0 && evt.timeStamp < b3BusyUntil) { stats.b3Dropped++; return undefined; }
        const t = now(); stats.b3Runs++;
        try { return fn.apply(this, arguments); }
        catch (e) { try { W.maui.fn.handleError(e); } catch (e2) { /* wie Original */ } return undefined; }
        finally { const d = now() - t; b3BusyUntil = now(); stats.b3Ms = r1(stats.b3Ms + d); recStep('b3:toggle', d); }
      };
    },
    timed(name, fn) { const t = now(); try { return fn(); } finally { recStep(name, now() - t); } },

    onUpdate(updateData) {
      const c = { t0: now(), steps: {}, kind: updateData && updateData.refresh ? 'server-refresh' : null, opts: optsKey() };
      cur = c;
      if (updateData && updateData.refresh) { stats.updates++; stats.serverRefresh++; }
      ST(() => RAF(() => { try { finalizeUpdate(c); } catch (e) { /* ignore */ } }), 0);
    },

    // P3 – Text einer Meldungszeile
    liText(el) {
      try {
        const ck = (act('c7') || mode === 'compare') && !refRun ? c7Key(el) : null;
        if (r2Hidden) {
          if (ck && mcache.has(ck)) { stats.c7Hit++; return mcache.get(ck); }
          const r = emuText(el);
          if (r.unknown) { stats.liUnknownHidden++; const u = choiceUidOf(el); if (u) r2Unknown.add(u); }
          return r.text;
        }
        if (mode === 'compare' && !refRun) {
          const real = el.innerText;
          learnText(el);
          const fp = emuText(el).text;
          stats.liChecks++;
          if (collapses(fp) !== collapses(real)) {
            stats.liMismatch++;
            if (liSamples++ < 10) logEvent({ decision: 'liText-mismatch', real: real.slice(0, 400), fast: fp.slice(0, 400), html: el.innerHTML.slice(0, 600) });
          }
          if (ck && el.offsetParent !== null) c7Store(ck, real);
          return real;
        }
        if (mode === 'on') {
          if (ck) { const v = mcache.get(ck); if (v !== undefined) { stats.c7Hit++; return v; } }
          if (act('liText')) { const r = emuText(el); if (!r.unknown) return r.text; stats.liUnknown++; }
          const real = el.innerText;
          if (ck) { stats.c7Miss++; if (el.offsetParent !== null) c7Store(ck, real); }
          return real;
        }
      } catch (e) { /* fall through */ }
      return el.innerText;
    },

    // P4 – Sichtbarkeit einer Zeile
    vis(el) {
      try {
        if (r2Hidden) return fastVis(el);
        if (mode === 'compare' && !refRun) {
          const real = W.jQuery(el).css('display') !== 'none', fast = fastVis(el);
          stats.visChecks++;
          if (real) for (const cl of el.classList) if (!learn.visCls[cl]) { learn.visCls[cl] = 1; learnDirty = true; }
          if (real !== fast) {
            stats.visMismatch++;
            if (!real) { for (const cl of el.classList) inc(learn.hideCls, cl); learnDirty = true; } else stats.visFastHidesVisible++;
            if (visSamples++ < 10) logEvent({ decision: 'vis-mismatch', real, fast, cls: el.className.slice(0, 200), inline: el.style.display });
          }
          return real;
        }
        if (mode === 'on' && act('vis')) return fastVis(el);
      } catch (e) { /* fall through */ }
      return W.jQuery(el).css('display') !== 'none';
    },
    visFirst(jq) {
      if (!jq || !jq.length) return true;
      return W.__ocaFast.vis(jq[0]);
    },

    // P7 – $(item.tr).closest(".uavailableTable_tr").show()
    showWrap(tr) {
      const $ = W.jQuery;
      const w = tr && tr.closest ? tr.closest('.uavailableTable_tr') : null;
      if (!w) return;
      try {
        if ((mode === 'on' && act('c5')) || r2Hidden) {
          const v = c5Predict(w);
          if (w.style.display !== v) w.style.display = v;
          stats.c5Fast++;
          return;
        }
        if (mode === 'compare' && !refRun) {
          const pred = c5Predict(w);
          const t = now(); $(w).show(); stats.c5JqMs = r1(stats.c5JqMs + now() - t); stats.c5Jq++;
          stats.c5Checks++;
          if (w.style.display !== pred) {
            stats.c5Mismatch++;
            if (c5Samples++ < 10) logEvent({ decision: 'c5-mismatch', predicted: pred, jquery: w.style.display, cls: w.className.slice(0, 200) });
          }
          return;
        }
      } catch (e) { /* fall through */ }
      const t = now(); $(w).show(); stats.c5JqMs = r1(stats.c5JqMs + now() - t); stats.c5Jq++;
    },

    process(delta, self, rawApi) {
      const f = beginFrame('processUpdates', null);
      procTouched = false;
      try { return process(delta, self, rawApi); }
      catch (e) {
        stats.errors++; errorsThisPage++;
        logEvent({ decision: 'error', where: 'process', touched: procTouched, error: String(e && e.stack || e).slice(0, 800) });
        autoOff();
        if (procTouched) throw e;                 // Fehler aus OCA selbst (Reload) -> unverändert weitergeben
        return rawApi.orig(delta, self);          // Fehler im Add-on vor jeder Änderung -> Original ausführen
      } finally { if (f) endFrame(f); }
    },
  };

  W.__ocaFast._t = { emuText, fastVis, analyze, collapses, syncSectionIcons, navIcon, signature, diffSig, canonical, templateDiag, leakCount,
    blockOf, planEvents, applyEventOps, r1Rebuild, collectKeys, refilterAll, getApi, c5Predict, learn, stats, d2, r3, d1reg, have, avail, availWhy, opts,
    events, flushNow, watchdog, perfGuard, mcache, c10Render, wrapCounters, dcache, modelOnlyHandlers, d3Run, deltaHas, report, verCheck,
    get patchNotes() { return patchNotes; }, get utilsNotes() { return utilsNotes; }, get patchStatus() { return patchStatus; }, get utilsStatus() { return utilsStatus; },
    get templateNames() { return templateNames; }, get lastMenuData() { return lastMenuData; }, get lastPatch() { return lastPatch; } };

  // ---------------------------------------------------------------------------
  // 9b. Befundbericht fürs OCA-Team
  // ---------------------------------------------------------------------------
  function aggStep(name) {
    let n = 0, total = 0, max = 0;
    for (const k in stats.stepsByOpts) { const o = stats.stepsByOpts[k]; for (const ph in o) { const a = o[ph][name]; if (a) { n += a.n; total += a.total; max = Math.max(max, a.max); } } }
    return { n, total: r1(total), max: r1(max) };
  }
  function report() {
    const has = (p) => (mwSrc.indexOf(p) >= 0 ? 'menu_widget.js' : '') + (muSrc.indexOf(p) >= 0 ? (mwSrc.indexOf(p) >= 0 ? ' + ' : '') + 'menu_utils.js' : '');
    const st = (n) => { const a = aggStep(n); return a.n ? a.n + ' Aufrufe, Σ ' + Math.round(a.total) + ' ms, max ' + Math.round(a.max) + ' ms' : 'nicht gemessen'; };
    const sumMap = (m) => Object.values(m || {}).reduce((x, v) => x + v, 0);
    const noop = sumMap(stats.fieldNoop), real = sumMap(stats.fieldReal);
    const rz = aggStep('resize'), rl = aggStep('reload');
    const F = [
      ['Meldungszeilen: innerText pro Zeile erzwingt Layout (Einklapp-Prüfung)', 'list_item.innerText', st('showChoiceMessagesAll') + (stats.c10Runs ? ' · mit C10: Lesezeit gesamt ' + Math.round(stats.c10ReadMs) + ' ms für ' + stats.c10Lis + ' Zeilen' : ''), 'Erst alle Listen rendern, dann alle Texte lesen, dann Klassen setzen – oder Einklappbarkeit aus den Daten bestimmen'],
      ['displayLeadTime: $.grep über alle Positionen pro Zeile (O(n²)) und colspan als String +1 ("12"+1="121")', 'var Obj=$.grep(itemMapping', st('cb:get_showleadtime'), 'Map uid->Eintrag; colspan als Zahl'],
      ['Spalten-Loader (Preis, TAA, Kosten, Lieferzeit, CO2) laden nach jedem Update alle Positionen neu', 'method:"get_price"', st('loadPrice'), 'Nur bei Konfigurationsänderungen mit Preiswirkung bzw. nur neue Zeilen laden'],
      ['searchAdHoc nach jedem Update, auch bei leerer Suche', 'function searchAdHoc(', st('searchAdHoc'), 'Bei leerer Suche und unverändertem Ad-Hoc überspringen'],
      ['Pfeil-Animation: fadeOut/fadeIn liest pro Pfeil den berechneten Stil', 'curent.fadeOut(250', st('changeToggleImage'), 'Klasse direkt umschalten, Animation per CSS-Transition'],
      ['Gruppen-Container: .show() pro nicht verfügbarer Position', '.closest(".uavailableTable_tr").show()', stats.c5Jq ? stats.c5Jq + ' Aufrufe, Σ ' + Math.round(stats.c5JqMs) + ' ms' : 'per C5 umgangen: ' + stats.c5Fast + ' Aufrufe', 'Sichtbarkeit der Gruppe einmal pro Auswahl setzen'],
      ['refreshTable: $(this).css("display") pro Zeile', '$(this).css("display")!="none"', st('refreshTable'), 'style.display / Klassen prüfen statt berechnetem Stil'],
      ['processUpdates: DOM-Handler laufen, danach trotzdem Komplett-Reload', 'handleDeltas(cp,spec,delta.f);reload(self)', st('reload'), 'Bei Reload nur Modell aktualisieren; bei Feldänderungen gezielt ohne Reload'],
      ['Reload baut das gesamte Menü neu (self.empty(); load(self))', 'self.empty();load(self)', st('load') + (lastSize ? ' · Größe: ' + lastSize.items + ' Positionen, ' + lastSize.dom + ' DOM-Knoten' : ''), 'Nur betroffene Auswahlen neu rendern (Template menu_widget_choice)'],
      ['applyFilters: setTimeout(function(){this.refreshTable…}) – this zeigt auf window', 'setTimeout(function(){this.refreshTable', '–', 'Pfeilfunktion oder gebundenes this'],
      ['handleExtendedProductsChange nutzt nicht definierte Variable avail', 'function handleExtendedProductsChange(item,products,self){if(avail)', '–', 'Parameter korrekt verwenden'],
      ['updateTextValue wird mit falschen Argumenten aufgerufen', 'updateTextValue(o,v)', '–', 'Signatur (choice,f,text) beachten'],
      ['Event-Handler werden bei jedem Update/Reload erneut angehängt', '$("#imgToolTip").on({', 'D1 entfernte ' + stats.d1Removed + ' doppelte Handler', 'Vor .on() mit Namespace .off() aufrufen'],
      ['resize() mehrfach pro Reload', 'function resize()', rl.n ? (Math.round(rz.n / rl.n * 10) / 10) + ' Aufrufe pro Reload (' + st('resize') + ')' : st('resize'), 'Einmal am Ende des Reloads'],
      ['showHideAdHoc scrollt nach Updates animiert (scrollToVisible)', 'if(noAnimate===undefined)scrollToVisible(', st('scrollToVisible'), 'Nur bei Benutzeraktion scrollen'],
      ['Server sendet überwiegend unveränderte Felder', '–', (noop + real) ? Math.round(noop / (noop + real) * 100) + ' % Leerlauf (' + noop + ' von ' + (noop + real) + ' Feldern)' : 'nicht gemessen', 'Server-seitig nur echte Änderungen senden'],
    ];
    const NV = Object.entries(stats.net).sort((a, b) => b[1].total - a[1].total).slice(0, 15);
    const L = ['# OCA Menü – Befundbericht (OCA Fast ' + VERSION + ')', '',
      '- Erstellt: ' + new Date().toISOString(), '- OCA-Code: menu_widget ' + (mwHash || '–') + ', menu_utils ' + (muHash || '–'),
      '- Messbasis: ' + stats.updates + ' Updates, ' + stats.slowCalls + ' langsame Aktionen, ' + stats.longTasks + ' Long Tasks', '',
      '| # | Befund | Fundstelle im aktuellen Code | Messwert | Vorschlag |', '|---:|---|---|---|---|'];
    F.forEach((f, i) => L.push('| ' + (i + 1) + ' | ' + f[0] + ' | ' + (f[1] === '–' ? '–' : (has(f[1]) || 'nicht gefunden')) + ' | ' + f[2] + ' | ' + f[3] + ' |'));
    if (NV.length) {
      L.push('', '## Server-Anfragen (Browser-Sicht)', '', 'Protokoll: ' + (Object.entries(stats.netProto).map(([k, v]) => k + ' ' + v).join(', ') || 'unbekannt') +
        ' · synchrone Anfragen: ' + stats.netSync + ' (Σ ' + Math.round(stats.netSyncMs) + ' ms, Browser in dieser Zeit eingefroren)', '',
        '| Methode | Anzahl | davon nach Klick | davon synchron | Σ s | Ø ms | max ms | Ø KB |', '|---|---:|---:|---:|---:|---:|---:|---:|');
      NV.forEach(([k, a]) => L.push('| ' + k.replace(/\|/g, '/') + ' | ' + a.n + ' | ' + a.click + ' | ' + a.sync + ' | ' + Math.round(a.total / 100) / 10 + ' | ' + Math.round(a.total / a.n) + ' | ' + Math.round(a.max) + ' | ' + Math.round(a.bytes / a.n / 1024) + ' |'));
    }
    L.push('', 'Messwerte stammen aus dem Add-on-Protokoll dieses Browsers (inkl. Add-on-Optimierungen, sofern aktiv). Keine Konfigurationsdaten enthalten.');
    return L.join('\n');
  }

  // ---------------------------------------------------------------------------
  // 10. C1 animations, C4 containment
  // ---------------------------------------------------------------------------
  function applyFx() { try { if (W.jQuery && W.jQuery.fx) W.jQuery.fx.off = !!(opts.fx && mode === 'on'); } catch (e) { /* ignore */ } }

  let containEl = null;
  function applyContain() {
    const want = opts.contain && mode === 'on';
    if (want && !containEl && W.document.head) {
      containEl = W.document.createElement('style');
      containEl.id = 'oca-fast-contain';
      containEl.textContent = '#extended_overview_menu .menu_table tr.availableTable > td > table,' +
        '#extended_overview_menu .menu_table tr.uavailableTable_tr > td > table{content-visibility:auto;contain-intrinsic-size:auto 400px}';
      W.document.head.appendChild(containEl);
    } else if (!want && containEl) { containEl.remove(); containEl = null; }
  }
  function applyAll() { applyFx(); applyContain(); }

  // ---------------------------------------------------------------------------
  // 12. Eigenes Logo statt HPE-Logo (nur Optik, unabhängig vom Modus)
  // ---------------------------------------------------------------------------
  const LOGO_DEFAULT = 'data:image/png;base64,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';
  let LOGO_URL = LOGO_DEFAULT;
  const KL = 'ocafast5.logo';
  let LOGO_RATIO = 127 / 97;     // Seitenverhältnis des aktuellen Bildes
  const KLD = 'ocafast5.logoData';
  (() => { try { const d = GM_getValue(KLD, null); if (d && typeof d.url === 'string' && d.url.indexOf('data:image/') === 0) { LOGO_URL = d.url; if (d.ratio > 0) LOGO_RATIO = d.ratio; } } catch (e) { /* Standardbild */ } })();
  function setLogoImage(url, ratio, name) {
    removeLogo();
    LOGO_URL = url || LOGO_DEFAULT; LOGO_RATIO = ratio > 0 ? ratio : 127 / 97;
    if (url) GM_setValue(KLD, { url, ratio: LOGO_RATIO, name: name || '', at: new Date().toISOString() }); else GM_setValue(KLD, null);
    logoCfg.on = true; GM_setValue(KL, logoCfg);
    applyLogo(); refreshPanel(url ? 'Eigenes Bild gesetzt: ' + (name || '') : 'Standardbild wiederhergestellt.');
  }
  function pickLogoFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { refreshPanel('Keine Bilddatei.'); return; }
    if (file.size > 2 * 1024 * 1024) { refreshPanel('Bild zu groß (max. 2 MB).'); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const url = String(fr.result);
      const im = new Image();
      im.onload = () => setLogoImage(url, im.naturalWidth / Math.max(1, im.naturalHeight), file.name + ' (' + im.naturalWidth + '×' + im.naturalHeight + ', ' + Math.round(file.size / 1024) + ' KB)');
      im.onerror = () => refreshPanel('Bild konnte nicht gelesen werden.');
      im.src = url;
    };
    fr.onerror = () => refreshPanel('Datei konnte nicht gelesen werden.');
    fr.readAsDataURL(file);
  }
  const logoCfg = Object.assign({ on: true, sel: null, scale: 2.2 }, GM_getValue(KL, {}));
  const logo = { el: null, kind: null, orig: null, styleEl: null, timer: null, picking: false, how: null, unclip: [] };
  const LOGO_RX = /hpe|hewlett|logo|brand/i;
  const clampScale = (v) => Math.max(1, Math.min(4, Math.round((+v || 1) * 10) / 10));

  function cssPath(el) {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = [];
    let e = el;
    while (e && e.nodeType === 1 && parts.length < 6) {
      let p = e.tagName.toLowerCase();
      if (e.id) { parts.unshift('#' + CSS.escape(e.id)); break; }
      const cls = Array.from(e.classList).filter((c) => !/^ocafast/.test(c)).slice(0, 2);
      if (cls.length) p += '.' + cls.map((c) => CSS.escape(c)).join('.');
      const sib = e.parentElement ? Array.from(e.parentElement.children).filter((x) => x.tagName === e.tagName) : [];
      if (sib.length > 1) p += ':nth-of-type(' + (sib.indexOf(e) + 1) + ')';
      parts.unshift(p); e = e.parentElement;
    }
    return parts.join(' > ');
  }
  function bgOf(el) { try { return W.getComputedStyle(el).backgroundImage || 'none'; } catch (e) { return 'none'; } }
  function describe(el) {
    return (el.tagName || '').toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList && el.classList.length ? '.' + Array.from(el.classList).slice(0, 3).join('.') : '');
  }
  function findLogo() {
    const d = W.document;
    if (logoCfg.sel) { const el = d.querySelector(logoCfg.sel); if (el) return { el, how: 'gewählt' }; }
    const vw = W.innerWidth || 1200;
    const seen = new Set(), cand = [];
    for (let x = 8; x <= Math.min(360, vw / 2); x += 24) for (let y = 4; y <= 90; y += 14) {
      for (const el of d.elementsFromPoint(x, y)) {
        if (seen.has(el) || el === d.body || el === d.documentElement) continue;
        seen.add(el);
        if (el.closest && el.closest('[data-oca-fast-panel]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 16 || r.height < 12 || r.width > 420 || r.height > 140 || r.top > 120) continue;
        const tag = el.tagName;
        const attrs = [el.id, el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className, el.getAttribute('alt'), el.getAttribute('title'), el.getAttribute('aria-label'), tag === 'IMG' ? el.getAttribute('src') : ''].join(' ');
        let score = 0;
        if (tag === 'IMG') score += 4;
        if (tag === 'svg' || tag === 'SVG') score += 3;
        const bg = tag === 'IMG' || tag === 'svg' ? 'none' : bgOf(el);
        if (bg !== 'none' && /url\(/.test(bg)) score += 2 + (LOGO_RX.test(bg) ? 3 : 0);
        if (LOGO_RX.test(attrs)) score += 4;
        if (el.closest('header, .header, #header, [class*="header"], [id*="header"], nav, [class*="navbar"]')) score += 1;
        if ((tag === 'IMG' || tag === 'svg') && el.closest('a')) score += 1;
        if (score >= 5) cand.push({ el, score: score - r.left / 400 });
      }
    }
    cand.sort((a, b) => b.score - a.score);
    return cand.length ? { el: cand[0].el, how: 'automatisch' } : null;
  }

  function logoCss() {
    if (logo.styleEl) return;
    logo.styleEl = W.document.createElement('style');
    logo.styleEl.id = 'ocafast-logo-style';
    logo.styleEl.textContent = '[data-ocafast-logo="bg"]{background-image:url("' + LOGO_URL + '") !important;background-size:contain !important;' +
      'background-repeat:no-repeat !important;background-position:left center !important}' +
      '[data-ocafast-logo="bg"] > *{visibility:hidden !important}' +
      'img[data-ocafast-logo="img"]{object-fit:contain !important;object-position:left center !important}' +
      '[data-ocafast-logo]{transform-origin:left center !important;position:relative;z-index:50;' +
      'filter:none !important;-webkit-filter:none !important;mix-blend-mode:normal !important;opacity:1 !important}' +
      '[data-ocafast-logo-wrap]{filter:none !important;-webkit-filter:none !important;mix-blend-mode:normal !important}';
    (W.document.head || W.document.documentElement).appendChild(logo.styleEl);
  }

  // Größe: Platz im Layout bleibt wie beim HPE-Logo, das Bild wird per transform vergrößert
  // (verschiebt nichts, Klickfläche wächst mit). Vorfahren mit overflow:hidden werden geöffnet.
  function applyScale() {
    const el = logo.el; if (!el) return;
    const k = clampScale(logoCfg.scale);
    el.style.transform = k === 1 ? '' : 'scale(' + k + ')';
    restoreClip();
    if (k === 1) return;
    let a = el.parentElement;
    for (let i = 0; a && i < 4 && a !== W.document.body; i++, a = a.parentElement) {
      try {
        const cs = W.getComputedStyle(a);
        if (cs.overflow !== 'visible' || cs.overflowY !== 'visible') { logo.unclip.push({ a, ov: a.style.overflow }); a.style.overflow = 'visible'; }
      } catch (e) { /* ignore */ }
    }
  }
  // Filter von Vorfahren: aufheben, wenn der Vorfahre nur das Logo enthält (z. B. der Link), sonst protokollieren
  function fixFilters(el) {
    try {
      W.document.querySelectorAll('[data-ocafast-logo-wrap]').forEach((x) => x.removeAttribute('data-ocafast-logo-wrap'));
      const found = [];
      let a = el.parentElement;
      for (let i = 0; a && i < 6 && a !== W.document.body; i++, a = a.parentElement) {
        const cs = W.getComputedStyle(a);
        const f = cs.filter && cs.filter !== 'none' ? cs.filter : null, mb = cs.mixBlendMode !== 'normal' ? cs.mixBlendMode : null;
        if (!f && !mb) continue;
        const onlyLogo = a.querySelectorAll('img, svg, span, div, a, i').length <= 3 && !(a.textContent || '').trim();
        if (onlyLogo) a.setAttribute('data-ocafast-logo-wrap', '');
        found.push({ el: describe(a), filter: f, blend: mb, neutralisiert: onlyLogo });
      }
      const own = W.getComputedStyle(el);
      logo.filterInfo = found;
      if (found.length) logEvent({ decision: 'logo-filter', ancestors: found, ownFilterNow: own.filter });
    } catch (e) { /* ignore */ }
  }
  function restoreClip() { logo.unclip.forEach((u) => { try { u.a.style.overflow = u.ov; } catch (e) { /* ignore */ } }); logo.unclip = []; }

  function applyLogo() {
    if (!logoCfg.on) return;
    try {
      if (logo.el && logo.el.isConnected) {
        if (logo.kind === 'img' && logo.el.getAttribute('src') !== LOGO_URL) { logo.el.removeAttribute('srcset'); logo.el.setAttribute('src', LOGO_URL); }
        const sig = (logo.el.parentElement && logo.el.parentElement.className) + '|' + W.location.pathname + W.location.hash;
        if (sig !== logo.fsig) { logo.fsig = sig; fixFilters(logo.el); }
        return;
      }
      logo.el = null; restoreClip();
      const f = findLogo();
      if (!f) return;
      const el = f.el, r = el.getBoundingClientRect();
      let w = Math.round(r.width), h = Math.round(r.height);
      if (logoCfg.base && (h > logoCfg.base.h * 1.4 || w > logoCfg.base.w * 1.4 || h < 8)) { logEvent({ decision: 'logo-size-fix', measured: w + 'x' + h, used: logoCfg.base.w + 'x' + logoCfg.base.h }); w = logoCfg.base.w; h = logoCfg.base.h; }
      else if (!logoCfg.base && h >= 10 && h <= 40 && w >= 20 && w <= 300) { logoCfg.base = { w, h }; GM_setValue(KL, logoCfg); }
      logoCss();
      if (el.tagName === 'IMG') {
        logo.orig = { src: el.getAttribute('src'), srcset: el.getAttribute('srcset'), w: el.style.width, h: el.style.height, tf: el.style.transform, mr: el.style.marginRight };
        // Box nur so breit wie das Bild (sonst würde die vergrößerte, leere Fläche Klicks daneben abfangen);
        // der Rest der alten Breite bleibt als Rand erhalten -> Layout unverändert
        const iw = Math.min(w, Math.round(h * LOGO_RATIO));
        const mr = parseFloat(W.getComputedStyle(el).marginRight) || 0;
        el.style.width = iw + 'px'; el.style.height = h + 'px'; el.style.marginRight = (mr + w - iw) + 'px';
        el.removeAttribute('srcset'); el.setAttribute('src', LOGO_URL);
        el.setAttribute('data-ocafast-logo', 'img'); logo.kind = 'img'; logo.el = el;
      } else if (el.tagName.toLowerCase() === 'svg') {
        const img = W.document.createElement('img');
        img.src = LOGO_URL; img.alt = 'Logo'; img.setAttribute('data-ocafast-logo', 'img');
        const iw2 = Math.min(w, Math.round(h * LOGO_RATIO));
        img.style.width = iw2 + 'px'; img.style.height = h + 'px'; img.style.verticalAlign = 'middle'; img.style.marginRight = (w - iw2) + 'px';
        el.parentNode.insertBefore(img, el);
        logo.orig = { svgDisplay: el.style.display, svg: el };
        el.style.display = 'none';
        logo.kind = 'svg'; logo.el = img;
      } else {
        logo.orig = { w: el.style.width, h: el.style.height, tf: el.style.transform };
        el.style.width = w + 'px'; el.style.height = h + 'px';
        el.setAttribute('data-ocafast-logo', 'bg'); logo.kind = 'bg'; logo.el = el;
      }
      logo.how = f.how;
      fixFilters(logo.el);
      applyScale();
      logEvent({ decision: 'logo', how: f.how, element: describe(el), kind: logo.kind, size: w + 'x' + h, scale: clampScale(logoCfg.scale), selector: cssPath(el).slice(0, 200) });
      refreshPanel();
    } catch (e) { /* Logo ist nur Optik */ }
  }

  function removeLogo() {
    restoreClip();
    try {
      const el = logo.el;
      if (el && logo.orig) {
        if (logo.kind === 'img') {
          if (logo.orig.src != null) el.setAttribute('src', logo.orig.src);
          if (logo.orig.srcset) el.setAttribute('srcset', logo.orig.srcset);
          el.style.width = logo.orig.w; el.style.height = logo.orig.h; el.style.transform = logo.orig.tf || ''; el.style.marginRight = logo.orig.mr || '';
        } else if (logo.kind === 'svg') { logo.orig.svg.style.display = logo.orig.svgDisplay; el.remove(); }
        else { el.style.width = logo.orig.w; el.style.height = logo.orig.h; el.style.transform = logo.orig.tf || ''; }
        if (el.removeAttribute) el.removeAttribute('data-ocafast-logo');
      }
    } catch (e) { /* ignore */ }
    logo.el = null; logo.orig = null; logo.kind = null;
    W.document.querySelectorAll('[data-ocafast-logo-wrap]').forEach((x) => x.removeAttribute('data-ocafast-logo-wrap'));
    if (logo.styleEl) { logo.styleEl.remove(); logo.styleEl = null; }
  }

  function setLogo(on) {
    logoCfg.on = !!on; GM_setValue(KL, logoCfg);
    if (on) applyLogo(); else removeLogo();
    refreshPanel();
  }
  function setLogoScale(v) {
    logoCfg.scale = clampScale(v); GM_setValue(KL, logoCfg);
    applyScale(); refreshPanel();
  }

  function pickLogo() {
    if (logo.picking) return;
    logo.picking = true;
    refreshPanel('Logo wählen: jetzt auf das HPE-Logo klicken (Esc = abbrechen).');
    const d = W.document;
    const done = () => { logo.picking = false; d.removeEventListener('click', onClick, true); d.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { done(); refreshPanel('Logo wählen abgebrochen.'); } };
    const onClick = (e) => {
      if (e.target.closest && e.target.closest('[data-oca-fast-panel]')) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      done();
      let el = e.target;
      const img = el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img, svg');
      if (img) el = img; else if (el.closest && el.closest('svg')) el = el.closest('svg');
      removeLogo();
      logoCfg.sel = cssPath(el); logoCfg.on = true; GM_setValue(KL, logoCfg);
      applyLogo();
      refreshPanel('Logo-Element gespeichert: ' + describe(el));
    };
    d.addEventListener('click', onClick, true);
    d.addEventListener('keydown', onKey, true);
  }
  function resetLogoPick() { removeLogo(); logoCfg.sel = null; GM_setValue(KL, logoCfg); applyLogo(); refreshPanel('Logo: automatische Erkennung.'); }

  // Suche nach dem Logo: nach 5 erfolglosen Versuchen erst wieder bei Seitenwechsel oder sichtbarem Tab
  const locKey = () => W.location.pathname + W.location.search + W.location.hash;
  function logoTick(force) {
    if (!logoCfg.on || logo.picking) return;
    const found = logo.el && logo.el.isConnected;
    if (!found) {
      const lk = locKey();
      if (logo.missLoc !== lk) { logo.missLoc = lk; logo.miss = 0; }
      if (!force && logo.miss >= 5) return;
    }
    applyLogo();
    if (!(logo.el && logo.el.isConnected)) logo.miss = (logo.miss || 0) + 1; else logo.miss = 0;
  }
  function startLogo() {
    if (logo.timer) return;
    logoTick(true);
    logo.timer = SI(() => logoTick(false), 1500);
    W.addEventListener('popstate', () => logoTick(true));
    W.addEventListener('hashchange', () => logoTick(true));
    W.document.addEventListener('visibilitychange', () => { if (W.document.visibilityState === 'visible') { logo.miss = 0; logoTick(true); } });
  }

  // ---------------------------------------------------------------------------
  // 15. Updates: eigene Prüfung 2x täglich + Knopf (zusätzlich zum Tampermonkey-Autoupdate)
  // ---------------------------------------------------------------------------
  const UPD_KEY = 'ocafast5.update';
  const UPD_EVERY = 12 * 3600 * 1000;                     // 2x pro Tag
  const upd = Object.assign({ lastCheck: 0, latest: null, error: null, checking: false }, GM_getValue(UPD_KEY, {}));
  upd.checking = false;
  function updUrls() {
    let meta = '', dl = '';
    try { const si = (typeof GM_info !== 'undefined' && GM_info.script) || {}; meta = si.updateURL || ''; dl = si.downloadURL || ''; } catch (e) { /* ignore */ }
    if (!meta && dl) meta = dl.replace(/\.user\.js(\?.*)?$/, '.meta.js');
    if (!dl && meta) dl = meta.replace(/\.meta\.js(\?.*)?$/, '.user.js');
    const ok = /^https:\/\//.test(meta) && !/UPDATE-SERVER/.test(meta);
    return { meta, dl, ok };
  }
  function verCmp(a, b) {
    const pa = String(a).split(/[.\-]/).map((x) => parseInt(x, 10) || 0), pb = String(b).split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  const updAvailable = () => !!(upd.latest && verCmp(upd.latest, VERSION) > 0);
  function updSave() { const c = Object.assign({}, upd); delete c.checking; GM_setValue(UPD_KEY, c); }
  function checkUpdate(manual) {
    const u = updUrls();
    if (!u.ok) { if (manual) refreshPanel('Keine Update-Adresse hinterlegt (@updateURL im Skriptkopf).'); return; }
    if (upd.checking) return;
    upd.checking = true; if (manual) refreshPanel('Suche nach Updates …');
    const done = (latest, err) => {
      upd.checking = false; upd.lastCheck = Date.now(); upd.error = err || null; if (latest) upd.latest = latest; updSave();
      logEvent({ decision: 'update-check', manual: !!manual, latest: latest || null, error: err || null });
      if (manual) refreshPanel(err ? 'Update-Prüfung fehlgeschlagen: ' + err : updAvailable() ? 'Neue Version ' + upd.latest + ' verfügbar.' : 'Du hast die aktuelle Version (' + VERSION + ').');
      else if (updAvailable()) refreshPanel('Neue Version ' + upd.latest + ' verfügbar – „Update installieren“.');
      else refreshPanel();
    };
    try {
      GM_xmlhttpRequest({
        method: 'GET', url: u.meta + (u.meta.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), timeout: 15000,
        headers: { 'Cache-Control': 'no-cache' },
        onload: (r) => {
          if (r.status < 200 || r.status >= 300) return done(null, 'HTTP ' + r.status);
          const m = String(r.responseText || '').match(/^\/\/\s*@version\s+(\S+)/m);
          done(m ? m[1] : null, m ? null : 'keine @version in meta.js');
        },
        onerror: () => done(null, 'Server nicht erreichbar'),
        ontimeout: () => done(null, 'Zeitüberschreitung'),
      });
    } catch (e) { done(null, String(e && e.message || e).slice(0, 80)); }
  }
  function installUpdate() {
    const u = updUrls();
    if (!u.ok) { refreshPanel('Keine Update-Adresse hinterlegt.'); return; }
    const url = u.dl + (u.dl.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(upd.latest || Date.now());
    try { GM_openInTab(url, { active: true }); } catch (e) { W.open(url, '_blank'); }
  }
  function startUpdates() {
    const tick = () => { if (Date.now() - (upd.lastCheck || 0) >= UPD_EVERY) checkUpdate(false); };
    ST(tick, 15000);                                       // nach dem Laden, damit der Start nicht leidet
    SI(tick, 30 * 60 * 1000);                              // alle 30 min prüfen, ob 12 h vorbei sind
  }
  const fmtTime = (t) => (t ? new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nie');

  // ---------------------------------------------------------------------------
  // 11. Panel
  // ---------------------------------------------------------------------------
  const avg = (a) => (a && a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null);
  const sum = (a) => Math.round(a.reduce((s, x) => s + x, 0));
  const pct = (a, b) => (b ? Math.round(a / b * 100) + ' %' : '–');
  const esc = (s) => String(s == null ? '' : s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  function download(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = W.document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    W.document.body.appendChild(a); a.click(); ST(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  function exportData() {
    return { tool: 'oca-fast-menu', version: VERSION, exportedAt: new Date().toISOString(), mode, opts, optsKey: optsKey(),
      currentPage: { path: W.location.pathname, patchStatus, patchNotes, utilsStatus, utilsNotes, have, avail, availWhy, templateNames,
        menuOnPage: patchStatus === 'aktiv', learnedWs: Object.keys(learn.ws).length, ocaVersion: { menu_widget: mwHash, menu_utils: muHash }, msgCache: mcache.size, lastSize },
      lastPatch, ua: navigator.userAgent, stats, learn, events };
  }
  const SWITCHES = [
    ['Sicher', [['fast', 'Gezielte Updates ohne Reload'], ['fx', 'C1 jQuery-Animationen aus'], ['vis', 'C3 Sichtbarkeit ohne Stilberechnung'], ['d1', 'D1 Handler-Leck-Schutz'],
      ['c6', 'C6 Pfeil ohne Animation'], ['c8', 'C8 resize bündeln'], ['c10', 'C10 Meldungen in drei Durchgängen'], ['c12', 'C12 Einklapp-Cache für Meldungen'], ['s1', 'S1 Ad-Hoc-Suche nur bei Bedarf']]],
    ['Eingabe & Seite', [['j1', 'J1 jQuery ohne Stilberechnung (global, gelernt)'], ['j2', 'J2 Dropdowns ohne Layout-Prüfung'], ['i1', 'I1 Eingaben haben Vorrang vor Nacharbeiten'], ['b3', 'B3 Auf-/Zuklappen ohne Ladesperre']]],
    ['Empfohlen', [['r5', 'R5 Komplett-Ersatz in Änderungen umrechnen'], ['n1', 'N1 Gleiche Server-Anfragen zusammenführen'], ['p1', 'P1 Layout-Profiler (Messung, F5 nötig)'],
      ['a1', 'A1 Abschnitte beim Öffnen eingeklappt'], ['z1', 'Z1 Zähler nach dem Bild aktualisieren'], ['z2', 'Z2 Zähler ohne Animation (kein Aufblinken)'], ['c13', 'C13 Abschnittsmeldungen ohne Stilberechnung'], ['d3', 'D3 Keine doppelte Arbeit vor dem Reload'], ['c5', 'C5 Gruppen-Sichtbarkeit ohne Stilberechnung'], ['l1', 'L1 Spalten-Cache (Preis, TAA, Lieferzeit …)'],
      ['d2', 'D2 Ad-Hoc nur bei Änderung (braucht D1)'], ['r1', 'R1 Auswahl einzeln neu aufbauen']]],
    ['Experimentell (Watchdog schaltet ab)', [['r4', 'R4 Strukturänderung ohne Komplett-Reload'], ['contain', 'C4 Containment Positionstabellen'],
      ['c9', 'C9 Kein Auto-Scroll zum Ad-Hoc (ändert Verhalten)'], ['k1', 'K1 Telemetrie (log_kibana) in Leerlaufzeit'],
      ['t1', 'T1 Kurzzeit-Cache Lieferzeit/Katalog (10 min)'], ['o1', 'O1 Angeklickte Position bis zur Antwort markieren'], ['q1', 'Q1 Hintergrund-Abfragen hinter Klicks (nur HTTP/1.1)'],
      ['b1', 'B1 Whatfix drosseln (Hilfe-Einblendungen später, F5)'], ['b2', 'B2 New-Relic-Timer-Hülle umgehen (F5)']]],
  ];
  let ui = null;
  function mount() {
    if (ui || !W.document.body) return;
    const pos = Object.assign({ x: 16, y: null, collapsed: false }, GM_getValue(K.ui, {}));
    const host = W.document.createElement('div');
    host.setAttribute('data-oca-fast-panel', '');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483646;left:' + pos.x + 'px;' + (pos.y == null ? 'bottom:16px;' : 'top:' + pos.y + 'px;');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
<style>
  :host{--bg:#fff;--fg:#1d2433;--mut:#5b6476;--bd:#d6dbe4;--ac:#01a982;--warn:#c62828}
  @media (prefers-color-scheme:dark){:host{--bg:#1e222a;--fg:#e8ebf1;--mut:#9aa3b2;--bd:#394150}}
  *{box-sizing:border-box;font:12px/1.4 system-ui,Segoe UI,Arial,sans-serif;color:var(--fg)}
  .p{width:370px;max-width:calc(100vw - 24px);background:var(--bg);border:1px solid var(--bd);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .h{display:flex;align-items:center;gap:6px;padding:6px 8px;cursor:move;border-bottom:1px solid var(--bd);user-select:none}
  .h b{flex:1} .b{padding:8px;max-height:70vh;overflow:auto}
  select,button{border:1px solid var(--bd);background:var(--bg);border-radius:6px;padding:3px 6px;cursor:pointer}
  button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--ac)}
  .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}
  fieldset{border:1px solid var(--bd);border-radius:6px;margin:0 0 6px;padding:4px 6px} legend{color:var(--mut);font-size:11px}
  label.c{display:flex;gap:4px;align-items:center;margin:2px 0} label.c.na{opacity:.55}
  .na-t{color:var(--warn);font-size:10px;margin-left:auto}
  .g{display:grid;grid-template-columns:auto 1fr;gap:2px 8px} .g span:nth-child(odd){color:var(--mut)}
  .st{font-size:11px;color:var(--mut);margin-bottom:6px} .warn{color:var(--warn)} .ok{color:var(--ac)}
  .dot{width:9px;height:9px;border-radius:50%;background:#999} .dot.on{background:var(--ac)} .dot.sh{background:#5b8def} .dot.cmp{background:#f0ad4e}
</style>
<div class="p" role="region" aria-label="OCA Fast Menu">
  <div class="h" id="hd"><span class="dot" id="dot"></span><b>OCA Fast ${VERSION}</b><button type="button" id="col" aria-label="Ein-/Ausklappen">–</button></div>
  <div class="b" id="bd">
    <div class="st" id="ps" aria-live="polite"></div>
    <div class="row"><label for="mode">Modus</label><select id="mode">${Object.keys(MODES).map((k) => `<option value="${k}">${MODES[k]}</option>`).join('')}</select>
      <button type="button" id="p03" title="Nur sichere Schalter: gezielte Updates, C1, C3, D1">Profil „Wie 0.3“</button></div>
    ${SWITCHES.map(([g, list]) => `<fieldset><legend>${g}</legend>${list.map(([k, l]) => `<label class="c" id="l_${k}"><input type="checkbox" id="o_${k}"> ${l}<span class="na-t" id="n_${k}"></span></label>`).join('')}</fieldset>`).join('')}
    <fieldset><legend>Version &amp; Updates</legend><div class="st" id="ustat" style="margin:0 0 4px"></div>
      <div class="row" style="margin:0"><button type="button" id="ucheck">Nach Updates suchen</button><button type="button" id="uinst" hidden>Update installieren</button></div></fieldset>
    <fieldset><legend>Optik</legend><label class="c"><input type="checkbox" id="o_logo"> Eigenes Logo statt HPE-Logo</label>
      <div class="row" style="margin:2px 0"><label for="lsc">Größe</label><input type="range" id="lsc" min="1" max="4" step="0.1" style="flex:1"><span id="lscv" style="min-width:34px"></span></div>
      <div class="row" style="margin:2px 0 0"><button type="button" id="lpick">Logo wählen</button><button type="button" id="lauto">Automatisch</button></div>
      <div class="row" style="margin:2px 0 0"><button type="button" id="lfile">Bild wählen…</button><button type="button" id="ldef">Standardbild</button><input type="file" id="lfin" accept="image/*" hidden><span class="st" id="lstat" style="margin:0"></span></div></fieldset>
    <div class="st">Aktiv: aktivierte Schalter wirken. Vergleich: R1/R2/R3/D2 werden ausgeführt und gegen ein Referenz-Reload geprüft; C2/C3/C5 werden laufend geprüft und gelernt.</div>
    <div class="g" id="stats"></div>
    <div class="row" style="margin-top:6px"><button type="button" id="exp">Export (JSON)</button><button type="button" id="tpl">Template-Diagnose</button><button type="button" id="rep">Befundbericht</button><button type="button" id="prev">Schalter zurück</button><button type="button" id="rst">Zurücksetzen</button></div>
  </div>
</div>`;
    W.document.body.appendChild(host);
    const $ = (id) => root.getElementById(id);
    ui = { $, host };
    const setCol = (c) => { $('bd').style.display = c ? 'none' : ''; $('col').textContent = c ? '+' : '–'; ui.collapsed = c; if (!c) renderPanel(); };
    setCol(pos.collapsed);
    $('col').addEventListener('click', () => { pos.collapsed = !pos.collapsed; setCol(pos.collapsed); GM_setValue(K.ui, pos); });
    $('mode').value = mode;
    $('mode').addEventListener('change', (e) => {
      const m = e.target.value;
      GM_setValue(K.mode, m);
      mode = m; invalidateKey();
      applyAll();
      logEvent({ decision: 'mode', to: m });
      if (modeAtLoad === 'off' && m !== 'off') refreshPanel('Patch wird erst nach F5 geladen.');
      else if (m === 'off') refreshPanel('Original-Verhalten ab sofort; Patch komplett entfernt nach F5.');
      else refreshPanel();
    });
    const syncBoxes = () => SWITCHES.forEach(([, list]) => list.forEach(([k]) => { $('o_' + k).checked = !!opts[k]; }));
    syncBoxes();
    SWITCHES.forEach(([, list]) => list.forEach(([k]) => {
      $('o_' + k).addEventListener('change', (e) => {
        opts[k] = e.target.checked; invalidateKey();
        let note = null;
        if (k === 'r2' && opts.r2 && !(opts.liText && opts.vis)) note = 'R2 wirkt nur zusammen mit C2 und C3 (und nach einem Vergleichslauf).';
        if (k === 'd2' && opts.d2 && !opts.d1) note = 'D2 wirkt nur zusammen mit D1.';
        if (k === 'liText' && opts.liText && !Object.keys(learn.ws).length) note = 'C2 hat noch nichts gelernt – erst ein Vergleichslauf, sonst nutzt es weiter innerText.';
        GM_setValue(K.opts, opts); applyAll(); logEvent({ decision: 'switch', key: OPT_LABEL[k], on: opts[k] }); refreshPanel(note);
      });
    }));
    $('p03').addEventListener('click', () => {
      Object.assign(opts, PROFILE_03); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); syncBoxes();
      logEvent({ decision: 'profile', name: 'wie 0.3' }); refreshPanel('Profil „Wie 0.3“ gesetzt.');
    });
    $('exp').addEventListener('click', () => { flushNow(); download('oca-fast-log-' + stamp() + '.json', exportData()); });
    $('rep').addEventListener('click', () => {
      try {
        const blob = new Blob([report()], { type: 'text/markdown' });
        const a = W.document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'oca-befundbericht-' + stamp() + '.md';
        W.document.body.appendChild(a); a.click(); ST(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      } catch (e) { refreshPanel('Befundbericht fehlgeschlagen: ' + String(e).slice(0, 120)); }
    });
    $('prev').addEventListener('click', () => {
      const p = GM_getValue(K.optsPrev, null);
      if (!p) { refreshPanel('Keine vorherigen Schalter gespeichert.'); return; }
      Object.assign(opts, p); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); syncBoxes();
      logEvent({ decision: 'opts-restored' }); refreshPanel('Vorherige Schalter wiederhergestellt.');
    });
    $('tpl').addEventListener('click', () => { try { download('oca-fast-templates-' + stamp() + '.json', templateDiag()); } catch (e) { refreshPanel('Template-Diagnose fehlgeschlagen: ' + String(e).slice(0, 120)); } });
    $('rst').addEventListener('click', () => {
      if (!W.confirm('Protokoll und Statistik löschen? (Gelerntes und letzter Patch-Stand bleiben erhalten.)')) return;
      const f = freshStats(); Object.keys(stats).forEach((k) => delete stats[k]); Object.assign(stats, f);
      events.length = 0; flushNow(); refreshPanel();
    });
    let drag = null;
    $('hd').addEventListener('pointerdown', (e) => { if (e.target.tagName === 'BUTTON') return; const r = host.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; $('hd').setPointerCapture(e.pointerId); });
    $('hd').addEventListener('pointermove', (e) => { if (!drag) return; pos.x = Math.max(0, Math.min(W.innerWidth - 60, e.clientX - drag.dx)); pos.y = Math.max(0, Math.min(W.innerHeight - 30, e.clientY - drag.dy)); host.style.left = pos.x + 'px'; host.style.top = pos.y + 'px'; host.style.bottom = 'auto'; });
    $('hd').addEventListener('pointerup', () => { if (drag) { drag = null; GM_setValue(K.ui, pos); } });
    ui.syncBoxes = syncBoxes;
    $('o_logo').checked = !!logoCfg.on;
    $('o_logo').addEventListener('change', (e) => setLogo(e.target.checked));
    $('lsc').value = clampScale(logoCfg.scale); $('lscv').textContent = '×' + clampScale(logoCfg.scale).toFixed(1);
    $('lsc').addEventListener('input', (e) => { $('lscv').textContent = '×' + clampScale(e.target.value).toFixed(1); setLogoScale(e.target.value); });
    $('lpick').addEventListener('click', pickLogo);
    $('lfile').addEventListener('click', () => $('lfin').click());
    $('lfin').addEventListener('change', (e) => { pickLogoFile(e.target.files && e.target.files[0]); e.target.value = ''; });
    $('ldef').addEventListener('click', () => setLogoImage(null));
    $('ucheck').addEventListener('click', () => checkUpdate(true));
    $('uinst').addEventListener('click', installUpdate);
    $('lauto').addEventListener('click', resetLogoPick);
    applyAll();
    refreshPanel(migNote || undefined);
  }

  let panelTimer = null;
  function refreshPanel(note) {
    if (!ui) return;
    if (note) { panelNote = note; renderPanel(); return; }
    if (panelTimer) return;
    panelTimer = ST(() => { panelTimer = null; renderPanel(); }, 300);
  }
  function renderPanel() {
    if (!ui) return;
    try { ui.$('col').style.color = updAvailable() ? '#c62828' : ''; ui.$('col').title = updAvailable() ? 'Update ' + upd.latest + ' verfügbar' : ''; } catch (e) { /* ignore */ }
    if (ui.collapsed) return;                           // eingeklappt: nichts zeichnen
    const $ = ui.$;
    {
      const u = updUrls();
      $('ustat').textContent = 'Installiert: ' + VERSION + (updAvailable() ? ' · Neu: ' + upd.latest : upd.latest ? ' · aktuell' : '') +
        ' · geprüft: ' + (upd.checking ? 'läuft …' : fmtTime(upd.lastCheck)) + (upd.error ? ' · Fehler: ' + upd.error : '') + (u.ok ? '' : ' · keine Update-Adresse');
      $('uinst').hidden = !updAvailable();
    }
    if (ui.syncBoxes) ui.syncBoxes();
    $('dot').className = 'dot ' + ({ on: 'on', shadow: 'sh', compare: 'cmp' }[mode] || '');
    const ok = patchStatus === 'aktiv';
    const bad = patchNotes.concat(utilsNotes).filter((n) => !/: ok$/.test(n) && !/: 0$/.test(n));
    let head = 'Patch: <span class="' + (ok ? 'ok' : (mode === 'off' ? '' : 'warn')) + '">' + esc(patchStatus) + '</span>' +
      ' · menu_utils: <span class="' + (utilsStatus === 'aktiv' ? 'ok' : '') + '">' + esc(utilsStatus) + '</span>';
    if (!ok && lastPatch) head += '<br>Letzter Stand (' + esc(lastPatch.at.slice(0, 16).replace('T', ' ')) + '): ' + esc(lastPatch.patchStatus);
    if (bad.length) head += '<br><span class="warn">' + bad.map(esc).join('<br>') + '</span>';
    if (panelNote) head += '<br><span class="warn">' + esc(panelNote) + '</span>';
    $('ps').innerHTML = head;
    $('o_logo').checked = !!logoCfg.on;
    $('lstat').textContent = !logoCfg.on ? 'aus' : logo.el ? (logo.how || '') + ' · ' + logo.kind : 'Logo nicht gefunden – „Logo wählen“';
    SWITCHES.forEach(([, list]) => list.forEach(([k]) => {
      const na = avail[k] === false;
      $('l_' + k).classList.toggle('na', na);
      $('n_' + k).textContent = na ? 'n/v' : '';
      $('l_' + k).title = na ? (availWhy[k] || 'nicht verfügbar') : '';
    }));
    const k = optsKey();
    const rows = [
      ['Schalter', k],
      ['Updates', stats.updates],
      ['Struktur / Server-Refresh', stats.structural + ' / ' + stats.serverRefresh],
      ['Reload nötig / davon R1-fähig', stats.unsafe + stats.r1 + stats.r1Fallback + ' / ' + stats.r1Capable],
      ['Gezielt möglich (nur Leerlauf)', stats.fastCapable + ' ' + pct(stats.fastCapable, stats.updates) + ' (' + stats.noopOnly + ')'],
    ];
    const rb = stats.reloadByOpts[k], rp = stats.reloadPaintByOpts[k], up = stats.updatePaintByOpts[k];
    if (rb && rb.length) rows.push(['Ø Reload', avg(rb) + ' ms, bis Bild ' + avg(rp) + ' ms (' + rb.length + ')']);
    if (up && up.length) rows.push(['Ø Update bis Bild', avg(up) + ' ms (' + up.length + ')']);
    if (stats.shadowCapableReloadMs.length) rows.push(['Σ vermeidbar (Schatten)', sum(stats.shadowCapableReloadMs) + ' ms']);
    if (stats.fast) rows.push(['Gezielt ausgeführt', stats.fast + ', Ø ' + avg(stats.fastMs) + ' ms, bis Bild ' + avg(stats.fastPaintMs) + ' ms']);
    if (stats.r1 || stats.r1Fallback) rows.push(['R1 ausgeführt / Fallback', stats.r1 + ' / ' + stats.r1Fallback + (stats.r1Ms.length ? ', Ø ' + avg(stats.r1Ms) + ' ms, bis Bild ' + avg(stats.r1PaintMs) + ' ms' : '')]);
    if (stats.compares) rows.push(['Vergleiche gezielt/R1: echte Abw. / nur versteckt', stats.compares + ': ' + stats.compareDiffs + ' / ' + stats.compareHiddenOnly]);
    if (stats.reloadCompares) rows.push(['Vergleiche Reload: echte Abw.', stats.reloadCompares + ': ' + stats.reloadCompareDiffs]);
    if (stats.liChecks) rows.push(['C2 Prüf. / Fehlentsch.', stats.liChecks + ' / ' + stats.liMismatch]);
    if (stats.liUnknown || stats.liUnknownHidden) rows.push(['C2 unbekannt (innerText / R2 neu)', stats.liUnknown + ' / ' + stats.liUnknownHidden + ' (' + stats.r2Rerun + ')']);
    if (stats.visChecks) rows.push(['C3 Prüf. / Abweichungen', stats.visChecks + ' / ' + stats.visMismatch]);
    if (stats.c5Checks) rows.push(['C5 Prüf. / Abweichungen', stats.c5Checks + ' / ' + stats.c5Mismatch]);
    if (stats.c5Jq || stats.c5Fast) rows.push(['Gruppen-show jQuery / schnell', stats.c5Jq + ' (' + Math.round(stats.c5JqMs) + ' ms) / ' + stats.c5Fast]);
    if (stats.r2 || stats.r2SkippedNoLearn) rows.push(['R2 unsichtbar / übersprungen (nicht gelernt)', stats.r2 + ' / ' + stats.r2SkippedNoLearn]);
    if (stats.r3Deferred) rows.push(['R3 verzögert / nachgeholt (Leerlauf)', stats.r3Deferred + ' / ' + stats.r3Flushed + ' (' + stats.r3IdleFlushed + ')']);
    if (stats.d2Skip || stats.d2Render) rows.push(['D2 Ad-Hoc übersprungen / gerendert', stats.d2Skip + ' / ' + stats.d2Render]);
    const L = stats.leakLast;
    if (L) rows.push(['Handler keydown/mousemove/view-btn/err-lnk/AdHoc-Kopf', L.windowKeydown + '/' + L.menuMousemove + '/' + L.viewBtnClick + '/' + L.errLinkMax + '/' + L.adhocHeaderClick + (stats.d1Removed ? ' · D1 entfernt ' + stats.d1Removed : '')]);
    if (stats.slowCalls || stats.longTasks) rows.push(['Langsame Aktionen / Long Tasks', stats.slowCalls + ' / ' + stats.longTasks]);
    if (stats.watchdog || stats.guardOff || stats.watchdogSkipped) rows.push(['Watchdog / übersprungen (OCA) / Leistungswächter', stats.watchdog + ' / ' + stats.watchdogSkipped + ' / ' + stats.guardOff]);
    if (stats.d3Runs) rows.push(['D3 Reloads ohne Doppelarbeit / Fehler', stats.d3Runs + ' / ' + stats.d3Errors]);
    if (stats.c12Hit || stats.c12Miss) rows.push(['C12 bekannt / neu gelesen (Lesen gespart)', stats.c12Hit + ' / ' + stats.c12Miss + ' (' + stats.c12Skipped + '×, ' + dcache.size + ' Einträge)']);
    if (stats.r5 || stats.r5Fallback) rows.push(['R5 umgerechnet / Reload (Gründe)', stats.r5 + ' / ' + stats.r5Fallback + (Object.keys(stats.r5Reasons).length ? ' (' + Object.entries(stats.r5Reasons).map(([k, v]) => k + ' ' + v).join(', ') + ')' : '')]);
    if (stats.n1Merged) rows.push(['N1 Server-Anfragen zusammengeführt', stats.n1Merged]);
    if (stats.profMs) { const tp = profTop(Object.fromEntries(Object.entries(stats.layoutProf).map(([k, v]) => [k, v.total])), 1)[0]; rows.push(['P1 Layout gesamt / Top', Math.round(stats.profMs) + ' ms' + (tp ? ' / ' + tp[0].slice(0, 60) + ' ' + Math.round(tp[1]) + ' ms' : '')]); }
    if (stats.c13Fast || stats.z2Fast) rows.push(['C13 / Z2 ohne Stilberechnung', stats.c13Fast + ' / ' + stats.z2Fast]);
    if (stats.z1Deferred) rows.push(['Z1 Zähler verschoben / ausgeführt / Zeit', stats.z1Deferred + ' / ' + stats.z1Flushed + ' / ' + Math.round(stats.z1Ms) + ' ms']);
    if (stats.c10Runs) rows.push(['C10 Durchläufe / Zeilen / Lesezeit', stats.c10Runs + ' / ' + stats.c10Lis + ' / ' + Math.round(stats.c10ReadMs) + ' ms']);
    const l1s = Object.values(stats.l1Skipped).reduce((a, b) => a + b, 0), l1r = Object.values(stats.l1Ran).reduce((a, b) => a + b, 0);
    if (l1s || l1r) rows.push(['L1 Loader gespart / ausgeführt (Zellen übernommen)', l1s + ' / ' + l1r + ' (' + stats.l1Restored + ')']);
    if (stats.s1Skipped || stats.s1Ran) rows.push(['S1 Ad-Hoc-Suche gespart / ausgeführt', stats.s1Skipped + ' / ' + stats.s1Ran]);
    if (stats.structural) rows.push(['Strukturänderungen R4-fähig / R4 / Fallback', stats.r4Capable + ' von ' + stats.structural + ' / ' + stats.r4 + ' / ' + stats.r4Fallback + (stats.r4Ms.length ? ', Ø ' + avg(stats.r4Ms) + ' ms' : '')]);
    if (stats.loaf) rows.push(['Long Animation Frames (> 1 s)', stats.loaf]);
    if (stats.priceExtVisible !== null) rows.push(['Extended/Delta-Preis sichtbar', stats.priceExtVisible ? 'ja (Preis lädt bei Auswahländerung)' : 'nein']);
    if (stats.k1Deferred) rows.push(['K1 Telemetrie verschoben', stats.k1Deferred]);
    {
      const nv = Object.entries(stats.net);
      if (nv.length) {
        const clicks = stats.netCalls.filter((x) => x.click && x.ms != null);
        const top = nv.sort((a, b) => b[1].total - a[1].total)[0];
        if (clicks.length) rows.push(['Klick-Anfragen Server Ø / max', avg(clicks.map((x) => x.ms)) + ' / ' + Math.round(Math.max(...clicks.map((x) => x.ms))) + ' ms (' + clicks.length + ')']);
        rows.push(['Server gesamt (Top-Methode)', top[0].slice(0, 40) + ': ' + top[1].n + '×, Σ ' + Math.round(top[1].total / 1000) + ' s']);
        if (stats.netSync) rows.push(['Synchrone Anfragen (Browser eingefroren)', stats.netSync + '×, Σ ' + Math.round(stats.netSyncMs) + ' ms']);
        const pr = Object.entries(stats.netProto).map(([k, v]) => k + ' ' + v).join(', ');
        if (pr) rows.push(['Protokoll', pr]);
      }
    }
    if (stats.t1Hit || stats.t1Store) rows.push(['T1 aus Cache / gespeichert', stats.t1Hit + ' / ' + stats.t1Store]);
    if (stats.o1Marked) rows.push(['O1 Positionen markiert', stats.o1Marked]);
    if (stats.q1Deferred) rows.push(['Q1 zurückgestellt (max. Wartezeit)', stats.q1Deferred + ' (' + Math.round(stats.q1MaxWait) + ' ms)']);
    if (stats.b3Runs || stats.b3Dropped) rows.push(['B3 Toggles direkt / verworfene Doppelklicks / Zeit', stats.b3Runs + ' / ' + stats.b3Dropped + ' / ' + Math.round(stats.b3Ms) + ' ms']);
    if (stats.j1Fast || stats.j1Real) rows.push(['J1 gelernt / echt (Signaturen, gesperrt)', stats.j1Fast + ' / ' + stats.j1Real + ' (' + j1.size + ', ' + stats.j1Blocked + ')']);
    if (stats.j2Fast || stats.j2Real) rows.push(['J2 Dropdown schnell / echt', stats.j2Fast + ' / ' + stats.j2Real]);
    if (stats.i1Deferred) rows.push(['I1 Nacharbeiten zurückgestellt (max. Wartezeit)', stats.i1Deferred + ' (' + Math.round(stats.i1MaxWait) + ' ms)']);
    if (stats.b1Deferred || stats.b2) rows.push(['B1 Whatfix verschoben / B2 aktiv', stats.b1Deferred + ' / ' + (stats.b2 ? 'ja' : 'nein')]);
    { const ia = Object.entries(stats.inputAgg).sort((a, b) => b[1].max - a[1].max)[0]; if (ia) rows.push(['Langsamste Eingabe', ia[0].slice(0, 40) + ' max ' + Math.round(ia[1].max) + ' ms (Ø ' + Math.round(ia[1].dur / ia[1].n) + ')']); }
    if (stats.c6Fast) rows.push(['C6 Pfeile ohne Animation', stats.c6Fast]);
    if (stats.c8Skipped) rows.push(['C8 resize eingespart', stats.c8Skipped]);
    if (stats.c9Skipped) rows.push(['C9 Auto-Scroll unterdrückt', stats.c9Skipped]);
    if (lastSize) rows.push(['Konfiguration (Pos./Auswahlen/Meldungen/DOM)', lastSize.items + ' / ' + lastSize.choices + ' / ' + lastSize.msgs + ' / ' + lastSize.dom]);
    if (stats.fallback || stats.errors || stats.jsErrors) rows.push(['Fallback / Fehler / JS-Fehler', stats.fallback + ' / ' + stats.errors + ' / ' + stats.jsErrors]);
    rows.push(['Ereignisse im Protokoll', events.length + (stats.evDropped ? ' (' + stats.evDropped + ' verworfen)' : '')]);
    $('stats').innerHTML = rows.map((r) => '<span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span>').join('');
  }

  try {
    GM_registerMenuCommand('OCA Fast: Notaus (Original ab F5)', () => { GM_setValue(K.mode, 'off'); mode = 'off'; invalidateKey(); applyAll(); logEvent({ decision: 'notaus' }); flushNow(); refreshPanel('Aus – wirkt vollständig nach F5.'); });
    GM_registerMenuCommand('OCA Fast: Nach Updates suchen', () => checkUpdate(true));
    GM_registerMenuCommand('OCA Fast: Eigenes Logo an/aus', () => setLogo(!logoCfg.on));
    GM_registerMenuCommand('OCA Fast: Logo wählen (Klick aufs Logo)', pickLogo);
    GM_registerMenuCommand('OCA Fast: Profil „Wie 0.3“', () => { Object.assign(opts, PROFILE_03); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); refreshPanel('Profil „Wie 0.3“ gesetzt.'); });
    GM_registerMenuCommand('OCA Fast: Empfohlen (0.5)', () => { Object.assign(opts, PROFILE_03, NEW_043); RETIRED.forEach((k) => { opts[k] = false; }); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); if (ui && ui.syncBoxes) ui.syncBoxes(); refreshPanel('Empfohlene Schalter gesetzt.'); });
  } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------------------
  // 13. P1 Layout-Profiler
  // ---------------------------------------------------------------------------
  const PROF_MIN = 2;
  let profJq = false;
  let clickProf = null;
  const SKIP_FRAME = /oca-fast|__ocaFast|__ocaProf|__ocaO_|userscript|tampermonkey|jquery[\w.-]*\.js|nrWrapper|newrelic|nr-loader|<anonymous>/i;
  function profWhere() {
    const st = String(new Error().stack || '').split('\n').slice(3);
    const out = [];
    for (const l of st) {
      if (SKIP_FRAME.test(l)) continue;
      const m = l.match(/at\s+(?:(.*?)\s+\()?(?:.*\/)?([^\/()]+?)(?:\?[^:()]*)?:(\d+):\d+\)?/);
      if (!m) continue;
      out.push((m[1] || '(anonym)').replace(/^Object\./, '') + '@' + m[2] + ':' + m[3]);
      if (out.length >= 2) break;
    }
    if (!out.length) for (const l of st) { if (/oca-fast|__ocaFast|__ocaO_|__ocaProf|\.get \[as |userscript|tampermonkey/i.test(l)) continue; const t = l.trim().replace(/^at\s+/, ''); if (t) { out.push(t.slice(0, 90)); break; } }
    return out.length ? out.join(' < ') : '(unbekannt)';
  }
  function profRec(api, ms) {
    const key = profWhere();
    stats.profMs = r1(stats.profMs + ms);
    let a = stats.layoutProf[key];
    if (!a) {
      const keys = Object.keys(stats.layoutProf);
      if (keys.length >= 300) { keys.sort((x, y) => stats.layoutProf[x].total - stats.layoutProf[y].total).slice(0, 50).forEach((k) => delete stats.layoutProf[k]); }
      a = stats.layoutProf[key] = { n: 0, total: 0, max: 0, api: {} };
    }
    a.n++; a.total = r1(a.total + ms); if (ms > a.max) a.max = r1(ms); a.api[api] = (a.api[api] || 0) + 1;
    const tgt = cur ? (cur.prof = cur.prof || {}) : clickProf;
    if (tgt) tgt[key] = r1((tgt[key] || 0) + ms);
  }
  function profTop(map, n) { return Object.entries(map).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => [k, v]); }
  const profOn = () => mode !== 'off' && opts.p1 && (cur || clickT0 || inSrvCb > 0);
  function profGetter(proto, prop) {
    try {
      const d = Object.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.get || !d.configurable) return;
      const g = d.get;
      Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable, set: d.set,
        get: function __ocaProfGet() { if (!profOn()) return g.call(this); const t = now(); const v = g.call(this); const ms = now() - t; if (ms >= PROF_MIN) profRec(prop, ms); return v; } });
    } catch (e) { /* ignore */ }
  }
  function profMethod(proto, name) {
    try {
      const f = proto && proto[name]; if (typeof f !== 'function' || f.__ocaP) return;
      const w = function __ocaProfM() { if (!profOn()) return f.apply(this, arguments); const t = now(); const v = f.apply(this, arguments); const ms = now() - t; if (ms >= PROF_MIN) profRec(name, ms); return v; };
      w.__ocaP = true; proto[name] = w;
    } catch (e) { /* ignore */ }
  }
  if (opts.p1 && mode !== 'off') {
    const HE = W.HTMLElement && W.HTMLElement.prototype, EL = W.Element && W.Element.prototype;
    if (HE) ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'offsetParent', 'innerText'].forEach((p) => profGetter(HE, p));
    if (EL) ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop', 'scrollLeft'].forEach((p) => profGetter(EL, p));
    if (EL) ['getBoundingClientRect', 'getClientRects', 'scrollIntoView'].forEach((m) => profMethod(EL, m));
    if (HE) profMethod(HE, 'focus');
    profJq = true;
  }
  // ---------------------------------------------------------------------------
  // 14. Eingaben, globale jQuery-Entlastung (J1/J2), Vorrang (I1), Hintergrund (B1/B2), Event Timing
  // ---------------------------------------------------------------------------
  let lastInput = -1e9;
  const markInput = () => { lastInput = now(); };
  ['pointerdown', 'mousedown', 'keydown', 'wheel', 'touchstart', 'change'].forEach((t) => W.addEventListener(t, markInput, { capture: true, passive: true }));
  const inputActive = (ms) => now() - lastInput < ms;

  // J1: gelernter Wert für jQuery.css(el, "display")
  const J1_VERIFY = 3, J1_CAP = 4000;
  const j1 = new Map();                  // key -> { v, n, bad }
  function j1Key(el) {
    const p = el.parentElement;
    return el.tagName + '#' + (el.id || '') + '.' + (el.className && typeof el.className === 'string' ? el.className.trim().split(/\s+/).sort().join('.') : '') +
      '|' + el.style.display + '|' + (p ? p.tagName + '.' + (typeof p.className === 'string' ? p.className.trim().split(/\s+/).sort().join('.') : '') : '-');
  }
  function wrapJqCss() {
    const $ = W.jQuery;
    if (!$ || typeof $.css !== 'function') return false;
    if ($.css.__ocaJ1) return true;
    const orig = $.css;
    const w = function (elem, name, extra, styles) {
      if (name !== 'display' || extra || styles || !elem || elem.nodeType !== 1 || !act('j1') || refRun || r2Hidden) return orig.apply(this, arguments);
      let k;
      try { k = j1Key(elem); } catch (e) { return orig.apply(this, arguments); }
      const e = j1.get(k);
      if (e && !e.bad && e.n >= J1_VERIFY && Math.random() > 0.02) { stats.j1Fast++; return e.v; }
      const v = orig.apply(this, arguments);
      stats.j1Real++;
      if (!e) { if (j1.size < J1_CAP) { j1.set(k, { v, n: 1, bad: false }); stats.j1Keys = j1.size; } }
      else if (!e.bad) { if (e.v === v) e.n++; else { e.bad = true; stats.j1Blocked++; } }
      return v;
    };
    w.__ocaJ1 = true;
    $.css = w;
    return true;
  }

  // J2: '.dropdown:visible' ohne Layout (jquery-dropdown: geschlossen = display:none per CSS, offen = Inline-Display)
  function dropdownOpen(el) { const d = el.style.display; return !!d && d !== 'none' && el.isConnected; }
  function wrapJqFind() {
    const $ = W.jQuery;
    if (!$ || typeof $.find !== 'function') return false;
    if ($.find.__ocaJ2) return true;
    const orig = $.find;
    const w = function (selector, context, results, seed) {
      if (selector === '.dropdown:visible' && !seed && act('j2') && !refRun) {
        const ctx = context && context.nodeType ? context : W.document;
        results = results || [];
        const all = ctx.getElementsByClassName('dropdown');
        let fast = true;
        for (let i = 0; i < all.length; i++) {
          const el = all[i];
          if (el.style.display === '') { fast = false; break; }   // Zustand nur per CSS bestimmt -> echt prüfen
          if (dropdownOpen(el)) results.push(el);
        }
        if (fast) { stats.j2Fast++; return results; }
        results.length = 0; stats.j2Real++;
      }
      return orig.apply(this, arguments);
    };
    Object.keys(orig).forEach((k) => { try { w[k] = orig[k]; } catch (e) { /* ignore */ } });
    w.__ocaJ2 = true;
    $.find = w;
    return true;
  }

  // I1: diese Server-Callbacks warten, bis der Nutzer kurz pausiert
  const I1_DEFER = /^(get_config_info|upsellStateCheck|get_showleadtime|get_lead_time)$/;
  const I1_QUIET = 800, I1_MAX = 3000;
  const i1q = [];
  let i1Timer = null;
  function i1Pump() {
    i1Timer = null;
    while (i1q.length) {
      const it = i1q[0];
      if (inputActive(I1_QUIET) && now() - it.t0 < I1_MAX) { i1Timer = NATIVE.setTimeout.call(W, i1Pump, 120); return; }
      i1q.shift();
      stats.i1MaxWait = Math.max(stats.i1MaxWait, r1(now() - it.t0));
      try { it.run(); } catch (e) { /* wie Original */ }
    }
  }
  function i1Wrap(m, cb) {
    return function () {
      const self = this, args = arguments;
      if (!(menuReady && act('i1') && I1_DEFER.test(m) && (inputActive(I1_QUIET) || i1q.length))) return cb.apply(self, args);
      stats.i1Deferred++;
      i1q.push({ t0: now(), run: () => cb.apply(self, args) });
      if (!i1Timer) i1Timer = NATIVE.setTimeout.call(W, i1Pump, 120);
      return undefined;
    };
  }

  // B1: Whatfix-Timer erst nach 1,5 s ohne Eingabe; B2: native Timer statt New-Relic-Hülle
  const B1_RX = /whatfix|wfx|embed-0\.js/i;
  const b1Known = new WeakMap();
  function b1IsWfx(fn) {
    if (typeof fn !== 'function') return false;
    let v = b1Known.get(fn);
    if (v === undefined) {
      const st = String(new Error().stack || '');
      v = B1_RX.test(st);
      b1Known.set(fn, v);
    }
    return v;
  }
  function wrapTimers() {
    const cur = W.setTimeout;
    if (cur.__ocaB) return true;
    const base = { st: (opts.b2 && mode !== 'off') ? NATIVE.setTimeout : cur, si: (opts.b2 && mode !== 'off') ? NATIVE.setInterval : W.setInterval };
    if (opts.b2 && mode !== 'off') {
      stats.b2 = true;
      W.clearTimeout = NATIVE.clearTimeout; W.clearInterval = NATIVE.clearInterval;
      if (NATIVE.rAF) W.requestAnimationFrame = NATIVE.rAF;
    }
    const gate = (fn) => function () {
      const self = this, args = arguments;
      if (act('b1') && inputActive(1500)) {
        stats.b1Deferred++;
        const retry = () => { if (inputActive(1500)) NATIVE.setTimeout.call(W, retry, 300); else fn.apply(self, args); };
        NATIVE.setTimeout.call(W, retry, 300);
        return undefined;
      }
      return fn.apply(self, args);
    };
    const st = function (fn, delay) {
      if (opts.b1 && typeof fn === 'function' && (delay | 0) >= 100 && b1IsWfx(fn)) { const a = Array.prototype.slice.call(arguments); a[0] = gate(fn); return base.st.apply(W, a); }
      return base.st.apply(W, arguments);
    };
    const si = function (fn, delay) {
      if (opts.b1 && typeof fn === 'function' && b1IsWfx(fn)) { const a = Array.prototype.slice.call(arguments); a[0] = gate(fn); return base.si.apply(W, a); }
      return base.si.apply(W, arguments);
    };
    st.__ocaB = true; si.__ocaB = true;
    if (opts.b1 || opts.b2) { W.setTimeout = st; W.setInterval = si; }
    return true;
  }

  // Event Timing: Verzögerung je Eingabe (Warten bis Verarbeitung, Verarbeitung, bis Bild)
  try {
    if (W.PerformanceObserver && (W.PerformanceObserver.supportedEntryTypes || []).indexOf('event') >= 0) {
      new W.PerformanceObserver((list) => {
        if (mode === 'off') return;
        for (const e of list.getEntries()) {
          if (!/^(click|pointerdown|pointerup|mousedown|mouseup|keydown|keyup|input|change)$/.test(e.name)) continue;
          const wait = e.processingStart - e.startTime, proc = e.processingEnd - e.processingStart;
          const tgt = e.target ? clickSigOf(e.target) : '?';
          const k = e.name + ' ' + tgt;
          const a = stats.inputAgg[k] || (stats.inputAgg[k] = { n: 0, dur: 0, max: 0, wait: 0 });
          a.n++; a.dur = r1(a.dur + e.duration); a.wait = r1(a.wait + wait); if (e.duration > a.max) a.max = r1(e.duration);
          if (e.duration >= 200) {
            stats.inputs.push({ at: new Date().toISOString().slice(11, 23), ev: e.name, target: tgt, ms: r1(e.duration), waitMs: r1(wait), procMs: r1(proc),
              toPaintMs: r1(e.duration - wait - proc) });
            if (stats.inputs.length > 200) stats.inputs.shift();
          }
        }
      }).observe({ type: 'event', durationThreshold: 104, buffered: false });
    }
  } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------------------
  // 16. Netzwerk-Messung (XHR/fetch), O1 Sofort-Rückmeldung
  // ---------------------------------------------------------------------------
  let netInflight = 0, netClickOpen = 0;
  const netClickInflight = () => netClickOpen > 0;
  const netIsH1 = () => { const p = stats.netProto; const h1 = p['http/1.1'] || 0, other = Object.keys(p).filter((k) => k !== 'http/1.1').reduce((a, k) => a + p[k], 0); return h1 > 0 && h1 >= other; };
  let lastClickNet = null;
  function netMethodOf(url, body, hdr) {
    if (hdr) return hdr;
    try {
      if (typeof body === 'string' && body) {
        const b = body.trim();
        if (b[0] === '{') { const j = JSON.parse(b); const v = j.method_name || j.method || (j.params && j.params.method); if (v) return String(v); }
        const m = b.match(/(?:^|&)(?:method_name|method)=([^&]+)/); if (m) return decodeURIComponent(m[1]).slice(0, 60);
      } else if (body && typeof body.get === 'function') { const v = body.get('method_name') || body.get('method'); if (v) return String(v); }
    } catch (e) { /* ignore */ }
    try {
      const u = new URL(url, W.location.href);
      const q = u.searchParams.get('method_name') || u.searchParams.get('method');
      const op = u.searchParams.get('op');
      if (q) return q + (op ? ' (' + op + ')' : '');
      if (op) return 'op=' + op;
      return u.pathname.split('/').filter(Boolean).slice(-2).join('/') || u.pathname;
    } catch (e) { return '?'; }
  }
  function netRecord(rec) {
    if (mode === 'off') return;
    const a = stats.net[rec.m] || (stats.net[rec.m] = { n: 0, total: 0, max: 0, bytes: 0, sync: 0, click: 0 });
    a.n++; a.total = r1(a.total + rec.ms); if (rec.ms > a.max) a.max = r1(rec.ms); a.bytes += rec.bytes || 0;
    if (rec.sync) { a.sync++; stats.netSync++; stats.netSyncMs = r1(stats.netSyncMs + rec.ms); }
    if (rec.click) { a.click++; lastClickNet = { m: rec.m, ms: rec.ms, bytes: rec.bytes, end: now() }; }
    stats.netCalls.push(rec);
    if (rec.sync && rec.ms >= 200) logEvent({ decision: 'sync-xhr', method: rec.m, ms: rec.ms, bytes: rec.bytes });
    if (rec.url) RIC(() => {
      try {
        const es = W.performance.getEntriesByName(rec.url);
        const e = es && es[es.length - 1];
        if (e && e.nextHopProtocol) { rec.proto = e.nextHopProtocol; inc(stats.netProto, e.nextHopProtocol); }
      } catch (e) { /* ignore */ }
      delete rec.url;
    }, { timeout: 5000 });
    persist();
  }
  // O1: angeklickte Position markieren, bis die Antwort da ist
  let o1Row = null, o1Timer = null, o1Css = false;
  function o1Mark(row) {
    if (!act('o1') || !row) return;
    if (!o1Css) {
      o1Css = true;
      const st = W.document.createElement('style');
      st.textContent = 'tr.ocafast-pending > td{opacity:.6;transition:opacity .15s}tr.ocafast-pending > td:first-child{box-shadow:inset 3px 0 0 #01a982}';
      (W.document.head || W.document.documentElement).appendChild(st);
    }
    o1Clear();
    o1Row = row; row.classList.add('ocafast-pending'); stats.o1Marked++;
    o1Timer = NATIVE.setTimeout.call(W, o1Clear, 15000);
  }
  function o1Clear() { if (o1Timer) { NATIVE.clearTimeout.call(W, o1Timer); o1Timer = null; } if (o1Row) { o1Row.classList.remove('ocafast-pending'); o1Row = null; } }
  ['change', 'click'].forEach((t) => W.addEventListener(t, (e) => {
    try {
      if (!act('o1') || !e.target || !e.target.closest) return;
      const row = e.target.closest('#extended_overview_menu tr.item_tr');
      if (row && (t === 'change' || e.target.closest('input, select, button, a, .item_qty, [class*="qty"]'))) o1Mark(row);
    } catch (ex) { /* ignore */ }
  }, true));
  (function hookNet() {
    try {
      const XP = W.XMLHttpRequest && W.XMLHttpRequest.prototype;
      if (XP && !XP.__ocaNet) {
        XP.__ocaNet = true;
        const oOpen = XP.open, oSend = XP.send, oHdr = XP.setRequestHeader;
        XP.open = function (method, url, async) { try { this.__ocaN = { url: String(url), sync: async === false, hdr: null, verb: method }; } catch (e) { /* ignore */ } return oOpen.apply(this, arguments); };
        XP.setRequestHeader = function (k, v) { try { if (this.__ocaN && /^method_?name$/i.test(k)) this.__ocaN.hdr = String(v); } catch (e) { /* ignore */ } return oHdr.apply(this, arguments); };
        XP.send = function (body) {
          const n = this.__ocaN;
          if (n && mode !== 'off') {
            const t0 = now(), click = !gsdMethod && inputActive(1500);
            const m = gsdMethod || netMethodOf(n.url, body, n.hdr);
            const rec = { m, at: new Date().toISOString().slice(11, 23), sync: n.sync, click, inflight: netInflight, url: (() => { try { return new URL(n.url, W.location.href).href; } catch (e) { return null; } })() };
            netInflight++; if (click) netClickOpen++;
            let done = false;
            const fin = () => {
              if (done) return; done = true;
              netInflight = Math.max(0, netInflight - 1); if (click) netClickOpen = Math.max(0, netClickOpen - 1);
              rec.ms = r1(now() - t0); rec.status = this.status;
              try { const cl = this.getResponseHeader('content-length'); rec.bytes = cl ? +cl : (typeof this.responseText === 'string' && (this.responseType === '' || this.responseType === 'text') ? this.responseText.length : 0); } catch (e) { rec.bytes = 0; }
              if (click && act('o1') && !gsdMethod) NATIVE.setTimeout.call(W, o1Clear, 0);
              netRecord(rec);
            };
            try { this.addEventListener('loadend', fin); } catch (e) { /* ignore */ }
            try { return oSend.apply(this, arguments); } finally { if (n.sync) fin(); }
          }
          return oSend.apply(this, arguments);
        };
      }
      const of = W.fetch;
      if (typeof of === 'function' && !of.__ocaNet) {
        const wf = function (input, init) {
          if (mode === 'off') return of.apply(this, arguments);
          const url = typeof input === 'string' ? input : (input && input.url) || '';
          let hdr = null;
          try { const h = init && init.headers; if (h) hdr = typeof h.get === 'function' ? h.get('method_name') : (h.method_name || h['method-name'] || null); } catch (e) { /* ignore */ }
          const t0 = now(), click = !gsdMethod && inputActive(1500);
          const rec = { m: gsdMethod || netMethodOf(url, init && init.body, hdr), at: new Date().toISOString().slice(11, 23), sync: false, click, inflight: netInflight, fetch: true,
            url: (() => { try { return new URL(url, W.location.href).href; } catch (e) { return null; } })() };
          netInflight++; if (click) netClickOpen++;
          const fin = (resp) => {
            netInflight = Math.max(0, netInflight - 1); if (click) netClickOpen = Math.max(0, netClickOpen - 1);
            rec.ms = r1(now() - t0); rec.status = resp ? resp.status : 0;
            try { rec.bytes = resp ? +(resp.headers.get('content-length') || 0) : 0; } catch (e) { rec.bytes = 0; }
            netRecord(rec);
          };
          const p = of.apply(this, arguments);
          p.then(fin, () => fin(null));
          return p;
        };
        wf.__ocaNet = true;
        W.fetch = wf;
      }
    } catch (e) { /* Messung ist optional */ }
  })();

  // Ein gemeinsamer Start-Timer: hängt alles ein, sobald es da ist, und beendet sich dann (max. 60 s)
  const boot = { srv: false, z2: false, fx: false, jq: !profJq, j1: false, j2: false, tm: false };
  const bootTimer = SI(() => {
    if (mode === 'off') { clearInterval(bootTimer); return; }
    if (!boot.srv) boot.srv = wrapServer();
    if (!boot.z2) boot.z2 = wrapCounterPlugin();
    if (!boot.fx && W.jQuery && W.jQuery.fx) { applyFx(); boot.fx = true; }
    if (!boot.jq && W.jQuery && W.jQuery.css) { profMethod(W.jQuery, 'css'); boot.jq = true; }
    if (!boot.j1) boot.j1 = wrapJqCss();
    if (!boot.j2) boot.j2 = wrapJqFind();
    if (!boot.tm && W.document.readyState === 'complete') boot.tm = wrapTimers();
    if (boot.srv && boot.z2 && boot.fx && boot.jq && boot.j1 && boot.j2 && boot.tm) clearInterval(bootTimer);
  }, 250);
  ST(() => clearInterval(bootTimer), 60000);

  // A1: Abschnitte beim ersten Aufbau einklappen
  let a1Done = false;
  function a1Collapse(self) {
    if (a1Done || !act('a1')) return;
    a1Done = true;
    ST(() => {
      try {
        const A = getApi(); const cp = A.getWidgetData(self).cp;
        cp.sections.forEach((sec) => { if (sec.show !== false && sec.header_tr && !sec.msgOnly) { A.showHideSection(sec, false, true); stats.a1Collapsed++; } });
        logEvent({ decision: 'a1', collapsed: stats.a1Collapsed });
      } catch (e) { /* ignore */ }
    }, 0);
  }

  // Start: Hooks erst jetzt (alle Deklarationen stehen)
  if (mode !== 'off') installHook(); else { patchStatus = 'aus (Original)'; utilsStatus = 'aus'; }
  if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
  if (W.document.readyState === 'complete') startLogo(); else W.addEventListener('load', startLogo, { once: true });
  startUpdates();
})();
