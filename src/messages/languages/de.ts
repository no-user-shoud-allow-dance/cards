import { ErrorCode } from "#lib/core/errors";
import { BOX_COUNT, BOX_ROMANS } from "#lib/core/learning/leitner";
import type { Messages } from "../messages";

/** German (default locale). */
export const de: Messages = {
    errors: {
        [ErrorCode.TITLE_EMPTY]: "Der Titel darf nicht leer sein.",
        [ErrorCode.TITLE_TOO_LONG]: "Der Titel ist zu lang (maximal 100 Zeichen).",
        [ErrorCode.FOLDER_INVALID]: "Der Ordnername darf kein „/“ oder „\\“ enthalten.",
        [ErrorCode.FOLDER_TOO_LONG]: "Der Ordnername ist zu lang (maximal 60 Zeichen).",
        [ErrorCode.FOLDER_RESERVED_PREFIX]:
            "Ordner dürfen nicht mit „#“ beginnen – „#“ ist den Spezial-Ordnern vorbehalten.",
        [ErrorCode.META_VALUE_TOO_LONG]: "Ein Metadaten-Feld ist zu lang.",
        [ErrorCode.SLUG_INVALID]: "Die Stapel-ID ist ungültig.",
        [ErrorCode.PARSE_MISSING_TITLE]: "Keine H1-Überschrift gefunden.",
        [ErrorCode.PARSE_MISSING_SEPARATOR]:
            "Kein „ - “ gefunden – erwartet wird „Vorderseite - Rückseite“.",
        [ErrorCode.PARSE_EMPTY_SIDE]: "Leere Vorder- oder Rückseite.",
        [ErrorCode.PARSE_INVALID_IMAGE_URL]:
            "Ungültige Bild-URL – nur https:// und kkimg: sind erlaubt, bei kkimg: mit Alternativtext.",
        [ErrorCode.PARSE_TOO_MANY_IMAGES]: "Mehr als ein Bild pro Karte – nur eines erlaubt.",
        [ErrorCode.PARSE_UNTERMINATED_FRONTMATTER]:
            "Der Metadaten-Block („--- … ---“) ist nicht abgeschlossen.",
        [ErrorCode.PARSE_UNKNOWN_DECK_TYPE]:
            "Unbekannter Stapeltyp – erlaubt sind „latin“, „greek“, „english“.",
        [ErrorCode.PARSE_TAG_TOO_LONG]: "Ein Tag ist zu lang (maximal 24 Zeichen).",
        [ErrorCode.SPAN_INVALID]: "Ungültige Textformatierung.",
        [ErrorCode.HINT_INVALID]: "Ungültiger Hinweis-Bereich.",
        [ErrorCode.EPOCH_INVALID]: "Ungültiger Zeitstempel.",
        [ErrorCode.DAY_KEY_INVALID]: "Ungültiges Datums-Format.",
        [ErrorCode.BOX_OUT_OF_RANGE]: "Ungültige Box.",
        [ErrorCode.EMPTY_ARRAY]: "Die Liste darf nicht leer sein.",
        [ErrorCode.LINK_UNKNOWN_KIND]: "Unbekannter Link-Typ.",
        [ErrorCode.LINK_INVALID_ENCODING]: "Der Link ist beschädigt oder ungültig.",
        [ErrorCode.LINK_PAYLOAD_TOO_LARGE]:
            "Der Stapel ist zu groß für einen Link – bitte als Server-Link teilen.",
        [ErrorCode.LINK_BAD_SHAPE]: "Der Link enthält ungültige Daten.",
        [ErrorCode.SHARE_ID_INVALID]: "Die Server-Link-ID ist ungültig.",
        [ErrorCode.SHARE_KEY_INVALID]: "Der Server-Link-Schlüssel ist ungültig.",
        [ErrorCode.SHARE_UNSUPPORTED_CIPHER]:
            "Dieses Verschlüsselungsformat wird nicht unterstützt.",
        [ErrorCode.SHARE_DECRYPT_FAILED]:
            "Entschlüsselung fehlgeschlagen – Link oder Schlüssel ist falsch.",
        [ErrorCode.SESSION_EMPTY]: "Keine Karten in dieser Lernrunde.",
        [ErrorCode.SESSION_NOT_IN_PROGRESS]: "Die Lernrunde ist nicht aktiv.",
    },

    UI: {
        deck: "Stapel",
        card: "Karte",
        cardsSeen: (seen, total) => `${seen}/${total} Karten gesehen`,
        overviewSeen: "In der Übersicht gesehen",
        learnedOf: (learned, total) => `${learned}/${total} gelernt`,
        overview: "Überblick",
        cramSession: "Lernrunde",
        box: "Box",
        lapse: "Fehler",
        streak: (n) => `Serie: ${n} richtige Antworten`,
        hint: "Hinweis",
        context: "Kontext",
        tags: "Tags",
        deckType: "Stapeltyp",
        setKind: "Set",
        continueLearning: "Weiter lernen",
        hideFromContinue: "Aus »Weiter lernen« ausblenden",
        showInContinue: "Wieder in »Weiter lernen« anzeigen",
        excludedFromContinue: "Aus »Weiter lernen« ausgeblendet",
        pin: "Anheften",
        unpin: "Lösen",
        deckHasErrors:
            "Dieser Stapel enthält Fehler – Teilen und Drucken sind erst nach der Behebung möglich.",
        draftAllCards: "Alle Karten",
        draftNoCards: "Dieser Stapel enthält noch keine Karten.",
        saveDraft: "Entwurf speichern",
        saveDraftBody: "Wähle einen Ordner, in dem der Stapel gespeichert werden soll.",
        newFolder: "Neuer Ordner",
        newFolderName: "Name des neuen Ordners",
        pairing: "Geräte koppeln",
        host: "Host",
        join: "Beitreten",
        serverLink: "Server-Link",
        moonButton: "Schlafen legen",
        mooned: "Diese Karte schläft jetzt.",
        wake: "Aufwecken",
        moonBox: "Mond-Box",
        editCardTitle: "Karte bearbeiten",
        editCardLineLabel: "Kartenzeile",
        pairingConsentTitle: "Wirklich mit diesem Gerät verbinden?",
        pairingConsentBody:
            "Nur verbinden, wenn du den Link selbst erzeugt hast. Ein fremder Link kann Geräte koppeln, die sich gegenseitig alle Stapel schicken.",
        pairingConsentConfirm: "Ja, verbinden",
        pairingConsentCancel: "Abbrechen",
        importTitle: "Stapel importieren",
        progressNoDeck: "Kein Stapel mit passendem Inhalt für diesen Fortschritt gefunden.",
        shareDeck: "Stapel teilen",
        syncProgress: "Synchronisieren",
        both: "Beides",
        loadingDecks: "Stapel werden geladen …",
        loadingDeck: "Stapel wird geladen …",
        busySaving: "Wird gespeichert …",
        busyDecrypting: "Wird entschlüsselt …",
        busyCreating: "Wird angelegt …",
        busyEncrypting: "Wird verschlüsselt …",
        boxLabel: (box) => (box >= BOX_COUNT ? "Gelernt" : (BOX_ROMANS[box - 1] ?? String(box))),
        countCards: (n) =>
            n === 0
                ? "Keine Karten"
                : `${n} ${new Intl.PluralRules("de").select(n) === "one" ? "Karte" : "Karten"}`,
        studyTime: (ms) => {
            const totalSeconds = Math.round(ms / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            if (hours > 0) return `${hours} Std ${minutes} Min`;
            if (minutes > 0) return `${minutes} Min ${seconds} Sek`;
            return `${seconds} Sek`;
        },
        deckTypeLabel: (type) =>
            type === "greek" ? "Altgriechisch" : type === "latin" ? "Latein" : "Englisch",
        draftName: (n) => `Draft-${n}`,
        pureMode: "Pur-Modus",
        pureModeDefault: "Pur-Modus – Standard für neue Stapel",
        pureModeMixedHint: "Standardmäßig aus",
        reverseLearning: "Umgekehrt lernen",
        directionLabel: (reversed) => `Richtung: ${reversed ? "umgekehrt" : "normal"}`,
        languageSection: "Sprache",
        languageDe: "Deutsch",
        languageEn: "English",
        printCard: "Karte",
        printNumber: "Nr.",
        printFront: "Vorderseite",
        printBack: "Rückseite",
        printContext: "Kontext",
        printImage: "Bild",
        printLearnField: "Lernfeld",
        printTitle: "Stapel drucken",
        printCount: (cards) => `${cards} werden gedruckt.`,
        printEmpty: "Keine Karten zum Drucken – alle Karten sind ausgeblendet.",
        printOptionsLabel: "Druckoptionen",
        printGroupContent: "Inhalt",
        printGroupTable: "Tabelle",
        printGroupPage: "Seite",
        printGroupStyles: "Formatierung",
        printGroupHide: "Ausblenden",
        printShowContext: "Kontext anzeigen",
        printShowImages: "Bilder anzeigen",
        printShowTags: "Tags anzeigen",
        printShowTitle: "Titel anzeigen",
        printShowHeader: "Kopfzeile anzeigen",
        printShowNumbers: "Nummerierung anzeigen",
        printZebra: "Abwechselnde Zeilenfarben",
        printShowBorders: "Rahmenlinien anzeigen",
        printPaperRows: "Lernpapier (Lernfeld rechts, 50 %)",
        printWatermark: "Wasserzeichen (Favicon + „NSC“)",
        printRenderStyles: "Formatierung rendern",
        printHideMooned: "Schlafende Karten ausblenden",
        boxCountsAria: "Karten pro Box",
        heroTitle: "Lernen, das bleibt.",
        heroText:
            "NSC ist dein Karteikasten fürs Vokabellernen – lokal auf diesem Gerät, ohne Konto, mit Spaced Repetition nach Leitner.",
        heroCardBack: "(zu) lernen",
        heroFlipHint: "Karte umdrehen",
        foldersHeading: "Ordner",
        foldersSubtitle: "Wähle einen Stapel zum Lernen.",
        draftsHeading: "Entwürfe",
        draftBadge: "Entwurf",
        archiveHeading: "Archiv",
        deckCountLabel: (n) => (n === 1 ? "1 Stapel" : `${n} Stapel`),
        createDeck: "Stapel erstellen",
        docsCardTitle: "Dokumentation",
        docsCardText:
            "So funktioniert NSC – einfach erklärt, inklusive technischem Hintergrund für Entwickler:innen.",
        emptyHome: "Keine Stapel gefunden.",
        emptyHomeAction: "Lade einen eigenen Stapel hoch",
        emptyDeck: "Dieser Stapel enthält keine Karten.",
        emptyNoCards: "Keine Karten verfügbar.",
        editorSourceLabel: "Markdown",
        editorPreviewLabel: "Vorschau",
        previewWaitsForValid: "Die Vorschau erscheint, sobald der Stapel fehlerfrei ist.",
        errorsCount: (n) => `${n} Fehler`,
        pureModeState: (on) => (on ? "an" : "aus"),
        saveAction: "Speichern",
        folderChooseTitle: "Ordner wählen",
        folderChooseHint: (deckName) =>
            `Der Stapel „${deckName}“ wird in diesem Ordner gespeichert.`,
        saveBlocked: "Der Stapel enthält noch Fehler – bitte zuerst beheben.",
        saveFailed: "Der Stapel konnte nicht gespeichert werden.",
        unsavedChangesTitle: "Ungespeicherte Änderungen",
        unsavedChangesHint:
            "Deine Änderungen sind noch nicht gespeichert. Wenn du den Editor verlässt, gehen sie verloren.",
        discardAndLeave: "Verwerfen und verlassen",
        keepEditing: "Weiter bearbeiten",
        sectionLearning: "Lernstand",
        sectionSyncSettings: "Sync & Einstellungen",
        editorSourceAria: "Stapel-Markdown bearbeiten",
        editorPreviewAria: "Vorschau",
        formatAction: "Formatieren",
        formatTitle: "Markdown formatieren (Leerzeilen um den Titel, Leerzeichen am Zeilenende)",

        /* ── Lokale Bilder (kkimg:) ── */
        localImages: "Lokale Bilder",
        imageInsert: "Bild",
        imageTooLarge: "Das Bild ist zu groß (maximal 2 MB).",
        imageUnsupported: "Dieses Bildformat wird nicht unterstützt.",
        imageNotTransferred: "Enthält lokale Bilder, die nicht mit übertragen werden.",
        imageFallbackAvailable: "Auf anderen Geräten wird der Alternativtext angezeigt.",
        imageStorageUnavailable: "Lokale Bilder sind in diesem Browser nicht verfügbar.",

        updateAvailable: "Neue Version verfügbar",
        updateAction: "Aktualisieren",

        /* ── Generic actions & shared labels ── */
        close: "Schließen",
        back: "Zurück",
        cancel: "Abbrechen",
        confirm: "Bestätigen",
        share: "Teilen",
        edit: "Bearbeiten",
        print: "Drucken",
        copy: "Kopieren",
        cards: "Karten",
        openSettings: "Einstellungen öffnen",
        toHomeAria: "NSC – zur Startseite",
        imageUnavailable: "Bild nicht verfügbar",
        frontSide: "Vorderseite",
        backSide: "Rückseite",

        /* ── Deck actions ── */
        rename: "Umbenennen",
        delete: "Löschen",
        deleteConfirm: "Wirklich löschen?",
        changeFolder: "Ordner ändern",
        changeFolderAria: (folder) => `Ordner ändern: ${folder}`,
        folderMoveHint: (deckName) => `„${deckName}“ wird in diesen Ordner verschoben.`,
        renameDeck: "Stapel umbenennen",
        renameDeckAria: (name) => `Stapel umbenennen: ${name}`,
        newDeckName: "Neuer Name des Stapels",
        archive: "Archivieren",
        unarchive: "Aus dem Archiv holen",

        /* ── Stapel umbenennen (/rename) ── */
        renameTitle: "Stapel umbenennen",
        renameSubtitle:
            "Benenne mehrere Stapel in einem Rutsch um. Fortschritt und Ordner bleiben erhalten.",
        renameSaveAll: "Alle Änderungen speichern",
        renameSaved: "Gespeichert.",

        /* ── Stapel verwalten (/manage) ── */
        manageTitle: "Stapel verwalten",
        manageSubtitle:
            "Stapel auswählen und gemeinsam umbenennen, verschieben, archivieren oder löschen.",
        manageSelectAll: "Alle auswählen",
        manageClearSelection: "Auswahl aufheben",
        manageSelectedCount: (n) => `${n} ausgewählt`,
        manageRenamePattern: "Umbenennen nach Muster",
        managePatternPrefix: "Präfix",
        managePatternSuffix: "Suffix",
        managePatternFind: "Ersetzen",
        managePatternReplace: "Ersetzen durch",
        manageMoveHint: (n) =>
            n === 1
                ? "Dieser Stapel wird in diesen Ordner verschoben."
                : `Diese ${n} Stapel werden in diesen Ordner verschoben.`,
        manageDraftHint: "Entwürfe können nicht verschoben oder archiviert werden.",
        manageArchivedHint:
            "Archivierte Stapel können nicht verschoben werden – hole sie vorher aus dem Archiv.",
        manageDeleteTitle: (n) => `${n} Stapel löschen?`,
        manageDeleteBody:
            "Das Löschen lässt sich nicht rückgängig machen. Stapel, die in Sets Mitglied sind, verschwinden aus ihren Sets.",

        /* ── Sets ── */
        setsHeading: "Sets",
        setsSubtitle: "Mehrere Stapel zu einem Set bündeln und gemeinsam lernen.",
        newSet: "Neues Set",
        setNameLabel: "Name des Sets",
        setCreateAction: "Set erstellen",
        setCreateTypeHint: "Ein Set enthält nur Stapel eines Typs.",
        setDeckCount: (n) => (n === 1 ? "1 Stapel" : `${n} Stapel`),
        setEmpty: "Dieses Set enthält noch keine Stapel.",
        setNotFound: "Set nicht gefunden.",
        setCardsInSet: "Stapel im Set",
        setAddDecks: "Stapel hinzufügen",
        setRenameAria: (name) => `Set umbenennen: ${name}`,
        setDeleteConfirm: "Set wirklich löschen?",

        /* ── Folder pages (/folder/[name]) ── */
        openFolderPage: (folder) => `Ordner-Seite öffnen: ${folder}`,
        renameFolder: "Ordner umbenennen",
        renameFolderName: "Neuer Ordnername",
        deleteFolder: "Ordner löschen",
        deleteFolderTitle: (folder) => `Ordner „${folder}“ löschen?`,
        deleteFolderBody: (n) => `Alle ${n} Stapel wandern in den Ordner „Eigene“.`,
        emptyFolderPage: "Kein Stapel in diesem Ordner.",

        /* ── Drag & Drop auf der Startseite ── */
        deckMoved: (deck, folder) => `„${deck}“ wurde nach „${folder}“ verschoben.`,
        dropMoveHint: "Zum Verschieben hier ablegen",

        /* ── Study controls & flashcard arias ── */
        flip: "Umdrehen",
        next: "Weiter",
        wrong: "Falsch",
        right: "Richtig",
        revealFirst: "Erst umdrehen",
        showAnswer: "Antwort anzeigen",
        showFront: "Vorderseite anzeigen",
        nextCard: "Nächste Karte",

        /* ── Typing mode (cram) ── */
        typingMode: "Tipp-Modus",
        typingToggle: "Tippen",
        typedCorrect: "Richtig",
        typedClose: "Fast richtig",
        typedWrong: "Leider falsch",
        typeAnswerLabel: "Antwort eingeben",

        /* ── Session completion ── */
        doneTitle: "Fertig!",
        doneAllLearned: "Alle Karten sind gelernt oder aktuell nicht verfügbar.",
        backToDeck: "Zurück zum Stapel",
        overviewDoneTitle: "Übersicht abgeschlossen",
        overviewDoneText: (total) =>
            `Alle ${total} Karten wurden angesehen. Starte jetzt den Lernmodus, um Antworten zu bewerten.`,
        startStudy: "Lernmodus starten",
        studyTimeTotal: (time) => `Lernzeit gesamt: ${time}`,

        /* ── Deck page ── */
        ctaViewCards: "Karten ansehen",
        ctaContinue: "Weiterlernen",
        skipOverview: "Übersicht überspringen",
        progressLabel: "Lernfortschritt",
        overviewState: (done) => `Übersicht: ${done ? "abgeschlossen" : "nicht begonnen"}`,
        browseCards: "Karten stöbern",
        noCardsInBox: "Keine Karten in dieser Box.",
        noCardsInMoonBox: "Keine Karten in der Mond-Box.",
        resetOverview: "Übersicht zurücksetzen",
        resetOverviewConfirm: "Übersicht für diesen Stapel zurücksetzen?",
        resetProgress: "Fortschritt zurücksetzen",
        resetProgressConfirm: "Fortschritt für diesen Stapel zurücksetzen?",
        resetStudyTime: "Lernzeit zurücksetzen",
        resetStudyTimeConfirm: "Lernzeit für diesen Stapel zurücksetzen?",

        /* ── Tag-filtered sessions ── */
        studyByTag: "Nach Tag lernen",
        tagSessionOf: (tag) => `Lernrunde: #${tag}`,
        tagOnlyMooned: "Alle Karten mit diesem Tag schlafen.",

        /* ── Overview mode page ── */
        overviewBanner: "Übersichtsmodus – Karten werden nicht bewertet",
        cardsViewed: (seen, total) => `${seen} / ${total} Karten angesehen`,

        /* ── Home sample-deck offer ── */
        sampleDialogTitle: "Noch keine Stapel",
        sampleDialogText:
            "Hier ist noch alles leer. Importiere den Beispiel-Stapel und sieh dir an, wie das Lernen mit NSC funktioniert.",
        sampleDialogConfirm: "Beispiel-Stapel importieren",
        sampleDialogLater: "Später",
        sampleDeckFolder: "Beispiel",
        sampleDeckName: "Beispiel-Stapel",
        sampleImported: "Beispiel-Stapel importiert – viel Spaß beim Lernen!",
        sampleLoadFailed: "Der Beispiel-Stapel konnte nicht geladen werden.",

        /* ── Error page ── */
        notFoundTitle: "Seite nicht gefunden",
        notFoundText: "Die angeforderte Seite existiert nicht oder wurde verschoben.",
        errorTitle: "Etwas ist schiefgelaufen",
        unexpectedErrorText: "Ein unerwarteter Fehler ist aufgetreten.",
        toHome: "Zur Startseite",

        /* ── Breadcrumbs, sections, offline, footer ── */
        breadcrumbsAria: "Brotkrumennavigation",
        sectionCram: "Lernmodus",
        sectionOverview: "Übersicht",
        sectionExport: "Exportieren",
        accountTitle: "Konto",
        offlineTitle: "Du bist offline",
        offlineText:
            "Diese Seite braucht eine Internetverbindung. Deine Stapel bleiben lokal gespeichert – sobald du wieder online bist, geht es weiter.",
        footerImprint: "Impressum",
        footerLegalAria: "Rechtliches",
        footerPrivacy: "Datenschutz",
        footerLicenses: "Lizenzen",

        /* ── SEO ── */
        siteTagline: "Vokabeln in Stapeln lernen – wiederholt bis sie sitzen.",
        docsAsideChapter: "Passend zu diesem Kapitel",
        docsAsideOverview: "Die App im Überblick",

        /* ── Document titles ── */
        titleEdit: "Stapel bearbeiten",
        titleOverview: "Übersicht",
        titleCram: "Lernmodus",
        titleExport: "Stapel exportieren",
        titlePrint: "Stapel drucken",
        titleCreate: "Stapel erstellen",
        titleImport: "Importieren",
        titleUpload: "Hochladen",
        titleAccount: "Konto",
        tabCreate: "Erstellen",
        ioTabsAria: "Stapel erstellen, hochladen und importieren",

        /* ── Theme ── */
        themeSection: "Erscheinungsbild",
        themeLight: "Hell",
        themeDark: "Dunkel",
        themeSystem: "System",

        /* ── Account desk ── */
        accountSubtitle: "Ohne Server – alle Daten bleiben auf diesem Gerät.",
        statsTitle: "Statistik",
        legendAria: "Karten pro Segment",
        inOverview: "In Übersicht",
        statDecks: "Stapel",
        statCards: "Karten",
        statLearned: "Gelernt",
        statOverview: "Übersicht",
        statStudyTime: "Lernzeit",
        storageTitle: "Lokale Speicher",
        storageNote: "Alles liegt ausschließlich auf diesem Gerät – Details in der",
        storageNoteLink: "Datenschutzerklärung",
        outlineProgress: "Lernfortschritt pro Karte (Leitner-Box), pro Stapel-Hash",
        outlineSettings: "Einstellungen: Pur-Modus, Design, Sprache, quittierte Hinweise",
        outlineFolders: "Expandierter Zustand der Ordner-Übersicht auf der Startseite",
        outlinePrivacy: "Datenschutz-Hinweis quittiert (in kk-settings)",
        outlineImpersistent:
            "Hinweis zu nicht dauerhaft gespeicherten Daten quittiert (in kk-settings)",
        outlineDecksDb: "Hochgeladene Stapel inklusive Roh-Markdown (Schlüssel: slug)",
        foldersCount: (n) => (n === 1 ? "1 Ordner" : `${n} Ordner`),
        decksCount: (n) => (n === 1 ? "1 Stapel" : `${n} Stapel`),
        settingsSummary: (pure) => `Pur: ${pure}`,
        totalSize: (size) => `Gesamt: ca. ${size}`,
        syncTitle: "Synchronisieren",
        yes: "Ja",
        no: "Nein",
        dangerTitle: "Alle Daten löschen",
        dangerText:
            "Entfernt unwiderruflich alle Daten dieser App auf diesem Gerät: Stapel (IndexedDB), Lernfortschritt, Übersicht, Lernzeit, Einstellungen.",
        deleteAll: "Alle Daten löschen",
        deleteAllConfirm:
            "Wirklich alle Daten löschen? Stapel, Fortschritt und Einstellungen sind danach unwiderruflich weg – das lässt sich nicht rückgängig machen.",

        /* ── Statistik-Seite (/stats) ── */
        statsHeading: "Statistik",
        statsSubtitle: "Lernverlauf dieses Geräts – Aktivität, Lernserie und Stapel-Übersicht.",
        statsToday: "Heute",
        statsStreak: (n) => `Lernserie: ${n} Tage`,
        statsActivity: "Aktivität",
        statsPerDeck: "Pro Stapel",
        statsNoHistory: "Noch keine Aktivität aufgezeichnet.",
        statsToStats: "Zur Statistik",
        statsDayCount: (correct, wrong) => {
            const n = correct + wrong;
            return `${n === 1 ? "1 Antwort" : `${n} Antworten`}: ${correct} richtig, ${wrong} falsch`;
        },
        problemCardsHeading: "Problemkarten",
        problemCardsEmpty: "Keine Problemkarten – weiter so!",
        problemCardsPractice: "Problemkarten üben",
        problemLapses: (n) => `${n} × falsch`,
        problemSessionTitle: "Problemrunde",

        /* ── Deck editor ── */
        exportMarkdown: "Als Markdown exportieren",
        addFromMarkdown: "Aus Markdown hinzufügen",
        replaceWithMarkdown: "Durch Markdown ersetzen",
        mdAddTitle: "Karten aus Markdown hinzufügen",
        mdReplaceTitle: "Karten durch Markdown ersetzen",
        mdAddHint:
            "Karten aus dem eingefügten Markdown werden an die bestehenden Karten angehängt.",
        mdReplaceCaution: "Achtung:",
        mdReplaceHint: "Alle bisherigen Karten werden durch den eingefügten Markdown ersetzt.",
        mdNoValidCards: "Keine gültigen Karten in der Eingabe gefunden.",
        mdAddAction: "Hinzufügen",
        mdReplaceAction: "Ersetzen",
        exportMdTitle: "Markdown exportieren",
        exportMdHint: "Der komplette Stapel als Markdown – kopieren oder als Datei speichern.",
        exportPreviewAria: "Markdown-Vorschau",
        copiedToast: "Markdown in die Zwischenablage kopiert.",
        copyFailedToast: "Kopieren fehlgeschlagen – bitte den Text manuell markieren und kopieren.",
        saveFileTitle: "Als .md-Datei speichern",
        titleLabel: "Titel",
        titlePlaceholder: "z. B. Lektion 22",
        cardsEditAria: "Karten bearbeiten",
        noCardsYet: "Keine Karten vorhanden.",
        selectAllCards: "Alle Karten auswählen",
        actionsCol: "Aktionen",
        addCard: "+ Karte hinzufügen",
        deleteOneCard: "Karte löschen",
        deleteManyCards: "Karten löschen",
        skipOneNote: "Karte ohne Vorder- oder Rückseite wird nicht gespeichert.",
        skipManyNote: "Karten ohne Vorder- oder Rückseite werden nicht gespeichert.",
        formatIntro: "Erlaubte Formatierung:",
        formatSelectHint:
            " – Text markieren, um ihn zu umbrechen; ein Markierung anklicken, um sie zu entfernen.",
        formatHintIntro: "Eckige Klammern (z. B. ",
        formatHintOutro:
            ") kennzeichnen eine Merkhilfe – im Pur-Modus wird sie ausgeblendet. Pro Karte außerdem:",
        formatExtra: "für einen Kontext (Beispielsatz unter der Antwort), ",
        formatTags: "für Tags, optional ein Bild (",
        formatImage:
            ", vor dem Mond, auf beiden Seiten der Karte – nur https://-Adressen, maximal eines pro Karte) und ein trailing ",
        formatMoon: " (Mond), der die Karte aus jeder Lernrunde ausblendet.",
        selectCard: "Karte auswählen",
        contextExamplePlaceholder: "Kontext (::) – z. B. Beispielsatz",
        cardImageAria: "Bild der Karte",
        cardImagePlaceholder: "Bild am Zeilenende: ![alt](https://…)",

        /* ── SourceField style toolbar ── */
        selectionStyleTitle: (label, delim) => `Auswahl ${label} (${delim}…${delim})`,
        selectionStyleAria: (label) => `Auswahl als ${label} formatieren`,
        styleNames: {
            bold: "fett",
            italic: "kursiv",
            code: "code",
            underline: "unterstrichen",
            strike: "durchgestrichen",
            mark: "markiert",
            sup: "hochgestellt",
            sub: "tiefgestellt",
        },

        /* ── Sync peer card ── */
        syncConnectedToast: "Verbunden – die Daten werden synchronisiert.",
        syncConnecting: "Verbinde …",
        syncHostOpen: "Host offen – warte auf das andere Gerät.",
        syncRunning: "Verbunden – Sync läuft.",
        syncByeLog: "[sync] bye – Verbindung getrennt. Tschüss!",
        syncByeToast: "Tschüss! Bis zum nächsten Sync.",
        openHostAction: "Als Host öffnen",
        peerIdLabel: "Peer-ID des anderen Geräts",
        syncLogAria: "Sync-Protokoll",
        syncNote:
            "Synchronisiere dieses Gerät direkt mit einem anderen Gerät (WebRTC über PeerJS – die Daten verlassen die Geräte nicht, nur die Peer-ID läuft über den Signalisierungs-Server). Beide Geräte müssen online sein. Die Peer-ID ist das gemeinsame Secret: sie wird per QR-Code oder abgetippt übertragen.",
        syncHostLabel: "Peer-ID dieses Geräts – auf dem anderen Gerät eingeben oder QR scannen:",
        syncHostScopeHint:
            "Der Raum bleibt nur geöffnet, solange diese Seite geöffnet und im Vordergrund ist.",
        connectAction: "Verbinden",
        disconnectAction: "Trennen",

        /* ── Export & sharing ── */
        exportTitle: "Stapel exportieren",
        exportSubtitleHint:
            "Erstelle einen Link mit Karten, nur Fortschritt oder beides. Kanal: QR-Code, Kopieren oder das Teilen-Menü deines Geräts.",
        exportScopeAria: "Export-Umfang",
        shareEllipsis: "Teilen …",
        shareProgressOnly: "Nur Fortschritt",
        shareCardsOnly: "Nur Karten",
        progressLinkTitle: "Fortschritt-Link",
        deckLinkTitle: "Stapel-Link",
        deckPlusProgress: "Stapel + Fortschritt",
        copyLink: "Link kopieren",
        copiedMark: "Kopiert ✓",
        copyFailedNote: "Kopieren nicht möglich – bitte kopiere den Link manuell aus dem Feld.",
        copyProgressLink: "Fortschritt-Link kopieren",
        progressLinkHint:
            "Der Link enthält nur den Lernfortschritt – der Stapel muss auf dem anderen Gerät bereits vorhanden sein.",
        cardsLinkHint: "Der Link enthält nur die Karten des Stapels – ohne Lernfortschritt.",
        bothLinkHint: "Ein Link genügt: Karten und Lernfortschritt reisen zusammen.",
        progressShareText: "NSC Fortschritt:",
        deckShareText: "NSC Stapel:",
        shareVia: "Teilen über",
        qrSmallHint:
            "Der Link ist kleiner als die Hälfte der QR-Maximalgröße – ein Server-Link lohnt nur bei größeren Stapeln.",
        qrTooLargeWarning:
            "Der Link ist zu lang für einen QR-Code – der Stapel ist zu groß zum Scannen. Bitte kopiere den Link oder teile ihn als Server-Link.",
        shareUnsupported: "Teilen wird von diesem Gerät nicht unterstützt.",
        enlargeQr: "QR-Code vergrößern",
        qrLabel: "QR-Code",
        qrNotPossible: "QR-Code nicht möglich",
        qrTooLargeText:
            "Der Stapel ist zu groß für einen QR-Code. Kopiere den Link oder nutze „Teilen …“.",
        qrCloseHint: "Klicken oder Esc zum Schließen",
        scanQrAction: "QR-Code scannen",
        scannerUnsupported:
            "QR-Scanner wird von diesem Browser nicht unterstützt – füge den Link stattdessen manuell ein.",
        scannerCameraFailed:
            "Kamera nicht verfügbar – bitte erlaube den Kamerazugriff oder füge den Link manuell ein.",
        scannerHint: "QR-Code vor die Kamera halten – der Link wird automatisch übernommen",
        serverLinkEncrypted: "Server-Link (verschlüsselt)",
        copyServerLink: "Server-Link kopieren",
        serverLinkNoteA:
            "Der Server speichert nur die verschlüsselten Daten – der Schlüssel steckt im Pfad des Links (",
        serverLinkNoteB: "); an die Server-API wird nur die ",
        serverLinkNoteC: " gesendet. Der Link ist ",
        serverLinkDays: "2 Tage",
        serverLinkNoteD:
            " gültig. Behandle ihn wie ein Passwort: Alles, was die volle URL protokolliert (Chat-Apps, Link-Vorschauen, Browser-Sync), kann den Schlüssel preisgeben.",
        serverLinkTooLargeNote:
            "Dieser Stapel ist zu groß für einen Link in der URL (und erst recht für einen QR-Code). Als verschlüsselter Server-Link genügt ein kurzer QR-Code: die Daten werden mit einem Schlüssel verschlüsselt, den nur der Link selbst enthält.",
        shareAsServerLink: "Verschlüsselt als Server-Link teilen",

        /* ── Import / create / upload pages ── */
        importSubtitle:
            "Füge einen geteilten Link ein. Stapel-Links (/c/…, /t/…) werden als Entwurf „Draft-{n}“ im Ordner „Drafts“ im Editor geöffnet; Fortschritt-Links (/p/…) gelten für einen bestehenden Stapel; Server-Links (/k/…) werden lokal entschlüsselt.",
        linkLabel: "Link",
        importPlaceholder: "https://…/c/…, /p/…, /t/… oder Server-Link …/k/{id}.{key}",
        linkInvalidReason: (reason) => `Der Link ist ungültig oder beschädigt. (${reason})`,
        linkInvalid: "Der Link ist ungültig oder beschädigt.",
        linkMissing: "Bitte füge einen Link ein.",
        progressAdopted: "Fortschritt übernommen.",
        createSubtitle:
            "Legt einen leeren Entwurf „Draft-{n}“ im Ordner „Drafts“ an und öffnet ihn direkt im Editor.",
        createHint:
            "Der Entwurf heißt automatisch Draft-{n} (n = letzter Entwurf + 1) und liegt im Ordner „Drafts“. Nach dem Speichern im Editor wählst du den endgültigen Ordner.",
        createNewDeck: "Neuen Stapel erstellen",
        uploadSubtitle:
            "Wähle eine .md-Datei aus – ihre Überschrift (# Titel) wird der Name des Stapels, ohne Überschrift der Dateiname (ohne Endung). Der Stapel landet als Entwurf im Ordner „Drafts“ und lässt sich im Editor prüfen und anpassen.",
        fileLabel: "Datei (.md)",
        fileReadFailed: "Die Datei konnte nicht gelesen werden.",
        uploadFormatA: "Format: eine Zeile ",
        uploadFormatB: " und pro Karte eine Zeile ",
        uploadBatchSummary: (n) => `${n} Stapel als Entwurf angelegt.`,
        uploadResultCreated: "Entwurf angelegt",
        uploadResultInvalid: "Nicht lesbar – bitte einzeln hochladen, um ihn im Editor zu prüfen.",
        uploadResultWrongType: "Keine .md-Datei.",

        /* ── Protocol redirect pages ── */
        openingLink: "Link wird geöffnet …",
        decryptingServerLink: "Server-Link wird entschlüsselt …",

        /* ── Draft flow toasts ── */
        draftCreateFailed: "Der Entwurf konnte nicht erstellt werden.",
        templateLoadFailed: "Die Vorlage (barebones-deck.md) konnte nicht geladen werden.",

        /* ── Boot toasts ── */
        privacyToastText: "Bitte lies unsere Datenschutzerklärung, bevor du die App nutzt.",
        privacyPolicyLink: "Datenschutzerklärung",
        impersistentToastTitle: "Daten werden nicht dauerhaft gespeichert",
        impersistentToastText:
            "Fortschritt und hochgeladene Stapel gehen verloren, sobald du den Browser schließt – etwa im Inkognito-/Privatmodus oder wenn der Browser Speicher blockiert.",

        /* ── Deck meta ── */
        metaLanguage: "Sprache",
        metaCount: "Anzahl",
        metaAuthor: "Autor",
        metaSource: "Quelle",
        metaDescription: "Beschreibung",
    },

    MIGRATION: {
        title: "Migration – NSC",
        running: "Deine Daten aus Version 1 werden übernommen – einen Moment bitte.",
        failedTitle: "Übernahme fehlgeschlagen",
        failedText:
            "Deine Daten aus Version 1 konnten leider nicht übernommen werden. Sie bleiben lokal gespeichert und werden nicht gelöscht.",
        continueAction: "Weiter",
    },

    SYNC: {
        peerUnreachable: "Das andere Gerät ist nicht erreichbar – läuft dort der Host-Modus?",
        signalingFailed:
            "Verbindung zum Signalisierungs-Server fehlgeschlagen – bitte Netzwerk prüfen.",
        idTaken: "Diese Peer-ID ist bereits vergeben – bitte erneut versuchen.",
        connectionFailed: "Verbindung fehlgeschlagen.",
        signalingRetry: (attempt, max) =>
            `Signalisierungs-Server nicht erreichbar (Versuch ${attempt} von ${max}) – neuer Versuch…`,
        signalingConnecting: "Verbinde mit Signalisierungs-Server…",
        signalingConnected: "Signalisierungs-Server verbunden.",
        signalingLost: "Signalisierungs-Verbindung verloren – stelle wieder her…",
        signalingReconnected: "Signalisierungs-Verbindung wiederhergestellt.",
        dialingHost: "Verbindung zum Host wird aufgebaut…",
        channelOpen: "Datenkanal offen – Synchronisierung läuft…",
        channelTimeout: (seconds) =>
            `Datenkanal konnte nicht aufgebaut werden (Timeout nach ${seconds} s).`,
        connectionClosed: "Verbindung beendet.",
        p2pFailed:
            "Keine direkte Verbindung zwischen den Geräten möglich (TURN-Relay nicht erreichbar) – bitte im gleichen Netzwerk wie das andere Gerät verbinden.",
        applied: (added, merged, sets) =>
            `applied: ${added} neue Stapel, ${merged} zusammengeführt, ${sets} Sets übernommen`,
        doneOne: "Sync fertig – 1 neuer Stapel.",
        doneMany: (count) => `Sync fertig – ${count} neue Stapel.`,
        packageInvalid: "Sync-Paket ungültig.",
        invalidPeerId: "Ungültige Peer-ID.",
    },

    SHARE: {
        badRequest: "Ungültige Anfrage.",
        linkExpired: "Link abgelaufen.",
        tooManyRequests: "Zu viele Anfragen – bitte später erneut versuchen.",
        notConfigured: "Server-Links sind auf diesem Server nicht eingerichtet.",
        serverError: (status) => `Server-Fehler (HTTP ${status}).`,
        networkError: "Netzwerkfehler – bist du online?",
        invalidResponse: "Ungültige Server-Antwort.",
        decryptFailed: "Schlüssel falsch oder Daten beschädigt.",
        linkDamaged: "Der Link ist ungültig oder beschädigt.",
    },
};
