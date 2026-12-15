// ==UserScript==
// @name         OCA Fast Menu
// @namespace    https://ngc-pro-oca-internal.its.hpecorp.net/oca-fast
// @version      0.10.5
// @description  Makes the HPE OCA configuration menu faster: targeted menu updates instead of full reloads, fewer layout recalculations, faster dropdowns and section toggles. Runs locally in your browser.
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
 * CHANGELOG 0.10.5 (Grundlage: Log/Befundbericht 15.12. 15:40 mit 0.10.4)
 *  CHG  Logo nur im Modus „On“. In „Off“, „Measure only“ und „Compare“ bleibt das HPE-Logo; Wechsel wirkt sofort.
 *  NEW  L2 erweitert – zugeklappte Abschnitte werden erst beim Aufklappen neu gebaut: Betrifft ein Update Auswahlen
 *       in zugeklappten Abschnitten, wird nur das Modell aktualisiert; die (versteckten) Zeilen werden neu gebaut,
 *       sobald der Abschnitt aufgeklappt wird, bei Suche / „Alle aufklappen“, beim nächsten Neuaufbau dieser
 *       Auswahl oder in Ruhepausen (≥ 2 s keine Eingabe, max. 4 Auswahlen je Schritt). Auswahlen mit neuer
 *       Positionsliste (R5) und neu eingefügte Auswahlen werden immer sofort gebaut. Auswahlzähler und Pflichtzähler
 *       rechnet OCA aus dem Modell (getSelectionCount/getMissingCount) – nicht betroffen.
 *       Log 15:37:47: R1 über 67 Auswahlen 1.854 ms synchron / 3.735 ms bis Anzeige (planEvents 510, Meldungen 438,
 *       Ersetzen 269, l1 124, Parsen 104, Rendern 82 ms).
 *  NOTE Lese-Caches (V1–V3) NICHT gebaut: get_dqe_enabled lieferte ohne Änderung dazwischen eine andere Antwort,
 *       get_tab_content wurde nur nach 21 Schreibanfragen wiederholt. Diagnose läuft weiter.
 *
 * CHANGELOG 0.10.4 – Updates ersetzen das installierte Skript
 *  FIX  @name enthielt die Versionsnummer („… (v0.10.3)“). Tampermonkey erkennt ein Skript an @name + @namespace;
 *       jede neue Version wurde daher als ZUSÄTZLICHES Skript installiert statt als Update. Ab jetzt fester Name
 *       „OCA Fast Menu“ – Version nur noch in @version. Dieser Wechsel erzeugt einmalig noch ein neues Skript;
 *       alte Einträge „OCA Fast Menu – … (v0.x)“ im Tampermonkey-Dashboard löschen.
 *  NEW  Schutz gegen Doppelinstallation: Läuft im selben Tab schon eine OCA-Fast-Kopie, beendet sich diese Kopie
 *       sofort (keine doppelten Hooks). Wird eine Kopie nach dieser gestartet (alte Versionen ohne Schutz), zeigt
 *       OCA Fast oben einen roten Hinweis mit beiden Versionen.
 *
 * CHANGELOG 0.10.3 (Grundlage: Log/Befundbericht 15.12. 13:43 mit 0.10.2, Screenshot Geisterfenster, JS-Sammlung 15.12. 14:23)
 *  FIX  Geisterfenster: Tooltips des Übersichtsbaums (jQuery UI .ui-tooltip.overview-tooltip, Inhalt per
 *       get_tooltip_content) und OCA-Tooltips (.kes-custom-tooltip) schließen nur über mouseleave bzw. jQuerys
 *       „remove“-Ereignis am Anker. Wird der Anker ohne jQuery ersetzt (Baum nach Update neu gebaut) oder kommt
 *       mouseleave nie an (seit A1 kein Overlay, man hovert während OCA arbeitet), bleiben sie stehen. Neu (immer
 *       aktiv): Tooltip wird entfernt, wenn weder Tooltip noch Anker unter der Maus sind (2 Prüfungen im Abstand
 *       von 0,7 s, damit der Weg Anker -> Tooltip nicht stört) oder sofort bei einem Klick woanders.
 *  FIX  A1 angehaltene Klicks gingen verloren (13:43: 3 angehalten, 0 ausgeführt): Ziel wurde inzwischen neu
 *       gebaut (isConnected=false) und still verworfen. Jetzt: Ziel über ID bzw. ID des Containers + Position
 *       neu suchen; nicht gefundene Klicks als a1-dropped im Log.
 *  FIX  Befundbericht mit OCA Fast „aus“: Fundstellen „nicht geprüft“ statt „nicht gefunden“; W1/Whatfix nach
 *       Messwerten der Sitzung statt nach dem aktuellen Modus; Hinweis, wenn beim Export ausgeschaltet.
 *  PERF K1: log_kibana wartet zusätzlich, solange 4 oder mehr Anfragen offen sind (HTTP/1.1: 6 Verbindungen),
 *       auch vor dem ersten Menü-Laden (vorher erst danach).
 *  PERF C8: process_showmore (menu_utils, 100 Aufrufe Σ 549 ms) mehrfach im selben Ablauf -> erster Aufruf
 *       sofort, weitere zu einem am Ende gebündelt (Ergebnis unabhängig von der Reihenfolge).
 *  DIAG Leseanfragen (get_tab_content, get_section_detail, get_dqe_enabled, get_exception_request, get_catalog_data,
 *       get_list_data, load_dialog, get_tooltip_content): Prüfsumme der Antwort in Leerlauf-Häppchen (> 2 Mio.
 *       Zeichen: Stichprobe), Vergleich mit der letzten gleichen Anfrage und Zahl der Schreibanfragen dazwischen.
 *       Ereignis rhash, Tabelle im Befundbericht. Grundlage für Lese-Caches. erp-Prüfsumme entfernt (geklärt).
 *  NOTE V4 nicht umgesetzt: die beiden get_lead_time je Update haben unterschiedliche Parameter (Übersicht:
 *       icon_id/key, Toolbar: productNumbers); gleiche Anfragen bedient T1 bereits. F4 (dqe-Templates) nicht
 *       umgesetzt: Adressen liegen nicht vor.
 *
 * CHANGELOG 0.10.2 (Grundlage: Log/Befundbericht 15.12. 03:47 mit 0.10.1, JS-Sammlung 15.12. 02:51, Basis 0.10.1)
 *  FIX  A1 verschluckte Klicks (49 angehalten, 4 ausgeführt): angehalten wurde bei JEDER Anfrage (auch Lesen,
 *       z. B. Services 22 s) und nur der letzte Klick gemerkt. Jetzt: anhalten nur, solange eine Schreibanfrage
 *       läuft oder wartet (update_configuration, enable_refresh_pricing); Dialoge, Schließen, Popups, Dropdowns,
 *       Eingabefelder und Panel immer sofort; angehaltene Klicks als Warteschlange (max. 5, Reihenfolge bleibt).
 *  FIX  Schreibsperre zählt auch enable_refresh_pricing (keine Änderung parallel zur Preis-Aktualisierung).
 *  NEW  G1 neu (Quelltext-Patch oca_bom_widget.js: display_bom_plugin.handleSubNodeDisplay): onFilterChanged wurde je Unterposition
 *       aufgerufen (jedes Mal Neuaufbau der ganzen Tabelle mit autoHeight). Jetzt einmal am Ende. Die Sichtbarkeits-
 *       prüfung je Zeile ($('.ag-row[row-id]')) bleibt unverändert; jede Zeile wird nur einmal geprüft, dadurch gleiches
 *       Ergebnis. Alter Klick-Hook (griff nie) entfernt.
 *  PERF R1: Event-Übernahme für Auswahlen in zugeklappten Abschnitten in Leerlaufzeit (spätestens beim Aufklappen,
 *       Suche, „Alle aufklappen“, erneutem Neuaufbau oder Klick ins Menü). Log: applyEvents 381–446 ms bei 67 Auswahlen.
 *  PERF R1: Vorlage je Signatur einmal gesucht (vorher Schleife über alle alten Elemente je neuem Element).
 *
 * CHANGELOG 0.10.1 (Grundlage: Log 15.12. 03:35 mit 0.10.0, Meldung „HPE CPQ got stuck“ 03:34:28 UTC)
 *  FIX  Zwei Konfigurationsänderungen gleichzeitig: 03:34:15 update_configuration (25,6 s), 03:34:28 zweites
 *       update_configuration (Antwort 4 KB statt ~700 KB) = Zeitpunkt der Fehlermeldung. Neu: Schreibsperre (immer
 *       aktiv, unabhängig vom Overlay): solange ein update_configuration läuft, wird jede weitere Änderung
 *       zurückgehalten und erst nach der Antwort gesendet (Reihenfolge bleibt).
 *  FIX  D4 entfernt: Vorladen von Services (get_tab_content 22–24 s) lief parallel zu Änderungen (8 Überschneidungen),
 *       update_configuration dauerte dann 24,6/25,6 s statt 4–6 s; 4× vorgeladen, 0× genutzt.
 *  FIX  A1 „Kein Lade-Overlay“ war nie aktiv: Kürzel a1 war schon für den in 0.9.0 entfernten Schalter vergeben
 *       (avail a1 = „entfernt“). Neues Kürzel ia1, einmalig eingeschaltet.
 *
 * CHANGELOG 0.10.0 – Sofort-Bedienung (Grundlage: JS-Sammlung 15.12. 02:51, Logs 15.12. 02:12/02:34, Basis 0.9.1)
 *  Befund im OCA-Code: Jeder Klick auf eine Position ruft serverTransaction -> maui.blockUI.show -> $.blockUI.
 *  blockUI fügt drei Ebenen ein, ruft .show() (Stilberechnung) und $(':input:enabled:visible') (erzwingt das
 *  Layout der ganzen Seite, ~41.000 Knoten) – beim Ein- UND Ausblenden. Danach ruft main_page.update nach jeder
 *  Server-Antwort serverTransaction(enable_refresh_pricing) -> zweites Overlay, Kette läuft nacheinander.
 *  Animierte Klassen (toggleClass("editing",x,250), jQuery UI animateClass) lesen den berechneten Stil vorher
 *  und nachher; das Mengen-Popup liest actionList.height() und blendet 400 ms ein.
 *  NEW  A1 Kein Lade-Overlay: maui.blockUI zählt nur noch mit und zeigt oben einen kleinen Hinweis (kein Layout).
 *       Weitere Klicks auf Positionen werden als Warteschlange nacheinander an den Server geschickt (wie OCA:
 *       immer erst nach der vorherigen Antwort). Klicks außerhalb des Menüs (Speichern, Reiter, Kopfzeile …)
 *       werden angehalten und automatisch ausgeführt, sobald alles fertig ist. Angeklickte Menge wird sofort
 *       angezeigt; nach der Antwort zählt wieder der Wert aus dem Modell. Notbremse nach 45 s ohne Anfrage.
 *  NEW  B4 Preis-Aktualisierung bündeln: enable_refresh_pricing erst, wenn 1,2 s nicht geklickt wurde und keine
 *       Änderung mehr wartet (mehrere werden zu einer). Vor jedem Klick außerhalb des Menüs sofort.
 *  NEW  C14 Keine Klassen-Animationen (jQuery UI animateClass -> sofort, Callback wie Original) und
 *       Mengen-Popup ohne Höhenmessung/Einblendung.
 *  NEW  D4 Services/BOM vorladen: nach dem ersten Öffnen wird der Reiter-Inhalt (get_tab_content, gleiche
 *       Parameter) nach jeder Änderung in einer Ruhepause (4 s) im Hintergrund geholt und beim nächsten Öffnen
 *       sofort geliefert – nur wenn seitdem nichts geändert wurde. Überschneidungen mit Änderungen werden gezählt.
 *  Alle vier: Gruppe „Experimental“, Standard an (einmalig auch für bestehende Einstellungen).
 *
 * CHANGELOG 0.9.1 (Grundlage: Logs 15.12. 02:00 + 02:12 mit 0.9.0; Nutzertest: Fehler weg mit J2 aus)
 *  FIX  J2 verschluckte Klicks: Mengen-Auswahl (Storage, storage_HotPlugSFFChoice) ging erst nach mehreren Klicks
 *       auf (4 Klicks mit 9–27 ms Verarbeitung = Handler bricht ab, 5. Klick 312 ms = Popup gebaut). Ursache:
 *       J2 beantwortete '.dropdown:visible' für Dropdowns ohne Inline-Display mit einem gelernten Wert, der nur
 *       bei 2 % der Aufrufe geprüft wurde. Jetzt: gelernte Werte entfernt. Nur wenn ALLE Dropdowns ihren Zustand
 *       am Element tragen (Inline-Display), antwortet J2 ohne Layout; sonst immer die echte jQuery-Abfrage.
 *  FIX  P1-Profiler: jQuery.css nicht mehr vermessen (Eigenaufwand 18 s in ~3,5 min, Messwerte verfälscht).
 *  FIX  Befundbericht: Eingabe-Wartezeiten eigener Abschnitt (nicht mehr unter Whatfix) und je Interaktion nur
 *       einmal gezählt (click/keydown statt pointer-/mouse-down/up + click).
 *
 * CHANGELOG 0.9.0 (Grundlage: Logs 15.12. 01:14 + 01:38 mit 0.8.0, Template-Diagnose 01:36, JS-Sammlung 14.12. 14:30)
 *  FIX  Katalog-Prüfsumme entfernt: fror den Browser beim Start 16,8 s bzw. 24,7 s ein (endete jeweils exakt mit
 *       dem Ereignis catalog-hash). Ergebnis war ohnehin: Katalog zwischen Sitzungen nicht identisch -> kein Cache.
 *  FIX  R1 Absturz nach R5 (Cannot read properties of undefined (reading 'length')): menu_widget_choice liefert
 *       für leere Auswahlen undefined (Template: „return;“). Leere Auswahl -> alte Zeilen entfernen wie OCA beim
 *       Neuaufbau, statt Fehler + Komplett-Reload (Log: 2,8 s / 6,8 s bis Anzeige).
 *  FIX  G1 griff nie (0 Klicks): Hook an agGrid.createGrid wirkungslos. Jetzt: Klick in der BOM-Tabelle ->
 *       onFilterChanged der Grid-API dieses Grids (bomGridApi) wird bis zum Ende des Klicks gesammelt, einmal
 *       ausgeführt. Nicht patchbare API wird protokolliert (Ereignis g1).
 *  CLEAN Entfernt (in beiden Logs 0 Wirkung oder überflüssig): B1 (inkl. rAF-/MutationObserver-Hüllen), H1, R4,
 *       N1, Q1, I2, D3, I1, A1, C9. B2, K1, D1 laufen immer (kein Schalter mehr).
 *  CHG  Panel: Zähler (Z1/Z2/Z3/C13), Teil-Neuaufbau (R1/R5/R6/L2), Caches (T4/S2), Profiler (P1/P2) je ein
 *       Schalter. Minimal-Profil = alles außer „Experimental“ und „Diagnostics“.
 *  PERF Eine Timer-Hülle statt drei (B2 setzt direkt die P2-Hülle bzw. native Timer); ohne P2 nur Durchreichen.
 *  PERF J1: Signatur je Element zwischengespeichert (nur neu, wenn Klasse/Inline-Display/Eltern sich ändern).
 *  NEW  X3 (experimentell, Standard an) Lade-Overlay (blockUI) ohne Ein-/Ausblend-Animation und ohne Fokus-Suche.
 *  DIAG P1 wirkt ohne F5. P1 misst zusätzlich Layout in Timer-Callbacks (mit P2; langsame Timer zeigen den
 *       Layout-Auslöser). Unbekannte Server-Methode (7,3-MB-Startanfrage): Formular-/JSON-Schlüssel (nur Namen)
 *       als Ereignis unknown-method. enable_refresh_pricing: Antwortlänge + Prüfsumme (Ereignis erp).
 *  NOTE L2 vollständig (Zeilen zugeklappter Abschnitte gar nicht rendern) bewusst NICHT umgesetzt – siehe Antwort.
 *
 * CHANGELOG 0.8.0 (Grundlage: Log/Befundbericht 14.12. 14:09 mit 0.7.0, JS-Sammlung 14.12. 14:30, Build oca_2026_12_12_20_11_34)
 *  NEW  L2 Inhalt zugeklappter Abschnitte erst beim Aufklappen (experimentell, Standard an): Beim Neuaufbau
 *       werden Auswahl- und Positionsmeldungen nur für offene Abschnitte erzeugt, die übrigen beim Aufklappen,
 *       bei Suche oder „Alle aufklappen“. Log: showChoiceMessagesAll 879 ms im Reload, 31 von 32 Abschnitten zu.
 *       HINWEIS: Das Rendern der Zeilen selbst wird noch nicht übersprungen – dafür werden die Templates
 *       menu_widget / menu_widget_choice benötigt (Panel → Diagnostics → Template diagnostics).
 *  NEW  R6 Neue Auswahl ohne Komplett-Reload (Standard an): Hatte eine Auswahl vorher keine Kopfzeile im Menü
 *       (r1:no-live-header), wird sie per Template an der richtigen Stelle eingefügt. Rendert das Template nichts,
 *       wird sie übersprungen (wie OCA). Log: 1 Reload 5,3 s / 9,9 s bis Anzeige.
 *  NEW  Z3 Zähler ohne Stilberechnung beim Aufbau: counter_oca init setzt die Breite per jQuery .width() und
 *       liest dabei den berechneten Stil (Log: 3 Zähler, 867 ms). Z3 setzt style.width direkt (wie Z2).
 *  NEW  H1 jQuery-Sichtbarkeit auch für Elemente mit eindeutiger ID lernen (Signatur ohne ID, doppelte
 *       Bestätigung, Stichprobe 2 %). Log: isHiddenWithinTree beim Abschnittsklick 454 ms.
 *  NEW  U1 Übersichts-Widget (extended_overview_widget.update): Reiter ein-/ausblenden (handleExpertBOM,
 *       handleShowPower, handleServices) und GreenLake-Status (set_info) nur, wenn sich die Flags oder die
 *       Reiter geändert haben; scroll_dqe (Pin-Berechnung mit getBoundingClientRect) einmal pro Bild.
 *       Log: handleShowPower 327 ms, set_info 229 ms, scroll_dqe 550 ms.
 *  NEW  G1 BOM-Tabelle (ag-grid): handleSubNodeDisplay ruft onFilterChanged pro Unterposition auf, bei
 *       domLayout:autoHeight jedes Mal Neuaufbau aller Zeilen -> innerhalb eines Zellklicks gebündelt (einmal am
 *       Ende); Zeilenanimation aus. Log: onCellClicked bis 1,4 s, Klicks warteten bis 734 ms.
 *  NEW  S2 Sprachdateien (*.properties, synchron geladen, 3x pro Seite) je OCA-Build zwischenspeichern;
 *       Diagnose: Prüfsumme von get_catalog_data (Ereignis catalog-hash) als Grundlage für einen späteren Cache.
 *  CHG  K1 log_kibana wartet zusätzlich, solange eine Klick-Anfrage läuft (max. 15 s).
 *  CHG  B1-Hooks nur noch aktiv, wenn W1 aus ist oder trotzdem Whatfix-Code läuft (Stichprobe) – weniger
 *       Eigenaufwand pro Timer. P1/P2 (Profiler) standardmäßig aus (einmalig auch für bestehende Einstellungen).
 *  FIX  P1/P2: Code aus menu_widget/menu_utils (vom Add-on neu kompiliert) wurde bei der Zuordnung übersprungen
 *       -> Layoutzeit landete beim Aufrufer (z. B. „extended_overview_widget.js:242“ = Menü-Update).
 *  FIX  Netzwerk: method_name=undefined -> Methode aus dem Body (parm-JSON bzw. op) ermitteln.
 *  FIX  Befundbericht: Antwortgrößen nicht mehr als „0 MB“; kein Whatfix-Vorschlag, wenn W1 blockiert.
 *  NOTE N2 (get_lead_time vorziehen) nicht umgesetzt: gleiche Parameter bedient T1 bereits aus dem Cache,
 *       geänderte Parameter (productNumbers) kommen erst mit der Antwort von get_config_info.
 *
 * CHANGELOG 0.7.0 (Grundlage: Log/Befundbericht 14.12. 13:01 – Whatfix 491 langsame Timer, Σ 139 s, max 3,4 s;
 *                  B1 hat 767 Timer verschoben, die Callbacks liefen danach aber in voller Länge)
 *  NEW  W1 Whatfix komplett blockieren (experimentell, Standard an, F5): Whatfix-Skripte/-iframes werden nicht
 *       eingefügt (appendChild/insertBefore/append/prepend + Parser-Skripte bis DOMContentLoaded), Whatfix-
 *       XHR/fetch/sendBeacon werden verworfen. Jede blockierte Adresse steht im Log (w1-blocked), Fehler aus
 *       OCA-Code, der Whatfix erwartet, als w1-error.
 *  CHG  B1 deutlich stärker (falls Whatfix trotzdem läuft): wirkt nicht nur 1,5 s nach Eingaben, sondern auch
 *       während Menü-Updates und laufender Klick-Anfragen; Ruhefenster 3 s, max. Wartezeit 30 s; Timeouts laufen
 *       nur noch in Leerlaufzeit (requestIdleCallback); Intervalle höchstens alle 2 s; requestAnimationFrame und
 *       MutationObserver von Whatfix werden ebenfalls zurückgestellt bzw. gebündelt.
 *  CHG  Minimal-Profil = alle Schalter außer „Experimental“, Profiler P1/P2 aus.
 *  CHG  Standard: alle experimentellen Schalter an (außer C9). Einmalig auch für bestehende Einstellungen.
 *
 * CHANGELOG 0.6.6 (Grundlage: Log/Befundbericht 02.12. 13:29)
 *  FIX  B1 Whatfix drosseln griff nie (0 verschoben): erkannte nur Timer ab 100 ms Verzögerung und wirkte erst
 *       nach F5. Jetzt: jeder Timer, dessen Aufrufer aus Whatfix stammt (embed-0.js), wird erkannt; Timeouts
 *       warten, bis 1,5 s keine Eingabe war (max. 10 s), Interval-Ticks während Eingaben entfallen. Wirkt sofort.
 *       Log: Whatfix-Timer 239x / 73 s, Eingaben warteten bis 765 ms.
 *  NEW  R5: geänderte Anzahl/IDs der Positionen innerhalb einer Auswahl -> Positionen übernehmen, Modell neu
 *       aufbereiten (preprocessChoicePoint, Auf/Zu-Zustände bleiben) und nur diese Auswahl per R1 neu bauen.
 *       Vorher Komplett-Reload (Log: 4,8 s synchron / 9,3 s bis Anzeige).
 *  CHG  P2 Timer-Profiler wirkt ohne F5 (Ein/Aus sofort).
 *  FIX  Logo: falsch gespeicherte Originalgröße (31x28) verwarf jede korrekte Messung. Basisgröße nur noch,
 *       wenn das Logo breit ist (Breite >= 2x Höhe); alter Wert wird einmalig gelöscht.
 *  FIX  Komprimierung im Befundbericht: aus den Antwort-Headern der jeweiligen Anfrage (content-encoding,
 *       content-length gegen entpackte Länge) statt über die URL (alle OCA-Methoden teilen sich eine URL).
 *  NEW  Befundbericht: Abschnitt „Whatfix“ (Timerzeit, Anfragen, wartende Eingaben).
 *
 * CHANGELOG 0.6.5 – English, user-friendly panel (for rollout)
 *  CHG  Panel and Tampermonkey menu in English. Panel starts collapsed; red "Update" badge in the title bar.
 *  CHG  Update box at the top of the panel (status, "Install update", "Check for updates").
 *  CHG  Simple view: status, mode, recommended settings, logo. Switches under "Advanced settings",
 *       statistics and log/report export under "Diagnostics & feedback" (statistics only computed when open).
 *
 * CHANGELOG 0.6.4 (Grundlage: Log/Befundbericht 02.12. 12:42)
 *  FIX  R5: Komplett-Ersatz mit geänderten Positions-/Auswahlfeldern außerhalb der Update-Spezifikation
 *       (z. B. items[].attributes) wurde abgelehnt -> Reload 5,5–7,3 s. Jetzt werden diese Felder direkt
 *       ins Modell übernommen und die betroffenen Auswahlen per R1 neu gebaut. Nur Abschnitts-/
 *       Gesamtebene oder geänderte IDs/Anzahlen führen weiter zum Reload.
 *  NEW  T4 Template-Cache: html/*.html-Templates werden je OCA-Build gespeichert und ohne Server-Anfrage
 *       geliefert (Build-Kennung aus den Skriptpfaden, neuer Build -> Cache leer; ohne Kennung kein Cache).
 *  NEW  P2 Timer-Profiler: jeder Timer-Callback ab 50 ms mit Herkunft (vor New Relic eingehängt) –
 *       klärt die wiederkehrenden 0,8–1,3-s-Blöcke, die Klicks und Maus blockieren.
 *  NEW  J2 lernt pro Dropdown-Signatur (wie J1): Dropdowns, deren Zustand nur per CSS bestimmt ist, fallen
 *       nicht mehr jedes Mal auf die Layout-Prüfung zurück (Log: 77 von 84 echt, #document.onclick bis 363 ms).
 *  NEW  I2 Nur die neueste Konfig-Info: Bei schnellen Klicks wird ein veralteter get_config_info-Callback
 *       übersprungen, wenn schon eine neuere Anfrage läuft (Log: 80–280 ms Browserzeit je Callback).
 *  NEW  Messung: Komprimierung je Server-Methode (übertragen gegen entpackt), Pfad bei method=undefined.
 *  FIX  A1 klappte nichts ein (Kopfzeilen beim ersten Aufbau noch nicht zugeordnet).
 *  CHG  Logo: WICKED-GIF (animiert) ist fest eingebaut; Auswahl eigener Bilder und „Logo wählen“ entfernt.
 *  NOTE Tabs (Services/BOM) nicht zwischengespeichert: OCA verwirft inaktive Tabs nur bei Konfigurations-
 *       änderungen – genau dann wären sie veraltet. Tab-Wartezeit liegt am Server (get_tab_content 12 s).
 *
 * CHANGELOG 0.6.3 – Server-Seite messen und entlasten (keine neuen Berechtigungen im Kopf)
 *  NEW  Netzwerk-Messung (XHR/fetch): Methode, Dauer, Größe, Status, Protokoll, synchron, Klick-Anfrage.
 *  NEW  T1 (Standard aus) Kurzzeit-Cache für get_lead_time / get_showleadtime / get_catalog_data (10 min).
 *  NEW  O1 (Standard aus) angeklickte Position bis zur Server-Antwort markieren.
 *  NEW  Q1 (Standard aus, nur HTTP/1.1) Hintergrund-Abfragen hinter Klick-Anfragen.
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
  const VERSION = '0.10.5';
  // Doppelinstallation: läuft schon eine Kopie in diesem Tab, nichts tun und nur warnen
  function dupWarn(text) {
    const show = () => {
      try {
        if (W.document.getElementById('ocafast-dup')) return;
        const d = W.document.createElement('div');
        d.id = 'ocafast-dup';
        d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#c62828;color:#fff;font:13px/1.4 system-ui,Segoe UI,Arial,sans-serif;padding:6px 12px;text-align:center';
        d.textContent = text;
        const x = W.document.createElement('button');
        x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Close');
        x.style.cssText = 'margin-left:12px;background:transparent;border:0;color:#fff;font-size:16px;cursor:pointer';
        x.addEventListener('click', () => d.remove());
        d.appendChild(x);
        W.document.body.appendChild(d);
      } catch (e) { /* nur Hinweis */ }
    };
    if (W.document.body) show(); else W.document.addEventListener('DOMContentLoaded', show, { once: true });
  }
  const DUP_TEXT = (a, b) => 'OCA Fast is installed more than once (' + a + ' and ' + b + '). Open the Tampermonkey dashboard, delete all old “OCA Fast Menu – … (v…)” entries and keep only “OCA Fast Menu”. Then reload (F5).';
  if (W.__ocaFastInstance || W.__ocaFast) {
    const other = (W.__ocaFastInstance && W.__ocaFastInstance.version) || (W.__ocaFast && W.__ocaFast.version) || '?';
    try { W.__ocaFastDupes = (W.__ocaFastDupes || []).concat([VERSION]); } catch (e) { /* ignore */ }
    dupWarn(DUP_TEXT(other, VERSION));
    return;
  }
  W.__ocaFastInstance = { version: VERSION };
  const K = { mode: 'ocafast4.mode', opts: 'ocafast4.opts', log: 'ocafast4.log', ui: 'ocafast4.ui', learn: 'ocafast4.learn', ver: 'ocafast5.ver', optsPrev: 'ocafast4.optsPrev', mcache: 'ocafast4.mcache' };
  const MODES = { off: 'Off (original OCA)', shadow: 'Measure only', compare: 'Compare (test)', on: 'On' };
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
    if (mode === 'shadow') { mode = 'on'; GM_setValue(K.mode, 'on'); migNote = 'Mode was “Measure only” – switched to “On”.'; }
    GM_setValue('ocafast5.mig061', true);
  }
  const modeAtLoad = mode;
  const PROFILE_03 = { fast: true, fx: true, vis: true, d1: true, liText: false, c5: false, d2: false, contain: false, r1: false, r2: false, r3: false,
    c6: false, c7: false, c8: false, c9: false, d3: false, c10: false, l1: false, s1: false, r4: false, k1: false, r5: false, n1: false, a1: false, p1: false, j1: false, j2: false, i1: false, b1: false, b2: false, b3: false, t1: false, o1: false, q1: false, t4: false, p2: false, i2: false, w1: false, x3: false, ia1: false, b4: false, c14: false, d4: false, l2: false, r6: false, z3: false, h1: false, u1: false, g1: false, s2: false };
  const NEW_043 = { c6: true, c8: true, d3: true, c5: true, c9: false, c10: true, l1: true, s1: true, d2: true, r1: true, r4: true, c12: true, z1: true, c13: true, z2: true, r5: true, n1: true, a1: false, p1: false, j1: true, j2: true, i1: true, b1: true, b2: true, b3: true, t1: true, o1: true, q1: true, t4: true, p2: false, i2: true, contain: true, k1: true, w1: true, x3: true, ia1: true, b4: true, c14: true, d4: false, l2: true, r6: true, z3: true, h1: true, u1: true, g1: true, s2: true };
  const RETIRED = ['liText', 'c7', 'r2', 'r3', 'b1', 'h1', 'r4', 'n1', 'q1', 'i2', 'd3', 'i1', 'a1', 'c9', 'd4'];
  const ALWAYS = ['b2', 'k1', 'd1'];                        // 0.9.0: ohne Schalter immer an
  const GROUPS = { g_cnt: ['z1', 'z2', 'z3', 'c13'], g_part: ['r1', 'r5', 'r6', 'l2'], g_cache: ['t4', 's2'], g_diag: ['p1', 'p2'] };
  const keysOf = (k) => GROUPS[k] || [k];
  // RETIRED: in 0.5 entfernt (ersetzt durch C10 bzw. wirkungslos)
  const EXP_KEYS = ['r4', 'contain', 'c9', 'k1', 't1', 'o1', 'q1', 'b1', 'b2', 'w1', 'l2', 'r6', 'z3', 'h1', 'u1', 'g1', 's2'];   // Gruppe „Experimental“
  const SAFE_KEYS = ['fast', 'fx', 'vis', 'd1', 'c6', 'c8', 'c10', 's1', 'p1', 'a1', 'b3'];
  const opts = Object.assign({}, PROFILE_03, NEW_043, GM_getValue(K.opts, {}));
  RETIRED.forEach((k) => { opts[k] = false; });
  Object.keys(NEW_043).forEach((k) => { if (GM_getValue(K.opts, {})[k] === undefined) opts[k] = NEW_043[k]; });
  if (!GM_getValue('ocafast5.mig059', false)) {               // 0.5.9: Profiler standardmäßig aus, alter C7-Speicher leer
    opts.p1 = false; GM_setValue(K.opts, opts); GM_setValue(K.mcache, null); GM_setValue('ocafast5.mig059', true);
  }
  if (!GM_getValue('ocafast5.mig070', false)) {               // 0.7.0: Experimental standardmäßig an (außer C9)
    EXP_KEYS.forEach((k) => { opts[k] = k !== 'c9'; });
    GM_setValue(K.opts, opts); GM_setValue('ocafast5.mig070', true);
    migNote = (migNote ? migNote + ' ' : '') + 'OCA Fast 0.7.0: experimental switches are now on (except C9). Reload the page (F5) once.';
  }
  if (!GM_getValue('ocafast5.mig080', false)) {               // 0.8.0: Profiler P1/P2 standardmäßig aus
    opts.p1 = false; opts.p2 = false;
    GM_setValue(K.opts, opts); GM_setValue('ocafast5.mig080', true);
    migNote = (migNote ? migNote + ' ' : '') + 'OCA Fast 0.8.0: new switches L2, R6, Z3, H1, U1, G1, S2 are on; profilers P1/P2 are off. Reload the page (F5) once.';
  }
  if (!GM_getValue('ocafast5.mig0101', false)) { opts.ia1 = true; opts.d4 = false; GM_setValue(K.opts, opts); GM_setValue('ocafast5.mig0101', true); migNote = (migNote ? migNote + ' ' : '') + 'OCA Fast 0.10.1: write lock against parallel changes; Services preload removed; “No loading overlay” now active. Reload the page (F5) once.'; }
  if (!GM_getValue('ocafast5.mig0100', false)) { ['a1', 'b4', 'c14', 'd4'].forEach((k) => { opts[k] = true; }); GM_setValue(K.opts, opts); GM_setValue('ocafast5.mig0100', true); migNote = (migNote ? migNote + ' ' : '') + 'OCA Fast 0.10.0: instant UI (A1, B4, C14, D4) is on. Reload the page (F5) once.'; }
  if (!GM_getValue('ocafast5.mig090', false)) { GM_setValue('ocafast5.mig090', true); migNote = (migNote ? migNote + ' ' : '') + 'OCA Fast 0.9.0: cleaned-up switches. Reload the page (F5) once.'; }
  RETIRED.forEach((k) => { opts[k] = false; });
  ALWAYS.forEach((k) => { opts[k] = true; });
  const w1Load = mode !== 'off' && !!opts.w1;          // W1 wirkt ab Seitenstart (F5)
  // Minimal-Profil: alle Schalter außer „Experimental“, Profiler P1/P2 aus
  function minProfile() {
    const o = {};
    Object.keys(opts).forEach((k) => { o[k] = false; });
    SWITCHES.forEach(([g, list]) => list.forEach(([k]) => { const on = g !== 'Experimental' && g !== 'Diagnostics'; keysOf(k).forEach((x) => { o[x] = on; }); }));
    RETIRED.forEach((k) => { o[k] = false; });
    ALWAYS.forEach((k) => { o[k] = true; });
    return o;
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
      t4Hit: 0, t4Store: 0, timerProf: {}, slowTimers: 0, i2Skipped: 0, j2Learned: 0, r5Extra: 0, net: {}, netCalls: [], netSync: 0, netSyncMs: 0, netProto: {}, t1Hit: 0, t1Store: 0, o1Marked: 0, q1Deferred: 0, q1MaxWait: 0, b1Skipped: 0, b3Runs: 0, b3Dropped: 0, b3Ms: 0, j1Fast: 0, j1Real: 0, j1Blocked: 0, j1Keys: 0, j2Fast: 0, j2Real: 0, i1Deferred: 0, i1MaxWait: 0, b1Deferred: 0, b2: false, b1Idle: 0, b1Raf: 0, b1Mo: 0, w1Blocked: 0, w1Urls: [], w1Errors: 0, l2Deferred: 0, l2ItemsDeferred: 0, r6Inserted: 0, r6Skipped: 0, r6Fail: 0, z3Fast: 0, h1Fast: 0, h1Keys: 0, u1Skipped: 0, u1Ran: 0, u1GlscSkipped: 0, u1Scroll: 0, g1Clicks: 0, g1Batched: 0, g1Ms: 0, s2Hit: 0, s2Store: 0, k1Waited: 0, inputs: [], inputAgg: {},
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
  const OPT_LABEL = { fast: 'F', fx: 'C1', liText: 'C2', vis: 'C3', contain: 'C4', c5: 'C5', c6: 'C6', c7: 'C7', c8: 'C8', c9: 'C9', c10: 'C10', c12: 'C12', c13: 'C13', z1: 'Z1', z2: 'Z2', r5: 'R5', n1: 'N1', a1: 'A1', p1: 'P1', j1: 'J1', j2: 'J2', i1: 'I1', b1: 'B1', b2: 'B2', w1: 'W1', b3: 'B3', t1: 'T1', o1: 'O1', q1: 'Q1', t4: 'T4', p2: 'P2', i2: 'I2', d1: 'D1', d2: 'D2', d3: 'D3', l1: 'L1', s1: 'S1', r1: 'R1', r2: 'R2', r3: 'R3', r4: 'R4', k1: 'K1', l2: 'L2', r6: 'R6', z3: 'Z3', h1: 'H1', u1: 'U1', g1: 'G1', s2: 'S2', x3: 'X3', ia1: 'A1', b4: 'B4', c14: 'C14', d4: 'D4' };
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
    // P10 (C14): Mengen-Popup ohne Höhenmessung und ohne Einblend-Animation
    const POP = 'pos.top=adjustTop(pos.top,actionList.height());action_div.css({top:pos.top,left:pos.left,opacity:0}).animate({opacity:1},400)';
    if (out.split(POP).length === 2) { out = out.replace(POP, 'if(!(window.__ocaFast&&window.__ocaFast.popFast(action_div,actionList,pos))){' + POP + '}'); patchNotes.push('P10 Mengen-Popup: ok'); }
    else patchNotes.push('P10 Mengen-Popup: nicht gefunden');
    // P11 (A1): angeklickte Menge sofort anzeigen
    const UC = /function updateConfig\(item,\s*qty,widgetData,detail\)\{/;
    if (UC.test(out)) { out = out.replace(UC, (mm) => mm + 'try{window.__ocaFast&&window.__ocaFast.opt(item,qty)}catch(e){}'); patchNotes.push('P11 Sofort-Anzeige: ok'); }
    else patchNotes.push('P11 Sofort-Anzeige: nicht gefunden');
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
    ['j1', 'j2', 'b2', 'w1', 'z3', 's2', 'x3', 'ia1', 'b4', 'c14'].forEach((k) => setAvail(k, true, ''));
    setAvail('g1', bomStatus === 'aktiv' || /^wartet/.test(bomStatus), 'oca_bom_widget nicht gepatcht: ' + bomStatus);
    setAvail('l2', L('showChoiceMessagesAll') && have.showHideSection === 'local', 'showChoiceMessagesAll/showHideSection nicht hookbar');
    setAvail('r6', avail.r1 !== false, 'braucht R1');
    setAvail('u1', eowStatus === 'aktiv', 'extended_overview_widget nicht gepatcht: ' + eowStatus);
    ['t1', 'o1', 'q1', 't4', 'p2', 'i2'].forEach((k) => setAvail(k, true, ''));
    setAvail('b3', p9Done > 0, 'Toggle-Handler (wrapFnWithBlock) nicht gefunden');
    setAvail('l1', ['loadTAA', 'loadCost', 'loadPrice', 'loadleadtime', 'loadCarbonFootprint'].some((n) => have[n] === 'local'), 'Loader nicht lokal');
    setAvail('s1', have.searchAdHoc === 'local', 'searchAdHoc nicht lokal');
    setAvail('r4', H('updateObject') && H('preprocessChoicePoint') && avail.r1 !== false, 'updateObject/preprocessChoicePoint fehlen');
    RETIRED.forEach((k) => setAvail(k, false, 'entfernt'));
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
      panelNote = 'OCA was updated – OCA Fast switched to the minimal (safe) profile. Use “Restore previous settings” under Advanced settings to go back.';
    }
    GM_setValue(K.ver, curV);
  }

  // letzter Patch-Stand wird im Protokoll gespeichert (Export von jeder Seite aussagekräftig)
  function recordPatch() {
    if (patchStatus.indexOf('wartet') === 0 && utilsStatus.indexOf('wartet') === 0) return;
    lastPatch = { at: new Date().toISOString(), page: W.location.pathname, patchStatus, patchNotes: patchNotes.slice(), utilsStatus, utilsNotes: utilsNotes.slice(),
      have: Object.assign({}, have), avail: Object.assign({}, avail), availWhy: Object.assign({}, availWhy), templateNames: templateNames.slice(),
      ocaVersion: { menu_widget: mwHash, menu_utils: muHash }, eowStatus, bomStatus };
    persist();
  }

  // U1: extended_overview_widget (global wie menu_widget) beim Laden patchen
  let eowStatus = 'wartet auf extended_overview_widget.js';
  const u1 = { key: null, n: -1, first: null, snap: null, g: null };
  function patchEow(src) {
    let out = src, n = 0;
    const A = 'handleExpertBOM(updateData);handleShowPower(updateData);handleServices(updateData);sessionStorage.removeItem("updateConfig")';
    if (out.split(A).length === 2) { out = out.replace(A, 'if(!(window.__ocaFast&&window.__ocaFast.u1Skip(updateData,this))){handleExpertBOM(updateData);handleShowPower(updateData);handleServices(updateData)}sessionStorage.removeItem("updateConfig")'); n++; }
    const B = 'updateNav(this);handleIsGLSCCompatible(updateData);';
    if (out.split(B).length === 2) { out = out.replace(B, 'updateNav(this);if(!(window.__ocaFast&&window.__ocaFast.u1Glsc(updateData)))handleIsGLSCCompatible(updateData);'); n++; }
    if (!n) throw new Error('Fundstellen nicht gefunden');
    return { out, n };
  }
  function hookEow() {
    if (Object.prototype.hasOwnProperty.call(W, 'extended_overview_widget')) { eowStatus = 'zu spät (F5)'; return; }
    let cur;
    try {
      Object.defineProperty(W, 'extended_overview_widget', {
        configurable: true, enumerable: true,
        get() { return cur; },
        set(fn) {
          cur = fn;
          if (typeof fn !== 'function' || fn.__ocaFast) return;
          try {
            const r = patchEow(Function.prototype.toString.call(fn));
            const p = (0, W.eval)('(' + r.out + ')\n//# sourceURL=oca-fast/extended_overview_widget.patched.js');
            if (typeof p !== 'function') throw new Error('Kompilierung ergab keine Funktion');
            p.__ocaFast = true; cur = p; eowStatus = 'aktiv';
            logEvent({ decision: 'u1-patch', edits: r.n });
          } catch (e) { cur = fn; eowStatus = 'nicht aktiv: ' + String(e && e.message || e).slice(0, 120); logEvent({ decision: 'u1-patch', error: eowStatus }); }
          computeAvail();
        },
      });
    } catch (e) { eowStatus = 'Hook nicht möglich'; }
  }
  const u1Disp = (list) => Array.from(list).map((e) => e.style.display).join('|');
  function u1Skip(ud) {
    if (!act('u1') || !ud) return false;
    const tabs = W.document.querySelectorAll('[aria-controls^="extended_overview_"]');
    const key = JSON.stringify([ud.expertBOMEnabled, ud.isShowPowerEnabled, ud.isHideNoPowerTab, ud.servicesToRender]);
    const first = tabs[0] || null;
    const same = u1.key === key && u1.n === tabs.length && u1.first === first && !!first && first.isConnected && u1.snap === u1Disp(tabs);
    u1.key = key; u1.n = tabs.length; u1.first = first;
    if (same) { stats.u1Skipped++; return true; }
    stats.u1Ran++;
    Promise.resolve().then(() => { try { u1.snap = u1Disp(W.document.querySelectorAll('[aria-controls^="extended_overview_"]')); } catch (e) { u1.snap = null; } });
    return false;
  }
  function u1Glsc(ud) {
    if (!act('u1') || !ud) return false;
    const d = W.document;
    const el = d.getElementById('toolbar_glss_compatible_status'), lb = d.querySelector('.header-gliqcomp .header-label');
    const key = JSON.stringify([ud.isGLSCConfig, ud.isGLSCCompatible, ud.isGLSCCompatibleMessages, ud.isGLSCEnabled, ud.isGLSCCheckEnabled, ud.isDynamicUIEnabled]);
    const html = () => (el ? el.outerHTML + (el.nextElementSibling ? el.nextElementSibling.outerHTML : '') : '-') + '|' + (lb ? lb.innerHTML : '-');
    const g = u1.g;
    if (g && g.key === key && g.el === el && g.lb === lb && (!el || el.isConnected) && g.html === html()) { stats.u1GlscSkipped++; return true; }
    u1.g = { key, el, lb, html: null };
    const mine = u1.g;
    Promise.resolve().then(() => { try { mine.html = html(); } catch (e) { mine.html = null; } });
    return false;
  }
  // U1: scroll_dqe (getBoundingClientRect der Kopfleisten) höchstens einmal pro Bild
  function wrapScrollDqe() {
    const $ = W.jQuery;
    if (!$ || !$.fn || typeof $.fn.scroll_dqe !== 'function') return false;
    if ($.fn.scroll_dqe.__ocaU1) return true;
    const o = $.fn.scroll_dqe; let pend = false;
    const w = function () {
      if (!act('u1') || arguments.length) return o.apply(this, arguments);
      if (pend) { stats.u1Scroll++; return undefined; }
      pend = true; const self = this;
      RAF(() => { pend = false; try { o.call(self); } catch (e) { /* wie Original */ } });
      return undefined;
    };
    w.__ocaU1 = true; $.fn.scroll_dqe = w;
    return true;
  }
  // G1: BOM-Tabelle – onFilterChanged (handleSubNodeDisplay ruft es je Unterposition auf) während eines Klicks sammeln
  const g1 = { on: false, n: 0, api: null, args: null, t: 0, patched: new WeakSet(), logged: 0 };
  function g1Log(e) { if (g1.logged++ < 5) logEvent(Object.assign({ decision: 'g1' }, e)); }
  function g1Api(el) {
    const $ = W.jQuery;
    const g = el && el.closest ? el.closest('.bom-ag-grid') : null;
    if (!g || !$) return null;
    try { const api = $(g).data('bomGridApi'); if (!api) g1Log({ ok: false, reason: 'keine bomGridApi am Grid' }); return api || null; } catch (e) { return null; }
  }
  function g1Patch(api) {
    if (g1.patched.has(api)) return true;
    const of = api.onFilterChanged;
    if (typeof of !== 'function') { g1Log({ ok: false, reason: 'onFilterChanged fehlt' }); return false; }
    const w = function () { if (g1.on && g1.api === api) { g1.n++; g1.args = arguments; return undefined; } return of.apply(this, arguments); };
    w.__ocaOrig = of;
    try { api.onFilterChanged = w; } catch (e) { /* ignore */ }
    if (api.onFilterChanged !== w) { g1Log({ ok: false, reason: 'API nicht beschreibbar' }); return false; }
    g1.patched.add(api);
    return true;
  }
  function g1Flush() {
    if (!g1.on) return;
    g1.on = false;
    const api = g1.api, n = g1.n, a = g1.args;
    g1.api = null; g1.n = 0; g1.args = null;
    if (!n) return;
    try { api.onFilterChanged.__ocaOrig.apply(api, a || []); } catch (e) { /* wie Original */ }
    stats.g1Clicks++; stats.g1Batched += n - 1;
    const d = now() - g1.t; stats.g1Ms = r1(stats.g1Ms + d);
    if (d >= 300 || n > 3) logEvent({ decision: 'g1', ok: true, ms: r1(d), filterCalls: n });
  }
  // G1 (0.10.2): oca_bom_widget.handleSubNodeDisplay per Quelltext-Patch; onFilterChanged einmal am Ende
  let bomStatus = 'wartet auf oca_bom_widget.js (display_bom_plugin)';
  function g1Hsnd(fn, th, args) {
    const api = args[5];
    if (mode === 'off' || !act('g1') || !api || api.__ocaG1 || typeof api.onFilterChanged !== 'function' || typeof api.getRowNode !== 'function') return fn.apply(th, args);
    let n = 0;
    const proxy = { __ocaG1: true, getRowNode: (id) => api.getRowNode(id), onFilterChanged: () => { n++; } };
    const a = Array.prototype.slice.call(args); a[5] = proxy;
    const t = now();
    try { return fn.apply(th, a); }
    finally {
      if (n) { try { api.onFilterChanged(); } catch (e) { /* wie Original */ } }
      const d = now() - t;
      stats.g1Clicks++; stats.g1Batched += Math.max(0, n - 1); stats.g1Ms = r1(stats.g1Ms + d);
      if (n > 3 || d >= 300) logEvent({ decision: 'g1', ok: true, ms: r1(d), filterCallsSaved: Math.max(0, n - 1) });
    }
  }
  function hookBom() {
    if (Object.prototype.hasOwnProperty.call(W, 'display_bom_plugin')) { bomStatus = 'zu spät (F5)'; return; }
    let cur;
    try {
      Object.defineProperty(W, 'display_bom_plugin', {
        configurable: true, enumerable: true,
        get() { return cur; },
        set(fn) {
          cur = fn;
          if (typeof fn !== 'function' || fn.__ocaFast) return;
          try {
            const src = Function.prototype.toString.call(fn);
            const A = 'function handleSubNodeDisplay(subConfigId,node,isExpand,subConfigIndex,type,api){';
            if (src.split(A).length !== 2) throw new Error('handleSubNodeDisplay nicht gefunden');
            const out = src.replace(A, 'function handleSubNodeDisplay(a,b,c,d,e,f){var F=window.__ocaFast;return F&&F.g1Hsnd?F.g1Hsnd(__ocaO_hsnd,this,arguments):__ocaO_hsnd.apply(this,arguments)}function __ocaO_hsnd(subConfigId,node,isExpand,subConfigIndex,type,api){');
            const p = (0, W.eval)('(' + out + ')\n//# sourceURL=oca-fast/display_bom_plugin.patched.js');
            if (typeof p !== 'function') throw new Error('Kompilierung ergab keine Funktion');
            p.__ocaFast = true; p.prototype = fn.prototype; cur = p; bomStatus = 'aktiv';
            logEvent({ decision: 'g1-patch', ok: true });
          } catch (e) { cur = fn; bomStatus = 'nicht aktiv: ' + String(e && e.message || e).slice(0, 120); logEvent({ decision: 'g1-patch', error: bomStatus }); }
          computeAvail();
        },
      });
    } catch (e) { bomStatus = 'Hook nicht möglich'; }
  }
  function installHook() {
    hookUtils();
    hookEow();
    hookBom();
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
    const extras = [];
    function diff(sp, o, n, path, ch) {
      const f = {};
      if (!o || !n || typeof n !== 'object') { reason = 'objekt fehlt:' + path; return null; }
      for (const k in n) {
        if (reason) return null;
        if (R5_IGNORE.has(k)) continue;
        const fld = sp.fields && sp.fields[k], nv = n[k], ov = o[k], p = path ? path + '.' + k : k;
        if (!fld) {
          if (k === 'dnq_value' && /items\[\]$/.test(path)) { if (!looseEq(ov, nv, 0)) { f.dnq_value = { n: nv }; } continue; }
          if (k === 'title' && /counters\[\]$/.test(path)) continue;          // von preprocessChoicePoint gekürzt
          if (!looseEq(ov, nv, 0)) {
            // Felder außerhalb der Update-Spezifikation auf Positions-/Auswahlebene: ins Modell, Auswahl per R1 neu
            if (ch && /(items|sectionElements)\[\]$/.test(path)) { extras.push({ o, k, v: nv, ch, p }); continue; }
            reason = 'feld:' + p; return null;
          }
          continue;
        }
        if (fld.fields && Array.isArray(nv)) {
          // Positionen einer Auswahl hinzugekommen/entfallen/umsortiert -> ganze Liste übernehmen, Auswahl per R1 neu
          if (ch && p === 'sections[].sectionElements[].items' && Array.isArray(ov) &&
              (ov.length !== nv.length || nv.some((x, j) => r5Key(x) == null || r5Key(x) !== r5Key(ov[j])))) {
            extras.push({ o, k, v: nv, ch, p, pre: true });
            continue;
          }
          if (!Array.isArray(ov) || ov.length !== nv.length) { reason = 'anzahl:' + p; return null; }
          const i = {};
          for (let j = 0; j < nv.length; j++) {
            const kn = r5Key(nv[j]), ko = r5Key(ov[j]);
            if (kn == null || kn !== ko) { reason = 'ids:' + p; return null; }
            const sub = diff(fld, ov[j], nv[j], p + '[]', p === 'sections[].sectionElements' ? ov[j] : ch);
            if (reason) return null;
            if (sub && Object.keys(sub).length) i[ko] = { u: { f: sub } };
          }
          if (Object.keys(i).length) f[k] = { i };
          continue;
        }
        if (fld.fields && nv && typeof nv === 'object') {
          const sub = diff(fld, ov, nv, p, ch); if (reason) return null;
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
    const f = diff(spec, oldCp, newCp, '', null);
    return reason ? { ok: false, reason } : { ok: true, f, fields, extras };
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
    panelNote = 'Safety switch: ' + name + ' took ' + Math.round(ms / 1000) + ' s' + (off.length ? ' – turned off: ' + off.join(', ') : ' (only safe switches active)');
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
      panelNote = 'Performance guard: R1 was slower than a full reload and was turned off.';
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
      if (w1Load && /whatfix|_wfx|wfx_|\bwfx\b/i.test(st + ' ' + (ev.message || ''))) { stats.w1Errors++; if (stats.w1Errors <= 10) logEvent({ decision: 'w1-error', error: st.slice(0, 400) }); return; }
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
  let gsdMethod = null;
  function wrapServer() {
    try {
      const g = W.getServerData;
      if (typeof g !== 'function' || g.__ocaFast) return !!(g && g.__ocaFast);
      let inflight = 0; const k1Pass = new WeakSet();
      const w = function (params, cb) {
        const m = (params && params.method) || '?';
        if (!READ_M.test(m)) ia.ver++;
        // D4: vorgeladener Reiter-Inhalt
        if (m === 'get_tab_content' && typeof cb === 'function' && !d4.self) {
          const hit = act('d4') ? d4Take(params) : null;
          if (hit) {
            const self = this; const D = W.jQuery && W.jQuery.Deferred ? W.jQuery.Deferred() : null;
            ST(() => { try { cb.call(self, hit); } catch (e) { /* wie Original */ } if (D) D.resolve(hit); }, 0);
            return D ? D.promise() : undefined;
          }
          d4Learn(params);
        }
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
        if (m === 'log_kibana' && act('k1') && !k1Pass.has(params)) {
          stats.k1Deferred++;
          const self = this, a0 = Array.prototype.slice.call(arguments);
          k1Pass.add(params);
          const D = W.jQuery && W.jQuery.Deferred ? W.jQuery.Deferred() : null;
          const tk = now();
          const go = () => {
            if ((netClickInflight() || netInflight >= 4) && now() - tk < 15000) { stats.k1Waited++; NATIVE.setTimeout.call(W, go, 250); return; }
            try { const r = w.apply(self, a0); if (D) { if (r && typeof r.then === 'function') r.then(D.resolve, D.reject); else D.resolve(r); } }
            catch (e) { if (D) D.reject(e); } finally { k1Pass.delete(params); }
          };
          RIC(go, { timeout: 8000 });
          return D ? D.promise() : undefined;
        }
        const t = now();
        const rec = { m, at: new Date().toISOString().slice(11, 23), rel: cur ? r1(t - cur.t0) : null, inflight: inflight };
        inflight++;
        const args = Array.prototype.slice.call(arguments);
        let done = false;
        const fin = () => { if (done) return; done = true; inflight = Math.max(0, inflight - 1); rec.ms = r1(now() - t); stats.srvCalls.push(rec); };
        if (typeof cb !== 'function') ST(fin, 0);
        if (typeof cb === 'function') args[1] = function () {
          fin();
          const ms = now() - t;
          const a = stats.server[m] || (stats.server[m] = { n: 0, total: 0, max: 0 });
          a.n++; a.total = r1(a.total + ms); if (ms > a.max) a.max = r1(ms);
          if (cur) { cur.server = cur.server || {}; cur.server[m] = r1(ms); }
          const t2 = now();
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
      if (typeof method !== 'string') {
        if (!act('z3') || typeof FN.width !== 'function') return orig.apply(this, arguments);
        const ow = FN.width;
        FN.width = function (v) {
          if (arguments.length === 1 && typeof v === 'string' && /^\d+(\.\d+)?%$/.test(v)) { for (let i = 0; i < this.length; i++) this[i].style.width = v; stats.z3Fast++; return this; }
          return ow.apply(this, arguments);
        };
        try { return orig.apply(this, arguments); } finally { FN.width = ow; }
      }
      if (!act('z2')) return orig.apply(this, arguments);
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

  const psm = { ran: new Set(), pend: new Map(), sched: false };
  function psmSchedule() { if (psm.sched) return; psm.sched = true; Promise.resolve().then(psmFlush); }
  function psmFlush() {
    psm.sched = false;
    const list = Array.from(psm.pend.values()); psm.pend.clear(); psm.ran.clear();
    for (const x of list) { const t = now(); try { x.fn.apply(x.th, x.args); } catch (e) { /* wie Original */ } recStep('process_showmore(gebündelt)', now() - t); }
  }
  const HOOKS = {
    reload(fn, th, args) {
      const self = args[0], fromServer = args[1];
      const A = getApi();
      if (!A || !self || !self[0]) return fn.apply(th, args);
      const wd = A.getWidgetData(self);
      r3.pendingMsg.clear(); r3.pendingItem.clear(); lz.q.clear();
      r3.snap = null;
      if ((act('r3') || act('l2')) && !fromServer && wd && wd.cp) { r3.snap = {}; wd.cp.sections.forEach((s) => { r3.snap[s.uid] = s.show !== false; }); }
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
        if (!act('l2')) r3ScheduleIdle();
        l1.snap = null;
        schedulePriceCheck(self);
      }
    },
    showChoiceMessagesAll(fn, th, args) {
      if (act('c10')) {
        const self = args[0], wd = args[1]; const A = getApi();
        const coll = args.length > 2 && args[2] !== undefined ? args[2] : (A && A.collapsible ? A.collapsible() : true);
        const list = []; const map = wd.cp.uidToChoice;
        const lazy = act('l2') && r3.snap && inReload > 0;
        for (const uid in map) {
          const c = map[uid]; if (!c) continue;
          if (lazy && c.section && r3.snap[c.section.uid] === false) { r3.pendingMsg.set(uid, { c, coll }); stats.l2Deferred++; continue; }
          list.push(c);
        }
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
        if (c && c.section && r3.snap[c.section.uid] === false) { if (!r3.pendingItem.has(c.uid)) stats.l2ItemsDeferred++; r3.pendingItem.set(c.uid, c); } else A.showItemMessages(it);
      }
    },
    showHideSection(fn, th, args) { if (args[1] || args[4]) { lzFlush((c) => c.section === args[0], 'expand'); r3FlushSection(args[0]); g5Flush((it) => it.sec === args[0]); } return fn.apply(th, args); },
    showHideChoice(fn, th, args) { if (args[1] !== false || args[4]) r3FlushChoice(args[0]); return fn.apply(th, args); },
    searchInMenu(fn, th, args) { lzFlush(null, 'search'); r3FlushAll(); g5Flush(); return fn.apply(th, args); },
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
    expandAll(fn, th, args) { lzFlush(null, 'expandAll'); r3FlushAll(); g5Flush(); return fn.apply(th, args); },
    // C8: process_showmore mehrfach im selben Ablauf -> erster sofort, Rest einmal am Ende (Ergebnis reihenfolgeunabhängig)
    process_showmore(fn, th, args) {
      if (!act('c8') || refRun) return fn.apply(th, args);
      const k = args[0] && args[0][0] ? args[0][0] : 'doc';
      if (!psm.ran.has(k)) { psm.ran.add(k); psmSchedule(); return fn.apply(th, args); }
      if (!psm.pend.has(k)) psm.pend.set(k, { fn, th, args });
      stats.f3Merged = (stats.f3Merged || 0) + 1;
      return undefined;
    },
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
    const exC = new Map();
    const exemplar = (s) => { if (exC.has(s)) return exC.get(s); const l = O.bySig.get(s) || []; let r = null; for (const e of l) if (hasEv(e)) { r = e; break; } exC.set(s, r); return r; };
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

  // R6: Einfügestelle für eine Auswahl ohne Kopfzeile (Reihenfolge wie im Modell)
  function r6Locate(c, cp) {
    const s = c.section; if (!s || !s.sectionElements) return null;
    const els = s.sectionElements, j = els.indexOf(c); if (j < 0) return null;
    const live = (x) => x && x !== c && x.header_tr && x.header_tr.isConnected;
    for (let k = j + 1; k < els.length; k++) if (live(els[k])) { const h = els[k].header_tr; return { rows: [], isNew: true, parent: h.parentNode, before: h, exemplar: blockOf(h).rows }; }
    for (let k = j - 1; k >= 0; k--) if (live(els[k])) { const b = blockOf(els[k].header_tr); return { rows: [], isNew: true, parent: els[k].header_tr.parentNode, before: b.next, exemplar: b.rows }; }
    const sh = s.header_tr && s.header_tr.isConnected ? s.header_tr : W.document.getElementById('section_header_' + s.uid);
    if (!sh || !sh.parentNode) return null;
    let n = sh.nextElementSibling;
    while (n && !(BOUND(n) && n.id !== 'section_msg_' + s.uid && n.id !== 'error_section_msg_' + s.uid)) n = n.nextElementSibling;
    let ex = null;
    for (const u in cp.uidToChoice) { const x = cp.uidToChoice[u]; if (live(x)) { ex = blockOf(x.header_tr).rows; break; } }
    return { rows: [], isNew: true, parent: sh.parentNode, before: n, exemplar: ex || [] };
  }
  // L2: Auswahlen in zugeklappten Abschnitten erst beim Aufklappen / in Ruhepausen neu bauen
  const lz = { q: new Map(), self: null, API: null, idle: false, busy: false };
  function lzFlush(filter, why, limit) {
    if (!lz.q.size || lz.busy || !lz.self || !lz.API) return 0;
    const self = lz.self, API = lz.API;
    let cp;
    try { cp = API.getWidgetData(self).cp; } catch (e) { lz.q.clear(); return 0; }
    const list = [];
    for (const [uid, c] of lz.q) {
      if (filter && !filter(c)) continue;
      lz.q.delete(uid);
      if (cp.uidToChoice[uid] !== c) continue;                 // Modell inzwischen ersetzt (Reload) -> nichts zu tun
      list.push(c);
      if (limit && list.length >= limit) break;
    }
    if (!list.length) return 0;
    const t = now();
    let res = 'error', rr = null;
    lz.busy = true; inFast++;
    try {
      rr = r1Rebuild(self, list, API);
      res = rr.ok ? fastFinish(self, { real: [] }, API, true) : 'r1:' + rr.reason;
      if (res === 'fast' && rr.viewMore.length && API.has('restoreViewMore')) API.restoreViewMore(rr.viewMore);
    } catch (e) { res = 'error'; logEvent({ decision: 'error', where: 'l2-flush', error: String(e && e.stack || e).slice(0, 600) }); }
    finally { inFast--; lz.busy = false; }
    const ms = r1(now() - t);
    if (res !== 'fast') {
      stats.lzFail = (stats.lzFail || 0) + 1; lz.q.clear();
      logEvent({ decision: 'l2-flush', ok: false, why, reason: res, choices: list.length });
      try { API.reload(self); } catch (e) { /* wie Original */ }
      return list.length;
    }
    stats.lzFlushed = (stats.lzFlushed || 0) + list.length;
    if (ms >= 150 || why !== 'idle') logEvent({ decision: 'l2-flush', ok: true, why, choices: list.length, ms, left: lz.q.size });
    return list.length;
  }
  function lzIdle() { if (lz.idle || !lz.q.size) return; lz.idle = true; ST(lzTick, 2000); }
  function lzTick() {
    lz.idle = false;
    if (!lz.q.size || mode === 'off') return;
    let busy = cur || frame || inputActive(2000) || lz.busy;
    try { busy = busy || wrInflight > 0 || ia.cnt > 0 || ia.q.length > 0 || !!(lz.API && lz.API.getWidgetData(lz.self).cp.searchTxt); } catch (e) { /* ignore */ }
    if (busy) { lzIdle(); return; }
    RIC(() => {
      if (!inputActive(2000) && !cur && !frame) {
        const first = lz.q.values().next().value;
        const sec = first && first.section;
        lzFlush((c) => c.section === sec, 'idle', 4);
      }
      if (lz.q.size) lzIdle();
    }, { timeout: 3000 });
  }
  // Event-Übernahme in Leerlaufzeit (zugeklappte Abschnitte)
  const g5 = { q: new Map(), idle: false };
  function g5Flush(filter) {
    if (!g5.q.size) return 0;
    let n = 0;
    for (const [uid, it] of g5.q) { if (filter && !filter(it, uid)) continue; g5.q.delete(uid); try { applyEventOps(it.ops); n++; } catch (e) { /* ignore */ } }
    if (n) stats.g5Flushed = (stats.g5Flushed || 0) + n;
    return n;
  }
  function g5Idle() {
    if (g5.idle) return;
    g5.idle = true;
    RIC(function step(dl) {
      for (const [uid, it] of g5.q) { if (dl.timeRemaining() < 4 && !dl.didTimeout) break; g5.q.delete(uid); try { applyEventOps(it.ops); stats.g5Flushed = (stats.g5Flushed || 0) + 1; } catch (e) { /* ignore */ } }
      if (g5.q.size) RIC(step, { timeout: 2000 }); else g5.idle = false;
    }, { timeout: 2000 });
  }
  W.addEventListener('pointerdown', (e) => { try { if (g5.q.size && e.target && e.target.closest && e.target.closest('#extended_overview_menu')) g5Flush(); } catch (x) { /* ignore */ } }, true);
  function r1Rebuild(self, choices, API) {
    if (g5.q.size) { const us = new Set(choices.map((c) => c && c.uid)); g5Flush((it, uid) => us.has(uid)); }
    if (lz.q.size) choices.forEach((c) => { if (c && c.uid) lz.q.delete(c.uid); });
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
    let lives = [];
    choices = choices.slice();
    for (const c of choices) {
      if (c.header_tr && c.header_tr.isConnected) { lives.push(blockOf(c.header_tr)); continue; }
      const loc = act('r6') ? r6Locate(c, cp) : null;
      if (!loc) {
        stats.r6Fail++;
        logEvent({ decision: 'r6', ok: false, choice: c.uid, items: (c.items || []).length, visible: c.visible, sectionOpen: c.section ? c.section.show : null, sectionHeader: !!(c.section && c.section.header_tr && c.section.header_tr.isConnected) });
        return { reason: 'no-live-header' };
      }
      lives.push(loc);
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
    const fresh = [], keep = [];
    let chars = 0;
    const gone = [];
    for (let i = 0; i < choices.length; i++) {
      const h = typeof htmls[i] === 'string' ? htmls[i] : '';
      chars += h.length;
      if (!h.trim()) { if (lives[i].isNew) stats.r6Skipped++; else gone.push({ c: choices[i], L: lives[i] }); continue; }
      const tb = doc.createElement('tbody');
      const tbl = doc.createElement('table'); tbl.appendChild(tb); doc.body.appendChild(tbl);
      tb.innerHTML = h;
      const rows = Array.from(tb.children);
      if (!rows.length) { if (lives[i].isNew) stats.r6Skipped++; else gone.push({ c: choices[i], L: lives[i] }); continue; }
      if (rows[0].id !== (lives[i].isNew ? 'choice_header_' + choices[i].uid : choices[i].header_tr.id)) return { reason: 'header-mismatch' };
      if (rows.slice(1).some(BOUND)) return { reason: 'unexpected-boundary' };
      fresh.push(rows); keep.push(i);
    }
    if (keep.length !== choices.length) { choices = keep.map((i) => choices[i]); lives = keep.map((i) => lives[i]); }
    step('parse', t);
    t = now();
    const plans = fresh.map((rows, i) => planEvents(lives[i].isNew ? (lives[i].exemplar || []) : lives[i].rows, rows));
    step('planEvents', t);
    const viewMore = [];
    lives.forEach((L) => L.rows.forEach((r) => r.querySelectorAll('.view-btn.view-btn-expanded').forEach((b) => { const f = b.getAttribute('for'); if (f) viewMore.push(f); })));
    t = now();
    if (act('l1')) { try { const rows = []; lives.forEach((L) => L.rows.forEach((r) => { if (r.classList.contains('item_tr')) rows.push(r); else r.querySelectorAll('.item_tr').forEach((x) => rows.push(x)); })); l1.snap = l1Take(rows, false); } catch (e) { l1.snap = null; } }
    const newRowsAll = new Array(choices.length);
    // R6: neue Auswahlen zuerst einfügen (Anker sind noch die alten Zeilen), danach ersetzen
    const order = choices.map((c, i) => i).sort((a, b) => (lives[b].isNew ? 1 : 0) - (lives[a].isNew ? 1 : 0));
    for (const i of order) {
      const L = lives[i];
      const parent = L.isNew ? L.parent : L.rows[0].parentNode;
      const before = L.isNew ? (L.before && L.before.parentNode === parent ? L.before : null) : L.rows[0];
      const nodes = fresh[i].map((r) => W.document.adoptNode(r));
      const frag = W.document.createDocumentFragment();
      nodes.forEach((n) => frag.appendChild(n));
      parent.insertBefore(frag, before);
      if (L.isNew) stats.r6Inserted++; else L.rows.forEach((r) => r.remove());
      newRowsAll[i] = nodes;
      (choices[i].items || []).forEach((it) => { it.tr_detail = null; });
    }
    // Auswahl rendert nichts mehr (z. B. nur noch none_item): wie beim OCA-Neuaufbau – Zeilen weg, Verweise leer
    for (const { c, L } of gone) {
      L.rows.forEach((r) => r.remove());
      c.header_tr = null; c.titles_tr = null; c.status_img = null;
      (c.items || []).forEach((it) => { it.tr = null; it.tr_detail = null; });
      stats.r1Removed = (stats.r1Removed || 0) + 1;
    }
    if (l1.snap) l1.snap.rows = [].concat(...newRowsAll.map((ns) => [].concat(...ns.map((n) => (n.classList.contains('item_tr') && !n.classList.contains('adhoc_item_tr') ? [n] : Array.from(n.querySelectorAll('.item_tr:not(.adhoc_item_tr)')))))));
    step('replace', t);
    t = now();
    let copied = 0;
    plans.forEach((p, i) => {
      const c = choices[i];
      if (c && c.section && c.section.show === false && !lives[i].isNew) { g5.q.set(c.uid, { ops: p.ops, sec: c.section }); stats.g5Deferred = (stats.g5Deferred || 0) + 1; }
      else copied += applyEventOps(p.ops);
    });
    if (g5.q.size) g5Idle();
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

  // R5: nach übernommenen Positionslisten das Modell wie OCA aufbereiten, Auf/Zu-Zustände behalten
  function r5Pre(self, API) {
    try {
      const wd = API.getWidgetData(self), cp = wd.cp, options = API.getOptions(self);
      const shows = {};
      cp.sections.forEach((s) => { shows['s:' + s.uid] = s.show; (s.sectionElements || []).forEach((c) => { shows['c:' + s.uid + ':' + c.id] = c.show; }); });
      const addon0 = options.addon_mode, extra0 = cp.extraColCount;
      const t = now();
      API.preprocessChoicePoint(cp, options);
      recStep('r5:preprocess', now() - t);
      cp.sections.forEach((s) => { if (('s:' + s.uid) in shows) s.show = shows['s:' + s.uid]; (s.sectionElements || []).forEach((c) => { const k = 'c:' + s.uid + ':' + c.id; if (k in shows) c.show = shows[k]; }); });
      if (options.addon_mode !== addon0) return 'addon_mode';
      if (cp.extraColCount !== extra0) return 'extraCols';
      return null;
    } catch (e) { return 'fehler ' + String(e && e.message || e).slice(0, 60); }
  }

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
    let r5Extra = null;
    if (delta.n && !delta.f && act('r5')) {
      const t5 = now(); let r;
      try { r = r5Convert(spec0, API.getChoicePoint(self), delta.n, API); } catch (e) { r = { ok: false, reason: 'fehler:' + String(e && e.message || e).slice(0, 80) }; }
      const ms5 = r1(now() - t5); stats.r5Ms.push(ms5); if (stats.r5Ms.length > 200) stats.r5Ms.shift();
      recStep('r5:convert', ms5);
      if (r.ok && r.extras.length && !act('r1')) r = { ok: false, reason: 'extra-felder ohne R1' };
      if (r.ok && r.extras.some((x) => x.pre) && !API.has('preprocessChoicePoint')) r = { ok: false, reason: 'positionen ohne preprocess' };
      if (r.ok) {
        const origDelta = delta;
        stats.r5++; stats.r5Fields += r.fields; delta = { f: r.f };
        let preErr = null, items = 0;
        if (r.extras.length) {
          r.extras.forEach((x) => {
            if (x.pre && API.has('preProcessMessages')) (x.v || []).forEach((it) => { if (it && Array.isArray(it.messages)) API.preProcessMessages(it.messages); });
            if (x.pre) items++;
            x.o[x.k] = x.v;
          });
          if (items) preErr = r5Pre(self, API);
          r5Extra = { choices: uniq(r.extras.map((x) => x.ch)), pre: new Set(r.extras.filter((x) => x.pre).map((x) => x.ch)) }; stats.r5Extra += r.extras.length;
        }
        if (preErr) {
          stats.r5--; stats.r5Fallback++; inc(stats.r5Reasons, 'positionen:' + preErr);
          delta = origDelta; r5Extra = null;                      // Komplett-Ersatz wie Original (Modell wird ohnehin ersetzt)
          logEvent({ decision: 'r5', ok: false, reason: 'positionen: ' + preErr, ms: ms5 });
        } else {
          if (items) stats.r5Items = (stats.r5Items || 0) + items;
          logEvent({ decision: 'r5', ok: true, fields: r.fields, itemLists: items, extra: r.extras.length ? uniq(r.extras.map((x) => x.p)).slice(0, 8) : null, ms: ms5 });
        }
      }
      else { stats.r5Fallback++; inc(stats.r5Reasons, r.reason.split(':')[0]); logEvent({ decision: 'r5', ok: false, reason: r.reason.slice(0, 200), ms: ms5 }); }
    }

    if (API.needsRefresh(spec0, delta) || !delta.f) {
      stats.structural++; setKind('structural');
      runOriginal(delta, self, API, { decision: 'structural' });
      if (reloadCompare) compareAgainstReference(self, API, my, { decision: 'compare-reload', cause: 'structural' }, 'compare-reload');
      return;
    }
    const cp = API.getChoicePoint(self);
    const pruneNow = mode === 'on' || mode === 'compare';
    const an = analyze(spec0, cp, delta.f, pruneNow);
    an.real.forEach((l) => inc(stats.fieldReal, l));
    an.noop.forEach((l) => inc(stats.fieldNoop, l));
    an.unknown.forEach((u) => inc(stats.unknownFields, u));
    if (r5Extra && r5Extra.choices.length) {
      an.choices = uniq(an.choices.concat(r5Extra.choices)); an.safe = false; an.r1Capable = true;
      if (an.unsafe.indexOf('r5:extra') < 0) an.unsafe.push('r5:extra');
    }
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
            let now1 = an.choices, lzN = 0;
            if (mode === 'on' && act('l2')) {
              now1 = [];
              for (const c of an.choices) {
                if (c && c.uid && c.section && c.section.show === false && c.header_tr && c.header_tr.isConnected && !(r5Extra && r5Extra.pre && r5Extra.pre.has(c))) { lz.q.set(c.uid, c); lzN++; }
                else now1.push(c);
              }
              if (lzN) { lz.self = self; lz.API = API; stats.lzDeferred = (stats.lzDeferred || 0) + lzN; lzIdle(); }
            }
            rr = r1Rebuild(self, now1, API);
            rr.lazy = lzN;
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
        const ev = { decision: mode === 'on' ? 'r1' : 'compare-r1', real: realSummary, noop: noopCount, choices: an.choices.length, deferredCollapsed: rr.lazy || 0, syncMs: r1(ms), htmlChars: rr.htmlChars, r1Steps: rr.steps, events: rr.events };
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

    u1Skip, u1Glsc, opt: iaOpt, popFast, g1Hsnd,
    onUpdate(updateData) {
      if (act('u1')) wrapScrollDqe();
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
    events, flushNow, watchdog, perfGuard, mcache, c10Render, wrapCounters, dcache, modelOnlyHandlers, r5Convert, r5Pre, d3Run, deltaHas, report, verCheck,
    get patchNotes() { return patchNotes; }, get utilsNotes() { return utilsNotes; }, get patchStatus() { return patchStatus; }, get utilsStatus() { return utilsStatus; },
    get templateNames() { return templateNames; }, get eowStatus() { return eowStatus; }, get bomStatus() { return bomStatus; }, u1, g1, g1Hsnd, get lastMenuData() { return lastMenuData; }, get lastPatch() { return lastPatch; } };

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
      (mode === 'off' ? '- Hinweis: OCA Fast war beim Export ausgeschaltet; Messwerte stammen aus der Zeit davor.\n' : '') +
      '- Messbasis: ' + stats.updates + ' Updates, ' + stats.slowCalls + ' langsame Aktionen, ' + stats.longTasks + ' Long Tasks', '',
      '| # | Befund | Fundstelle im aktuellen Code | Messwert | Vorschlag |', '|---:|---|---|---|---|'];
    F.forEach((f, i) => L.push('| ' + (i + 1) + ' | ' + f[0] + ' | ' + (f[1] === '–' ? '–' : (!mwSrc && !muSrc ? 'nicht geprüft (Menü-Code auf dieser Seite nicht geladen)' : (has(f[1]) || 'nicht gefunden'))) + ' | ' + f[2] + ' | ' + f[3] + ' |'));
    {
      const TP = Object.entries(stats.timerProf).sort((a, b) => b[1].total - a[1].total).slice(0, 12);
      if (TP.length) {
        L.push('', '## Timer-Callbacks ab 50 ms (Herkunft)', '', '| Herkunft | Anzahl | Σ ms | max ms |', '|---|---:|---:|---:|');
        TP.forEach(([k, a]) => L.push('| ' + k.replace(/\|/g, '/') + ' | ' + a.n + ' | ' + Math.round(a.total) + ' | ' + Math.round(a.max) + ' |'));
      }
    }
    if (NV.length) {
      L.push('', '## Server-Anfragen (Browser-Sicht)', '', 'Protokoll: ' + (Object.entries(stats.netProto).map(([k, v]) => k + ' ' + v).join(', ') || 'unbekannt') +
        ' · synchrone Anfragen: ' + stats.netSync + ' (Σ ' + Math.round(stats.netSyncMs) + ' ms, Browser in dieser Zeit eingefroren)' + NETCOMP(), '',
        '| Methode | Anzahl | davon nach Klick | davon synchron | Σ s | Ø ms | max ms | Ø KB | komprimiert |', '|---|---:|---:|---:|---:|---:|---:|---:|---|');
      NV.forEach(([k, a]) => L.push('| ' + k.replace(/\|/g, '/') + ' | ' + a.n + ' | ' + a.click + ' | ' + a.sync + ' | ' + Math.round(a.total / 100) / 10 + ' | ' + Math.round(a.total / a.n) + ' | ' + Math.round(a.max) + ' | ' + Math.round(a.bytes / a.n / 1024) + ' | ' + compOf(a) + ' |'));
    }
    {
      const wt = Object.entries(stats.timerProf).filter(([k]) => B1_RX.test(k));
      const wn = Object.entries(stats.net).filter(([k]) => /^(tip|launcher|beacon|collect|get_seen_counters|v2)\//.test(k));
      if (wt.length || wn.length || stats.w1Blocked) {
        const tN = wt.reduce((x, [, a]) => x + a.n, 0), tMs = wt.reduce((x, [, a]) => x + a.total, 0), tMax = wt.reduce((x, [, a]) => Math.max(x, a.max), 0);
        const nN = wn.reduce((x, [, a]) => x + a.n, 0), nB = wn.reduce((x, [, a]) => x + a.bytes, 0);
        L.push('', '## Whatfix (Hilfe-Overlay, embed-0.js)', '',
          '- Timer-Callbacks ab 50 ms: ' + tN + ', zusammen ' + Math.round(tMs / 1000) + ' s Hauptthread-Blockierung, längster ' + Math.round(tMax) + ' ms',
          '- Netzwerk-Anfragen (Tips, Launcher, Zähler, Analytics): ' + nN + ', ' + Math.round(nB / 1024) + ' KB',
          '- OCA Fast W1 (Whatfix blockiert): ' + (w1Load || stats.w1Blocked ? 'an, ' + stats.w1Blocked + ' Ladeversuche/Anfragen verworfen, ' + stats.w1Errors + ' Fehler' : 'aus'),
          stats.w1Blocked ? '- Whatfix wird in diesem Browser durch W1 nicht geladen.' : '- Vorschlag: Whatfix-Polling drosseln bzw. nur bei Bedarf laden; Tip-Dateien (bis ~1 MB) zwischenspeichern.');
      }
    }
    {
      const ix = (stats.inputs || []).filter((x) => x.ev === 'click' || x.ev === 'keydown');
      const waits = ix.filter((x) => x.waitMs >= 200);
      if (ix.length) {
        const byT = {};
        waits.forEach((x) => { const a = byT[x.target] || (byT[x.target] = { n: 0, max: 0 }); a.n++; a.max = Math.max(a.max, x.waitMs); });
        L.push('', '## Eingaben (Klick/Taste, je Interaktion einmal gezählt)', '',
          '- Interaktionen ab 200 ms bis zum nächsten Bild: ' + ix.length,
          '- davon ≥ 200 ms Wartezeit vor der Verarbeitung (Browser war beschäftigt): ' + waits.length + (waits.length ? ', längste ' + Math.round(Math.max(...waits.map((x) => x.waitMs))) + ' ms' : ''));
        Object.entries(byT).sort((a, b) => b[1].n - a[1].n).slice(0, 6).forEach(([t, a]) => L.push('  - ' + t + ': ' + a.n + '×, max ' + Math.round(a.max) + ' ms'));
      }
    }
    {
      const R = Object.entries(stats.rhash || {}).sort((a, b) => b[1].chars - a[1].chars);
      if (R.length) {
        L.push('', '## Leseanfragen: gleiche Anfrage -> gleiche Antwort? (Diagnose für Lese-Caches)', '',
          '| Methode | Antworten | Ø Zeichen | wiederholt | davon gleich | ohne Änderung dazwischen: gleich / verschieden |', '|---|---:|---:|---:|---:|---|');
        R.forEach(([k, a]) => L.push('| ' + k + ' | ' + a.n + ' | ' + Math.round(a.chars / a.n) + ' | ' + a.repeat + ' | ' + a.same + ' | ' + a.sameNoWrite + ' / ' + a.diffNoWrite + ' |'));
      }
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
  // X3: Lade-Overlay (blockUI) ohne Ein-/Ausblend-Animation und ohne Fokus-Suche
  let x3Orig = null;
  function applyX3() {
    const $ = W.jQuery;
    const d = $ && $.blockUI && $.blockUI.defaults;
    if (!d) return false;
    if (!x3Orig) x3Orig = { fadeIn: d.fadeIn, fadeOut: d.fadeOut, focusInput: d.focusInput };
    if (act('x3')) { d.fadeIn = 0; d.fadeOut = 0; d.focusInput = false; } else Object.assign(d, x3Orig);
    return true;
  }
  function applyAll() { applyFx(); applyContain(); try { applyX3(); } catch (e) { /* ignore */ } }

  // ---------------------------------------------------------------------------
  // 12. Eigenes Logo statt HPE-Logo (nur Optik, unabhängig vom Modus)
  // ---------------------------------------------------------------------------
  const LOGO_DEFAULT = 'data:image/gif;base64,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';
  const LOGO_URL = LOGO_DEFAULT;
  const KL = 'ocafast5.logo';
  const LOGO_RATIO = 108 / 96;    // WICKED-GIF 108x96
  // 0.6.4: eigene Bilder/Elementwahl entfernt -> alte Einstellungen einmalig leeren
  if (!GM_getValue('ocafast5.mig064', false)) {
    try { GM_setValue('ocafast5.logoData', null); const c = GM_getValue('ocafast5.logo', {}); if (c && c.sel) { c.sel = null; GM_setValue('ocafast5.logo', c); } } catch (e) { /* ignore */ }
    GM_setValue('ocafast5.mig064', true);
  }
  const logoCfg = Object.assign({ on: true, sel: null, scale: 2.2 }, GM_getValue(KL, {}));
  if (logoCfg.base && !(logoCfg.base.w >= logoCfg.base.h * 2)) { delete logoCfg.base; GM_setValue(KL, logoCfg); }   // 0.6.6: Fehlmessung (z. B. 31x28) verwerfen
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
    if (!logoCfg.on || mode !== 'on') return;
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
      else if (!logoCfg.base && h >= 10 && h <= 40 && w >= 20 && w <= 300 && w >= h * 2 && !el.hasAttribute('data-ocafast-logo')) { logoCfg.base = { w, h }; GM_setValue(KL, logoCfg); }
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


  // Suche nach dem Logo: nach 5 erfolglosen Versuchen erst wieder bei Seitenwechsel oder sichtbarem Tab
  const locKey = () => W.location.pathname + W.location.search + W.location.hash;
  function logoTick(force) {
    if (!logoCfg.on || mode !== 'on' || logo.picking) return;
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
    if (!u.ok) { if (manual) refreshPanel('No update address configured.'); return; }
    if (upd.checking) return;
    upd.checking = true; if (manual) refreshPanel('Checking for updates …');
    const done = (latest, err) => {
      upd.checking = false; upd.lastCheck = Date.now(); upd.error = err || null; if (latest) upd.latest = latest; updSave();
      logEvent({ decision: 'update-check', manual: !!manual, latest: latest || null, error: err || null });
      if (manual) { panelNote = null; renderPanel(); }
      else if (updAvailable()) refreshPanel();
      else refreshPanel();
    };
    try {
      GM_xmlhttpRequest({
        method: 'GET', url: u.meta + (u.meta.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), timeout: 15000,
        headers: { 'Cache-Control': 'no-cache' },
        onload: (r) => {
          if (r.status < 200 || r.status >= 300) return done(null, 'HTTP ' + r.status);
          const m = String(r.responseText || '').match(/^\/\/\s*@version\s+(\S+)/m);
          done(m ? m[1] : null, m ? null : 'no version found');
        },
        onerror: () => done(null, 'server not reachable'),
        ontimeout: () => done(null, 'timeout'),
      });
    } catch (e) { done(null, String(e && e.message || e).slice(0, 80)); }
  }
  function installUpdate() {
    const u = updUrls();
    if (!u.ok) { refreshPanel('No update address configured.'); return; }
    const url = u.dl + (u.dl.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(upd.latest || Date.now());
    try { GM_openInTab(url, { active: true }); } catch (e) { W.open(url, '_blank'); }
  }
  function startUpdates() {
    const tick = () => { if (Date.now() - (upd.lastCheck || 0) >= UPD_EVERY) checkUpdate(false); };
    ST(tick, 15000);                                       // nach dem Laden, damit der Start nicht leidet
    SI(tick, 30 * 60 * 1000);                              // alle 30 min prüfen, ob 12 h vorbei sind
  }
  const fmtTime = (t) => (t ? new Date(t).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never');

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
    ['Core speed-ups', [['fast', 'Targeted updates instead of full menu reload'], ['g_part', 'Rebuild only affected choices (R1/R5/R6/L2)'],
      ['fx', 'Skip jQuery animations'], ['vis', 'Visibility checks without style recalculation'], ['c5', 'Group visibility without style recalculation'],
      ['c6', 'Expand/collapse arrows without animation'], ['c8', 'Bundle resize / show-more calls'], ['c10', 'Render messages in batches'], ['c12', 'Remember message layout'],
      ['s1', 'Skip ad-hoc search when unchanged'], ['d2', 'Rebuild ad-hoc section only when changed'], ['l1', 'Reuse price / TAA / lead-time columns'],
      ['g_cnt', 'Counters without animation / style reads (Z1/Z2/Z3/C13)']]],
    ['Input & page responsiveness', [['j1', 'Faster jQuery show/hide (learned)'], ['j2', 'Faster dropdown handling'], ['b3', 'Expand/collapse sections without page lock'],
      ['u1', 'Overview widget: skip unchanged tab/status updates'], ['g_cache', 'Cache HTML templates and language files (per OCA release)']]],
    ['Experimental', [['ia1', 'No loading overlay – keep clicking, changes are queued'], ['b4', 'Bundle price refresh after a series of clicks'],
      ['c14', 'No class animations, fast quantity popup'], ['w1', 'Block Whatfix help overlay completely (reload page)'], ['x3', 'Loading overlay without fade animation'], ['g1', 'BOM grid: one refresh per click'],
      ['t1', 'Cache lead time / catalog data for 10 min'], ['o1', 'Highlight the clicked row until the server answers'], ['contain', 'CSS containment for item tables']]],
    ['Diagnostics', [['g_diag', 'Profilers P1/P2: layout + timer origin (costs performance)']]],
  ];
  const STATUS_EN = (s) => {
    if (!s) return '';
    if (s === 'aktiv') return 'active';
    if (/^wartet/.test(s)) return 'waiting for the configuration menu';
    if (/^aus/.test(s)) return 'off';
    if (/^zu spät/.test(s)) return 'loaded too late – press F5';
    if (/^nicht aktiv/.test(s)) return 'not active (OCA runs unchanged)';
    return s;
  };
  let ui = null;
  function mount() {
    if (ui || !W.document.body) return;
    const pos = Object.assign({ x: 16, y: null, collapsed: true }, GM_getValue(K.ui, {}));
    const host = W.document.createElement('div');
    host.setAttribute('data-oca-fast-panel', '');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483646;left:' + pos.x + 'px;' + (pos.y == null ? 'bottom:16px;' : 'top:' + pos.y + 'px;');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
<style>
  :host{--bg:#fff;--fg:#1d2433;--mut:#5b6476;--bd:#d6dbe4;--ac:#01a982;--warn:#c62828;--soft:#eef8f5}
  @media (prefers-color-scheme:dark){:host{--bg:#1e222a;--fg:#e8ebf1;--mut:#9aa3b2;--bd:#394150;--soft:#20332e}}
  *{box-sizing:border-box;font:12px/1.4 system-ui,Segoe UI,Arial,sans-serif;color:var(--fg)}
  .p{width:360px;max-width:calc(100vw - 24px);background:var(--bg);border:1px solid var(--bd);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  .h{display:flex;align-items:center;gap:6px;padding:6px 8px;cursor:move;user-select:none}
  .h b{flex:1}
  .badge{display:none;background:var(--warn);color:#fff;border-radius:9px;padding:0 6px;font-size:10px}
  .badge.on{display:inline-block}
  .b{padding:0 8px 8px;max-height:70vh;overflow:auto;border-top:1px solid var(--bd)}
  select,button{border:1px solid var(--bd);background:var(--bg);border-radius:6px;padding:3px 8px;cursor:pointer}
  button.pri{background:var(--ac);border-color:var(--ac);color:#fff}
  button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--ac)}
  .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
  .upd{margin:8px 0 6px;padding:6px 8px;border:1px solid var(--bd);border-radius:8px;background:var(--soft)}
  .upd.new{border-color:var(--warn)}
  .upd .t{font-weight:600}
  details{border:1px solid var(--bd);border-radius:6px;margin:6px 0;padding:2px 6px}
  summary{cursor:pointer;color:var(--mut);padding:3px 0}
  fieldset{border:0;margin:0 0 4px;padding:0} legend{color:var(--mut);font-size:11px;padding:4px 0 0}
  label.c{display:flex;gap:6px;align-items:center;margin:2px 0} label.c.na{opacity:.55}
  .na-t{color:var(--warn);font-size:10px;margin-left:auto}
  .g{display:grid;grid-template-columns:auto 1fr;gap:2px 8px} .g span:nth-child(odd){color:var(--mut)}
  .st{font-size:11px;color:var(--mut)} .warn{color:var(--warn)} .ok{color:var(--ac)}
  .dot{width:9px;height:9px;border-radius:50%;background:#999} .dot.on{background:var(--ac)} .dot.sh{background:#5b8def} .dot.cmp{background:#f0ad4e}
</style>
<div class="p" role="region" aria-label="OCA Fast">
  <div class="h" id="hd"><span class="dot" id="dot" title="Status"></span><b>OCA Fast ${VERSION}</b><span class="badge" id="ubadge">Update</span>
    <button type="button" id="col" aria-label="Show or hide panel">–</button></div>
  <div class="b" id="bd">
    <div class="upd" id="ubox" aria-live="polite">
      <div class="t" id="utitle"></div>
      <div class="st" id="ustat"></div>
      <div class="row" style="margin-bottom:0"><button type="button" id="uinst" class="pri" hidden>Install update</button><button type="button" id="ucheck">Check for updates</button></div>
    </div>
    <div class="st" id="ps" aria-live="polite"></div>
    <div class="row"><label for="mode">Mode</label><select id="mode">${Object.keys(MODES).map((k) => `<option value="${k}">${MODES[k]}</option>`).join('')}</select>
      <button type="button" id="rec" title="Reset all switches to the recommended defaults">Recommended settings</button></div>
    <div class="row"><label class="c"><input type="checkbox" id="o_logo"> WICKED logo</label>
      <label for="lsc" class="st">Size</label><input type="range" id="lsc" min="1" max="4" step="0.1" style="flex:1;min-width:80px"><span id="lscv" class="st" style="min-width:30px"></span></div>
    <div class="st" id="lstat"></div>
    <details id="adv"><summary>Advanced settings</summary>
      ${SWITCHES.map(([g, list]) => `<fieldset><legend>${g}</legend>${list.map(([k, l]) => `<label class="c" id="l_${k}"><input type="checkbox" id="o_${k}"> ${l}<span class="na-t" id="n_${k}"></span></label>`).join('')}</fieldset>`).join('')}
      <div class="row"><button type="button" id="p03" title="All switches except Experimental; profilers off">Minimal profile</button><button type="button" id="prev">Restore previous settings</button></div>
    </details>
    <details id="diag"><summary>Diagnostics &amp; feedback</summary>
      <div class="st" style="margin:4px 0">Running into a problem? Download the log and the report and send them to the maintainer.</div>
      <div class="row"><button type="button" id="exp">Download log (JSON)</button><button type="button" id="rep">Report for OCA team</button><button type="button" id="tpl">Template diagnostics</button><button type="button" id="rst">Clear log</button></div>
      <div class="g" id="stats"></div>
    </details>
  </div>
</div>`;
    W.document.body.appendChild(host);
    const $ = (id) => root.getElementById(id);
    ui = { $, host };
    const setCol = (c) => { $('bd').style.display = c ? 'none' : ''; $('col').textContent = c ? '+' : '–'; ui.collapsed = c; if (!c) renderPanel(); };
    setCol(pos.collapsed);
    $('col').addEventListener('click', () => { pos.collapsed = !pos.collapsed; setCol(pos.collapsed); GM_setValue(K.ui, pos); });
    $('ubadge').addEventListener('click', () => { if (pos.collapsed) { pos.collapsed = false; setCol(false); GM_setValue(K.ui, pos); } });
    $('diag').addEventListener('toggle', () => { if ($('diag').open) renderPanel(); });
    $('mode').value = mode;
    $('mode').addEventListener('change', (e) => {
      const m = e.target.value;
      GM_setValue(K.mode, m);
      mode = m; invalidateKey();
      applyAll();
      logEvent({ decision: 'mode', to: m });
      try { if (m === 'on') { logo.miss = 0; logoTick(true); } else removeLogo(); } catch (x) { /* nur Optik */ }
      if (modeAtLoad === 'off' && m !== 'off') refreshPanel('Reload the page (F5) to activate OCA Fast.');
      else if (m === 'off') refreshPanel('OCA Fast is off. Reload the page (F5) to remove it completely.');
      else refreshPanel();
    });
    const syncBoxes = () => SWITCHES.forEach(([, list]) => list.forEach(([k]) => { $('o_' + k).checked = keysOf(k).every((x) => !!opts[x]); }));
    syncBoxes();
    SWITCHES.forEach(([, list]) => list.forEach(([k]) => {
      $('o_' + k).addEventListener('change', (e) => {
        keysOf(k).forEach((x) => { opts[x] = e.target.checked; }); invalidateKey();
        let note = null;
        if (k === 'w1') note = 'Reload the page (F5) for this change to take effect.';
        if (k === 'g_diag' && e.target.checked) profInstall();
        GM_setValue(K.opts, opts); applyAll(); logEvent({ decision: 'switch', key: OPT_LABEL[k] || k, on: e.target.checked }); refreshPanel(note);
      });
    }));
    const setRecommended = () => { Object.assign(opts, PROFILE_03, NEW_043); RETIRED.forEach((k) => { opts[k] = false; }); ALWAYS.forEach((k) => { opts[k] = true; }); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); syncBoxes(); };
    $('rec').addEventListener('click', () => { setRecommended(); logEvent({ decision: 'profile', name: 'recommended' }); refreshPanel('Recommended settings restored.'); });
    $('p03').addEventListener('click', () => {
      Object.assign(opts, minProfile()); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); syncBoxes();
      logEvent({ decision: 'profile', name: 'minimal' }); refreshPanel('Minimal profile set (all except Experimental). Reload the page (F5).');
    });
    $('exp').addEventListener('click', () => { flushNow(); download('oca-fast-log-' + stamp() + '.json', exportData()); });
    $('rep').addEventListener('click', () => {
      try {
        const blob = new Blob([report()], { type: 'text/markdown' });
        const a = W.document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'oca-befundbericht-' + stamp() + '.md';
        W.document.body.appendChild(a); a.click(); ST(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      } catch (e) { refreshPanel('Could not create the report: ' + String(e).slice(0, 120)); }
    });
    $('prev').addEventListener('click', () => {
      const p = GM_getValue(K.optsPrev, null);
      if (!p) { refreshPanel('No previous settings saved.'); return; }
      Object.assign(opts, p); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); syncBoxes();
      logEvent({ decision: 'opts-restored' }); refreshPanel('Previous settings restored.');
    });
    $('tpl').addEventListener('click', () => { try { download('oca-fast-templates-' + stamp() + '.json', templateDiag()); } catch (e) { refreshPanel('Template diagnostics failed: ' + String(e).slice(0, 120)); } });
    $('rst').addEventListener('click', () => {
      if (!W.confirm('Clear the log and statistics? (Learned data and settings are kept.)')) return;
      const f = freshStats(); Object.keys(stats).forEach((k) => delete stats[k]); Object.assign(stats, f);
      events.length = 0; flushNow(); refreshPanel('Log cleared.');
    });
    let drag = null;
    $('hd').addEventListener('pointerdown', (e) => { if (e.target.tagName === 'BUTTON' || e.target.id === 'ubadge') return; const r = host.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; $('hd').setPointerCapture(e.pointerId); });
    $('hd').addEventListener('pointermove', (e) => { if (!drag) return; pos.x = Math.max(0, Math.min(W.innerWidth - 60, e.clientX - drag.dx)); pos.y = Math.max(0, Math.min(W.innerHeight - 30, e.clientY - drag.dy)); host.style.left = pos.x + 'px'; host.style.top = pos.y + 'px'; host.style.bottom = 'auto'; });
    $('hd').addEventListener('pointerup', () => { if (drag) { drag = null; GM_setValue(K.ui, pos); } });
    ui.syncBoxes = syncBoxes;
    $('o_logo').checked = !!logoCfg.on;
    $('o_logo').addEventListener('change', (e) => setLogo(e.target.checked));
    $('lsc').value = clampScale(logoCfg.scale); $('lscv').textContent = '×' + clampScale(logoCfg.scale).toFixed(1);
    $('lsc').addEventListener('input', (e) => { $('lscv').textContent = '×' + clampScale(e.target.value).toFixed(1); setLogoScale(e.target.value); });
    $('ucheck').addEventListener('click', () => checkUpdate(true));
    $('uinst').addEventListener('click', installUpdate);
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
    const $ = ui.$;
    const hasUpd = updAvailable();
    try { $('ubadge').classList.toggle('on', hasUpd); $('ubadge').title = hasUpd ? 'Version ' + upd.latest + ' is available' : ''; } catch (e) { /* ignore */ }
    if (ui.collapsed) return;                           // eingeklappt: nichts zeichnen
    {
      const u = updUrls();
      $('ubox').classList.toggle('new', hasUpd);
      $('utitle').textContent = hasUpd ? 'Version ' + upd.latest + ' is available' : upd.checking ? 'Checking for updates …' : upd.error ? 'Update check failed' : upd.latest ? 'You are up to date' : 'Version ' + VERSION;
      $('ustat').textContent = 'Installed: ' + VERSION + ' · last checked: ' + (upd.checking ? 'now' : fmtTime(upd.lastCheck)) + (upd.error ? ' · ' + upd.error : '') + (u.ok ? '' : ' · no update address configured');
      $('uinst').hidden = !hasUpd;
    }
    if (ui.syncBoxes) ui.syncBoxes();
    $('dot').className = 'dot ' + ({ on: 'on', shadow: 'sh', compare: 'cmp' }[mode] || '');
    $('dot').title = MODES[mode] || '';
    const ok = patchStatus === 'aktiv';
    let head;
    if (mode === 'off') head = 'OCA Fast is <b>off</b>.';
    else if (ok) head = '<span class="ok">● Active on this page.</span>';
    else if (/^wartet/.test(patchStatus)) head = 'Open a configuration to activate OCA Fast.';
    else head = '<span class="warn">' + esc(STATUS_EN(patchStatus)) + '</span>';
    if (panelNote) head += '<br><b>' + esc(panelNote) + '</b>';
    $('ps').innerHTML = head;
    $('o_logo').checked = !!logoCfg.on;
    $('lstat').textContent = !logoCfg.on ? '' : mode !== 'on' ? 'Logo is only shown in mode “On”.' : logo.el ? '' : 'Logo position not found on this page.';
    SWITCHES.forEach(([, list]) => list.forEach(([k]) => {
      const ks = keysOf(k), na = ks.every((x) => avail[x] === false);
      $('l_' + k).classList.toggle('na', na);
      $('n_' + k).textContent = na ? 'n/a' : '';
      $('l_' + k).title = na ? (availWhy[ks[0]] || 'not available') : '';
    }));
    if (!$('diag').open) return;                        // Diagnose zu: Statistik nicht berechnen
    const bad = patchNotes.concat(utilsNotes).filter((n) => !/: ok$/.test(n) && !/: 0$/.test(n));
    const k = optsKey();
    const rows = [
      ['Active switches', k],
      ['Updates', stats.updates],
      ['Structural / server refresh', stats.structural + ' / ' + stats.serverRefresh],
      ['Reload needed / R1-capable', stats.unsafe + stats.r1 + stats.r1Fallback + ' / ' + stats.r1Capable],
      ['Targeted possible (no-op only)', stats.fastCapable + ' ' + pct(stats.fastCapable, stats.updates) + ' (' + stats.noopOnly + ')'],
    ];
    const rb = stats.reloadByOpts[k], rp = stats.reloadPaintByOpts[k], up = stats.updatePaintByOpts[k];
    if (rb && rb.length) rows.push(['Avg reload', avg(rb) + ' ms, until paint ' + avg(rp) + ' ms (' + rb.length + ')']);
    if (up && up.length) rows.push(['Avg update until paint', avg(up) + ' ms (' + up.length + ')']);
    if (stats.shadowCapableReloadMs.length) rows.push(['Σ avoidable (measure mode)', sum(stats.shadowCapableReloadMs) + ' ms']);
    if (stats.fast) rows.push(['Targeted updates', stats.fast + ', avg ' + avg(stats.fastMs) + ' ms, until paint ' + avg(stats.fastPaintMs) + ' ms']);
    if (stats.r1 || stats.r1Fallback) rows.push(['R1 rebuilds / fallback', stats.r1 + ' / ' + stats.r1Fallback + (stats.r1Ms.length ? ', avg ' + avg(stats.r1Ms) + ' ms, until paint ' + avg(stats.r1PaintMs) + ' ms' : '')]);
    if (stats.compares) rows.push(['Compares targeted/R1: diffs / hidden-only', stats.compares + ': ' + stats.compareDiffs + ' / ' + stats.compareHiddenOnly]);
    if (stats.reloadCompares) rows.push(['Compares reload: diffs', stats.reloadCompares + ': ' + stats.reloadCompareDiffs]);
    if (stats.liChecks) rows.push(['C2 checks / mismatches', stats.liChecks + ' / ' + stats.liMismatch]);
    if (stats.liUnknown || stats.liUnknownHidden) rows.push(['C2 unknown', stats.liUnknown + ' / ' + stats.liUnknownHidden + ' (' + stats.r2Rerun + ')']);
    if (stats.visChecks) rows.push(['C3 checks / mismatches', stats.visChecks + ' / ' + stats.visMismatch]);
    if (stats.c5Checks) rows.push(['C5 checks / mismatches', stats.c5Checks + ' / ' + stats.c5Mismatch]);
    if (stats.c5Jq || stats.c5Fast) rows.push(['Group show jQuery / fast', stats.c5Jq + ' (' + Math.round(stats.c5JqMs) + ' ms) / ' + stats.c5Fast]);
    if (stats.r2 || stats.r2SkippedNoLearn) rows.push(['R2 hidden / skipped', stats.r2 + ' / ' + stats.r2SkippedNoLearn]);
    if (stats.r3Deferred) rows.push(['R3 deferred / flushed (idle)', stats.r3Deferred + ' / ' + stats.r3Flushed + ' (' + stats.r3IdleFlushed + ')']);
    if (stats.d2Skip || stats.d2Render) rows.push(['D2 ad-hoc skipped / rendered', stats.d2Skip + ' / ' + stats.d2Render]);
    const L = stats.leakLast;
    if (L) rows.push(['Handler keydown/mousemove/view-btn/err-lnk/AdHoc-Kopf', L.windowKeydown + '/' + L.menuMousemove + '/' + L.viewBtnClick + '/' + L.errLinkMax + '/' + L.adhocHeaderClick + (stats.d1Removed ? ' · D1 removed ' + stats.d1Removed : '')]);
    if (stats.slowCalls || stats.longTasks) rows.push(['Slow actions / long tasks', stats.slowCalls + ' / ' + stats.longTasks]);
    if (stats.watchdog || stats.guardOff || stats.watchdogSkipped) rows.push(['Watchdog / skipped (OCA) / guard', stats.watchdog + ' / ' + stats.watchdogSkipped + ' / ' + stats.guardOff]);
    if (stats.d3Runs) rows.push(['D3 reloads / errors', stats.d3Runs + ' / ' + stats.d3Errors]);
    if (stats.c12Hit || stats.c12Miss) rows.push(['C12 known / re-read', stats.c12Hit + ' / ' + stats.c12Miss + ' (' + stats.c12Skipped + '×, ' + dcache.size + ' entries)']);
    if (stats.r5 || stats.r5Fallback) rows.push(['R5 converted / reload (reasons)', stats.r5 + ' / ' + stats.r5Fallback + (Object.keys(stats.r5Reasons).length ? ' (' + Object.entries(stats.r5Reasons).map(([k, v]) => k + ' ' + v).join(', ') + ')' : '')]);
    if (stats.n1Merged) rows.push(['N1 merged server requests', stats.n1Merged]);
    if (stats.profMs) { const tp = profTop(Object.fromEntries(Object.entries(stats.layoutProf).map(([k, v]) => [k, v.total])), 1)[0]; rows.push(['P1 layout total / top', Math.round(stats.profMs) + ' ms' + (tp ? ' / ' + tp[0].slice(0, 60) + ' ' + Math.round(tp[1]) + ' ms' : '')]); }
    if (stats.c13Fast || stats.z2Fast) rows.push(['C13 / Z2 fast', stats.c13Fast + ' / ' + stats.z2Fast]);
    if (stats.z1Deferred) rows.push(['Z1 counters deferred / run / time', stats.z1Deferred + ' / ' + stats.z1Flushed + ' / ' + Math.round(stats.z1Ms) + ' ms']);
    if (stats.c10Runs) rows.push(['C10 runs / rows / read time', stats.c10Runs + ' / ' + stats.c10Lis + ' / ' + Math.round(stats.c10ReadMs) + ' ms']);
    const l1s = Object.values(stats.l1Skipped).reduce((a, b) => a + b, 0), l1r = Object.values(stats.l1Ran).reduce((a, b) => a + b, 0);
    if (l1s || l1r) rows.push(['L1 loaders saved / run (cells reused)', l1s + ' / ' + l1r + ' (' + stats.l1Restored + ')']);
    if (stats.s1Skipped || stats.s1Ran) rows.push(['S1 ad-hoc search saved / run', stats.s1Skipped + ' / ' + stats.s1Ran]);
    if (stats.structural) rows.push(['Structural R4-capable / R4 / fallback', stats.r4Capable + ' of ' + stats.structural + ' / ' + stats.r4 + ' / ' + stats.r4Fallback + (stats.r4Ms.length ? ', avg ' + avg(stats.r4Ms) + ' ms' : '')]);
    if (stats.loaf) rows.push(['Long Animation Frames (> 1 s)', stats.loaf]);
    if (stats.priceExtVisible !== null) rows.push(['Extended/delta price visible', stats.priceExtVisible ? 'yes (price reloads on change)' : 'no']);
    if (stats.k1Deferred) rows.push(['K1 telemetry deferred', stats.k1Deferred]);
    {
      const nv = Object.entries(stats.net);
      if (nv.length) {
        const clicks = stats.netCalls.filter((x) => x.click && x.ms != null);
        const top = nv.sort((a, b) => b[1].total - a[1].total)[0];
        if (clicks.length) rows.push(['Click requests server avg / max', avg(clicks.map((x) => x.ms)) + ' / ' + Math.round(Math.max(...clicks.map((x) => x.ms))) + ' ms (' + clicks.length + ')']);
        rows.push(['Server total (top method)', top[0].slice(0, 40) + ': ' + top[1].n + '×, Σ ' + Math.round(top[1].total / 1000) + ' s']);
        if (stats.netSync) rows.push(['Synchronous requests (browser frozen)', stats.netSync + '×, Σ ' + Math.round(stats.netSyncMs) + ' ms']);
        const pr = Object.entries(stats.netProto).map(([k, v]) => k + ' ' + v).join(', ');
        if (pr) rows.push(['Protocol', pr]);
      }
    }
    if (stats.t4Hit || stats.t4Store) rows.push(['T4 templates from cache / stored', stats.t4Hit + ' / ' + stats.t4Store]);
    if (stats.i2Skipped) rows.push(['I2 stale config info skipped', stats.i2Skipped]);
    if (stats.j2Learned) rows.push(['J2 learned dropdowns', stats.j2Learned]);
    if (stats.r5Extra) rows.push(['R5 extra fields applied', stats.r5Extra]);
    { const tp = Object.entries(stats.timerProf).sort((a, b) => b[1].total - a[1].total)[0]; if (tp) rows.push(['P2 slow timers / top', stats.slowTimers + ' / ' + tp[0].slice(0, 50) + ' Σ ' + Math.round(tp[1].total) + ' ms']); }
    if (stats.t1Hit || stats.t1Store) rows.push(['T1 from cache / stored', stats.t1Hit + ' / ' + stats.t1Store]);
    if (stats.o1Marked) rows.push(['O1 rows highlighted', stats.o1Marked]);
    if (stats.q1Deferred) rows.push(['Q1 queued (max wait)', stats.q1Deferred + ' (' + Math.round(stats.q1MaxWait) + ' ms)']);
    if (stats.b3Runs || stats.b3Dropped) rows.push(['B3 toggles / dropped double clicks / time', stats.b3Runs + ' / ' + stats.b3Dropped + ' / ' + Math.round(stats.b3Ms) + ' ms']);
    if (stats.j1Fast || stats.j1Real) rows.push(['J1 learned / real (keys, blocked)', stats.j1Fast + ' / ' + stats.j1Real + ' (' + j1.size + ', ' + stats.j1Blocked + ')']);
    if (stats.j2Fast || stats.j2Real) rows.push(['J2 dropdown fast / real', stats.j2Fast + ' / ' + stats.j2Real]);
    if (stats.i1Deferred) rows.push(['I1 deferred work (max wait)', stats.i1Deferred + ' (' + Math.round(stats.i1MaxWait) + ' ms)']);
    if (stats.b1Deferred || stats.b1Skipped || stats.b2) rows.push(['B1 Whatfix deferred / skipped · B2 active', stats.b1Deferred + ' / ' + stats.b1Skipped + ' · ' + (stats.b2 ? 'yes' : 'no')]);
    if (stats.b1Idle || stats.b1Raf || stats.b1Mo) rows.push(['B1 idle runs / rAF deferred / observer batches', stats.b1Idle + ' / ' + stats.b1Raf + ' / ' + stats.b1Mo]);
    if (w1Load || stats.w1Blocked) rows.push(['W1 Whatfix blocked / errors', stats.w1Blocked + ' / ' + stats.w1Errors + (w1Load ? '' : ' (off)')]);
    if (stats.r5Items) rows.push(['R5 item lists rebuilt without reload', stats.r5Items]);
    if (stats.l2Deferred || stats.l2ItemsDeferred) rows.push(['L2 deferred choice / item messages', stats.l2Deferred + ' / ' + stats.l2ItemsDeferred]);
    if (stats.r6Inserted || stats.r6Skipped || stats.r6Fail) rows.push(['R6 inserted / skipped / failed', stats.r6Inserted + ' / ' + stats.r6Skipped + ' / ' + stats.r6Fail]);
    if (stats.z3Fast) rows.push(['Z3 counters built without style read', stats.z3Fast]);
    if (stats.h1Fast) rows.push(['H1 visibility from learned signature', stats.h1Fast]);
    if (stats.u1Skipped || stats.u1Ran || stats.u1GlscSkipped || stats.u1Scroll) rows.push(['U1 tabs skipped / run · status skipped · scroll merged', stats.u1Skipped + ' / ' + stats.u1Ran + ' · ' + stats.u1GlscSkipped + ' · ' + stats.u1Scroll]);
    if (stats.g1Clicks) rows.push(['G1 grid clicks / refreshes saved / time', stats.g1Clicks + ' / ' + stats.g1Batched + ' / ' + Math.round(stats.g1Ms) + ' ms']);
    if (stats.r1Removed) rows.push(['R1 empty choices removed (no reload)', stats.r1Removed]);
    if (stats.s2Hit || stats.s2Store) rows.push(['S2 language files from cache / stored', stats.s2Hit + ' / ' + stats.s2Store]);
    if (stats.k1Waited) rows.push(['K1 telemetry waits behind clicks', stats.k1Waited]);
    if (stats.a1Blocks || stats.a1Queued) rows.push(['A1 overlays avoided / clicks queued / held+replayed', (stats.a1Blocks || 0) + ' / ' + (stats.a1Queued || 0) + ' / ' + (stats.a1Held || 0) + '+' + (stats.a1Replayed || 0)]);
    if (stats.a1BusyMs && stats.a1BusyMs.length) rows.push(['A1 server busy per action (avg / max)', avg(stats.a1BusyMs) + ' / ' + Math.round(Math.max(...stats.a1BusyMs)) + ' ms']);
    if (stats.lzDeferred) rows.push(['L2 collapsed choices deferred / built later / failed', stats.lzDeferred + ' / ' + (stats.lzFlushed || 0) + ' / ' + (stats.lzFail || 0) + (lz.q.size ? ' · waiting ' + lz.q.size : '')]);
    if (stats.g5Deferred) rows.push(['R1 event transfer deferred / done (collapsed sections)', stats.g5Deferred + ' / ' + (stats.g5Flushed || 0)]);
    if (stats.ghostRemoved) rows.push(['Stuck tooltips removed', stats.ghostRemoved]);
    if (stats.a1Dropped) rows.push(['A1 held clicks not replayed (target gone)', stats.a1Dropped]);
    if (stats.f3Merged) rows.push(['C8 show-more calls merged', stats.f3Merged]);
    if (stats.rhash) rows.push(['Read requests repeated / same answer', Object.values(stats.rhash).reduce((x, a) => x + a.repeat, 0) + ' / ' + Object.values(stats.rhash).reduce((x, a) => x + a.same, 0)]);
    if (stats.w2Queued) rows.push(['Write lock: changes held until previous answer', stats.w2Queued]);
    if (stats.b4Deferred) rows.push(['B4 price refresh requested / sent', stats.b4Deferred + ' / ' + (stats.b4Sent || 0)]);
    if (stats.c14Fast || stats.c14Pop) rows.push(['C14 class animations skipped / fast popups', (stats.c14Fast || 0) + ' / ' + (stats.c14Pop || 0)]);
    if (stats.d4Stored || stats.d4Hit || stats.d4Miss) rows.push(['D4 tabs preloaded / served / missed · overlaps', (stats.d4Stored || 0) + ' / ' + (stats.d4Hit || 0) + ' / ' + (stats.d4Miss || 0) + ' · ' + (stats.d4Overlap || 0)]);
    { const ia = Object.entries(stats.inputAgg).sort((a, b) => b[1].max - a[1].max)[0]; if (ia) rows.push(['Slowest input', ia[0].slice(0, 40) + ' max ' + Math.round(ia[1].max) + ' ms (Ø ' + Math.round(ia[1].dur / ia[1].n) + ')']); }
    if (stats.c6Fast) rows.push(['C6 arrows without animation', stats.c6Fast]);
    if (stats.c8Skipped) rows.push(['C8 resize saved', stats.c8Skipped]);
    if (stats.c9Skipped) rows.push(['C9 auto-scroll suppressed', stats.c9Skipped]);
    if (lastSize) rows.push(['Configuration (items/choices/messages/DOM)', lastSize.items + ' / ' + lastSize.choices + ' / ' + lastSize.msgs + ' / ' + lastSize.dom]);
    if (stats.fallback || stats.errors || stats.jsErrors) rows.push(['Fallback / errors / JS errors', stats.fallback + ' / ' + stats.errors + ' / ' + stats.jsErrors]);
    rows.push(['Events in log', events.length + (stats.evDropped ? ' (' + stats.evDropped + ' dropped)' : '')]);
    if (bad.length) rows.unshift(['Patch notes', bad.join(' · ')]);
    rows.unshift(['Menu patch / utils', STATUS_EN(patchStatus) + ' / ' + STATUS_EN(utilsStatus)]);
    $('stats').innerHTML = rows.map((r) => '<span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span>').join('');
  }

  try {
    GM_registerMenuCommand('OCA Fast: Turn off (original OCA after F5)', () => { GM_setValue(K.mode, 'off'); mode = 'off'; invalidateKey(); applyAll(); try { removeLogo(); } catch (x) { /* nur Optik */ } logEvent({ decision: 'notaus' }); flushNow(); refreshPanel('OCA Fast is off. Reload the page (F5) to remove it completely.'); });
    GM_registerMenuCommand('OCA Fast: Check for updates', () => checkUpdate(true));
    GM_registerMenuCommand('OCA Fast: WICKED logo on/off', () => setLogo(!logoCfg.on));
    GM_registerMenuCommand('OCA Fast: Recommended settings', () => { Object.assign(opts, PROFILE_03, NEW_043); RETIRED.forEach((k) => { opts[k] = false; }); ALWAYS.forEach((k) => { opts[k] = true; }); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); if (ui && ui.syncBoxes) ui.syncBoxes(); refreshPanel('Recommended settings restored.'); });
    GM_registerMenuCommand('OCA Fast: Minimal profile', () => { Object.assign(opts, minProfile()); invalidateKey(); GM_setValue(K.opts, opts); applyAll(); if (ui && ui.syncBoxes) ui.syncBoxes(); refreshPanel('Minimal profile set (all except Experimental). Reload the page (F5).'); });
  } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------------------
  // 13. P1 Layout-Profiler
  // ---------------------------------------------------------------------------
  const PROF_MIN = 2;
  let profJq = false;
  let clickProf = null;
  let p2Prof = null;               // P1-Messung innerhalb eines Timer-Callbacks (P2)
  const SKIP_FRAME = /oca-fast-menu|__ocaFast|__ocaProf|userscript|tampermonkey|jquery[\w.-]*\.js|nrWrapper|newrelic|nr-loader|<anonymous>/i;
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
    if (!out.length) for (const l of st) { if (/oca-fast-menu|__ocaFast|__ocaProf|\.get \[as |userscript|tampermonkey/i.test(l)) continue; const t = l.trim().replace(/^at\s+/, ''); if (t) { out.push(t.slice(0, 90)); break; } }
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
    const tgt = cur ? (cur.prof = cur.prof || {}) : (clickProf || p2Prof);
    if (tgt) tgt[key] = r1((tgt[key] || 0) + ms);
  }
  function profTop(map, n) { return Object.entries(map).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => [k, v]); }
  const profOn = () => mode !== 'off' && opts.p1 && (cur || clickT0 || inSrvCb > 0 || p2Prof);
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
  let profInstalled = false;
  function profInstall() {
    if (profInstalled || mode === 'off') return;
    profInstalled = true;
    const HE = W.HTMLElement && W.HTMLElement.prototype, EL = W.Element && W.Element.prototype;
    if (HE) ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'offsetParent', 'innerText'].forEach((p) => profGetter(HE, p));
    if (EL) ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop', 'scrollLeft'].forEach((p) => profGetter(EL, p));
    if (EL) ['getBoundingClientRect', 'getClientRects', 'scrollIntoView'].forEach((m) => profMethod(EL, m));
    if (HE) profMethod(HE, 'focus');
    profJq = true;
  }
  if (opts.p1 && mode !== 'off') profInstall();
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
  const j1kc = new WeakMap();
  function j1KeyRaw(el) {
    const p = el.parentElement;
    return el.tagName + '#' + (el.id || '') + '.' + (el.className && typeof el.className === 'string' ? el.className.trim().split(/\s+/).sort().join('.') : '') +
      '|' + el.style.display + '|' + (p ? p.tagName + '.' + (typeof p.className === 'string' ? p.className.trim().split(/\s+/).sort().join('.') : '') : '-');
  }
  // Signatur je Element merken; neu nur, wenn sich Klasse, Inline-Display oder Eltern ändern (alles ohne Layout lesbar)
  function j1Key(el) {
    const p = el.parentElement, cn = el.className, d = el.style.display, pc = p ? p.className : '';
    const c = j1kc.get(el);
    if (c && c.cn === cn && c.d === d && c.p === p && c.pc === pc) return c.k;
    const k = j1KeyRaw(el);
    j1kc.set(el, { cn, d, p, pc, k });
    return k;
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
          if (el.style.display === '') { fast = false; break; }   // Zustand nur per CSS -> echte Abfrage (0.9.1: kein Lernen mehr)
          if (dropdownOpen(el)) results.push(el);
        }
        if (fast) { stats.j2Fast++; return results; }
        results.length = 0; stats.j2Real++;
        return orig.apply(this, arguments);
      }
      return orig.apply(this, arguments);
    };
    Object.keys(orig).forEach((k) => { try { w[k] = orig[k]; } catch (e) { /* ignore */ } });
    w.__ocaJ2 = true;
    $.find = w;
    return true;
  }

  // B1: Whatfix-Timer erst nach 1,5 s ohne Eingabe; B2: native Timer statt New-Relic-Hülle
  const B1_RX = /whatfix|wfx|embed-0\.js/i;
  // W1: Whatfix gar nicht erst laden (Schalter wirkt nach F5) und seine Anfragen verwerfen
  const W1_SRC_RX = /whatfix|\/wfx[\/._-]|embed-0\.js|embed\.nocache\.js/i;
  const W1_NET_RX = /whatfix/i;
  function w1Note(url, how) {
    stats.w1Blocked++;
    const u = String(url || '').slice(0, 200);
    if (stats.w1Urls.length < 30 && stats.w1Urls.indexOf(u) < 0) { stats.w1Urls.push(u); logEvent({ decision: 'w1-blocked', how, url: u }); }
  }
  function w1Node(n) {
    if (!n || n.nodeType !== 1) return false;
    const t = n.tagName;
    if (t === 'SCRIPT') return W1_SRC_RX.test(n.src || n.getAttribute('src') || '');
    if (t === 'IFRAME') return W1_NET_RX.test(n.src || n.getAttribute('src') || '');
    return false;
  }
  const w1NetBlock = (url) => act('w1') && W1_NET_RX.test(String(url || ''));
  (function w1Install() {
    if (!w1Load) return;
    try {
      const NP = W.Node.prototype, EP = W.Element.prototype;
      const oA = NP.appendChild, oI = NP.insertBefore, oR = NP.replaceChild;
      NP.appendChild = function (n) { if (w1Node(n)) { w1Note(n.src, 'appendChild'); return n; } return oA.apply(this, arguments); };
      NP.insertBefore = function (n) { if (w1Node(n)) { w1Note(n.src, 'insertBefore'); return n; } return oI.apply(this, arguments); };
      NP.replaceChild = function (n) { if (w1Node(n)) { w1Note(n.src, 'replaceChild'); return arguments[1]; } return oR.apply(this, arguments); };
      ['append', 'prepend', 'after', 'before'].forEach((k) => {
        const P = k === 'after' || k === 'before' ? (W.Element.prototype) : EP;
        const o = P[k]; if (typeof o !== 'function') return;
        P[k] = function () {
          let hit = false;
          for (let i = 0; i < arguments.length; i++) if (w1Node(arguments[i])) { hit = true; break; }
          if (!hit) return o.apply(this, arguments);
          const a = Array.prototype.filter.call(arguments, (n) => { if (w1Node(n)) { w1Note(n.src, k); return false; } return true; });
          return o.apply(this, a);
        };
      });
      // Parser-Skripte im HTML: vor der Ausführung entschärfen (nur bis DOMContentLoaded, danach greifen die Hooks oben)
      const mo = new W.MutationObserver((recs) => {
        for (const r of recs) for (const n of r.addedNodes) if (w1Node(n)) { try { n.type = 'javascript/blocked'; n.remove(); } catch (e) { /* ignore */ } w1Note(n.src, 'parser'); }
      });
      mo.observe(W.document.documentElement || W.document, { childList: true, subtree: true });
      const stop = () => ST(() => mo.disconnect(), 0);
      if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', stop, { once: true }); else stop();
      if (W.navigator && typeof W.navigator.sendBeacon === 'function') {
        const oB = W.navigator.sendBeacon;
        W.navigator.sendBeacon = function (url) { if (w1NetBlock(url)) { w1Note(url, 'beacon'); return true; } return oB.apply(this, arguments); };
      }
    } catch (e) { logEvent({ decision: 'w1-error', error: 'install: ' + String(e && e.message || e).slice(0, 200) }); }
  })();
  function wrapTimers() {
    if (!(opts.b2 && mode !== 'off')) return true;
    stats.b2 = true;
    W.clearTimeout = NATIVE.clearTimeout; W.clearInterval = NATIVE.clearInterval;
    if (NATIVE.rAF) W.requestAnimationFrame = NATIVE.rAF;
    W.setTimeout = p2St || NATIVE.setTimeout; W.setInterval = p2Si || NATIVE.setInterval;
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
  // 16. Netzwerk-Messung (XHR/fetch), O1 Sofort-Rückmeldung, Template-Cache (T4)
  // ---------------------------------------------------------------------------
  let netInflight = 0, netClickOpen = 0;
  const netClickInflight = () => netClickOpen > 0;
  const netIsH1 = () => { const p = stats.netProto; const h1 = p['http/1.1'] || 0, other = Object.keys(p).filter((k) => k !== 'http/1.1').reduce((a, k) => a + p[k], 0); return h1 > 0 && h1 >= other; };
  let lastClickNet = null;
  // Diagnose: gleiche Leseanfrage -> gleiche Antwort? (Prüfsumme in Leerlauf-Häppchen, nie am Stück)
  const RH_M = /^(get_tab_content|get_section_detail|get_dqe_enabled|get_exception_request|get_catalog_data|get_list_data|load_dialog|get_tooltip_content)$/;
  const RH_READ = /^(get_|getData$|getTAA$|getTaa$|upsellStateCheck$|log_kibana$|load_dialog$|new_session$|op=|method=undefined)/;
  let xhrWSeq = 0;
  const rh = { q: [], busy: false, prev: new Map(), logged: 0 };
  function rhQueue(m, body, text, ws) {
    if (mode === 'off' || rh.q.length >= 20) return;
    let key;
    try { key = m + '|' + fnv(String(typeof body === 'string' ? body : '').replace(/(^|&)(sessionId|windowId)=[^&]*/g, '')); } catch (e) { return; }
    const len = text.length, step = len > 2000000 ? Math.ceil(len / 2000000) : 1;
    rh.q.push({ m, key, text, len, ws, step, sampled: step > 1, h: 0x811c9dc5, i: 0, t0: now() });
    if (!rh.busy) { rh.busy = true; RIC(rhStep, { timeout: 5000 }); }
  }
  function rhStep(dl) {
    const job = rh.q[0];
    if (!job) { rh.busy = false; return; }
    const s = job.text, st = job.step;
    let h = job.h, i = job.i;
    do {
      const end = Math.min(s.length, i + 8192 * st);
      for (; i < end; i += st) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    } while (i < s.length && dl.timeRemaining() > 4);
    job.h = h; job.i = i;
    if (i >= s.length) { rh.q.shift(); rhDone(job, (h >>> 0).toString(36)); }
    if (rh.q.length) RIC(rhStep, { timeout: 5000 }); else rh.busy = false;
  }
  function rhDone(job, hash) {
    const p = rh.prev.get(job.key);
    const same = p ? p.hash === hash && p.len === job.len : null;
    const wb = p ? job.ws - p.ws : null;
    rh.prev.set(job.key, { hash, len: job.len, ws: job.ws });
    if (rh.prev.size > 400) rh.prev.delete(rh.prev.keys().next().value);
    const R = stats.rhash || (stats.rhash = {});
    const a = R[job.m] || (R[job.m] = { n: 0, repeat: 0, same: 0, sameNoWrite: 0, diffNoWrite: 0, chars: 0 });
    a.n++; a.chars += job.len;
    if (p) { a.repeat++; if (same) a.same++; if (wb === 0) { if (same) a.sameNoWrite++; else a.diffNoWrite++; } }
    if (rh.logged++ < 60) logEvent({ decision: 'rhash', m: job.m, len: job.len, sampled: job.sampled, repeat: !!p, same, writesBetween: wb, doneAfterMs: r1(now() - job.t0) });
    job.text = null;
  }
  const unkSeen = new Set();
  // Diagnose: Schlüsselnamen (keine Werte) einer Anfrage ohne erkennbare Methode
  function unkMethod(m, body) {
    try {
      const form = [], json = [];
      for (const kv of body.split('&')) {
        const i = kv.indexOf('='); const k = i < 0 ? kv : kv.slice(0, i);
        if (form.indexOf(k) < 0) form.push(k);
        if (k === 'parm' && i >= 0) {
          let v; try { v = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { continue; }
          if (v[0] === '{' || v[0] === '[') { try { const j = JSON.parse(v); json.push(Array.isArray(j) ? '[array ' + j.length + ']' : Object.keys(j).slice(0, 25).join(',')); } catch (e) { json.push('(kein JSON)'); } }
          else json.push('=' + v.slice(0, 40));
        }
      }
      const sig = m + '|' + form.join(',') + '|' + json.join(';');
      if (unkSeen.has(sig) || unkSeen.size >= 10) return;
      unkSeen.add(sig);
      logEvent({ decision: 'unknown-method', m, formKeys: form.slice(0, 20), parm: json.slice(0, 5), reqBytes: body.length });
    } catch (e) { /* ignore */ }
  }
  function netMethodOf(url, body, hdr) {
    if (hdr && hdr !== 'undefined') return hdr;
    try {
      if (typeof body === 'string' && body) {
        const b = body.trim();
        if (b[0] !== '{') {
          let op = null;
          for (const kv of b.split('&')) {
            const i = kv.indexOf('='); if (i < 0) continue;
            const k = kv.slice(0, i); let v;
            if (k !== 'op' && k !== 'parm' && k !== 'method' && k !== 'method_name') continue;
            try { v = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { continue; }
            if ((k === 'method' || k === 'method_name') && v && v !== 'undefined') return v.slice(0, 60);
            if (k === 'op' && !op) op = v;
            if (k === 'parm' && v[0] === '{') { try { const j = JSON.parse(v); if (j && j.method) return String(j.method).slice(0, 60); } catch (e) { /* ignore */ } }
          }
          if (op) return 'op=' + op.slice(0, 40) + (hdr === 'undefined' ? ' (method_name undefined)' : '');
        }
        if (b[0] === '{') { const j = JSON.parse(b); const v = j.method_name || j.method || (j.params && j.params.method); if (v) return String(v); }
        const m = b.match(/(?:^|&)(?:method_name|method)=([^&]+)/); if (m) return decodeURIComponent(m[1]).slice(0, 60);
      } else if (body && typeof body.get === 'function') { const v = body.get('method_name') || body.get('method'); if (v) return String(v); }
    } catch (e) { /* ignore */ }
    try {
      const u = new URL(url, W.location.href);
      const q = u.searchParams.get('method_name') || u.searchParams.get('method');
      const op = u.searchParams.get('op');
      const tail = u.pathname.split('/').filter(Boolean).slice(-2).join('/') || u.pathname;
      if (q && q !== 'undefined') return q + (op ? ' (' + op + ')' : '');
      if (q === 'undefined') return 'method=undefined @ ' + tail;
      if (op) return 'op=' + op;
      return tail;
    } catch (e) { return '?'; }
  }
  // komprimiert? Übertragene gegen entpackte Größe (Resource Timing)
  function compOf(a) {
    const r = a.decB ? Math.round(a.encB / a.decB * 100) : null;
    if (a.ce) return 'ja, ' + a.ce + (r != null ? ' (' + r + ' %)' : '');
    if (r == null) return '–';
    return r < 90 ? 'ja (' + r + ' %)' : 'nein';
  }
  function NETCOMP() {
    let enc = 0, dec = 0;
    Object.values(stats.net).forEach((a) => { enc += a.encB || 0; dec += a.decB || 0; });
    const f = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB');
    return dec ? ' · Antworten mit Größenangabe: ' + f(dec) + ' entpackt, ' + f(enc) + ' übertragen' : '';
  }
  function netRecord(rec) {
    if (mode === 'off') return;
    const a = stats.net[rec.m] || (stats.net[rec.m] = { n: 0, total: 0, max: 0, bytes: 0, sync: 0, click: 0, encB: 0, decB: 0, cached: 0, ce: '' });
    if (rec.enc && rec.dec) { a.encB += rec.enc; a.decB += rec.dec; }
    if (rec.ce) a.ce = rec.ce;
    a.n++; a.total = r1(a.total + rec.ms); if (rec.ms > a.max) a.max = r1(rec.ms); a.bytes += rec.bytes || 0;
    if (rec.cached) a.cached++;
    if (rec.sync) { a.sync++; stats.netSync++; stats.netSyncMs = r1(stats.netSyncMs + rec.ms); }
    if (rec.click) { a.click++; lastClickNet = { m: rec.m, ms: rec.ms, bytes: rec.bytes, end: now() }; }
    stats.netCalls.push(rec);
    if (rec.sync && rec.ms >= 200) logEvent({ decision: 'sync-xhr', method: rec.m, ms: rec.ms, bytes: rec.bytes });
    if (rec.url) RIC(() => {
      try {
        const es = W.performance.getEntriesByName(rec.url);
        const e = es && es[es.length - 1];
        if (e) {
          if (e.nextHopProtocol) { rec.proto = e.nextHopProtocol; inc(stats.netProto, e.nextHopProtocol); }
        }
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

  // T4: Template-Cache (html/*.html) je OCA-Build. Neuer Build -> Cache leer.
  const T4_KEY = 'ocafast5.tplcache';
  const T4_RX = /\/html\/[^/?#]+\.html(?:[?#]|$)|\.properties(?:[?#]|$)/i;
  const S2_RX = /\.properties(?:[?#]|$)/i;
  const t4On = (tu) => (S2_RX.test(tu) ? act('s2') : act('t4'));
  let t4 = null, t4Dirty = false, t4Build = null;
  function t4BuildId() {
    if (t4Build !== null) return t4Build;
    try {
      const rx = /\/(oca_\d{4}_\d{2}_\d{2}_[\d_]+|[\w.-]*CD\d{8}_\d{2}_\d{2})\//;
      for (const s of W.document.querySelectorAll('script[src], link[href]')) { const m = (s.src || s.href || '').match(rx); if (m) { t4Build = m[1]; return t4Build; } }
      for (const e of (W.performance.getEntriesByType('resource') || [])) { const m = e.name.match(rx); if (m) { t4Build = m[1]; return t4Build; } }
    } catch (e) { /* ignore */ }
    return '';
  }
  function t4Load() {
    if (t4) return t4;
    const b = t4BuildId();
    if (!b) return null;                      // ohne Build-Kennung kein Cache (sonst evtl. veraltete Templates)
    const st = GM_getValue(T4_KEY, null);
    t4 = st && st.build === b && st.e ? st : { build: b, e: {} };
    if (!st || st.build !== b) { t4Dirty = true; if (st) logEvent({ decision: 't4-build-changed', from: st.build, to: b }); }
    return t4;
  }
  function t4Save() {
    if (!t4Dirty || !t4) return;
    t4Dirty = false;
    try { GM_setValue(T4_KEY, t4); } catch (e) { /* ignore */ }
  }
  function t4Url(url) { try { const u = new URL(url, W.location.href); return u.origin === W.location.origin && T4_RX.test(u.pathname + (u.search || '')) ? u.href : null; } catch (e) { return null; } }
  function t4Serve(xhr, text, sync) {
    const def = (k, v) => { try { Object.defineProperty(xhr, k, { configurable: true, get: () => v }); } catch (e) { /* ignore */ } };
    def('readyState', 4); def('status', 200); def('statusText', 'OK'); def('responseText', text); def('response', text);
    def('responseURL', xhr.__ocaN.abs); def('responseType', '');
    try {
      xhr.getAllResponseHeaders = () => 'content-type: text/html; charset=utf-8\r\n';
      xhr.getResponseHeader = (h) => (/^content-type$/i.test(h) ? 'text/html; charset=utf-8' : null);
    } catch (e) { /* ignore */ }
    // Vorsicht: onX-Handler und Listener würden doppelt laufen -> Listener nur, wenn kein onX gesetzt ist
    const fire2 = () => {
      for (const t of ['readystatechange', 'load', 'loadend']) {
        const h = xhr['on' + t];
        if (typeof h === 'function') { try { h.call(xhr, new Event(t)); } catch (e) { /* wie Original */ } }
        const ls = xhr.__ocaL && xhr.__ocaL[t];
        if (ls) ls.slice().forEach((f) => { try { f.call(xhr, new Event(t)); } catch (e) { /* wie Original */ } });
      }
    };
    if (sync) fire2(); else NATIVE.setTimeout.call(W, fire2, 0);
  }

  (function hookNet() {
    try {
      const XP = W.XMLHttpRequest && W.XMLHttpRequest.prototype;
      if (XP && !XP.__ocaNet) {
        XP.__ocaNet = true;
        const oOpen = XP.open, oSend = XP.send, oHdr = XP.setRequestHeader, oAdd = XP.addEventListener;
        XP.open = function (method, url, async) { try { this.__ocaN = { url: String(url), sync: async === false, hdr: null, verb: String(method || 'GET').toUpperCase() }; } catch (e) { /* ignore */ } return oOpen.apply(this, arguments); };
        XP.setRequestHeader = function (k, v) { try { if (this.__ocaN && /^method_?name$/i.test(k)) this.__ocaN.hdr = String(v); } catch (e) { /* ignore */ } return oHdr.apply(this, arguments); };
        XP.addEventListener = function (t, f) { try { if (typeof f === 'function') { const L = this.__ocaL || (this.__ocaL = {}); (L[t] = L[t] || []).push(f); } } catch (e) { /* ignore */ } return oAdd.apply(this, arguments); };
        XP.send = function (body) {
          const n = this.__ocaN;
          if (n && mode !== 'off' && w1NetBlock(n.url)) { w1Note(n.url, 'xhr'); return undefined; }
          if (n && mode !== 'off') {
            // T4: Template aus dem Cache
            const tu = n.verb === 'GET' ? t4Url(n.url) : null;
            if (tu && t4On(tu)) {
              const c = t4Load();
              const hit = c && c.e[tu];
              if (hit != null) {
                n.abs = tu; if (S2_RX.test(tu)) stats.s2Hit++; else stats.t4Hit++;
                netRecord({ m: netMethodOf(n.url, null, null), at: new Date().toISOString().slice(11, 23), sync: n.sync, click: false, inflight: netInflight, ms: 0, status: 200, bytes: hit.length, cached: true });
                t4Serve(this, hit, n.sync);
                return undefined;
              }
            }
            const t0 = now(), click = !gsdMethod && inputActive(1500);
            const m = gsdMethod || netMethodOf(n.url, body, n.hdr);
            if (/^op=/.test(m) && typeof body === 'string') unkMethod(m, body);
            const isW = m === 'update_configuration' || m === 'enable_refresh_pricing';
            const wsBefore = xhrWSeq; if (!RH_READ.test(m)) xhrWSeq++;
            if (isW) { if (!wrInflight) wrSince = now(); wrInflight++; }
            const rec = { m, at: new Date().toISOString().slice(11, 23), sync: n.sync, click, inflight: netInflight, url: (() => { try { return new URL(n.url, W.location.href).href; } catch (e) { return null; } })() };
            netInflight++; if (click) netClickOpen++;
            let done = false;
            const xhr = this;
            const fin = () => {
              if (done) return; done = true;
              netInflight = Math.max(0, netInflight - 1); if (click) netClickOpen = Math.max(0, netClickOpen - 1);
              if (isW) { wrInflight = Math.max(0, wrInflight - 1); if (!wrInflight) NATIVE.setTimeout.call(W, iaKick, 0); }
              rec.ms = r1(now() - t0); rec.status = xhr.status;
              let text = null;
              try { if (xhr.responseType === '' || xhr.responseType === 'text') text = xhr.responseText; } catch (e) { text = null; }
              try { const cl = xhr.getResponseHeader('content-length'); rec.bytes = cl ? +cl : (typeof text === 'string' ? text.length : 0);
                const ce = xhr.getResponseHeader('content-encoding'); if (ce) rec.ce = ce;
                if (cl && typeof text === 'string') { rec.enc = +cl; rec.dec = text.length; } } catch (e) { rec.bytes = rec.bytes || 0; }
              if (tu && xhr.status === 200 && typeof text === 'string' && text.length < (S2_RX.test(tu) ? 2000000 : 200000) && t4On(tu)) {
                const c = t4Load(); if (c) { c.e[tu] = text; t4Dirty = true; if (S2_RX.test(tu)) stats.s2Store++; else stats.t4Store++; NATIVE.setTimeout.call(W, t4Save, 2000); }
              }
              if (RH_M.test(m) && xhr.status === 200 && typeof text === 'string' && text.length) rhQueue(m, body, text, wsBefore);
              if (click && act('o1') && !gsdMethod) NATIVE.setTimeout.call(W, o1Clear, 0);
              netRecord(rec);
            };
            try { oAdd.call(this, 'loadend', fin); } catch (e) { /* ignore */ }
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
          if (w1NetBlock(url)) { w1Note(url, 'fetch'); return W.Promise.reject(new TypeError('blocked by OCA Fast W1')); }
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

  // P2: Timer-Profiler (vor New Relic eingehängt; Herkunft = Aufrufer von setTimeout/setInterval)
  const P2_MIN = 50;
  let p2St = null, p2Si = null, p2Logged = 0;
  const P2_SKIP = /oca-fast-menu|__ocaFast|p2Wrap|p2St|p2Si|nrWrapper|newrelic|nr-loader|js-agent|<anonymous>:\d+:\d+\)?$/i;
  function p2Origin(err) {
    const st = String((err && err.stack) || '').split('\n').slice(1);
    const out = [];
    for (const l of st) {
      if (P2_SKIP.test(l)) continue;
      const m = l.match(/at\s+(?:(.*?)\s+\()?(?:.*\/)?([^\/()]+?)(?:\?[^:()]*)?:(\d+):\d+\)?/);
      if (!m) continue;
      out.push((m[1] || '(anonym)').replace(/^Object\./, '') + '@' + m[2] + ':' + m[3]);
      if (out.length >= 2) break;
    }
    return out.length ? out.join(' < ') : '(unbekannt)';
  }
  function p2Rec(err, d, kind, pr) {
    try {
      const o = kind + ' ' + p2Origin(err);
      let a = stats.timerProf[o];
      if (!a) {
        const ks = Object.keys(stats.timerProf);
        if (ks.length >= 300) ks.sort((x, y) => stats.timerProf[x].total - stats.timerProf[y].total).slice(0, 50).forEach((k) => delete stats.timerProf[k]);
        a = stats.timerProf[o] = { n: 0, total: 0, max: 0 };
      }
      a.n++; a.total = r1(a.total + d); if (d > a.max) a.max = r1(d);
      if (d >= 300) { stats.slowTimers++; if (p2Logged++ < 40) logEvent({ decision: 'slow-timer', origin: o, ms: r1(d), duringInput: inputActive(1500), layout: pr ? profTop(pr, 6) : null }); }
    } catch (e) { /* ignore */ }
  }
  // Timer-Hook (P2 Profiler, ohne F5 schaltbar): ohne P2 wird der Callback unverändert durchgereicht
  (function timerHook() {
    if (mode === 'off') return;
    const oST = W.setTimeout, oSI = W.setInterval;
    const wrapCb = (fn, err, kind) => function p2Wrap() {
      const prev = p2Prof; p2Prof = opts.p1 ? {} : null;
      const t = now();
      try { return fn.apply(this, arguments); } finally { const d = now() - t; const pr = p2Prof; p2Prof = prev; if (opts.p2 && d >= P2_MIN) p2Rec(err, d, kind, pr); }
    };
    const prep = (fn, kind) => (opts.p2 ? wrapCb(fn, new Error(), kind) : fn);
    p2St = function (fn) { if (typeof fn !== 'function' || !opts.p2) return oST.apply(W, arguments); const a = Array.prototype.slice.call(arguments); a[0] = prep(fn, 'timeout'); return oST.apply(W, a); };
    p2Si = function (fn) { if (typeof fn !== 'function' || !opts.p2) return oSI.apply(W, arguments); const a = Array.prototype.slice.call(arguments); a[0] = prep(fn, 'interval'); return oSI.apply(W, a); };
    W.setTimeout = p2St; W.setInterval = p2Si;
  })();
  // Ein gemeinsamer Start-Timer: hängt alles ein, sobald es da ist, und beendet sich dann (max. 60 s)
  const boot = { srv: false, z2: false, fx: false, jq: !profJq, j1: false, j2: false, tm: false, sd: false, x3: false, bu: false, st: false, c14: false };
  const bootTimer = SI(() => {
    if (mode === 'off') { clearInterval(bootTimer); return; }
    if (!boot.srv) boot.srv = wrapServer();
    if (!boot.z2) boot.z2 = wrapCounterPlugin();
    if (!boot.fx && W.jQuery && W.jQuery.fx) { applyFx(); boot.fx = true; }
    if (!boot.jq && W.jQuery && W.jQuery.css) { profMethod(W.jQuery, 'css'); boot.jq = true; }
    if (!boot.j1) boot.j1 = wrapJqCss();
    if (!boot.j2) boot.j2 = wrapJqFind();
    if (!boot.tm && W.document.readyState === 'complete') boot.tm = wrapTimers();
    if (!boot.sd) boot.sd = wrapScrollDqe();
    if (!boot.x3) boot.x3 = applyX3();
    if (!boot.bu) boot.bu = iaInstallBU();
    if (!boot.st) boot.st = iaInstallST();
    if (!boot.c14) boot.c14 = c14Install();
    if (boot.srv && boot.z2 && boot.fx && boot.jq && boot.j1 && boot.j2 && boot.tm && boot.x3 && boot.bu && boot.st && boot.c14) clearInterval(bootTimer);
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
        cp.sections.forEach((sec) => {
          if (!sec.header_tr && sec.uid) sec.header_tr = W.document.getElementById('section_header_' + sec.uid);
          if (sec.show !== false && sec.header_tr && !sec.msgOnly && sec.uid !== 'adhoc_section') { A.showHideSection(sec, false, true); stats.a1Collapsed++; }
        });
        logEvent({ decision: 'a1', collapsed: stats.a1Collapsed, sections: cp.sections.length });
      } catch (e) { logEvent({ decision: 'a1', error: String(e && e.message || e).slice(0, 120) }); }
    }, 400);
  }

  // ---------------------------------------------------------------------------
  // 17. Sofort-Bedienung: A1 kein Overlay + Warteschlange, B4 Preis bündeln, C14 ohne Klassen-Animation, D4 Reiter vorladen
  // ---------------------------------------------------------------------------
  const READ_M = /^(get_tab_content|get_lead_time|get_showleadtime|get_price|get_config_info|getTAA|getTaa|get_cost|get_carbon_footprint|get_catalog_data|get_in_app_status_data|upsellStateCheck|log_kibana|getData)$/;
  const QUEUE_M = /^update_configuration$/;
  let wrInflight = 0, wrSince = 0;          // laufende update_configuration (Schreibsperre)
  const ia = { cnt: 0, q: [], held: [], pricing: null, ver: 0, badge: null, st: null, opt: new Map(), t0: 0, idleT: false };
  let winScrollY = 0;
  W.addEventListener('scroll', () => { winScrollY = W.pageYOffset || 0; }, { passive: true });
  function iaBadge() {
    try {
      const d = W.document;
      if (!ia.badge) {
        if (!d.body) return;
        const b = d.createElement('div');
        b.className = 'ocafast-busy';
        b.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:2147483645;background:#01a982;color:#fff;font:12px/1.4 system-ui,Segoe UI,Arial,sans-serif;padding:3px 12px;border-radius:12px;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25);display:none';
        d.body.appendChild(b); ia.badge = b;
      }
      const n = Math.max(ia.cnt, wrInflight) + ia.q.length;
      const txt = n ? 'OCA is working…' + (ia.q.length ? ' (' + ia.q.length + ' queued)' : '') + (ia.held.length ? ' · your click follows' : '') : ia.pricing ? 'Prices update after your last click…' : '';
      if (!txt || (!act('ia1') && !ia.q.length && !ia.pricing)) { if (ia.badge.style.display !== 'none') ia.badge.style.display = 'none'; return; }
      if (ia.badge.textContent !== txt) ia.badge.textContent = txt;
      if (ia.badge.style.display === 'none') ia.badge.style.display = '';
    } catch (e) { /* nur Anzeige */ }
  }
  function iaKick() { if (ia.idleT) return; ia.idleT = true; NATIVE.setTimeout.call(W, () => { ia.idleT = false; iaIdle(); }, 0); }
  function iaIdle() {
    if (ia.cnt > 0 || wrInflight > 0) { iaBadge(); return; }
    if (ia.t0) { const d = now() - ia.t0; ia.t0 = 0; (stats.a1BusyMs = stats.a1BusyMs || []).push(r1(d)); if (stats.a1BusyMs.length > 200) stats.a1BusyMs.shift(); }
    iaFixOpt();
    if (ia.q.length) { const it = ia.q.shift(); stats.a1Sent = (stats.a1Sent || 0) + 1; try { ia.st.call(it.self, it.param, it.options); } catch (e) { logEvent({ decision: 'a1-error', error: String(e && e.message || e).slice(0, 200) }); } iaBadge(); return; }
    if (ia.pricing && (ia.pricing.force || ia.held.length || !inputActive(1200))) { iaPricingSend(); return; }
    if (ia.held.length && !ia.pricing) {
      const h = ia.held.shift();
      NATIVE.setTimeout.call(W, () => {
        try {
          const t = heldResolve(h);
          if (t) { stats.a1Replayed = (stats.a1Replayed || 0) + 1; t.click(); }
          else { stats.a1Dropped = (stats.a1Dropped || 0) + 1; if (stats.a1Dropped <= 10) logEvent({ decision: 'a1-dropped', target: h.sig, id: h.id, reason: 'Element nach Update nicht mehr gefunden' }); }
        } catch (e) { /* ignore */ }
        if (ia.held.length) iaKick();
      }, 0);
    }
    iaBadge();
  }
  function iaPricingSend() {
    const p = ia.pricing; ia.pricing = null;
    if (!p) return;
    stats.b4Sent = (stats.b4Sent || 0) + 1;
    try { ia.st.call(p.self, p.param, p.options); } catch (e) { /* wie Original */ }
    iaBadge();
  }
  // maui.blockUI: zählen statt Overlay (A1)
  function iaInstallBU() {
    const B = W.maui && W.maui.blockUI;
    if (!B || typeof B.show !== 'function') return false;
    if (B.__ocaA1) return true;
    const o = { show: B.show, hide: B.hide, forceHide: B.forceHide, isWaiting: B.isWaiting };
    const origWaiting = () => { try { return !!o.isWaiting.call(B); } catch (e) { return false; } };
    B.show = function (opt) {
      if (mode === 'off' || !act('ia1')) return o.show.apply(this, arguments);
      if (opt && opt.dontBlock) return undefined;
      if (!ia.cnt) ia.t0 = now();
      ia.cnt++; stats.a1Blocks = (stats.a1Blocks || 0) + 1;
      iaBadge();
      return undefined;
    };
    B.hide = function (opt) {
      if (origWaiting()) return o.hide.apply(this, arguments);
      if (opt && opt.dontBlock) return undefined;
      if (ia.cnt > 0) { ia.cnt--; if (!ia.cnt) iaKick(); }
      iaBadge();
      return undefined;
    };
    B.forceHide = function () {
      const r = origWaiting() ? o.forceHide.apply(this, arguments) : undefined;
      if (ia.cnt) { ia.cnt = 0; iaKick(); }
      iaBadge();
      return r;
    };
    B.isWaiting = function () { return ia.cnt > 0 || origWaiting(); };
    B.__ocaA1 = true;
    return true;
  }
  // maui.ajax.serverTransaction: Warteschlange (A1), Preis bündeln (B4), Versionszähler (D4)
  function iaInstallST() {
    const A = W.maui && W.maui.ajax;
    if (!A || typeof A.serverTransaction !== 'function') return false;
    if (A.serverTransaction.__ocaA1) return true;
    const o = A.serverTransaction;
    ia.st = o;
    const w = function (param, options) {
      const m = param && param.method;
      if (mode === 'off') return o.apply(this, arguments);
      if (m && !READ_M.test(m)) ia.ver++;
      if (m && QUEUE_M.test(m) && d4.running) { stats.d4Overlap = (stats.d4Overlap || 0) + 1; if (stats.d4Overlap <= 5) logEvent({ decision: 'd4-overlap', note: 'Änderung während Vorladen', tab: d4.running }); }
      if (m === 'enable_refresh_pricing' && act('b4') && menuReady) {
        stats.b4Deferred = (stats.b4Deferred || 0) + 1;
        ia.pricing = { self: this, param, options, t: now(), force: !!(ia.pricing && ia.pricing.force) };
        iaBadge(); return undefined;
      }
      if (m && QUEUE_M.test(m) && (wrInflight > 0 || ia.q.length || (act('ia1') && ia.cnt > 0))) {
        ia.q.push({ self: this, param, options });
        if (wrInflight > 0) { stats.w2Queued = (stats.w2Queued || 0) + 1; if (stats.w2Queued <= 10) logEvent({ decision: 'w2-queued', waitingMs: r1(now() - wrSince), queue: ia.q.length }); }
        else stats.a1Queued = (stats.a1Queued || 0) + 1;
        iaBadge(); return undefined;
      }
      return o.apply(this, arguments);
    };
    w.__ocaA1 = true;
    A.serverTransaction = w;
    return true;
  }
  // Klicks außerhalb des Menüs anhalten, solange OCA arbeitet; danach automatisch ausführen
  const A1_ALLOW = '#extended_overview_menu, #action_div, .popup-menu, #popup_textbox, [data-oca-fast-panel], .ui-dialog, [role="dialog"], dialog, .modal, ' +
    '.ui-dialog-titlebar-close, .close, [aria-label="Close"], .dropdown, .dropdown-menu, .ui-menu, .ui-autocomplete, .select2-container, input, textarea, select, label, ' +
    '.ocafast-busy, .tooltip, .ui-tooltip, .contextMenu, .context-menu-list';
  const wrBusy = () => wrInflight > 0 || ia.q.length > 0 || !!ia.pricing;
  W.addEventListener('click', (e) => {
    if (mode === 'off' || !act('ia1') || !e.isTrusted) return;
    if (!wrBusy()) return;
    const t = e.target;
    if (!t || !t.closest || t.closest(A1_ALLOW)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!ia.held.some((h) => h.el === t) && ia.held.length < 5) ia.held.push(heldDesc(t));
    stats.a1Held = (stats.a1Held || 0) + 1;
    if (ia.pricing) ia.pricing.force = true;
    iaBadge(); iaKick();
  }, true);
  // Sofort-Anzeige der angeklickten Menge (aus updateConfig), danach zählt das Modell
  function iaOpt(item, qty) {
    if (!act('ia1') || !item || !item.tr) return;
    if (lastMenuData && lastMenuData.options && lastMenuData.options.addon_mode) return;
    const td = item.tr.querySelector('td.item_qty');
    if (!td || !/^\s*\d*\s*$/.test(td.textContent)) return;
    ia.opt.set(item, td);
    td.textContent = String(qty);
    o1Mark(item.tr);
  }
  function iaFixOpt() {
    if (!ia.opt.size) return;
    ia.opt.forEach((td, item) => {
      try { if (td.isConnected && item.tr && item.tr.contains(td) && td.textContent !== String(item.selected_value)) td.textContent = String(item.selected_value); } catch (e) { /* ignore */ }
    });
    ia.opt.clear();
    o1Clear();
  }
  // C14: jQuery UI animateClass sofort (gleiche Reihenfolge add/remove/toggle, Callback wie Original)
  function c14Install() {
    const $ = W.jQuery, E = $ && $.effects;
    if (!E || typeof E.animateClass !== 'function') return false;
    if (E.animateClass.__oca) return true;
    const o = E.animateClass;
    const w = function (value, duration, easing, callback) {
      if (mode === 'off' || !act('c14') || !value) return o.apply(this, arguments);
      const sp = $.speed(duration, easing, callback);
      stats.c14Fast = (stats.c14Fast || 0) + 1;
      return this.each(function () {
        const el = $(this);
        if (value.add) el.addClass(value.add);
        if (value.remove) el.removeClass(value.remove);
        if (value.toggle) el.toggleClass(value.toggle);
        if (typeof sp.complete === 'function') { try { sp.complete.call(this); } catch (e) { /* wie Original */ } }
      });
    };
    w.__oca = true;
    E.animateClass = w;
    return true;
  }
  function popFast(div, list, pos) {
    if (mode === 'off' || !act('c14') || !div || !div[0] || !list || !list[0] || !pos) return false;
    const h = list[0].children.length * 26 + 8;
    const vt = winScrollY, vb = vt + (W.innerHeight || 800);
    let top = pos.top; const over = top + h - vb;
    if (over > 0) top -= Math.min(top - vt, over);
    pos.top = top;
    const st = div[0].style; st.top = top + 'px'; st.left = pos.left + 'px'; st.opacity = '1';
    stats.c14Pop = (stats.c14Pop || 0) + 1;
    return true;
  }
  // D4: Reiter-Inhalt vorladen
  const D4_TABS = /^(suisvc|bom)$/;
  const d4 = { params: {}, cache: {}, running: null, self: false, since: 0 };
  function d4Learn(params) {
    try { if (params && D4_TABS.test(params.tabId)) d4.params[params.tabId] = JSON.stringify(params); } catch (e) { /* ignore */ }
  }
  function d4Take(params) {
    try {
      const c = d4.cache[params.tabId]; if (!c) return null;
      delete d4.cache[params.tabId];
      if (c.key === JSON.stringify(params) && c.ver === ia.ver) { stats.d4Hit = (stats.d4Hit || 0) + 1; logEvent({ decision: 'd4-hit', tab: params.tabId, savedMs: c.ms }); return JSON.parse(c.json); }
      stats.d4Miss = (stats.d4Miss || 0) + 1; logEvent({ decision: 'd4-miss', tab: params.tabId, reason: c.key !== JSON.stringify(params) ? 'andere Parameter' : 'Konfiguration geändert' });
    } catch (e) { /* ignore */ }
    return null;
  }
  SI(() => {
    if (mode === 'off') return;
    // Notbremse A1: Zähler hängt, aber keine Anfrage läuft
    if (wrInflight > 0 && now() - wrSince > 45000 && netInflight === 0) { logEvent({ decision: 'w2-stuck', ms: r1(now() - wrSince) }); wrInflight = 0; iaKick(); }
    if (ia.cnt > 0 && ia.t0 && now() - ia.t0 > 45000 && netInflight === 0) { logEvent({ decision: 'a1-stuck', cnt: ia.cnt, ms: r1(now() - ia.t0) }); ia.cnt = 0; iaKick(); }
    if (ia.pricing && !ia.cnt && !ia.q.length && !inputActive(1200)) iaKick();
    if (d4.running && now() - d4.since > 60000) d4.running = null;
    if (!act('d4') || !menuReady || d4.running || ia.cnt || ia.q.length || ia.pricing || inputActive(4000)) return;
    for (const tab in d4.params) {
      const c = d4.cache[tab];
      if (c && c.ver === ia.ver) continue;
      const json = d4.params[tab], ver = ia.ver, t0 = now();
      d4.running = tab; d4.since = t0; d4.self = true;
      try {
        W.getServerData(JSON.parse(json), function (data) {
          d4.running = null;
          const ms = r1(now() - t0);
          if (ia.ver === ver && data) { try { d4.cache[tab] = { key: json, ver, json: JSON.stringify(data), ms }; stats.d4Stored = (stats.d4Stored || 0) + 1; } catch (e) { /* ignore */ } }
          logEvent({ decision: 'd4-prefetch', tab, ms, kept: ia.ver === ver });
        }, { dontBlock: true });
      } catch (e) { d4.running = null; }
      finally { d4.self = false; }
      break;
    }
  }, 1000);

  // ---------------------------------------------------------------------------
  // 18. Geisterfenster: hängengebliebene Tooltips entfernen (immer aktiv, außer Modus „aus“)
  //     jQuery UI .ui-tooltip (Übersichtsbaum: tooltipClass overview-tooltip) und OCA .kes-custom-tooltip
  // ---------------------------------------------------------------------------
  const ghostUi = W.document.getElementsByClassName('ui-tooltip');
  const ghostKes = W.document.getElementsByClassName('kes-custom-tooltip');
  const ghostMark = new WeakSet();
  const isHov = (el) => { try { return !!el && el.isConnected && el.matches(':hover'); } catch (e) { return false; } };
  const inOrHov = (el, target) => (target ? !!el && el.isConnected && el.contains(target) : isHov(el));
  function ghostAnchor(t) {
    if (!t.id) return null;
    try { return W.document.querySelector('[aria-describedby~="' + CSS.escape(t.id) + '"]'); } catch (e) { return null; }
  }
  function ghostAlive(t, target) {
    if (inOrHov(t, target)) return true;
    if (t.classList.contains('ui-tooltip')) return inOrHov(ghostAnchor(t), target);
    const hs = W.document.querySelectorAll('.hover-element:not(.kes-custom-tooltip)');
    for (let i = 0; i < hs.length; i++) if (inOrHov(hs[i], target)) return true;
    return false;
  }
  function ghostKill(t, why) {
    try { if (W.jQuery) W.jQuery(t).stop(true, true).remove(); else t.remove(); } catch (e) { try { t.remove(); } catch (e2) { /* ignore */ } }
    stats.ghostRemoved = (stats.ghostRemoved || 0) + 1;
    if (stats.ghostRemoved <= 5) logEvent({ decision: 'ghost-tooltip', why, cls: String(t.className || '').slice(0, 80) });
  }
  function ghostSweep(target, why) {
    if (mode === 'off' || (!ghostUi.length && !ghostKes.length)) return;
    const list = Array.from(ghostUi).concat(Array.from(ghostKes));
    for (const t of list) {
      if (!t.isConnected) continue;
      if (ghostAlive(t, target)) { ghostMark.delete(t); continue; }
      if (target || ghostMark.has(t)) ghostKill(t, why); else ghostMark.add(t);
    }
  }
  SI(() => { try { ghostSweep(null, 'nicht unter der Maus'); } catch (e) { /* ignore */ } }, 700);
  W.addEventListener('pointerdown', (e) => { try { if (e.isTrusted) ghostSweep(e.target, 'Klick woanders'); } catch (x) { /* ignore */ } }, true);
  // A1: angehaltenen Klick beschreiben, damit er auch nach einem Neuaufbau das richtige Element trifft
  function heldDesc(t) {
    const host = t.parentElement ? t.parentElement.closest('[id]') : null;
    const sel = t.tagName.toLowerCase() + Array.from(t.classList).filter((c) => !/^(hover|active|focus|ui-state-|selected|ocafast)/.test(c)).slice(0, 3).map((c) => '.' + CSS.escape(c)).join('');
    let idx = -1;
    if (!t.id && host) { try { idx = Array.prototype.indexOf.call(host.querySelectorAll(sel), t); } catch (e) { idx = -1; } }
    return { el: t, id: t.id || (host ? host.id : null), self: !!t.id, sel, idx, txt: (t.textContent || '').trim().slice(0, 40), sig: clickSigOf(t) };
  }
  function heldResolve(h) {
    if (h.el.isConnected) return h.el;
    if (!h.id) return null;
    const host = W.document.getElementById(h.id);
    if (!host) return null;
    if (h.self) return host;
    if (h.idx < 0) return null;
    try { const c = host.querySelectorAll(h.sel)[h.idx]; return c && (c.textContent || '').trim().slice(0, 40) === h.txt ? c : null; } catch (e) { return null; }
  }

  // Start: Hooks erst jetzt (alle Deklarationen stehen)
  if (mode !== 'off') installHook(); else { patchStatus = 'aus (Original)'; utilsStatus = 'aus'; }
  {
    const mine = W.__ocaFast;
    const dupCheck = () => {
      try {
        if (W.__ocaFast !== mine) {
          const other = (W.__ocaFast && W.__ocaFast.version) || '?';
          logEvent({ decision: 'duplicate-install', other });
          dupWarn(DUP_TEXT(VERSION, other));
        }
      } catch (e) { /* ignore */ }
    };
    ST(dupCheck, 0);
    if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', dupCheck, { once: true });
  }
  if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
  if (W.document.readyState === 'complete') startLogo(); else W.addEventListener('load', startLogo, { once: true });
  startUpdates();
})();
