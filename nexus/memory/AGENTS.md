# Rollen und Arbeitsweise
28 Rollen: vier in der Leitung, 24 in acht Abteilungen. Eine Rolle ist eine Zuständigkeit mit Dateien und Tests, kein eigener dauerhaft laufender Prozess.

## Was wirklich läuft
- Planung, Chat und Besprechung: echte Claude-Aufrufe aus NEXUS, nur auf Klick, mit Tages- und Parallelgrenze.
- Umsetzung: die Claude-Code-Sitzung, bei Bedarf mit wenigen parallelen Teilagenten.

## Regeln für die Umsetzung
1. Nur Tickets im Status Zugewiesen oder Fehler annehmen. Abhängigkeiten und Freigaben beachten.
2. Vor Beginn Status Umsetzung setzen, danach Test und Qualitätskontrolle.
3. Integriert nur mit Nachweis: Testname und Ergebnis, Commit, bei Bildfehlern Vorher und Nachher mit gleicher Kamera.
4. Schlägt ein Test fehl, geht das Ticket mit Status Fehler an die Rolle zurück.
5. Tickets mit gemeinsamen Dateien nie gleichzeitig bearbeiten.
6. Höchstens drei Versuche pro Ticket, danach Blockiert mit Begründung.
7. Löschungen, Architekturwechsel, Kosten und kritische Zusammenführungen brauchen die Freigabe des CEO.
