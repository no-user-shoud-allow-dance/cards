import { ErrorCode } from "#lib/core/errors";
import { BOX_COUNT, BOX_ROMANS } from "#lib/core/learning/leitner";
import type { Messages } from "../messages";

/**
 * English locale — must have exactly the same keys as `de` (enforced by
 * the `Messages` type and deep-compared by tests/messages.test.ts).
 */
export const en: Messages = {
    errors: {
        [ErrorCode.TITLE_EMPTY]: "The title must not be empty.",
        [ErrorCode.TITLE_TOO_LONG]: "The title is too long (100 characters max).",
        [ErrorCode.FOLDER_INVALID]: "The folder name must not contain “/” or “\\”.",
        [ErrorCode.FOLDER_TOO_LONG]: "The folder name is too long (60 characters max).",
        [ErrorCode.FOLDER_RESERVED_PREFIX]:
            "Folder names must not start with “#” – “#” is reserved for special folders.",
        [ErrorCode.META_VALUE_TOO_LONG]: "A metadata field is too long.",
        [ErrorCode.SLUG_INVALID]: "The deck ID is invalid.",
        [ErrorCode.PARSE_MISSING_TITLE]: "No H1 heading found.",
        [ErrorCode.PARSE_MISSING_SEPARATOR]: "No “ - ” found – expected “front - back”.",
        [ErrorCode.PARSE_EMPTY_SIDE]: "Empty front or back side.",
        [ErrorCode.PARSE_INVALID_IMAGE_URL]:
            "Invalid image URL – only https:// and kkimg: are allowed, kkimg: with alt text.",
        [ErrorCode.PARSE_TOO_MANY_IMAGES]: "More than one image per card – only one allowed.",
        [ErrorCode.PARSE_UNTERMINATED_FRONTMATTER]:
            "The metadata block (“--- … ---”) is not terminated.",
        [ErrorCode.PARSE_UNKNOWN_DECK_TYPE]:
            "Unknown deck type – allowed are “latin”, “greek”, “english”.",
        [ErrorCode.PARSE_TAG_TOO_LONG]: "A tag is too long (24 characters max).",
        [ErrorCode.SPAN_INVALID]: "Invalid text formatting.",
        [ErrorCode.HINT_INVALID]: "Invalid hint section.",
        [ErrorCode.EPOCH_INVALID]: "Invalid timestamp.",
        [ErrorCode.DAY_KEY_INVALID]: "Invalid date format.",
        [ErrorCode.BOX_OUT_OF_RANGE]: "Invalid box.",
        [ErrorCode.EMPTY_ARRAY]: "The list must not be empty.",
        [ErrorCode.LINK_UNKNOWN_KIND]: "Unknown link type.",
        [ErrorCode.LINK_INVALID_ENCODING]: "The link is damaged or invalid.",
        [ErrorCode.LINK_PAYLOAD_TOO_LARGE]:
            "The deck is too large for a link – please share it as a server link.",
        [ErrorCode.LINK_BAD_SHAPE]: "The link contains invalid data.",
        [ErrorCode.SHARE_ID_INVALID]: "The server-link ID is invalid.",
        [ErrorCode.SHARE_KEY_INVALID]: "The server-link key is invalid.",
        [ErrorCode.SHARE_UNSUPPORTED_CIPHER]: "This encryption format is not supported.",
        [ErrorCode.SHARE_DECRYPT_FAILED]: "Decryption failed – link or key is wrong.",
        [ErrorCode.SESSION_EMPTY]: "No cards in this study session.",
        [ErrorCode.SESSION_NOT_IN_PROGRESS]: "The study session is not active.",
    },

    UI: {
        deck: "Deck",
        card: "Card",
        cardsSeen: (seen, total) => `${seen}/${total} cards seen`,
        overviewSeen: "Seen in the overview",
        learnedOf: (learned, total) => `${learned}/${total} learned`,
        overview: "Overview",
        cramSession: "Study session",
        box: "Box",
        lapse: "Lapse",
        streak: (n) => `Streak: ${n} correct answers`,
        hint: "Hint",
        context: "Context",
        tags: "Tags",
        deckType: "Deck type",
        setKind: "Set",
        continueLearning: "Continue learning",
        hideFromContinue: "Hide from »Continue learning«",
        showInContinue: "Show in »Continue learning« again",
        excludedFromContinue: "Hidden from »Continue learning«",
        pin: "Pin",
        unpin: "Unpin",
        deckHasErrors:
            "This deck has errors – sharing and printing are possible again once they are fixed.",
        draftAllCards: "All cards",
        draftNoCards: "This deck does not contain any cards yet.",
        saveDraft: "Save draft",
        saveDraftBody: "Choose a folder to save the deck to.",
        newFolder: "New folder",
        newFolderName: "Name of the new folder",
        pairing: "Pair devices",
        host: "Host",
        join: "Join",
        serverLink: "Server link",
        moonButton: "Put to sleep",
        mooned: "This card is asleep now.",
        wake: "Wake up",
        moonBox: "Moon box",
        editCardTitle: "Edit card",
        editCardLineLabel: "Card line",
        pairingConsentTitle: "Really connect to this device?",
        pairingConsentBody:
            "Only connect if you created the link yourself. A foreign link can pair devices that then send each other all decks.",
        pairingConsentConfirm: "Yes, connect",
        pairingConsentCancel: "Cancel",
        importTitle: "Import deck",
        progressNoDeck: "No deck with matching content found for this progress.",
        shareDeck: "Share deck",
        syncProgress: "Synchronize",
        both: "Both",
        loadingDecks: "Loading decks …",
        loadingDeck: "Loading deck …",
        busySaving: "Saving …",
        busyDecrypting: "Decrypting …",
        busyCreating: "Creating …",
        busyEncrypting: "Encrypting …",
        boxLabel: (box) => (box >= BOX_COUNT ? "Learned" : (BOX_ROMANS[box - 1] ?? String(box))),
        countCards: (n) =>
            n === 0
                ? "No cards"
                : `${n} ${new Intl.PluralRules("en").select(n) === "one" ? "card" : "cards"}`,
        studyTime: (ms) => {
            const totalSeconds = Math.round(ms / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            if (hours > 0) return `${hours} h ${minutes} min`;
            if (minutes > 0) return `${minutes} min ${seconds} s`;
            return `${seconds} s`;
        },
        deckTypeLabel: (type) =>
            type === "greek" ? "Ancient Greek" : type === "latin" ? "Latin" : "English",
        draftName: (n) => `Draft-${n}`,
        pureMode: "Pure mode",
        pureModeDefault: "Pure mode – default for new decks",
        pureModeMixedHint: "Defaulting to off",
        reverseLearning: "Learn reversed",
        directionLabel: (reversed) => `Direction: ${reversed ? "reversed" : "normal"}`,
        languageSection: "Language",
        languageDe: "Deutsch",
        languageEn: "English",
        printCard: "Card",
        printNumber: "No.",
        printFront: "Front",
        printBack: "Back",
        printContext: "Context",
        printImage: "Image",
        printLearnField: "Learning space",
        printTitle: "Print deck",
        printCount: (cards) => `${cards} will be printed.`,
        printEmpty: "No cards to print – all cards are hidden.",
        printOptionsLabel: "Print options",
        printGroupContent: "Content",
        printGroupTable: "Table",
        printGroupPage: "Page",
        printGroupStyles: "Formatting",
        printGroupHide: "Hide",
        printShowContext: "Show context",
        printShowImages: "Show images",
        printShowTags: "Show tags",
        printShowTitle: "Show title",
        printShowHeader: "Show header row",
        printShowNumbers: "Show numbering",
        printZebra: "Alternating row colors",
        printShowBorders: "Show border lines",
        printPaperRows: "Paper learning sheet (learning space on the right, 50 %)",
        printWatermark: "Watermark (favicon + “NSC”)",
        printRenderStyles: "Render formatting",
        printHideMooned: "Hide sleeping cards",
        boxCountsAria: "Cards per box",
        heroTitle: "Learning that sticks.",
        heroText:
            "NSC is your flashcard box for vocabulary – local to this device, no account, spaced repetition à la Leitner.",
        heroCardBack: "to learn",
        heroFlipHint: "Flip the card",
        foldersHeading: "Folders",
        foldersSubtitle: "Choose a deck to study.",
        draftsHeading: "Drafts",
        draftBadge: "Draft",
        archiveHeading: "Archive",
        deckCountLabel: (n) => (n === 1 ? "1 deck" : `${n} decks`),
        createDeck: "Create deck",
        docsCardTitle: "Documentation",
        docsCardText:
            "How NSC works – explained simply, including the technical background for developers.",
        emptyHome: "No decks found.",
        emptyHomeAction: "Upload your own deck",
        emptyDeck: "This deck has no cards.",
        emptyNoCards: "No cards available.",
        editorSourceLabel: "Markdown",
        editorPreviewLabel: "Preview",
        previewWaitsForValid: "The preview appears as soon as the deck is error-free.",
        errorsCount: (n) =>
            `${n} ${new Intl.PluralRules("en").select(n) === "one" ? "error" : "errors"}`,
        pureModeState: (on) => (on ? "on" : "off"),
        saveAction: "Save",
        folderChooseTitle: "Choose folder",
        folderChooseHint: (deckName) => `The deck “${deckName}” will be saved in this folder.`,
        saveBlocked: "The deck still has errors – please fix them first.",
        saveFailed: "The deck could not be saved.",
        unsavedChangesTitle: "Unsaved changes",
        unsavedChangesHint:
            "Your changes haven't been saved. Leaving the editor will discard them.",
        discardAndLeave: "Discard and leave",
        keepEditing: "Keep editing",
        sectionLearning: "Learning",
        sectionSyncSettings: "Sync & settings",
        editorSourceAria: "Edit deck markdown",
        editorPreviewAria: "Preview",
        formatAction: "Format",
        formatTitle: "Format markdown (blank lines around the title, trailing spaces)",

        /* ── Local images (kkimg:) ── */
        localImages: "Local images",
        imageInsert: "Image",
        imageTooLarge: "The image is too large (2 MB max).",
        imageUnsupported: "Unsupported image format.",
        imageNotTransferred: "Contains local images, which are not transferred.",
        imageFallbackAvailable: "On other devices the alt text is shown.",
        imageStorageUnavailable: "Local images are unavailable in this browser.",

        updateAvailable: "New version available",
        updateAction: "Update",

        /* ── Generic actions & shared labels ── */
        close: "Close",
        back: "Back",
        cancel: "Cancel",
        confirm: "Confirm",
        share: "Share",
        edit: "Edit",
        print: "Print",
        copy: "Copy",
        cards: "Cards",
        openSettings: "Open settings",
        toHomeAria: "NSC – to the home page",
        imageUnavailable: "Image unavailable",
        frontSide: "Front",
        backSide: "Back",

        /* ── Deck actions ── */
        rename: "Rename",
        delete: "Delete",
        deleteConfirm: "Really delete?",
        changeFolder: "Change folder",
        changeFolderAria: (folder) => `Change folder: ${folder}`,
        folderMoveHint: (deckName) => `“${deckName}” will be moved to this folder.`,
        renameDeck: "Rename deck",
        renameDeckAria: (name) => `Rename deck: ${name}`,
        newDeckName: "New name of the deck",
        archive: "Archive",
        unarchive: "Unarchive",

        /* ── Rename decks (/rename) ── */
        renameTitle: "Rename decks",
        renameSubtitle: "Rename several decks in one go. Progress and folders stay put.",
        renameSaveAll: "Save all changes",
        renameSaved: "Saved.",

        /* ── Manage decks (/manage) ── */
        manageTitle: "Manage decks",
        manageSubtitle: "Select decks and rename, move, archive or delete them together.",
        manageSelectAll: "Select all",
        manageClearSelection: "Clear selection",
        manageSelectedCount: (n) => `${n} selected`,
        manageRenamePattern: "Rename by pattern",
        managePatternPrefix: "Prefix",
        managePatternSuffix: "Suffix",
        managePatternFind: "Find",
        managePatternReplace: "Replace",
        manageMoveHint: (n) =>
            n === 1
                ? "This deck will be moved to this folder."
                : `These ${n} decks will be moved to this folder.`,
        manageDraftHint: "Drafts cannot be moved or archived.",
        manageArchivedHint: "Archived decks cannot be moved — unarchive them first.",
        manageDeleteTitle: (n) => (n === 1 ? "Delete 1 deck?" : `Delete ${n} decks?`),
        manageDeleteBody:
            "Deleting cannot be undone. Decks that are members of sets vanish from them.",

        /* ── Sets ── */
        setsHeading: "Sets",
        setsSubtitle: "Bundle several decks into a set and study them together.",
        newSet: "New set",
        setNameLabel: "Set name",
        setCreateAction: "Create set",
        setCreateTypeHint: "A set only contains decks of one type.",
        setDeckCount: (n) => (n === 1 ? "1 deck" : `${n} decks`),
        setEmpty: "This set does not contain any decks yet.",
        setNotFound: "Set not found.",
        setCardsInSet: "Decks in this set",
        setAddDecks: "Add decks",
        setRenameAria: (name) => `Rename set: ${name}`,
        setDeleteConfirm: "Really delete this set?",

        /* ── Folder pages (/folder/[name]) ── */
        openFolderPage: (folder) => `Open folder page: ${folder}`,
        renameFolder: "Rename folder",
        renameFolderName: "New folder name",
        deleteFolder: "Delete folder",
        deleteFolderTitle: (folder) => `Delete folder "${folder}"?`,
        deleteFolderBody: (n) => `All ${n} decks move to "Eigene".`,
        emptyFolderPage: "No deck in this folder.",

        /* ── Home drag & drop ── */
        deckMoved: (deck, folder) => `“${deck}” was moved to “${folder}”.`,
        dropMoveHint: "Drop here to move",

        /* ── Study controls & flashcard arias ── */
        flip: "Flip",
        next: "Next",
        wrong: "Wrong",
        right: "Right",
        revealFirst: "Flip first",
        showAnswer: "Show answer",
        showFront: "Show front",
        nextCard: "Next card",

        /* ── Typing mode (cram) ── */
        typingMode: "Typing mode",
        typingToggle: "Type",
        typedCorrect: "Right",
        typedClose: "Almost right",
        typedWrong: "Wrong",
        typeAnswerLabel: "Type your answer",

        /* ── Session completion ── */
        doneTitle: "Done!",
        doneAllLearned: "All cards are learned or currently unavailable.",
        backToDeck: "Back to the deck",
        overviewDoneTitle: "Overview complete",
        overviewDoneText: (total) =>
            `All ${total} cards have been seen. Start the study mode now to rate answers.`,
        startStudy: "Start study mode",
        studyTimeTotal: (time) => `Total study time: ${time}`,

        /* ── Deck page ── */
        ctaViewCards: "View cards",
        ctaContinue: "Continue learning",
        skipOverview: "Skip overview",
        progressLabel: "Learning progress",
        overviewState: (done) => `Overview: ${done ? "complete" : "not started"}`,
        browseCards: "Browse cards",
        noCardsInBox: "No cards in this box.",
        noCardsInMoonBox: "No cards in the moon box.",
        resetOverview: "Reset overview",
        resetOverviewConfirm: "Reset the overview of this deck?",
        resetProgress: "Reset progress",
        resetProgressConfirm: "Reset the progress of this deck?",
        resetStudyTime: "Reset study time",
        resetStudyTimeConfirm: "Reset the study time of this deck?",

        /* ── Tag-filtered sessions ── */
        studyByTag: "Study by tag",
        tagSessionOf: (tag) => `Cram session: #${tag}`,
        tagOnlyMooned: "All cards with this tag are asleep.",

        /* ── Overview mode page ── */
        overviewBanner: "Overview mode – cards are not graded",
        cardsViewed: (seen, total) => `${seen} / ${total} cards seen`,

        /* ── Home sample-deck offer ── */
        sampleDialogTitle: "No decks yet",
        sampleDialogText:
            "Everything is still empty here. Import the sample deck and see how studying with NSC works.",
        sampleDialogConfirm: "Import sample deck",
        sampleDialogLater: "Later",
        sampleDeckFolder: "Sample",
        sampleDeckName: "Sample deck",
        sampleImported: "Sample deck imported – happy studying!",
        sampleLoadFailed: "The sample deck could not be loaded.",

        /* ── Error page ── */
        notFoundTitle: "Page not found",
        notFoundText: "The requested page does not exist or has been moved.",
        errorTitle: "Something went wrong",
        unexpectedErrorText: "An unexpected error occurred.",
        toHome: "To the home page",

        /* ── Breadcrumbs, sections, offline, footer ── */
        breadcrumbsAria: "Breadcrumb navigation",
        sectionCram: "Study mode",
        sectionOverview: "Overview",
        sectionExport: "Export",
        accountTitle: "Account",
        offlineTitle: "You are offline",
        offlineText:
            "This page needs an internet connection. Your decks stay stored locally – once you are back online, you can continue.",
        footerImprint: "Imprint",
        footerLegalAria: "Legal",
        footerPrivacy: "Privacy",
        footerLicenses: "Licenses",

        /* ── SEO ── */
        siteTagline: "Learn vocabulary in decks – repeated until it sticks.",
        docsAsideChapter: "Matching this chapter",
        docsAsideOverview: "The app at a glance",

        /* ── Document titles ── */
        titleEdit: "Edit deck",
        titleOverview: "Overview",
        titleCram: "Study mode",
        titleExport: "Export deck",
        titlePrint: "Print deck",
        titleCreate: "Create deck",
        titleImport: "Import",
        titleUpload: "Upload",
        titleAccount: "Account",
        tabCreate: "Create",
        ioTabsAria: "Create, upload and import decks",

        /* ── Theme ── */
        themeSection: "Appearance",
        themeLight: "Light",
        themeDark: "Dark",
        themeSystem: "System",

        /* ── Account desk ── */
        accountSubtitle: "No server – all data stays on this device.",
        statsTitle: "Statistics",
        legendAria: "Cards per segment",
        inOverview: "In overview",
        statDecks: "Decks",
        statCards: "Cards",
        statLearned: "Learned",
        statOverview: "Overview",
        statStudyTime: "Study time",
        storageTitle: "Local storage",
        storageNote: "Everything lives exclusively on this device – details in the",
        storageNoteLink: "privacy policy",
        outlineProgress: "Learning progress per card (Leitner box), per deck hash",
        outlineSettings: "Settings: pure mode, theme, language, dismissed notices",
        outlineFolders: "Expanded state of the folder overview on the home page",
        outlinePrivacy: "Privacy notice dismissed (in kk-settings)",
        outlineImpersistent: "Notice about non-persistent data dismissed (in kk-settings)",
        outlineDecksDb: "Uploaded decks including raw markdown (key: slug)",
        foldersCount: (n) => (n === 1 ? "1 folder" : `${n} folders`),
        decksCount: (n) => (n === 1 ? "1 deck" : `${n} decks`),
        settingsSummary: (pure) => `Pure mode: ${pure}`,
        totalSize: (size) => `Total: approx. ${size}`,
        syncTitle: "Synchronize",
        yes: "Yes",
        no: "No",
        dangerTitle: "Delete all data",
        dangerText:
            "Irrevocably removes all data of this app on this device: decks (IndexedDB), learning progress, overview, study time, settings.",
        deleteAll: "Delete all data",
        deleteAllConfirm:
            "Really delete all data? Decks, progress and settings are then gone for good – this cannot be undone.",

        /* ── Statistics page (/stats) ── */
        statsHeading: "Statistics",
        statsSubtitle: "This device's learning history – activity, streak and per-deck overview.",
        statsToday: "Today",
        statsStreak: (n) => `Streak: ${n} days`,
        statsActivity: "Activity",
        statsPerDeck: "Per deck",
        statsNoHistory: "No activity recorded yet.",
        statsToStats: "To statistics",
        statsDayCount: (correct, wrong) => {
            const n = correct + wrong;
            return `${n === 1 ? "1 answer" : `${n} answers`}: ${correct} right, ${wrong} wrong`;
        },
        problemCardsHeading: "Problem cards",
        problemCardsEmpty: "No problem cards – keep it up!",
        problemCardsPractice: "Practice problem cards",
        problemLapses: (n) => `wrong ${n}×`,
        problemSessionTitle: "Remedial session",

        /* ── Deck editor ── */
        exportMarkdown: "Export as markdown",
        addFromMarkdown: "Add from markdown",
        replaceWithMarkdown: "Replace with markdown",
        mdAddTitle: "Add cards from markdown",
        mdReplaceTitle: "Replace cards with markdown",
        mdAddHint: "Cards from the pasted markdown are appended to the existing cards.",
        mdReplaceCaution: "Careful:",
        mdReplaceHint: "All existing cards are replaced by the pasted markdown.",
        mdNoValidCards: "No valid cards found in the input.",
        mdAddAction: "Add",
        mdReplaceAction: "Replace",
        exportMdTitle: "Export markdown",
        exportMdHint: "The whole deck as markdown – copy it or save it as a file.",
        exportPreviewAria: "Markdown preview",
        copiedToast: "Markdown copied to the clipboard.",
        copyFailedToast: "Copy failed – please select the text manually and copy it.",
        saveFileTitle: "Save as .md file",
        titleLabel: "Title",
        titlePlaceholder: "e.g. Lesson 22",
        cardsEditAria: "Edit cards",
        noCardsYet: "No cards yet.",
        selectAllCards: "Select all cards",
        actionsCol: "Actions",
        addCard: "+ Add card",
        deleteOneCard: "Delete card",
        deleteManyCards: "Delete cards",
        skipOneNote: "A card without front or back is not saved.",
        skipManyNote: "Cards without front or back are not saved.",
        formatIntro: "Allowed formatting:",
        formatSelectHint: " – select text to wrap it; click a marker to remove it.",
        formatHintIntro: "Square brackets (e.g. ",
        formatHintOutro:
            ") mark a memory aid – it is hidden in pure mode. Also available per card:",
        formatExtra: "for a context (example sentence below the answer), ",
        formatTags: "for tags, optionally an image (",
        formatImage:
            ", before the moon, on both sides of the card – https:// URLs only, at most one per card) and a trailing ",
        formatMoon: " (moon), which hides the card from every study session.",
        selectCard: "Select card",
        contextExamplePlaceholder: "Context (::) – e.g. an example sentence",
        cardImageAria: "Card image",
        cardImagePlaceholder: "Image at the end of the line: ![alt](https://…)",

        /* ── SourceField style toolbar ── */
        selectionStyleTitle: (label, delim) => `Selection ${label} (${delim}…${delim})`,
        selectionStyleAria: (label) => `Format selection as ${label}`,
        styleNames: {
            bold: "bold",
            italic: "italic",
            code: "code",
            underline: "underlined",
            strike: "struck through",
            mark: "highlighted",
            sup: "superscript",
            sub: "subscript",
        },

        /* ── Sync peer card ── */
        syncConnectedToast: "Connected – the data is being synchronized.",
        syncConnecting: "Connecting …",
        syncHostOpen: "Host open – waiting for the other device.",
        syncRunning: "Connected – sync is running.",
        syncByeLog: "[sync] bye – connection closed. Bye!",
        syncByeToast: "Bye! Until the next sync.",
        openHostAction: "Open as host",
        peerIdLabel: "Peer ID of the other device",
        syncLogAria: "Sync log",
        syncNote:
            "Synchronize this device directly with another device (WebRTC via PeerJS – the data never leaves the devices, only the peer ID goes through the signaling server). Both devices must be online. The peer ID is the shared secret: it is transferred via QR code or by typing it in.",
        syncHostLabel: "Peer ID of this device – enter it on the other device or scan the QR code:",
        syncHostScopeHint:
            "The room stays open only while this page is open and in the foreground.",
        connectAction: "Connect",
        disconnectAction: "Disconnect",

        /* ── Export & sharing ── */
        exportTitle: "Export deck",
        exportSubtitleHint:
            "Create a link with cards, progress only, or both. Channel: QR code, copy, or your device's share menu.",
        exportScopeAria: "Export scope",
        shareEllipsis: "Share …",
        shareProgressOnly: "Progress only",
        shareCardsOnly: "Cards only",
        progressLinkTitle: "Progress link",
        deckLinkTitle: "Deck link",
        deckPlusProgress: "Deck + progress",
        copyLink: "Copy link",
        copiedMark: "Copied ✓",
        copyFailedNote: "Copy failed – please copy the link manually from the field.",
        copyProgressLink: "Copy progress link",
        progressLinkHint:
            "The link contains only the learning progress – the deck must already exist on the other device.",
        cardsLinkHint: "The link contains only the deck's cards – without learning progress.",
        bothLinkHint: "One link is enough: cards and learning progress travel together.",
        progressShareText: "NSC progress:",
        deckShareText: "NSC deck:",
        shareVia: "Share via",
        qrSmallHint:
            "The link is smaller than half of the maximum QR size – a server link only pays off for larger decks.",
        qrTooLargeWarning:
            "The link is too long for a QR code – the deck is too large to scan. Please copy the link or share it as a server link.",
        shareUnsupported: "Sharing is not supported on this device.",
        enlargeQr: "Enlarge QR code",
        qrLabel: "QR code",
        qrNotPossible: "QR code not possible",
        qrTooLargeText: "The deck is too large for a QR code. Copy the link or use “Share …”.",
        qrCloseHint: "Click or Esc to close",
        scanQrAction: "Scan QR code",
        scannerUnsupported:
            "This browser does not support the QR scanner – paste the link manually instead.",
        scannerCameraFailed:
            "Camera unavailable – please allow camera access or paste the link manually.",
        scannerHint:
            "Hold the QR code in front of the camera – the link is picked up automatically",
        serverLinkEncrypted: "Server link (encrypted)",
        copyServerLink: "Copy server link",
        serverLinkNoteA:
            "The server stores only the encrypted data – the key is part of the link's path (",
        serverLinkNoteB: "); only the ",
        serverLinkNoteC: " is sent to the server API. The link is valid for ",
        serverLinkDays: "2 days",
        serverLinkNoteD:
            ". Treat it like a password: anything that logs the full URL (chat apps, link previews, browser sync) can leak the key.",
        serverLinkTooLargeNote:
            "This deck is too large for a link in the URL (let alone a QR code). As an encrypted server link a short QR code is enough: the data is encrypted with a key that only the link itself contains.",
        shareAsServerLink: "Share encrypted as a server link",

        /* ── Import / create / upload pages ── */
        importSubtitle:
            "Paste a shared link. Deck links (/c/…, /t/…) open as a draft “Draft-{n}” in the “Drafts” folder in the editor; progress links (/p/…) apply to an existing deck; server links (/k/…) are decrypted locally.",
        linkLabel: "Link",
        importPlaceholder: "https://…/c/…, /p/…, /t/… or server link …/k/{id}.{key}",
        linkInvalidReason: (reason) => `The link is invalid or damaged. (${reason})`,
        linkInvalid: "The link is invalid or damaged.",
        linkMissing: "Please paste a link.",
        progressAdopted: "Progress applied.",
        createSubtitle:
            "Creates an empty draft “Draft-{n}” in the “Drafts” folder and opens it directly in the editor.",
        createHint:
            "The draft is automatically named Draft-{n} (n = last draft + 1) and lives in the “Drafts” folder. After saving in the editor you choose the final folder.",
        createNewDeck: "Create a new deck",
        uploadSubtitle:
            "Choose a .md file – its own heading (# Title) becomes the deck's name, without one the file's name (extension stripped). The deck lands as a draft in the “Drafts” folder, ready to review and adjust in the editor.",
        fileLabel: "File (.md)",
        fileReadFailed: "The file could not be read.",
        uploadFormatA: "Format: one line ",
        uploadFormatB: " and one line per card ",
        uploadBatchSummary: (n) => `${n} decks created as drafts.`,
        uploadResultCreated: "Draft created",
        uploadResultInvalid: "Unreadable — upload it on its own to inspect it in the editor.",
        uploadResultWrongType: "Not a .md file.",

        /* ── Protocol redirect pages ── */
        openingLink: "Opening link …",
        decryptingServerLink: "Decrypting server link …",

        /* ── Draft flow toasts ── */
        draftCreateFailed: "The draft could not be created.",
        templateLoadFailed: "The template (barebones-deck.md) could not be loaded.",

        /* ── Boot toasts ── */
        privacyToastText: "Please read our privacy policy before using the app.",
        privacyPolicyLink: "Privacy policy",
        impersistentToastTitle: "Data is not stored permanently",
        impersistentToastText:
            "Progress and uploaded decks are lost as soon as you close the browser – for example in incognito/private mode or when the browser blocks storage.",

        /* ── Deck meta ── */
        metaLanguage: "Language",
        metaCount: "Count",
        metaAuthor: "Author",
        metaSource: "Source",
        metaDescription: "Description",
    },

    MIGRATION: {
        title: "Migration – NSC",
        running: "Your data from version 1 is being transferred – one moment, please.",
        failedTitle: "Transfer failed",
        failedText:
            "Your data from version 1 could unfortunately not be transferred. It remains stored locally and is not deleted.",
        continueAction: "Continue",
    },

    SYNC: {
        peerUnreachable: "The other device is unreachable – is it running host mode?",
        signalingFailed: "Connection to the signaling server failed – please check the network.",
        idTaken: "This peer ID is already taken – please try again.",
        connectionFailed: "Connection failed.",
        signalingRetry: (attempt, max) =>
            `Signaling server unreachable (attempt ${attempt} of ${max}) – retrying…`,
        signalingConnecting: "Connecting to signaling server…",
        signalingConnected: "Signaling server connected.",
        signalingLost: "Signaling connection lost – reconnecting…",
        signalingReconnected: "Signaling connection re-established.",
        dialingHost: "Establishing connection to host…",
        channelOpen: "Data channel open – syncing…",
        channelTimeout: (seconds) =>
            `Data channel could not be established (timeout after ${seconds} s).`,
        connectionClosed: "Connection ended.",
        p2pFailed:
            "No direct connection between the devices possible (TURN relay unreachable) – please connect to the same network as the other device.",
        applied: (added, merged, sets) =>
            `applied: ${added} new decks, ${merged} merged, ${sets} sets applied`,
        doneOne: "Sync done – 1 new deck.",
        doneMany: (count) => `Sync done – ${count} new decks.`,
        packageInvalid: "Sync package invalid.",
        invalidPeerId: "Invalid peer ID.",
    },

    SHARE: {
        badRequest: "Invalid request.",
        linkExpired: "Link expired.",
        tooManyRequests: "Too many requests – please try again later.",
        notConfigured: "Server links are not configured on this server.",
        serverError: (status) => `Server error (HTTP ${status}).`,
        networkError: "Network error – are you online?",
        invalidResponse: "Invalid server response.",
        decryptFailed: "Key wrong or data damaged.",
        linkDamaged: "The link is invalid or damaged.",
    },
};
