// SlaxxJAM – Done by IT-DUMMKOPFEN – GPL-3.0-or-later
// Help, info and history pages (German / English).
const GITHUB = 'https://github.com/IT-DUMMKOPFEN/SlaxxJAM';

function kbdRow(keys, de, en) { return { keys, de, en }; }
const SHORTCUTS = [
  kbdRow('Leertaste / Space', 'Abspielen / Pause', 'Play / pause'),
  kbdRow('Enter', 'Stopp und zurück zur Startposition (zweimal: an den Anfang)', 'Stop and back to the start position (twice: to the beginning)'),
  kbdRow('Pos1 / Home · Ende / End', 'An den Anfang / ans Song-Ende', 'To the beginning / to the end of the song'),
  kbdRow('← →', 'Abspielposition um eine Rasterweite verschieben', 'Move the playhead by one grid step'),
  kbdRow('↑ ↓', 'Spur auswählen', 'Select track'),
  kbdRow('S', 'Clips an der Abspielposition teilen', 'Split clips at the playhead'),
  kbdRow('R', 'Auswahl umkehren (rückwärts)', 'Reverse the selection'),
  kbdRow('N', 'Snap (Einrasten) an/aus', 'Snap on/off'),
  kbdRow('L', 'Loop an/aus', 'Loop on/off'),
  kbdRow('M', 'Metronom an/aus', 'Metronome on/off'),
  kbdRow('T', 'Tempo antippen (Tap)', 'Tap tempo'),
  kbdRow('F', 'Ganzen Song zeigen', 'Show the whole song'),
  kbdRow('+ / −', 'Zoom', 'Zoom'),
  kbdRow('Entf / Del · ⌫', 'Auswahl löschen', 'Delete the selection'),
  kbdRow('Esc', 'Auswahl aufheben / Dialog schließen', 'Clear selection / close dialog'),
  kbdRow('Strg/⌘ + Z · Y', 'Rückgängig · Wiederholen (auch Strg+Umschalt+Z)', 'Undo · redo (also Ctrl+Shift+Z)'),
  kbdRow('Strg/⌘ + C · X · V', 'Kopieren · Ausschneiden · Einfügen (an der Abspielposition, gewählte Spur)', 'Copy · cut · paste (at the playhead, selected track)'),
  kbdRow('Strg/⌘ + D', 'Duplizieren', 'Duplicate'),
  kbdRow('Strg/⌘ + A', 'Alles auswählen', 'Select all'),
  kbdRow('Strg/⌘ + ↑ ↓', 'Auswahl lauter / leiser (±1,5 dB)', 'Selection louder / quieter (±1.5 dB)'),
  kbdRow('Strg/⌘ + T', 'Spur hinzufügen', 'Add track'),
  kbdRow('Strg/⌘ + I', 'Samples importieren', 'Import samples'),
  kbdRow('Strg/⌘ + N · O · S', 'Neu · Öffnen · Speichern (mit Umschalt: Speichern unter)', 'New · open · save (with Shift: save as)'),
  kbdRow('Strg/⌘ + E', 'Exportieren', 'Export'),
  kbdRow('Strg/⌘ + Mausrad', 'Zoom an der Mausposition', 'Zoom at the mouse position'),
  kbdRow('Umschalt + Mausrad', 'Waagerecht scrollen', 'Scroll horizontally'),
  kbdRow('Alt + Mausrad', 'Spurhöhe ändern', 'Change track height'),
  kbdRow('F1', 'Hilfe', 'Help'),
];
const MOUSE = [
  kbdRow('Klick auf Clip', 'Auswählen (Strg/⌘: hinzufügen/entfernen, Umschalt: hinzufügen)', 'Select (Ctrl/⌘: toggle, Shift: add)'),
  kbdRow('Clip ziehen', 'Verschieben – auch auf andere Spuren', 'Move – also to other tracks'),
  kbdRow('Alt + Clip ziehen', 'Kopie ziehen', 'Drag a copy'),
  kbdRow('Umschalt beim Ziehen', 'Snap kurz aufheben (frei positionieren)', 'Temporarily bypass snap (free positioning)'),
  kbdRow('Linker/rechter Clip-Rand', 'Clip kürzen oder wieder verlängern', 'Trim the clip or extend it again'),
  kbdRow('Kleine Quadrate oben am Clip', 'Ein- und Ausblenden (Fade) ziehen', 'Drag fade in and fade out'),
  kbdRow('Ziehen auf leerer Fläche', 'Auswahlrahmen', 'Selection rectangle'),
  kbdRow('Doppelklick auf leere Fläche', 'Abspielposition dorthin', 'Move the playhead there'),
  kbdRow('Klick / Ziehen im Lineal', 'Abspielposition setzen / scrubben', 'Set the playhead / scrub'),
  kbdRow('Umschalt + Ziehen im Lineal', 'Loop-Bereich festlegen (Ränder danach verschiebbar)', 'Set the loop range (edges can be dragged later)'),
  kbdRow('Doppelklick im Lineal', '4-Takt-Loop ab diesem Takt', '4-bar loop from this bar'),
  kbdRow('Rechtsklick', 'Kontextmenü für Clip, Spur, Lineal oder Sample', 'Context menu for clip, track, ruler or sample'),
  kbdRow('Doppelklick auf Regler', 'Zurück auf den Standardwert', 'Reset to the default value'),
];

function shortcutTable(rows, lang) {
  return `<table><tr><th>${lang === 'de' ? 'Taste' : 'Key'}</th><th>${lang === 'de' ? 'Funktion' : 'Function'}</th></tr>${rows.map(r => `<tr><td><kbd>${esc(r.keys)}</kbd></td><td>${esc(r[lang])}</td></tr>`).join('')}</table>`;
}

function helpPages(lang) {
  if (lang === 'de') return [
    { title: 'Erste Schritte', html: `<h3>Willkommen bei SlaxxJAM</h3>
      <p>SlaxxJAM ist eine schlanke Musik-App im Stil großer DAWs (Digital Audio Workstations) wie Cubase, Logic Pro, Studio Pro oder Bitwig – bewusst schlicht gehalten, aber mit den Werkzeugen, die man zum Arrangieren von Samples und Loops wirklich braucht.</p>
      <h4>In fünf Schritten zum ersten Song</h4>
      <ol>
        <li><b>Samples holen:</b> Links im Browser auf <b>Importieren…</b> klicken oder WAV-, MP3-, FLAC- oder OGG-Dateien direkt aus dem Datei-Explorer/Finder auf eine Spur ziehen.</li>
        <li><b>Tempo:</b> Das erste Sample, das du auf eine Spur legst, bestimmt automatisch das Projekt-Tempo (Auto-BPM). Du kannst das Tempo jederzeit oben im BPM-Feld ändern, antippen (TAP) oder aus einem Sample übernehmen.</li>
        <li><b>Anordnen:</b> Weitere Samples auf die Spuren ziehen. Mit <b>Snap</b> rasten sie sauber auf Takte und Schläge oder an den Kanten anderer Samples ein.</li>
        <li><b>Bearbeiten:</b> Clip anklicken – unten im <b>Inspector</b> lassen sich Lautstärke, Ein-/Ausblenden, Umkehren und die Tempo-Anpassung einstellen.</li>
        <li><b>Speichern & Exportieren:</b> Mit <kbd>Strg+S</kbd> als <b>.sjam</b>-Projekt speichern und über <b>Export</b> als WAV, MP3 oder MP4-Video (720p) ausgeben.</li>
      </ol>
      <div class="tip">Tipp: Mit <kbd>Leertaste</kbd> spielst du ab, mit <kbd>L</kbd> schaltest du den Loop ein und mit <kbd>F</kbd> siehst du den ganzen Song.</div>` },
    { title: 'Die Oberfläche', html: `<h3>Die Oberfläche</h3>
      <h4>Obere Leiste</h4>
      <p>Neu, Öffnen, Speichern und Export · Rückgängig/Wiederholen · Transport (Anfang, Abspielen/Pause, Stopp, Loop, Metronom) · Positionsanzeige (Takt.Schlag.Tick und Zeit) · Tempo (BPM, TAP, Tempo aus Sample, Taktart) · Hilfe, Geschichte, Info, Einstellungen, Sprache und Tag-/Nachtmodus.</p>
      <h4>Werkzeugleiste</h4>
      <p><b>Snap</b> mit Rasterweite (Takt, 1/2, 1/4, 1/8, 1/16) · <b>Tempo-Anpassung</b> für das ganze Projekt · <b>Auto-BPM</b> · Teilen, Duplizieren, Löschen · Zoom und „Abspielposition folgen“ · Master-Lautstärke mit Pegelanzeige.</p>
      <h4>Browser (links)</h4>
      <p><b>Projekt</b> zeigt alle Samples des Projekts mit Länge, Nutzung und erkanntem Tempo. <b>Dateien</b> ist ein kleiner Datei-Browser mit Schnellzugriff auf Musik, persönlichen Ordner, Schreibtisch und Dokumente. Mit ▶ hörst du ein Sample vor.</p>
      <h4>Spuren und Timeline</h4>
      <p>Links die Spurköpfe (Name, Mute, Solo, Lautstärke, Panorama, Pegel), rechts die Timeline mit Lineal, Raster, Clips samt Wellenform, Loop-Bereich und roter Abspielposition. Unter den Spurköpfen fügst du mit <b>+</b> und <b>−</b> Spuren hinzu oder entfernst sie.</p>
      <h4>Inspector (unten)</h4>
      <p>Zeigt die Einstellungen des gewählten Clips. Sind mehrere Clips gewählt, gelten die Aktionen für alle.</p>` },
    { title: 'Samples importieren', html: `<h3>Samples importieren</h3>
      <p>SlaxxJAM liest <b>WAV, MP3, FLAC und OGG</b> (außerdem AIFF, M4A und Opus). Intern wird alles in 48 kHz / 32 Bit Fließkomma umgerechnet – so lassen sich Dateien mit unterschiedlichen Abtastraten problemlos mischen.</p>
      <h4>Wege zum Import</h4>
      <ul>
        <li><b>Importieren…</b> im Projekt-Browser (mehrere Dateien auf einmal möglich) – die Samples landen im Projekt, noch nicht auf einer Spur.</li>
        <li><b>Drag & Drop vom Desktop</b> direkt auf eine Spur – das Sample wird an der Mausposition (auf das Raster eingerastet) eingefügt. Mehrere Dateien werden hintereinander gelegt.</li>
        <li><b>Datei-Browser</b>: Datei auf eine Spur ziehen oder doppelklicken (fügt an der Abspielposition auf der gewählten Spur ein).</li>
        <li>Rechtsklick auf eine Spur → <b>Hier importieren…</b></li>
      </ul>
      <h4>Tempo-Erkennung</h4>
      <p>Beim Import erkennt SlaxxJAM das Tempo jedes Samples. Passt die Länge genau zu einer ganzen Anzahl Takte (typisch für Loops), wird das Tempo exakt daraus berechnet. Die BPM-Plakette im Browser ist <span style="color:var(--warn)">orange</span>, wenn die Erkennung unsicher ist. Per Rechtsklick kannst du das Tempo festlegen, halbieren, verdoppeln oder neu erkennen lassen.</p>
      <div class="tip">Bei Musik ohne festen Takt (Sprache, Flächen, Effekte) die Tempo-Anpassung für diesen Clip einfach ausschalten.</div>` },
    { title: 'Spuren', html: `<h3>Spuren</h3>
      <p>Ein neues Projekt startet mit <b>6 Spuren</b>. Mit <b>+</b> fügst du eine Spur unter der gewählten hinzu, mit <b>−</b> entfernst du die gewählte Spur – bis zu <b>32 Spuren</b> sind möglich.</p>
      <ul>
        <li><b>Name:</b> Doppelklick auf den Namen zum Umbenennen.</li>
        <li><b>M</b> (Mute) schaltet die Spur stumm, <b>S</b> (Solo) spielt nur Solo-Spuren. Strg+Klick auf S: nur diese Spur solo.</li>
        <li><b>Vol</b> regelt die Lautstärke (−60 bis +6 dB), <b>Pan</b> das Stereo-Panorama. Doppelklick setzt auf den Standardwert zurück.</li>
        <li>Klick auf den <b>Farbstreifen</b>: Farbe wählen, Spur verschieben oder löschen.</li>
        <li>Die Spurhöhe änderst du mit <kbd>Alt + Mausrad</kbd> oder in den Einstellungen.</li>
      </ul>` },
    { title: 'Clips bearbeiten', html: `<h3>Clips bearbeiten</h3>
      <p>Ein Sample auf einer Spur heißt <b>Clip</b>. Alle Bearbeitungen sind nicht-destruktiv – die Originaldatei bleibt immer unverändert.</p>
      <h4>Verschieben, kürzen, teilen</h4>
      <ul>
        <li><b>Verschieben:</b> Clip ziehen – auch auf andere Spuren. Mit <b>Snap</b> rastet er am Raster, an Kanten anderer Clips, an der Abspielposition und am Loop ein. <kbd>Umschalt</kbd> hebt das Einrasten kurz auf, <kbd>Alt</kbd> zieht eine Kopie.</li>
        <li><b>Kürzen:</b> Den linken oder rechten Rand ziehen. So lässt sich auch ein gekürzter Clip wieder verlängern.</li>
        <li><b>Teilen:</b> <kbd>S</kbd> teilt an der Abspielposition, Rechtsklick → <b>Hier teilen</b> an der Mausposition.</li>
        <li><b>Duplizieren</b> (<kbd>Strg+D</kbd>) setzt eine Kopie direkt hinter die Auswahl – ideal für Loops.</li>
      </ul>
      <h4>Lautstärke und Blenden</h4>
      <ul>
        <li><b>Lauter / Leiser:</b> Regler im Inspector, Plus/Minus-Knöpfe oder <kbd>Strg+↑/↓</kbd> (±1,5 dB).</li>
        <li><b>Normalisieren</b> hebt den lautesten Punkt des Clips auf −0,3 dB.</li>
        <li><b>Einblenden / Ausblenden:</b> die kleinen weißen Quadrate oben am Clip ziehen oder die Sekunden im Inspector eintragen. Die Knöpfe setzen bzw. entfernen eine Blende von einem Schlag.</li>
      </ul>
      <h4>Umkehren und Stumm</h4>
      <p><b>Umkehren</b> (<kbd>R</kbd>) spielt den Clip rückwärts. <b>Stumm</b> schaltet nur diesen Clip aus, ohne ihn zu löschen.</p>` },
    { title: 'Tempo & BPM', html: `<h3>Tempo & BPM</h3>
      <h4>Projekt-Tempo festlegen</h4>
      <ul>
        <li><b>Automatisch:</b> Ist <b>Auto-BPM</b> aktiv, übernimmt SlaxxJAM das Tempo des ersten Samples, das auf eine leere Timeline gelegt wird.</li>
        <li><b>Von Hand:</b> Wert ins BPM-Feld eintragen (20–400, auch Kommazahlen). Danach bleibt das Tempo fest, bis du Auto-BPM wieder einschaltest.</li>
        <li><b>TAP:</b> Mehrmals im Takt auf TAP klicken (oder <kbd>T</kbd> drücken).</li>
        <li><b>Zauberstab:</b> übernimmt das Tempo des gewählten Clips bzw. des ersten Samples.</li>
      </ul>
      <h4>Tempo-Anpassung ohne Tonhöhenänderung</h4>
      <p>Jeder Clip merkt sich sein <b>Original-BPM</b>. Ist <b>An BPM anpassen</b> eingeschaltet, wird der Clip per Time-Stretching auf das Projekt-Tempo gebracht – die <b>Tonhöhe bleibt dabei gleich</b>. Ein 125-BPM-Loop läuft in einem 100-BPM-Projekt also langsamer, klingt aber nicht tiefer.</p>
      <ul>
        <li>Der Schalter <b>Tempo-Anpassung</b> in der Werkzeugleiste schaltet die Funktion für das ganze Projekt ein oder aus.</li>
        <li>Im Inspector gibt es den Schalter <b>pro Clip</b>, dazu das Original-BPM mit ½ und 2× zum Korrigieren.</li>
        <li>Die Clip-Positionen werden in Takten und Schlägen gespeichert. Änderst du das Tempo, bleiben alle Clips auf ihrem Schlag.</li>
        <li>Die Berechnung läuft im Hintergrund (Anzeige unten in der Statusleiste). Verwendet wird <b>Signalsmith Stretch</b> in hoher Qualität.</li>
      </ul>
      <div class="tip">Je weiter das Projekt-Tempo vom Original abweicht, desto eher hört man das Stretching. Bis etwa ±20 % klingt es meist sehr natürlich.</div>` },
    { title: 'Abspielen, Loop & Metronom', html: `<h3>Abspielen, Loop & Metronom</h3>
      <ul>
        <li><kbd>Leertaste</kbd> startet und pausiert. <b>Stopp</b> (<kbd>Enter</kbd>) springt zur Startposition zurück, ein zweites Mal an den Anfang.</li>
        <li>Klick ins <b>Lineal</b> setzt die Abspielposition, Ziehen „scrubbt“.</li>
        <li><b>Loop:</b> Mit <kbd>Umschalt</kbd> im Lineal einen Bereich ziehen (oder Doppelklick für 4 Takte). Die grünen Ränder lassen sich verschieben, <kbd>L</kbd> schaltet den Loop an und aus.</li>
        <li><b>Metronom</b> (<kbd>M</kbd>) klickt auf jedem Schlag, betont auf der Eins. Es ist nur beim Abspielen zu hören, nicht im Export.</li>
        <li>Ist <b>Abspielposition folgen</b> aktiv, scrollt die Timeline mit.</li>
      </ul>` },
    { title: 'Speichern & Projekte', html: `<h3>Speichern & Projekte</h3>
      <p>SlaxxJAM speichert Projekte im eigenen Format <b>.sjam</b>. Beim ersten Speichern fragt SlaxxJAM, wie gespeichert werden soll:</p>
      <ul>
        <li><b>Samples einpacken:</b> alle Audiodateien kommen mit in die .sjam-Datei. Ideal zum Sichern und Weitergeben.</li>
        <li><b>Nur verknüpfen:</b> die .sjam-Datei merkt sich nur die Pfade (zusätzlich relativ zum Projekt). Klein, aber die Samples müssen erreichbar bleiben.</li>
      </ul>
      <p>Die Wahl kannst du dir merken lassen und in den Einstellungen wieder ändern. <b>Speichern unter</b>: Rechtsklick auf Speichern oder <kbd>Strg+Umschalt+S</kbd>.</p>
      <h4>Fehlende Samples</h4>
      <p>Findet SlaxxJAM ein verknüpftes Sample nicht mehr, erscheint es rot im Projekt-Browser. Rechtsklick → <b>Datei neu verknüpfen…</b> – alle Clips bleiben erhalten.</p>
      <p>Eine .sjam-Datei ist ein ZIP-Archiv mit <code>project.json</code> und dem Ordner <code>samples/</code>.</p>` },
    { title: 'Export', html: `<h3>Export</h3>
      <p>Über <b>Export</b> (<kbd>Strg+E</kbd>) wird der ganze Song oder nur der Loop-Bereich ausgegeben – mit genau demselben Klang wie beim Abspielen.</p>
      <h4>WAV</h4><p>16 Bit (mit Dither), 24 Bit oder 32 Bit Fließkomma, 44,1 oder 48 kHz.</p>
      <h4>MP3</h4><p>128 bis 320 kbit/s, mit Titel und Interpret als ID3-Tags.</p>
      <h4>MP4-Video (720p)</h4>
      <p>Ein Musikvideo mit 1280 × 720 Pixeln, 30 Bildern/s, H.264 und AAC-Ton:</p>
      <ul>
        <li><b>Hintergrund:</b> Farbverlauf aus zwei Farben oder ein eigenes Bild (abdunkelbar), dazu Titel, Interpret und optional das SlaxxJAM-Logo.</li>
        <li><b>Visualisierung:</b> Frequenz-Balken, Wellenform, Spektrum oder Stereo-Vektorskop – in deiner Farbe, mittig oder unten.</li>
        <li><b>Effekte:</b> Spiegeln, Puls im Takt (der Hintergrund „pumpt“ im Projekt-Tempo), Vignette, Filmkorn, Farbwechsel und Ein-/Ausblenden.</li>
      </ul>
      <p><b>Normalisieren</b> hebt den lautesten Punkt auf −0,3 dB. <b>Ausklang</b> hängt am Ende einige Sekunden an.</p>` },
    { title: 'Tastenkürzel & Maus', html: `<h3>Tastenkürzel</h3>${shortcutTable(SHORTCUTS, 'de')}<h3 style="margin-top:22px">Maus</h3>${shortcutTable(MOUSE, 'de')}<p class="muted small">Auf dem Mac gilt ⌘ statt Strg.</p>` },
    { title: 'Einstellungen & Audio', html: `<h3>Einstellungen & Audio</h3>
      <ul>
        <li><b>Audio-Ausgabe:</b> Standardgerät des Systems oder ein bestimmtes Gerät. SlaxxJAM rechnet intern mit 48 kHz und passt sich jeder Geräte-Abtastrate an.</li>
        <li><b>Tempo:</b> Auto-BPM und ob neue Clips automatisch an das Tempo angepasst werden.</li>
        <li><b>Speichern:</b> jedes Mal fragen, immer einpacken oder immer verknüpfen.</li>
        <li><b>Ansicht:</b> Abspielposition folgen, Tooltips, Spurhöhe, Sprache und Tag-/Nachtmodus.</li>
      </ul>` },
    { title: 'Probleme & Lösungen', html: `<h3>Probleme & Lösungen</h3>
      <h4>Ich höre nichts</h4><p>In den Einstellungen das richtige Ausgabegerät wählen. Prüfen, ob Spuren stummgeschaltet sind oder ein anderer Track auf Solo steht. Unten rechts in der Statusleiste erscheinen Audio-Fehler.</p>
      <h4>Ein Clip ist kurz stumm, nachdem ich das Tempo geändert habe</h4><p>Die Tempo-Anpassung wird im Hintergrund neu berechnet (Anzeige in der Statusleiste). Das dauert je nach Länge nur einen Moment.</p>
      <h4>Das Tempo wurde falsch erkannt</h4><p>Rechtsklick auf das Sample im Projekt-Browser → <b>Tempo halbieren/verdoppeln</b> oder <b>Tempo festlegen…</b>. Alle Clips dieses Samples übernehmen den Wert.</p>
      <h4>macOS: „App ist beschädigt“ oder lässt sich nicht öffnen</h4><p>SlaxxJAM ist nicht von Apple notarisiert. Einmalig im Terminal ausführen: <code>xattr -cr /Applications/SlaxxJAM.app</code></p>
      <h4>Linux: AppImage startet nicht</h4><p>Die Datei ausführbar machen (<code>chmod +x SlaxxJAM-*.AppImage</code>); bei älteren Systemen ggf. <code>libfuse2</code> installieren – oder das .deb-Paket verwenden.</p>
      <h4>Export bricht ab</h4><p>Genug freier Speicherplatz? Darf in den Zielordner geschrieben werden? Die genaue Fehlermeldung von ffmpeg wird angezeigt.</p>` },
  ];
  return [
    { title: 'Getting started', html: `<h3>Welcome to SlaxxJAM</h3>
      <p>SlaxxJAM is a lean music app in the style of big DAWs (digital audio workstations) such as Cubase, Logic Pro, Studio Pro or Bitwig – deliberately simple, but with the tools you really need to arrange samples and loops.</p>
      <h4>Your first song in five steps</h4>
      <ol>
        <li><b>Get samples:</b> click <b>Import…</b> in the browser on the left, or drag WAV, MP3, FLAC or OGG files from your file manager straight onto a track.</li>
        <li><b>Tempo:</b> the first sample you put on a track sets the project tempo automatically (Auto BPM). You can change it at any time in the BPM field, tap it (TAP) or take it from a sample.</li>
        <li><b>Arrange:</b> drag more samples onto the tracks. With <b>Snap</b> they lock neatly to bars and beats or to the edges of other samples.</li>
        <li><b>Edit:</b> click a clip – the <b>inspector</b> at the bottom offers volume, fade in/out, reverse and tempo matching.</li>
        <li><b>Save & export:</b> save as a <b>.sjam</b> project with <kbd>Ctrl+S</kbd> and render WAV, MP3 or an MP4 video (720p) via <b>Export</b>.</li>
      </ol>
      <div class="tip">Tip: <kbd>Space</kbd> plays, <kbd>L</kbd> switches the loop on and <kbd>F</kbd> shows the whole song.</div>` },
    { title: 'The interface', html: `<h3>The interface</h3>
      <h4>Top bar</h4>
      <p>New, open, save and export · undo/redo · transport (start, play/pause, stop, loop, metronome) · position display (bar.beat.tick and time) · tempo (BPM, TAP, tempo from sample, time signature) · help, history, about, settings, language and day/night mode.</p>
      <h4>Toolbar</h4>
      <p><b>Snap</b> with grid size (bar, 1/2, 1/4, 1/8, 1/16) · project-wide <b>tempo matching</b> · <b>Auto BPM</b> · split, duplicate, delete · zoom and “follow playhead” · master volume with level meter.</p>
      <h4>Browser (left)</h4>
      <p><b>Project</b> lists all samples of the project with length, usage and detected tempo. <b>Files</b> is a small file browser with quick access to Music, Home, Desktop and Documents. ▶ previews a sample.</p>
      <h4>Tracks and timeline</h4>
      <p>On the left the track headers (name, mute, solo, volume, pan, meter), on the right the timeline with ruler, grid, clips with waveforms, loop range and the red playhead. Use <b>+</b> and <b>−</b> below the track headers to add or remove tracks.</p>
      <h4>Inspector (bottom)</h4>
      <p>Shows the settings of the selected clip. With several clips selected, the actions apply to all of them.</p>` },
    { title: 'Importing samples', html: `<h3>Importing samples</h3>
      <p>SlaxxJAM reads <b>WAV, MP3, FLAC and OGG</b> (plus AIFF, M4A and Opus). Internally everything is converted to 48 kHz / 32-bit float, so files with different sample rates mix without problems.</p>
      <h4>Ways to import</h4>
      <ul>
        <li><b>Import…</b> in the project browser (several files at once) – the samples go into the project, not onto a track yet.</li>
        <li><b>Drag & drop from the desktop</b> straight onto a track – the sample is inserted at the mouse position (snapped to the grid). Several files are placed one after another.</li>
        <li><b>File browser:</b> drag a file onto a track or double click it (inserts at the playhead on the selected track).</li>
        <li>Right click a track → <b>Import here…</b></li>
      </ul>
      <h4>Tempo detection</h4>
      <p>SlaxxJAM detects the tempo of every sample on import. If the length matches a whole number of bars exactly (typical for loops), the tempo is calculated precisely from it. The BPM badge in the browser is <span style="color:var(--warn)">orange</span> when the detection is uncertain. Right click to set, halve, double or re-detect the tempo.</p>
      <div class="tip">For material without a steady beat (speech, pads, effects) simply switch tempo matching off for that clip.</div>` },
    { title: 'Tracks', html: `<h3>Tracks</h3>
      <p>A new project starts with <b>6 tracks</b>. <b>+</b> adds a track below the selected one, <b>−</b> removes the selected track – up to <b>32 tracks</b> are possible.</p>
      <ul>
        <li><b>Name:</b> double click the name to rename it.</li>
        <li><b>M</b> (mute) silences the track, <b>S</b> (solo) plays only solo tracks. Ctrl+click S: solo only this track.</li>
        <li><b>Vol</b> sets the volume (−60 to +6 dB), <b>Pan</b> the stereo position. Double click resets to the default.</li>
        <li>Click the <b>colour strip</b>: choose a colour, move or delete the track.</li>
        <li>Change the track height with <kbd>Alt + mouse wheel</kbd> or in the settings.</li>
      </ul>` },
    { title: 'Editing clips', html: `<h3>Editing clips</h3>
      <p>A sample on a track is called a <b>clip</b>. All edits are non-destructive – the original file is never changed.</p>
      <h4>Move, trim, split</h4>
      <ul>
        <li><b>Move:</b> drag the clip – also to other tracks. With <b>Snap</b> it locks to the grid, to the edges of other clips, to the playhead and to the loop. <kbd>Shift</kbd> bypasses snapping, <kbd>Alt</kbd> drags a copy.</li>
        <li><b>Trim:</b> drag the left or right edge. A trimmed clip can be extended again the same way.</li>
        <li><b>Split:</b> <kbd>S</kbd> splits at the playhead, right click → <b>Split here</b> at the mouse position.</li>
        <li><b>Duplicate</b> (<kbd>Ctrl+D</kbd>) puts a copy directly after the selection – perfect for loops.</li>
      </ul>
      <h4>Volume and fades</h4>
      <ul>
        <li><b>Louder / quieter:</b> slider in the inspector, plus/minus buttons or <kbd>Ctrl+↑/↓</kbd> (±1.5 dB).</li>
        <li><b>Normalize</b> raises the loudest point of the clip to −0.3 dB.</li>
        <li><b>Fade in / fade out:</b> drag the small white squares at the top of the clip or type the seconds into the inspector. The buttons add or remove a one-beat fade.</li>
      </ul>
      <h4>Reverse and mute</h4>
      <p><b>Reverse</b> (<kbd>R</kbd>) plays the clip backwards. <b>Mute</b> silences only this clip without deleting it.</p>` },
    { title: 'Tempo & BPM', html: `<h3>Tempo & BPM</h3>
      <h4>Setting the project tempo</h4>
      <ul>
        <li><b>Automatic:</b> with <b>Auto BPM</b> on, SlaxxJAM uses the tempo of the first sample placed on an empty timeline.</li>
        <li><b>Manual:</b> type a value into the BPM field (20–400, decimals allowed). The tempo then stays fixed until you switch Auto BPM on again.</li>
        <li><b>TAP:</b> click TAP several times in time (or press <kbd>T</kbd>).</li>
        <li><b>Magic wand:</b> takes the tempo of the selected clip or the first sample.</li>
      </ul>
      <h4>Tempo matching without pitch change</h4>
      <p>Every clip remembers its <b>original BPM</b>. With <b>Match BPM</b> switched on, the clip is time-stretched to the project tempo – <b>the pitch stays the same</b>. A 125 BPM loop in a 100 BPM project plays slower, but does not sound lower.</p>
      <ul>
        <li>The <b>Tempo match</b> switch in the toolbar turns the feature on or off for the whole project.</li>
        <li>The inspector has the switch <b>per clip</b>, plus the original BPM with ½ and 2× to correct it.</li>
        <li>Clip positions are stored in bars and beats. When you change the tempo, every clip stays on its beat.</li>
        <li>The calculation runs in the background (shown in the status bar). SlaxxJAM uses <b>Signalsmith Stretch</b> in high quality.</li>
      </ul>
      <div class="tip">The further the project tempo is from the original, the more audible the stretching becomes. Up to about ±20 % it usually sounds very natural.</div>` },
    { title: 'Playback, loop & metronome', html: `<h3>Playback, loop & metronome</h3>
      <ul>
        <li><kbd>Space</kbd> starts and pauses. <b>Stop</b> (<kbd>Enter</kbd>) jumps back to the start position, a second time to the beginning.</li>
        <li>Click the <b>ruler</b> to set the playhead, drag to scrub.</li>
        <li><b>Loop:</b> drag a range in the ruler with <kbd>Shift</kbd> (or double click for 4 bars). The green edges can be moved, <kbd>L</kbd> toggles the loop.</li>
        <li>The <b>metronome</b> (<kbd>M</kbd>) clicks on every beat with an accent on the one. It is only heard during playback, not in the export.</li>
        <li>With <b>follow playhead</b> on, the timeline scrolls along.</li>
      </ul>` },
    { title: 'Saving & projects', html: `<h3>Saving & projects</h3>
      <p>SlaxxJAM saves projects in its own <b>.sjam</b> format. The first time you save, SlaxxJAM asks how:</p>
      <ul>
        <li><b>Pack the samples:</b> all audio files go into the .sjam file. Ideal for backups and sharing.</li>
        <li><b>Link only:</b> the .sjam file only remembers the paths (also relative to the project). Small, but the samples must stay reachable.</li>
      </ul>
      <p>You can let SlaxxJAM remember the choice and change it later in the settings. <b>Save as</b>: right click the save button or <kbd>Ctrl+Shift+S</kbd>.</p>
      <h4>Missing samples</h4>
      <p>If a linked sample cannot be found, it shows up red in the project browser. Right click → <b>Relink file…</b> – all clips are kept.</p>
      <p>A .sjam file is a ZIP archive containing <code>project.json</code> and the folder <code>samples/</code>.</p>` },
    { title: 'Export', html: `<h3>Export</h3>
      <p><b>Export</b> (<kbd>Ctrl+E</kbd>) renders the whole song or just the loop range – with exactly the same sound as the playback.</p>
      <h4>WAV</h4><p>16 bit (dithered), 24 bit or 32-bit float, 44.1 or 48 kHz.</p>
      <h4>MP3</h4><p>128 to 320 kbit/s, with title and artist as ID3 tags.</p>
      <h4>MP4 video (720p)</h4>
      <p>A music video at 1280 × 720 pixels, 30 frames/s, H.264 with AAC audio:</p>
      <ul>
        <li><b>Background:</b> a two-colour gradient or your own image (can be darkened), plus title, artist and optionally the SlaxxJAM logo.</li>
        <li><b>Visualiser:</b> frequency bars, waveform, spectrum or stereo vectorscope – in your colour, centred or at the bottom.</li>
        <li><b>Effects:</b> mirror, pulse on the beat (the background “pumps” at the project tempo), vignette, film grain, colour cycle and fade in/out.</li>
      </ul>
      <p><b>Normalize</b> raises the loudest point to −0.3 dB. <b>Tail</b> adds a few seconds at the end.</p>` },
    { title: 'Shortcuts & mouse', html: `<h3>Keyboard shortcuts</h3>${shortcutTable(SHORTCUTS, 'en')}<h3 style="margin-top:22px">Mouse</h3>${shortcutTable(MOUSE, 'en')}<p class="muted small">On the Mac use ⌘ instead of Ctrl.</p>` },
    { title: 'Settings & audio', html: `<h3>Settings & audio</h3>
      <ul>
        <li><b>Audio output:</b> the system default or a specific device. SlaxxJAM works at 48 kHz internally and adapts to any device sample rate.</li>
        <li><b>Tempo:</b> Auto BPM and whether new clips are matched to the tempo automatically.</li>
        <li><b>Saving:</b> ask every time, always pack or always link.</li>
        <li><b>View:</b> follow playhead, tooltips, track height, language and day/night mode.</li>
      </ul>` },
    { title: 'Troubleshooting', html: `<h3>Troubleshooting</h3>
      <h4>I hear nothing</h4><p>Choose the right output device in the settings. Check whether tracks are muted or another track is soloed. Audio errors appear in the status bar at the bottom right.</p>
      <h4>A clip is silent for a moment after changing the tempo</h4><p>Tempo matching is recalculated in the background (shown in the status bar). Depending on the length this only takes a moment.</p>
      <h4>The tempo was detected wrongly</h4><p>Right click the sample in the project browser → <b>Halve/double tempo</b> or <b>Set tempo…</b>. All clips of that sample take over the value.</p>
      <h4>macOS: “app is damaged” or will not open</h4><p>SlaxxJAM is not notarized by Apple. Run once in the Terminal: <code>xattr -cr /Applications/SlaxxJAM.app</code></p>
      <h4>Linux: the AppImage does not start</h4><p>Make the file executable (<code>chmod +x SlaxxJAM-*.AppImage</code>); on older systems install <code>libfuse2</code> – or use the .deb package.</p>
      <h4>The export fails</h4><p>Is there enough free disk space? Can the target folder be written to? The exact error message from ffmpeg is shown.</p>` },
  ];
}

function infoPages(lang, info) {
  info = info || {};
  const de = lang === 'de';
  const sys = `<table>
    <tr><td>${de ? 'Version' : 'Version'}</td><td>SlaxxJAM ${esc(info.version || '')}</td></tr>
    <tr><td>${de ? 'System' : 'System'}</td><td>${esc(info.os || '')} · ${esc(info.arch || '')}</td></tr>
    <tr><td>Audio</td><td>${esc(info.device || '–')}${info.deviceRate ? ' · ' + info.deviceRate + ' Hz' : ''} · Engine 48 kHz / 32 Bit float</td></tr>
    <tr><td>FFmpeg</td><td>${esc(info.ffmpeg || '–')}</td></tr></table>`;
  const head = `<div class="infohead"><img src="assets/logo-256.png" alt=""><div><h3>Slaxx<b>JAM</b></h3>
    <div>${de ? 'Musik-App für Samples und Loops' : 'Music app for samples and loops'} · Version ${esc(info.version || '')}</div>
    <div class="muted">Done by IT-DUMMKOPFEN</div></div></div>`;
  const libs = [
    ['Tauri 2', 'MIT / Apache-2.0', 'https://tauri.app', de ? 'App-Gerüst (schlanke Desktop-App mit Web-Oberfläche)' : 'App framework (lean desktop app with web UI)'],
    ['Rust', 'MIT / Apache-2.0', 'https://www.rust-lang.org', de ? 'Programmiersprache der Audio-Engine' : 'Language of the audio engine'],
    ['cpal', 'Apache-2.0', 'https://github.com/RustAudio/cpal', de ? 'Audio-Ausgabe (WASAPI, CoreAudio, PulseAudio/ALSA)' : 'Audio output (WASAPI, CoreAudio, PulseAudio/ALSA)'],
    ['Signalsmith Stretch', 'MIT', 'https://signalsmith-audio.co.uk/code/stretch/', de ? 'Time-Stretching ohne Tonhöhenänderung' : 'Time-stretching without pitch change'],
    ['FFmpeg', 'GPL', 'https://ffmpeg.org', de ? 'Decoder für alle Formate, MP3- (LAME) und MP4-Export (x264, AAC), Video-Visualisierung' : 'Decoding of all formats, MP3 (LAME) and MP4 export (x264, AAC), video visualiser'],
    ['hound', 'Apache-2.0', 'https://github.com/ruuda/hound', de ? 'WAV schreiben' : 'Writing WAV'],
    ['zip', 'MIT', 'https://github.com/zip-rs/zip2', de ? 'Projektformat .sjam' : '.sjam project format'],
    ['arc-swap, serde, base64', 'MIT / Apache-2.0', 'https://crates.io', de ? 'Hilfsbibliotheken' : 'Helper libraries'],
  ];
  return [
    { title: de ? 'Über SlaxxJAM' : 'About SlaxxJAM', html: `${head}
      <p>${de ? 'SlaxxJAM gehört zur Slaxx-Familie von IT-DUMMKOPFEN (SlaxxCUT, SlaxxREC, SlaxxPAINT, SlaxxTV, SlaxxFM …). Die App ist bewusst schlicht, aber semiprofessionell: Samples und Loops importieren, auf bis zu 32 Spuren anordnen, im Tempo anpassen ohne die Tonhöhe zu ändern und als WAV, MP3 oder Musikvideo exportieren.' : 'SlaxxJAM is part of the Slaxx family by IT-DUMMKOPFEN (SlaxxCUT, SlaxxREC, SlaxxPAINT, SlaxxTV, SlaxxFM …). The app is deliberately simple yet semi-professional: import samples and loops, arrange them on up to 32 tracks, match them to the tempo without changing their pitch and export WAV, MP3 or a music video.'}</p>
      <h4>${de ? 'Funktionen' : 'Features'}</h4>
      <ul>
        <li>${de ? 'Import von WAV, MP3, FLAC, OGG (sowie AIFF, M4A, Opus)' : 'Import of WAV, MP3, FLAC, OGG (plus AIFF, M4A, Opus)'}</li>
        <li>${de ? '6 Spuren zum Start, erweiterbar mit + und − bis 32 Spuren, mit Mute, Solo, Lautstärke, Panorama und Pegel' : '6 tracks to start with, expandable with + and − up to 32 tracks, with mute, solo, volume, pan and meters'}</li>
        <li>${de ? 'Wellenformen, Snap an Raster und Sample-Kanten (abschaltbar)' : 'Waveforms, snap to grid and sample edges (can be switched off)'}</li>
        <li>${de ? 'BPM manuell, per TAP oder automatisch aus dem ersten Sample; Tempo-Erkennung für jedes Sample' : 'BPM manual, by TAP or automatically from the first sample; tempo detection for every sample'}</li>
        <li>${de ? 'Tempo-Anpassung ohne Tonhöhenänderung – global und pro Clip schaltbar' : 'Tempo matching without pitch change – switchable globally and per clip'}</li>
        <li>${de ? 'Ein-/Ausblenden, lauter/leiser, normalisieren, umkehren, teilen, duplizieren, kopieren, Loop, Metronom, Rückgängig' : 'Fade in/out, louder/quieter, normalize, reverse, split, duplicate, copy, loop, metronome, undo'}</li>
        <li>${de ? 'Export als WAV, MP3 und MP4 (720p) mit Visualisierung und Video-Effekten' : 'Export as WAV, MP3 and MP4 (720p) with visualiser and video effects'}</li>
        <li>${de ? 'Eigenes Projektformat .sjam (Samples eingepackt oder verknüpft)' : 'Own .sjam project format (samples packed or linked)'}</li>
        <li>${de ? 'Deutsch und Englisch, Tag- und Nachtmodus' : 'German and English, day and night mode'}</li>
      </ul>
      <h4>${de ? 'Systeminformationen' : 'System information'}</h4>${sys}
      <h4>${de ? 'Projektseite' : 'Project page'}</h4>
      <p><a data-url="${GITHUB}">${GITHUB}</a></p>
      <p class="muted">© IT-DUMMKOPFEN · ${de ? 'Lizenz' : 'License'}: GNU GPL v3.0 ${de ? 'oder neuer' : 'or later'}</p>` },
    { title: de ? 'Technik' : 'Technology', html: `<h3>${de ? 'So funktioniert SlaxxJAM' : 'How SlaxxJAM works'}</h3>
      <ul>
        <li>${de ? '<b>Oberfläche:</b> HTML, CSS und JavaScript in einem schlanken Tauri-Fenster – die Timeline wird auf einem Canvas gezeichnet.' : '<b>Interface:</b> HTML, CSS and JavaScript in a lean Tauri window – the timeline is drawn on a canvas.'}</li>
        <li>${de ? '<b>Audio-Engine:</b> in Rust. Gemischt wird mit 48 kHz in 32 Bit Fließkomma; die Ausgabe wird bei Bedarf auf die Abtastrate des Geräts umgerechnet. Das Projekt wird ohne Sperren (lock-free) an den Audio-Thread übergeben, damit es nicht knackt.' : '<b>Audio engine:</b> written in Rust. Mixing runs at 48 kHz in 32-bit float; the output is converted to the device sample rate if needed. The project is handed to the audio thread lock-free so nothing crackles.'}</li>
        <li>${de ? '<b>Tempo-Erkennung:</b> Einsatz-Hüllkurve (Onsets) und Autokorrelation; passt die Dateilänge auf ganze Takte, wird das Tempo daraus exakt berechnet.' : '<b>Tempo detection:</b> onset envelope and autocorrelation; if the file length fits whole bars, the tempo is calculated exactly from it.'}</li>
        <li>${de ? '<b>Time-Stretching:</b> Signalsmith Stretch – die gestreckten Versionen werden im Hintergrund berechnet und zwischengespeichert.' : '<b>Time-stretching:</b> Signalsmith Stretch – stretched versions are calculated in the background and cached.'}</li>
        <li>${de ? '<b>Export:</b> derselbe Mixer wie beim Abspielen; MP3 und MP4 entstehen mit dem mitgelieferten FFmpeg.' : '<b>Export:</b> the same mixer as for playback; MP3 and MP4 are created with the bundled FFmpeg.'}</li>
      </ul>` },
    { title: de ? 'Lizenzen' : 'Licenses', html: `<h3>${de ? 'Verwendete Software' : 'Software used'}</h3>
      <table><tr><th>${de ? 'Komponente' : 'Component'}</th><th>${de ? 'Lizenz' : 'License'}</th><th>${de ? 'Wofür' : 'Used for'}</th></tr>
      ${libs.map(l => `<tr><td><a data-url="${l[2]}">${esc(l[0])}</a></td><td>${esc(l[1])}</td><td>${esc(l[3])}</td></tr>`).join('')}</table>
      <p>${de ? 'SlaxxJAM selbst steht unter der <b>GNU General Public License v3.0</b> (oder neuer). Du darfst die App frei nutzen, weitergeben und verändern, solange Änderungen ebenfalls unter der GPL veröffentlicht werden. Der Quelltext liegt auf GitHub.' : 'SlaxxJAM itself is licensed under the <b>GNU General Public License v3.0</b> (or later). You may use, share and modify the app freely as long as modifications are published under the GPL as well. The source code is on GitHub.'}</p>
      <p class="muted small">${de ? 'Das mitgelieferte FFmpeg ist ein statischer GPL-Build (u. a. mit libx264 und LAME).' : 'The bundled FFmpeg is a static GPL build (including libx264 and LAME).'}</p>` },
  ];
}

function historyPages(lang) {
  const de = lang === 'de';
  const ev = (y, txt) => `<div class="ev"><span class="yr">${y}</span>${txt}</div>`;
  if (de) return [
    { title: 'Überblick', html: `<h3>Vom Tonband zur DAW</h3>
      <p>Programme wie Cubase, Logic Pro, Studio Pro, Samplitude oder Bitwig nennt man <b>DAW</b> – <i>Digital Audio Workstation</i>. Sie vereinen, was früher ein ganzes Tonstudio war: Mehrspur-Tonbandmaschine, Mischpult, Effektgeräte und Notenblatt. Bis dahin war es ein langer Weg – über Großrechner, Heimcomputer wie den Commodore 64 und den Atari ST bis zum Laptop von heute.</p>
      <h4>Die großen Etappen</h4>
      <ol>
        <li><b>Computer machen Klang</b> (1950er–1970er) – erste Experimente an Großrechnern.</li>
        <li><b>MIDI und Sequenzer</b> (1983–1990) – Heimcomputer steuern Synthesizer.</li>
        <li><b>Audio auf der Festplatte</b> (1989–1996) – der Computer nimmt echten Klang auf.</li>
        <li><b>Das virtuelle Studio</b> (1996–2003) – Plug-ins, Loops und Tempo-Anpassung.</li>
        <li><b>DAWs für alle</b> (2004–2013) – günstig, kostenlos, mobil.</li>
        <li><b>Heute</b> – Cloud, Linux, KI-Werkzeuge.</li>
      </ol>
      <div class="tip">Viele Ideen, die heute selbstverständlich sind, stammen aus den 1980ern: Das waagerechte Arrangier-Fenster mit Spuren untereinander – so wie in SlaxxJAM – führte Cubase 1989 auf dem Atari ST ein.</div>` },
    { title: '1950er–1980: Die Anfänge', html: `<h3>Computer machen Klang</h3>
      <div class="timeline-h">
        ${ev('ab 1948', 'In Paris schneidet Pierre Schaeffer Geräusche auf Schallplatte und Tonband zu Musik zusammen („Musique concrète“). Schneiden, Kleben, Rückwärtsabspielen und Loops – die Grundideen jeder heutigen Audio-Bearbeitung – entstehen hier von Hand.')}
        ${ev('1957', 'Max Mathews erzeugt an den Bell Labs mit seinem Programm <b>MUSIC</b> erstmals Klänge mit einem Computer. Die Berechnung von wenigen Sekunden dauert damals sehr lange.')}
        ${ev('1970er', 'Digitale Synthesizer und erste digitale Aufnahmesysteme entstehen – allerdings zum Preis eines Hauses und nur für große Studios und Universitäten.')}
        ${ev('1979', 'Der <b>Fairlight CMI</b> aus Australien kommt auf den Markt: ein Sampler mit Bildschirm und Lichtgriffel. Mit seinem späteren Sequenzer „Page R“ wird er zum Vorbild für musikalische Bildschirm-Arbeit – genutzt von Stars wie Peter Gabriel.')}
      </div>` },
    { title: '1983–1990: MIDI & Sequenzer', html: `<h3>MIDI und die ersten Sequenzer</h3>
      <div class="timeline-h">
        ${ev('1983', 'Der <b>MIDI</b>-Standard wird vorgestellt. Ab jetzt können Synthesizer, Drumcomputer und Computer verschiedener Hersteller miteinander „sprechen“.')}
        ${ev('1984', 'In Hamburg gründen Karl Steinberg und Manfred Rürup die Firma <b>Steinberg</b>. Ihr erstes Programm <b>Pro-16</b> läuft auf dem <b>Commodore 64</b> – ein 16-Spur-MIDI-Sequenzer für den Heimcomputer.')}
        ${ev('1985', 'Der <b>Atari ST</b> erscheint – mit eingebauten MIDI-Buchsen. Er wird für Jahre der Standard-Computer in Tonstudios.')}
        ${ev('1986', 'Steinberg bringt <b>Pro-24</b> für den Atari ST heraus.')}
        ${ev('1987', 'Bei <b>C-Lab</b> (Hamburg) entsteht <b>Creator</b>, 1988 folgt <b>Notator</b> mit Notendarstellung. In den USA erscheint <b>Cakewalk</b> für MS-DOS-PCs.')}
        ${ev('1987', 'Auf dem <b>Amiga</b> erscheint der <b>Ultimate Soundtracker</b> von Karsten Obarski – der Urahn der Tracker (ProTracker, später FastTracker 2 und Impulse Tracker), mit denen die Demoszene ihre Musik baut.')}
        ${ev('1989', '<b>Cubase</b> erscheint für den Atari ST. Sein Arrangier-Fenster – Spuren untereinander, Blöcke („Parts“) auf einer waagerechten Zeitachse – prägt bis heute fast jede DAW.')}
      </div>` },
    { title: '1989–1996: Audio auf der Festplatte', html: `<h3>Der Computer nimmt echten Klang auf</h3>
      <div class="timeline-h">
        ${ev('1989', 'Digidesign stellt <b>Sound Tools</b> für den Apple Macintosh vor: Stereo-Aufnahme und Bearbeitung direkt auf der Festplatte.')}
        ${ev('1991', 'Daraus wird <b>Pro Tools</b> – bald der Standard in professionellen Studios. Steinberg zeigt mit <b>Cubase Audio</b>, dass MIDI und Audio in einem Programm zusammenwachsen.')}
        ${ev('1992', 'Die Firma SEK’D aus Dresden veröffentlicht <b>Samplitude</b> – zuerst für den <b>Amiga</b>, später für Windows. Ehemalige C-Lab-Entwickler gründen <b>Emagic</b>; 1993 erscheint <b>Logic</b> (zunächst „Notator Logic“).')}
        ${ev('1993/94', 'Die Berliner Firma <b>MAGIX</b> wird gegründet und bringt 1994 den <b>Music Maker</b> heraus. Die Idee: Musik aus fertigen Bausteinen (Loops) zusammensetzen – auch ohne Vorkenntnisse. Der Music Maker wird zu einem der meistverkauften Musikprogramme.')}
        ${ev('1994/95', 'FastTracker 2 (1994) und Impulse Tracker (1995) bringen die Tracker-Musik auf den PC.')}
      </div>` },
    { title: '1996–2003: Das virtuelle Studio', html: `<h3>Plug-ins, Loops und Tempo-Anpassung</h3>
      <div class="timeline-h">
        ${ev('1996', 'Steinberg führt mit <b>Cubase VST</b> die <b>VST-Schnittstelle</b> ein: Effekte (und ab 1999 auch Instrumente) laufen als Software-„Plug-ins“ im Computer. Hall, Kompressor und Synthesizer brauchen kein eigenes Gerät mehr.')}
        ${ev('1997', '<b>ASIO</b> von Steinberg sorgt für kurze Verzögerungszeiten zwischen Computer und Soundkarte. In Belgien erscheint <b>FruityLoops</b> von Image-Line – ab 2003 heißt es <b>FL Studio</b>.')}
        ${ev('1998', '<b>ACID</b> von Sonic Foundry passt Loops automatisch an Tempo und Tonart des Songs an. Genau diese Idee – Samples einfach hinlegen, und sie passen ins Tempo – steckt auch in SlaxxJAM.')}
        ${ev('2000', '<b>Reason</b> (Propellerhead, Schweden) bildet ein komplettes Geräte-Rack mit Kabeln am Bildschirm nach. Der kostenlose Audio-Editor <b>Audacity</b> erscheint.')}
        ${ev('2001', 'In Berlin erscheint <b>Ableton Live</b>: Mit „Warping“ werden Audiodateien in Echtzeit ans Tempo angepasst, die „Session-Ansicht“ macht den Computer zum Live-Instrument.')}
        ${ev('2002', '<b>Apple</b> kauft Emagic. Aus Logic wird <b>Logic Pro</b> – seitdem nur noch für den Mac.')}
      </div>` },
    { title: '2004–2013: DAWs für alle', html: `<h3>Günstig, kostenlos, mobil</h3>
      <div class="timeline-h">
        ${ev('2004', 'Apple legt jedem neuen Mac <b>GarageBand</b> bei – Millionen Menschen machen damit ihre ersten Songs. Yamaha übernimmt Steinberg.')}
        ${ev('ab 2005', 'Das freie <b>Ardour</b> bringt eine vollwertige DAW auf Linux.')}
        ${ev('2006', '<b>REAPER</b> von Cockos erscheint – schlank, günstig und extrem anpassbar. Entwickler Justin Frankel hatte zuvor schon Winamp geschrieben.')}
        ${ev('2009', '<b>PreSonus Studio One</b> kommt auf den Markt, entwickelt in Hamburg von ehemaligen Steinberg-Leuten. Es setzt auf schnelles Arbeiten per Drag & Drop.')}
        ${ev('2011', 'GarageBand gibt es auch fürs iPad – Musikmachen auf dem Tablet wird alltäglich.')}
        ${ev('2013', 'Logic Pro X erscheint. Gibson kauft Cakewalk; 2017 wird SONAR eingestellt, 2018 rettet BandLab das Programm und verschenkt es als „Cakewalk by BandLab“.')}
      </div>` },
    { title: 'Seit 2014: Heute', html: `<h3>Cloud, Linux und KI</h3>
      <div class="timeline-h">
        ${ev('2014', 'Ehemalige Ableton-Entwickler veröffentlichen in Berlin <b>Bitwig Studio</b> – mit flexiblen Modulatoren und Unterstützung für Windows, macOS und <b>Linux</b>.')}
        ${ev('2010er', 'DAWs wandern in den Browser (z. B. BandLab, Soundtrap) – gemeinsam an einem Song arbeiten, egal wo man ist.')}
        ${ev('2020er', 'Moderne Time-Stretching-Verfahren wie <b>Signalsmith Stretch</b> werden als freie Software veröffentlicht. KI-Werkzeuge trennen fertige Songs in Gesang, Bass und Schlagzeug („Stem Separation“) oder helfen beim Mastering.')}
        ${ev('2021', 'Der Gitarrenhersteller Fender kauft PreSonus.')}
        ${ev('2025', 'Boris FX übernimmt Samplitude, Sequoia und Music Studio von MAGIX; der Music Maker bleibt bei MAGIX.')}
        ${ev('2026', 'Seit Januar heißt <b>Studio One</b> nun <b>Fender Studio Pro</b> (Version 8).')}
      </div>` },
    { title: 'Programme im Vergleich', html: `<h3>Bekannte Musikprogramme</h3>
      <table>
        <tr><th>Programm</th><th>Seit</th><th>Herkunft</th><th>Typisch dafür</th></tr>
        <tr><td>Cubase</td><td>1989</td><td>Steinberg, Hamburg</td><td>Arrangier-Fenster, VST, ASIO</td></tr>
        <tr><td>Pro Tools</td><td>1991</td><td>Digidesign / Avid, USA</td><td>Studio-Standard für Aufnahme und Mischung</td></tr>
        <tr><td>Samplitude</td><td>1992</td><td>SEK’D / MAGIX, heute Boris FX</td><td>Hohe Klangqualität, Mastering, Objekt-Bearbeitung</td></tr>
        <tr><td>Logic Pro</td><td>1993</td><td>Emagic, seit 2002 Apple</td><td>Riesige Klangbibliothek, nur Mac</td></tr>
        <tr><td>Music Maker</td><td>1994</td><td>MAGIX, Berlin</td><td>Musik aus Loops – ideal für Einsteiger</td></tr>
        <tr><td>FL Studio</td><td>1997</td><td>Image-Line, Belgien</td><td>Pattern-Sequenzer, beliebt bei Beat-Produzenten</td></tr>
        <tr><td>Ableton Live</td><td>2001</td><td>Ableton, Berlin</td><td>Warping, Live-Auftritte, Session-Ansicht</td></tr>
        <tr><td>GarageBand</td><td>2004</td><td>Apple</td><td>Kostenlos für Mac und iPad</td></tr>
        <tr><td>REAPER</td><td>2006</td><td>Cockos, USA</td><td>Schlank, günstig, sehr anpassbar</td></tr>
        <tr><td>Studio Pro (Studio One)</td><td>2009</td><td>PreSonus / Fender</td><td>Schnelles Drag & Drop</td></tr>
        <tr><td>Bitwig Studio</td><td>2014</td><td>Bitwig, Berlin</td><td>Modulation, läuft auch unter Linux</td></tr>
        <tr><td>Ardour</td><td>2005</td><td>Freie Software</td><td>Open Source, Linux</td></tr>
        <tr><td>SlaxxJAM</td><td>2026</td><td>IT-DUMMKOPFEN</td><td>Schlank, frei, Loops im Tempo – mit Musikvideo-Export</td></tr>
      </table>
      <h4>Was SlaxxJAM davon übernimmt</h4>
      <ul>
        <li>Das Arrangier-Fenster mit Spuren untereinander (Cubase, 1989)</li>
        <li>Musik aus Bausteinen zusammensetzen (Music Maker, 1994)</li>
        <li>Loops automatisch ins Tempo bringen (ACID 1998, Ableton Live 2001)</li>
        <li>Schnelles Drag & Drop direkt aus dem Datei-Explorer (Studio One / Studio Pro)</li>
        <li>Freie Software für alle Systeme, auch Linux (Ardour, Bitwig)</li>
      </ul>` },
  ];
  return [
    { title: 'Overview', html: `<h3>From tape to the DAW</h3>
      <p>Programs like Cubase, Logic Pro, Studio Pro, Samplitude or Bitwig are called <b>DAWs</b> – <i>digital audio workstations</i>. They combine what used to be an entire recording studio: multitrack tape machine, mixing desk, effects units and sheet music. Getting there was a long road – via mainframes, home computers like the Commodore 64 and the Atari ST, to today’s laptop.</p>
      <h4>The big milestones</h4>
      <ol>
        <li><b>Computers make sound</b> (1950s–1970s) – first experiments on mainframes.</li>
        <li><b>MIDI and sequencers</b> (1983–1990) – home computers control synthesizers.</li>
        <li><b>Audio on the hard disk</b> (1989–1996) – the computer records real sound.</li>
        <li><b>The virtual studio</b> (1996–2003) – plug-ins, loops and tempo matching.</li>
        <li><b>DAWs for everyone</b> (2004–2013) – affordable, free, mobile.</li>
        <li><b>Today</b> – cloud, Linux, AI tools.</li>
      </ol>
      <div class="tip">Many ideas we take for granted come from the 1980s: the horizontal arrange window with tracks stacked below each other – just like in SlaxxJAM – was introduced by Cubase on the Atari ST in 1989.</div>` },
    { title: '1950s–1980: Beginnings', html: `<h3>Computers make sound</h3>
      <div class="timeline-h">
        ${ev('from 1948', 'In Paris, Pierre Schaeffer edits noises on discs and tape into music (“musique concrète”). Cutting, splicing, reversing and looping – the core ideas of every audio editor today – are born here by hand.')}
        ${ev('1957', 'At Bell Labs, Max Mathews produces sound with a computer for the first time using his program <b>MUSIC</b>. Computing just a few seconds takes a very long time.')}
        ${ev('1970s', 'Digital synthesizers and the first digital recording systems appear – at the price of a house and only for large studios and universities.')}
        ${ev('1979', 'The Australian <b>Fairlight CMI</b> arrives: a sampler with a screen and a light pen. With its later “Page R” sequencer it becomes the model for making music on a screen – used by stars like Peter Gabriel.')}
      </div>` },
    { title: '1983–1990: MIDI & sequencers', html: `<h3>MIDI and the first sequencers</h3>
      <div class="timeline-h">
        ${ev('1983', 'The <b>MIDI</b> standard is introduced. From now on synthesizers, drum machines and computers from different makers can “talk” to each other.')}
        ${ev('1984', 'In Hamburg, Karl Steinberg and Manfred Rürup found <b>Steinberg</b>. Their first program, <b>Pro-16</b>, runs on the <b>Commodore 64</b> – a 16-track MIDI sequencer for the home computer.')}
        ${ev('1985', 'The <b>Atari ST</b> is released – with built-in MIDI ports. For years it becomes the standard computer in recording studios.')}
        ${ev('1986', 'Steinberg releases <b>Pro-24</b> for the Atari ST.')}
        ${ev('1987', '<b>C-Lab</b> (Hamburg) creates <b>Creator</b>, followed in 1988 by <b>Notator</b> with score display. In the USA, <b>Cakewalk</b> appears for MS-DOS PCs.')}
        ${ev('1987', 'On the <b>Amiga</b>, Karsten Obarski’s <b>Ultimate Soundtracker</b> appears – the ancestor of the trackers (ProTracker, later FastTracker 2 and Impulse Tracker) the demo scene uses to make its music.')}
        ${ev('1989', '<b>Cubase</b> is released for the Atari ST. Its arrange window – tracks stacked vertically, blocks (“parts”) on a horizontal timeline – still shapes almost every DAW today.')}
      </div>` },
    { title: '1989–1996: Audio on disk', html: `<h3>The computer records real sound</h3>
      <div class="timeline-h">
        ${ev('1989', 'Digidesign presents <b>Sound Tools</b> for the Apple Macintosh: stereo recording and editing directly on the hard disk.')}
        ${ev('1991', 'It turns into <b>Pro Tools</b> – soon the standard in professional studios. With <b>Cubase Audio</b>, Steinberg shows that MIDI and audio grow together in one program.')}
        ${ev('1992', 'SEK’D from Dresden releases <b>Samplitude</b> – first for the <b>Amiga</b>, later for Windows. Former C-Lab developers found <b>Emagic</b>; <b>Logic</b> follows in 1993 (first called “Notator Logic”).')}
        ${ev('1993/94', 'The Berlin company <b>MAGIX</b> is founded and releases <b>Music Maker</b> in 1994. The idea: build music from ready-made building blocks (loops) – no prior knowledge needed. Music Maker becomes one of the best-selling music programs.')}
        ${ev('1994/95', 'FastTracker 2 (1994) and Impulse Tracker (1995) bring tracker music to the PC.')}
      </div>` },
    { title: '1996–2003: The virtual studio', html: `<h3>Plug-ins, loops and tempo matching</h3>
      <div class="timeline-h">
        ${ev('1996', 'With <b>Cubase VST</b>, Steinberg introduces the <b>VST interface</b>: effects (and from 1999 instruments too) run as software “plug-ins” inside the computer. Reverb, compressor and synthesizer no longer need their own box.')}
        ${ev('1997', 'Steinberg’s <b>ASIO</b> brings low latency between computer and sound card. In Belgium, Image-Line releases <b>FruityLoops</b> – from 2003 it is called <b>FL Studio</b>.')}
        ${ev('1998', 'Sonic Foundry’s <b>ACID</b> automatically matches loops to the tempo and key of the song. Exactly this idea – just drop samples in and they fit the tempo – is also at the heart of SlaxxJAM.')}
        ${ev('2000', '<b>Reason</b> (Propellerhead, Sweden) recreates a complete rack of devices with cables on screen. The free audio editor <b>Audacity</b> appears.')}
        ${ev('2001', '<b>Ableton Live</b> is released in Berlin: “warping” matches audio files to the tempo in real time, and the “session view” turns the computer into a live instrument.')}
        ${ev('2002', '<b>Apple</b> buys Emagic. Logic becomes <b>Logic Pro</b> – Mac only from then on.')}
      </div>` },
    { title: '2004–2013: DAWs for everyone', html: `<h3>Affordable, free, mobile</h3>
      <div class="timeline-h">
        ${ev('2004', 'Apple includes <b>GarageBand</b> with every new Mac – millions of people make their first songs with it. Yamaha takes over Steinberg.')}
        ${ev('from 2005', 'The free <b>Ardour</b> brings a full DAW to Linux.')}
        ${ev('2006', 'Cockos releases <b>REAPER</b> – lean, affordable and extremely customisable. Its developer Justin Frankel had already written Winamp.')}
        ${ev('2009', '<b>PreSonus Studio One</b> is released, developed in Hamburg by former Steinberg people. It focuses on fast drag & drop work.')}
        ${ev('2011', 'GarageBand arrives on the iPad – making music on a tablet becomes everyday life.')}
        ${ev('2013', 'Logic Pro X is released. Gibson buys Cakewalk; SONAR is discontinued in 2017, and in 2018 BandLab rescues the program and gives it away as “Cakewalk by BandLab”.')}
      </div>` },
    { title: 'Since 2014: Today', html: `<h3>Cloud, Linux and AI</h3>
      <div class="timeline-h">
        ${ev('2014', 'Former Ableton developers release <b>Bitwig Studio</b> in Berlin – with flexible modulators and support for Windows, macOS and <b>Linux</b>.')}
        ${ev('2010s', 'DAWs move into the browser (e.g. BandLab, Soundtrap) – working on a song together, wherever you are.')}
        ${ev('2020s', 'Modern time-stretching methods such as <b>Signalsmith Stretch</b> are published as free software. AI tools split finished songs into vocals, bass and drums (“stem separation”) or help with mastering.')}
        ${ev('2021', 'Guitar maker Fender buys PreSonus.')}
        ${ev('2025', 'Boris FX takes over Samplitude, Sequoia and Music Studio from MAGIX; Music Maker stays with MAGIX.')}
        ${ev('2026', 'Since January, <b>Studio One</b> is called <b>Fender Studio Pro</b> (version 8).')}
      </div>` },
    { title: 'Programs compared', html: `<h3>Well-known music programs</h3>
      <table>
        <tr><th>Program</th><th>Since</th><th>Origin</th><th>Known for</th></tr>
        <tr><td>Cubase</td><td>1989</td><td>Steinberg, Hamburg</td><td>Arrange window, VST, ASIO</td></tr>
        <tr><td>Pro Tools</td><td>1991</td><td>Digidesign / Avid, USA</td><td>Studio standard for recording and mixing</td></tr>
        <tr><td>Samplitude</td><td>1992</td><td>SEK’D / MAGIX, now Boris FX</td><td>Sound quality, mastering, object editing</td></tr>
        <tr><td>Logic Pro</td><td>1993</td><td>Emagic, Apple since 2002</td><td>Huge sound library, Mac only</td></tr>
        <tr><td>Music Maker</td><td>1994</td><td>MAGIX, Berlin</td><td>Music from loops – ideal for beginners</td></tr>
        <tr><td>FL Studio</td><td>1997</td><td>Image-Line, Belgium</td><td>Pattern sequencer, popular with beat makers</td></tr>
        <tr><td>Ableton Live</td><td>2001</td><td>Ableton, Berlin</td><td>Warping, live performance, session view</td></tr>
        <tr><td>GarageBand</td><td>2004</td><td>Apple</td><td>Free for Mac and iPad</td></tr>
        <tr><td>REAPER</td><td>2006</td><td>Cockos, USA</td><td>Lean, affordable, very customisable</td></tr>
        <tr><td>Studio Pro (Studio One)</td><td>2009</td><td>PreSonus / Fender</td><td>Fast drag & drop</td></tr>
        <tr><td>Bitwig Studio</td><td>2014</td><td>Bitwig, Berlin</td><td>Modulation, also runs on Linux</td></tr>
        <tr><td>Ardour</td><td>2005</td><td>Free software</td><td>Open source, Linux</td></tr>
        <tr><td>SlaxxJAM</td><td>2026</td><td>IT-DUMMKOPFEN</td><td>Lean, free, loops in tempo – with music video export</td></tr>
      </table>
      <h4>What SlaxxJAM borrows</h4>
      <ul>
        <li>The arrange window with stacked tracks (Cubase, 1989)</li>
        <li>Building music from blocks (Music Maker, 1994)</li>
        <li>Matching loops to the tempo automatically (ACID 1998, Ableton Live 2001)</li>
        <li>Fast drag & drop straight from the file manager (Studio One / Studio Pro)</li>
        <li>Free software for every system, including Linux (Ardour, Bitwig)</li>
      </ul>` },
  ];
}

function docPages(kind, lang, info) {
  if (kind === 'info') return infoPages(lang, info);
  if (kind === 'history') return historyPages(lang);
  return helpPages(lang);
}
