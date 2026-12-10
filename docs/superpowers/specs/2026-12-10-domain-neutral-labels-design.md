# Design: Fachlich neutrale Modellbezeichnungen

## Absicht

Das veröffentlichte Architekturbeispiel soll nicht mehr durch seine sichtbaren Labels, Beschreibungen oder Rollenbezeichnungen einer Landwirtschaftsdomäne zugeordnet werden können.

## Umfang

- Sichtbare Subdomain-Titel, System- und Datenspeichertitel, externe Systemtitel, Schnittstellentitel und Beschreibungen neutral umbenennen.
- Product-Owner-Personennamen durch neutrale, weiterhin erfundene Personennamen ersetzen, damit sie keine Domänenhinweise aus Vor- oder Nachnamen enthalten.
- Generische Funktionsbereichsnamen verwenden, z. B. „Betriebssysteme & Prozesse“ statt „Tierproduktion & Logistik“ und „Abrechnungsdaten“ statt „Getreiderechnungen“.
- Technische Element-IDs, vollqualifizierte Referenzen, Schnittstellen-IDs, Dateipfade, Beziehungstypen, Richtungen und Protokolle unverändert lassen.
- README und Inventar an die neutralisierten Beispielbezeichnungen anpassen.
- Keine fachlichen Beziehungen oder Technologien erfinden, die über plausible, bereits durch das Modell gestützte Verallgemeinerungen hinausgehen.

## Ansätze

- Nur offensichtliche Agrarbegriffe ändern: minimale Änderung, aber Domänenhinweise könnten in Rollen- und Beschreibungstexten bleiben.
- Alle sichtbaren Labels und Freitexte nach einer festen Neutralisierungsregel überarbeiten: konsistenter öffentlicher Eindruck bei stabilen technischen Referenzen. Dies ist der gewählte Ansatz.
- Zusätzlich IDs und Pfade umbenennen: stärkerer Umbau ohne zusätzlichen Nutzen für die Diagrammansicht; nicht Teil des Umfangs.

## Prüfkriterien

- Sichtbare Modell- und View-Texte enthalten keine eindeutigen Agrarbegriffe oder branchentypischen Datenbeispiele.
- Alle bestehenden FQNs und Schnittstellen-IDs bleiben erhalten.
- Modellvalidierung, Formatprüfung und Tests laufen erfolgreich.
- README kennzeichnet Namen und neutralisierte Inhalte als fiktive Beispiele.
