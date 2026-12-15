import { type ErrorCode as ErrorCodeType } from "#lib/core/errors";
import type { DeckType, Style } from "#lib/core/deck/document";

/**
 * The message-layer contract: every user-facing string lives in exactly
 * one locale file typed as `Messages`, so TypeScript enforces that de
 * and en have identical keys (tests/messages.test.ts deep-compares them).
 *
 * UI wording follows the terminology table in ARCHITECTURE.md — no
 * synonyms per concept. Error sentences are keyed by error code; the
 * `Record<ErrorCode, string>` table makes a code without a message a
 * compile error.
 */

export interface Messages {
    /** Every error code → its sentence. Exhaustive by type. */
    errors: Record<ErrorCodeType, string>;
    UI: {
        deck: string;
        card: string;
        cardsSeen: (seen: number, total: number) => string;
        /** Segment label: cards seen in the overview, not yet answered. */
        overviewSeen: string;
        /** "3/12 gelernt" — learned-count label on progress surfaces. */
        learnedOf: (learned: number, total: number) => string;
        overview: string;
        cramSession: string;
        box: string;
        lapse: string;
        streak: (n: number) => string;
        hint: string;
        context: string;
        tags: string;
        deckType: string;
        /** Kind label on Continue cards for sets (they have no folder). */
        setKind: string;
        continueLearning: string;
        hideFromContinue: string;
        showInContinue: string;
        excludedFromContinue: string;
        pin: string;
        unpin: string;
        deckHasErrors: string;
        draftAllCards: string;
        draftNoCards: string;
        saveDraft: string;
        saveDraftBody: string;
        newFolder: string;
        newFolderName: string;
        pairing: string;
        host: string;
        join: string;
        serverLink: string;
        moonButton: string;
        mooned: string;
        wake: string;
        moonBox: string;
        /** Quick-edit dialog (#62): title of the card-line dialog. */
        editCardTitle: string;
        /** Quick-edit dialog (#62): label of the card-line input. */
        editCardLineLabel: string;
        pairingConsentTitle: string;
        pairingConsentBody: string;
        pairingConsentConfirm: string;
        pairingConsentCancel: string;
        importTitle: string;
        /** Progress-Share-Link ohne lokalen Stapel mit passendem Inhalt. */
        progressNoDeck: string;
        shareDeck: string;
        syncProgress: string;
        both: string;
        loadingDecks: string;
        loadingDeck: string;
        busySaving: string;
        busyDecrypting: string;
        busyCreating: string;
        busyEncrypting: string;
        /** Box label: roman numeral I–V, the last box is the learned label. */
        boxLabel: (box: number) => string;
        /** Plural-aware "1 Karte" / "n Karten". */
        countCards: (n: number) => string;
        /** Duration label for study-time displays. */
        studyTime: (ms: number) => string;
        deckTypeLabel: (type: DeckType) => string;
        /** Draft deck name pattern (proper noun in both locales). */
        draftName: (n: number) => string;
        pureMode: string;
        pureModeDefault: string;
        /** Set pure-mode switch hint, shown only while the members are mixed. */
        pureModeMixedHint: string;
        /** Toggle: learn this deck reversed (back→front). */
        reverseLearning: string;
        /** Direction state line of a deck, e.g. „Richtung: umgekehrt". */
        directionLabel: (reversed: boolean) => string;
        languageSection: string;
        languageDe: string;
        languageEn: string;
        printCard: string;
        printNumber: string;
        printFront: string;
        printBack: string;
        printContext: string;
        printImage: string;
        printLearnField: string;
        /** Print page heading (without the "– NSC" title suffix). */
        printTitle: string;
        /** The print count sentence; the count label comes pre-formatted. */
        printCount: (cards: string) => string;
        printEmpty: string;
        /* Print options card (PrintOptions). */
        printOptionsLabel: string;
        printGroupContent: string;
        printGroupTable: string;
        printGroupPage: string;
        printGroupStyles: string;
        printGroupHide: string;
        printShowContext: string;
        printShowImages: string;
        printShowTags: string;
        printShowTitle: string;
        printShowHeader: string;
        printShowNumbers: string;
        printZebra: string;
        printShowBorders: string;
        printPaperRows: string;
        printWatermark: string;
        printRenderStyles: string;
        printHideMooned: string;
        /** Aria label for the box strip / box overview. */
        boxCountsAria: string;
        /** Home hero (H2): welcome line, subline, flip hint. */
        heroTitle: string;
        heroText: string;
        heroCardBack: string;
        heroFlipHint: string;
        /** Home hierarchy (H4) + docs card. */
        foldersHeading: string;
        foldersSubtitle: string;
        /** Collapsible drafts section („Entwürfe“) above the folders. */
        draftsHeading: string;
        /** Singular draft badge (batch-rename rows). */
        draftBadge: string;
        /** Collapsible archive section below the folders. */
        archiveHeading: string;
        /** Plural-aware „n Stapel" count (section header lines, folder pages). */
        deckCountLabel: (n: number) => string;
        createDeck: string;
        docsCardTitle: string;
        docsCardText: string;
        /** Empty states (H17). */
        emptyHome: string;
        emptyHomeAction: string;
        emptyDeck: string;
        emptyNoCards: string;
        /** Editor seams (H14): pane labels, save flow, error count. */
        editorSourceLabel: string;
        editorPreviewLabel: string;
        /** Editor preview placeholder while the deck has parse errors. */
        previewWaitsForValid: string;
        errorsCount: (n: number) => string;
        pureModeState: (on: boolean) => string;
        saveAction: string;
        folderChooseTitle: string;
        folderChooseHint: (deckName: string) => string;
        saveBlocked: string;
        saveFailed: string;
        /** Leave guard (#41): the confirm dialog before leaving with unsaved changes. */
        unsavedChangesTitle: string;
        unsavedChangesHint: string;
        /** The dialog's danger primary: discard the changes and leave. */
        discardAndLeave: string;
        /** The dialog's secondary; stay is the default. */
        keepEditing: string;
        /** Account desk section labels (H11). */
        sectionLearning: string;
        sectionSyncSettings: string;
        editorSourceAria: string;
        editorPreviewAria: string;
        formatAction: string;
        formatTitle: string;

        /* ── Local images („Lokale Bilder", kkimg: refs) ── */
        /** Feature label. */
        localImages: string;
        /** The editor's image-upload button. */
        imageInsert: string;
        /** Toast: the pasted/picked file exceeds the 2 MB cap. */
        imageTooLarge: string;
        /** Toast: the file's format is outside the allowlist. */
        imageUnsupported: string;
        /** Share/export hint: local images do not travel on the wire. */
        imageNotTransferred: string;
        /** Editor note: other devices show the alt-text fallback. */
        imageFallbackAvailable: string;
        /** Notice: no IndexedDB, the feature is unavailable. */
        imageStorageUnavailable: string;

        /** Service-worker update toast (P1). */
        updateAvailable: string;
        updateAction: string;

        /* ── Generic actions & shared labels (i18n sweep, round 2) ── */
        /** Close button of dialogs, toasts and overlays. */
        close: string;
        back: string;
        cancel: string;
        confirm: string;
        share: string;
        edit: string;
        print: string;
        copy: string;
        /** Bare "Karten" label (pie center, editor column). */
        cards: string;
        openSettings: string;
        /** App logo link: "NSC – zur Startseite". */
        toHomeAria: string;
        imageUnavailable: string;
        frontSide: string;
        backSide: string;

        /* ── Deck actions (DeckManager title row + buttons) ── */
        rename: string;
        delete: string;
        deleteConfirm: string;
        changeFolder: string;
        changeFolderAria: (folder: string) => string;
        /** Move-dialog hint: the deck will be moved to the chosen folder. */
        folderMoveHint: (deckName: string) => string;
        renameDeck: string;
        renameDeckAria: (name: string) => string;
        newDeckName: string;
        /** Deck page action: toggle the deep archive (#archive). */
        archive: string;
        /** Deck page action: leave the deep archive. */
        unarchive: string;

        /* ── Batch rename page (/rename) ── */
        /** Page title („Stapel umbenennen“). */
        renameTitle: string;
        /** Page subtitle: several decks at once, slug-stable renames. */
        renameSubtitle: string;
        /** Save-all action: writes every changed row at once. */
        renameSaveAll: string;
        /** Success toast after the save-all. */
        renameSaved: string;

        /* ── Bulk management page (/manage) ── */
        /** Page title („Stapel verwalten“). */
        manageTitle: string;
        /** Page subtitle: select decks, then act on them together. */
        manageSubtitle: string;
        /** Per-group action: select every deck of the group. */
        manageSelectAll: string;
        /** Action bar: drop the whole selection. */
        manageClearSelection: string;
        /** Action bar count, e.g. „3 ausgewählt“. */
        manageSelectedCount: (n: number) => string;
        /** Action bar: open the pattern-rename dialog. */
        manageRenamePattern: string;
        /** Pattern dialog input label: the new prefix. */
        managePatternPrefix: string;
        /** Pattern dialog input label: the new suffix. */
        managePatternSuffix: string;
        /** Pattern dialog input label: the substring to replace. */
        managePatternFind: string;
        /** Pattern dialog input label: the replacement text. */
        managePatternReplace: string;
        /** Bulk move dialog hint: the selection moves to the chosen folder. */
        manageMoveHint: (n: number) => string;
        /** Bar hint: drafts are excluded from move and archive. */
        manageDraftHint: string;
        /** Bar hint: archived decks are excluded from move. */
        manageArchivedHint: string;
        /** Bulk delete confirm title, naming the count. */
        manageDeleteTitle: (n: number) => string;
        /** Bulk delete confirm body: irreversibility + set consequence. */
        manageDeleteBody: string;

        /* ── Sets (home section, set page, set sessions) ── */
        /** Home section label. */
        setsHeading: string;
        /** Home section subtitle: what a set is for. */
        setsSubtitle: string;
        newSet: string;
        /** Name input label of the create/rename forms. */
        setNameLabel: string;
        setCreateAction: string;
        /** Type-lock hint: a set only takes decks of one type. */
        setCreateTypeHint: string;
        /** Plural-aware "n Stapel" member count. */
        setDeckCount: (n: number) => string;
        setEmpty: string;
        setNotFound: string;
        /** Section label: the member decks of a set. */
        setCardsInSet: string;
        /** Section label: the membership picker. */
        setAddDecks: string;
        setRenameAria: (name: string) => string;
        /** Two-step delete confirm of the set page. */
        setDeleteConfirm: string;

        /* ── Folder pages (/folder/[name]) ── */
        /** Folder-section title link: opens the folder page. */
        openFolderPage: (folder: string) => string;
        /** Action: rename the folder (bulk rewrite over its decks). */
        renameFolder: string;
        /** Rename form input label (the folder's new name). */
        renameFolderName: string;
        /** Action: delete the folder (members fall back to »Eigene«). */
        deleteFolder: string;
        /** Delete confirm title. */
        deleteFolderTitle: (folder: string) => string;
        /** Delete confirm body: all members move to »Eigene«. */
        deleteFolderBody: (n: number) => string;
        /** Empty folder page message. */
        emptyFolderPage: string;

        /* ── Home drag & drop (#63) ── */
        /** Success toast after a deck moved folders via a section drop. */
        deckMoved: (deck: string, folder: string) => string;
        /** Drop-target hint (aria) while a deck drag hovers a folder section. */
        dropMoveHint: string;

        /* ── Study controls & flashcard arias ── */
        flip: string;
        next: string;
        wrong: string;
        right: string;
        /** Title of a grading button while the card is face down. */
        revealFirst: string;
        showAnswer: string;
        showFront: string;
        nextCard: string;

        /* ── Typing mode (cram) ── */
        /** Mode label — the toggle's tooltip. */
        typingMode: string;
        /** CTA of the typing toggle button. */
        typingToggle: string;
        /** Verdict toast: typed exactly right. */
        typedCorrect: string;
        /** Verdict toast: one character off, still counted correct. */
        typedClose: string;
        /** Verdict banner of the wrong-answer reveal. */
        typedWrong: string;
        /** The answer input's placeholder and label. */
        typeAnswerLabel: string;

        /* ── Session completion (cram + overview) ── */
        doneTitle: string;
        doneAllLearned: string;
        backToDeck: string;
        overviewDoneTitle: string;
        overviewDoneText: (total: number) => string;
        startStudy: string;
        /** "Lernzeit gesamt: 3 Min 20 Sek" — the pre-formatted time follows. */
        studyTimeTotal: (time: string) => string;

        /* ── Deck page (CTAs, box overview, resets) ── */
        ctaViewCards: string;
        ctaContinue: string;
        skipOverview: string;
        progressLabel: string;
        overviewState: (done: boolean) => string;
        browseCards: string;
        noCardsInBox: string;
        noCardsInMoonBox: string;
        resetOverview: string;
        resetOverviewConfirm: string;
        resetProgress: string;
        resetProgressConfirm: string;
        resetStudyTime: string;
        resetStudyTimeConfirm: string;

        /* ── Tag-filtered sessions (deck page section + cram session UI) ── */
        /** Section label: start a cram session restricted to one tag. */
        studyByTag: string;
        /** Context label of a tag-filtered run: "Lernrunde: #verbs". */
        tagSessionOf: (tag: string) => string;
        /** Hint on a chip whose every card is mooned. */
        tagOnlyMooned: string;

        /* ── Overview mode page ── */
        overviewBanner: string;
        cardsViewed: (seen: number, total: number) => string;

        /* ── Home: empty-state sample-deck offer ── */
        sampleDialogTitle: string;
        sampleDialogText: string;
        sampleDialogConfirm: string;
        sampleDialogLater: string;
        /** Folder of the imported sample deck. */
        sampleDeckFolder: string;
        /** Fallback name when the sample deck has no parseable title. */
        sampleDeckName: string;
        sampleImported: string;
        sampleLoadFailed: string;

        /* ── Error page (+error.svelte) ── */
        notFoundTitle: string;
        notFoundText: string;
        errorTitle: string;
        unexpectedErrorText: string;
        toHome: string;

        /* ── Breadcrumbs, sections, offline page, footer ── */
        breadcrumbsAria: string;
        sectionCram: string;
        sectionOverview: string;
        sectionExport: string;
        accountTitle: string;
        offlineTitle: string;
        offlineText: string;
        footerImprint: string;
        /** aria-label of the footer's legal nav. */
        footerLegalAria: string;
        footerPrivacy: string;
        footerLicenses: string;

        /* ── SEO ── */
        /** Site tagline: the home page's meta description. */
        siteTagline: string;
        /** Docs aside heading on a chapter page / on the index. */
        docsAsideChapter: string;
        docsAsideOverview: string;

        /* ── Document titles (<svelte:head>) ── */
        titleEdit: string;
        titleOverview: string;
        titleCram: string;
        titleExport: string;
        titlePrint: string;
        titleCreate: string;
        titleImport: string;
        titleUpload: string;
        titleAccount: string;
        /** Short tab labels of the create/upload/import layout. */
        tabCreate: string;
        ioTabsAria: string;

        /* ── Theme setting (account) ── */
        themeSection: string;
        themeLight: string;
        themeDark: string;
        themeSystem: string;

        /* ── Account desk ── */
        accountSubtitle: string;
        statsTitle: string;
        legendAria: string;
        /** Pie segment + stat: cards seen in the overview, not yet answered. */
        inOverview: string;
        statDecks: string;
        statCards: string;
        statLearned: string;
        statOverview: string;
        statStudyTime: string;
        storageTitle: string;
        storageNote: string;
        /** Link label inside storageNote. */
        storageNoteLink: string;
        outlineProgress: string;
        outlineSettings: string;
        outlineFolders: string;
        outlinePrivacy: string;
        outlineImpersistent: string;
        outlineDecksDb: string;
        foldersCount: (n: number) => string;
        decksCount: (n: number) => string;
        /** Storage-outline settings line: "Pur: Ja". */
        settingsSummary: (pure: string) => string;
        totalSize: (size: string) => string;
        syncTitle: string;
        yes: string;
        no: string;
        dangerTitle: string;
        dangerText: string;
        deleteAll: string;
        deleteAllConfirm: string;

        /* ── Statistics page (/stats) ── */
        statsHeading: string;
        /** Page subtitle + meta description. */
        statsSubtitle: string;
        statsToday: string;
        /** Daily streak phrase with the day count, e.g. „Lernserie: 3 Tage". */
        statsStreak: (n: number) => string;
        statsActivity: string;
        statsPerDeck: string;
        statsNoHistory: string;
        /** Link label on the account page's Lernstand card. */
        statsToStats: string;
        /** Answers phrase (total + correct/wrong split), e.g. for day tooltips. */
        statsDayCount: (correct: number, wrong: number) => string;
        /** Heading of the „Problemkarten" section (the lapse-heavy cards). */
        problemCardsHeading: string;
        /** Empty state of the „Problemkarten" section. */
        problemCardsEmpty: string;
        /** CTA into the remediation session (/stats/problem). */
        problemCardsPractice: string;
        /** Wrong-answers count of one problem card, e.g. „3 × falsch". */
        problemLapses: (n: number) => string;
        /** Title of the remediation session (/stats/problem). */
        problemSessionTitle: string;

        /* ── Deck editor (DeckEditor / EditCardRow) ── */
        exportMarkdown: string;
        addFromMarkdown: string;
        replaceWithMarkdown: string;
        mdAddTitle: string;
        mdReplaceTitle: string;
        mdAddHint: string;
        /** "Achtung:" lead-in of the replace warning. */
        mdReplaceCaution: string;
        mdReplaceHint: string;
        mdNoValidCards: string;
        mdAddAction: string;
        mdReplaceAction: string;
        exportMdTitle: string;
        exportMdHint: string;
        exportPreviewAria: string;
        copiedToast: string;
        copyFailedToast: string;
        saveFileTitle: string;
        titleLabel: string;
        titlePlaceholder: string;
        cardsEditAria: string;
        noCardsYet: string;
        selectAllCards: string;
        actionsCol: string;
        addCard: string;
        deleteOneCard: string;
        deleteManyCards: string;
        skipOneNote: string;
        skipManyNote: string;
        formatIntro: string;
        formatSelectHint: string;
        formatHintIntro: string;
        formatHintOutro: string;
        formatExtra: string;
        formatTags: string;
        formatImage: string;
        formatMoon: string;
        selectCard: string;
        /** Context field placeholder of an editor row. */
        contextExamplePlaceholder: string;
        cardImageAria: string;
        cardImagePlaceholder: string;

        /* ── SourceField style toolbar ── */
        selectionStyleTitle: (label: string, delim: string) => string;
        selectionStyleAria: (label: string) => string;
        /** Inline style names in the current locale (toolbar + print options). */
        styleNames: Record<Style, string>;

        /* ── Sync peer card ── */
        syncConnectedToast: string;
        syncConnecting: string;
        syncHostOpen: string;
        syncRunning: string;
        syncByeLog: string;
        syncByeToast: string;
        openHostAction: string;
        peerIdLabel: string;
        syncLogAria: string;
        /** How direct device sync works (WebRTC/PeerJS note). */
        syncNote: string;
        syncHostLabel: string;
        /** Host-scope hint: the room lives only while this page is open and visible. */
        syncHostScopeHint: string;
        connectAction: string;
        disconnectAction: string;

        /* ── Export & sharing ── */
        exportTitle: string;
        /** Subtitle tail of the export page (after "folder / name – "). */
        exportSubtitleHint: string;
        exportScopeAria: string;
        /** Native share button label with ellipsis. */
        shareEllipsis: string;
        shareProgressOnly: string;
        shareCardsOnly: string;
        progressLinkTitle: string;
        deckLinkTitle: string;
        deckPlusProgress: string;
        copyLink: string;
        /** Copy button after success: "Kopiert ✓". */
        copiedMark: string;
        copyFailedNote: string;
        copyProgressLink: string;
        progressLinkHint: string;
        cardsLinkHint: string;
        bothLinkHint: string;
        progressShareText: string;
        deckShareText: string;
        shareVia: string;
        qrSmallHint: string;
        qrTooLargeWarning: string;
        shareUnsupported: string;
        enlargeQr: string;
        qrLabel: string;
        qrNotPossible: string;
        qrTooLargeText: string;
        qrCloseHint: string;
        scanQrAction: string;
        scannerUnsupported: string;
        scannerCameraFailed: string;
        scannerHint: string;
        serverLinkEncrypted: string;
        copyServerLink: string;
        /** Server-link privacy note, split around code/strong markup (A–D + days). */
        serverLinkNoteA: string;
        serverLinkNoteB: string;
        serverLinkNoteC: string;
        serverLinkDays: string;
        serverLinkNoteD: string;
        serverLinkTooLargeNote: string;
        shareAsServerLink: string;

        /* ── Import / create / upload pages ── */
        importSubtitle: string;
        linkLabel: string;
        importPlaceholder: string;
        /** "Der Link ist ungültig oder beschädigt. (JSON)" — the reason in parens. */
        linkInvalidReason: (reason: string) => string;
        linkInvalid: string;
        linkMissing: string;
        progressAdopted: string;
        createSubtitle: string;
        createHint: string;
        createNewDeck: string;
        uploadSubtitle: string;
        fileLabel: string;
        fileReadFailed: string;
        /** Upload format hint, split around the code spans. */
        uploadFormatA: string;
        uploadFormatB: string;
        /** Batch upload (#54): summary toast (created count) + result rows. */
        uploadBatchSummary: (n: number) => string;
        uploadResultCreated: string;
        uploadResultInvalid: string;
        uploadResultWrongType: string;

        /* ── Protocol redirect pages ── */
        openingLink: string;
        decryptingServerLink: string;

        /* ── Draft flow toasts (draftFlow.ts) ── */
        draftCreateFailed: string;
        templateLoadFailed: string;

        /* ── Boot toasts (privacy / impersistent storage) ── */
        privacyToastText: string;
        privacyPolicyLink: string;
        impersistentToastTitle: string;
        impersistentToastText: string;

        /* ── Deck meta (DeckMeta) ── */
        metaLanguage: string;
        metaCount: string;
        metaAuthor: string;
        metaSource: string;
        metaDescription: string;
    };
    /**
     * The 1.0.0 → 2.0.0 data migration (the /migrate landing page the
     * boot gate bounces to).
     */
    MIGRATION: {
        /** Document title on /migrate. */
        title: string;
        /** Spinner label while the migration runs. */
        running: string;
        /** Heading shown when the migration failed. */
        failedTitle: string;
        /** Body shown when the migration failed (v1 data stays intact). */
        failedText: string;
        /** Continue button after a failed migration. */
        continueAction: string;
    };
    /** Device-pairing (sync) wording and error sentences. */
    SYNC: {
        peerUnreachable: string;
        signalingFailed: string;
        idTaken: string;
        connectionFailed: string;
        signalingRetry: (attempt: number, max: number) => string;
        signalingConnecting: string;
        signalingConnected: string;
        signalingLost: string;
        signalingReconnected: string;
        dialingHost: string;
        channelOpen: string;
        channelTimeout: (seconds: number) => string;
        connectionClosed: string;
        p2pFailed: string;
        applied: (added: number, merged: number, sets: number) => string;
        doneOne: string;
        doneMany: (count: number) => string;
        packageInvalid: string;
        invalidPeerId: string;
    };
    /** Server-link (encrypted share) error sentences. */
    SHARE: {
        badRequest: string;
        linkExpired: string;
        tooManyRequests: string;
        notConfigured: string;
        serverError: (status: number) => string;
        networkError: string;
        invalidResponse: string;
        decryptFailed: string;
        linkDamaged: string;
    };
}
