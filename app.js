// app.js - KohiLog Application Logic (Kawaii Mascot, Context Filters, Mes Cafés Ranking, Extraction Recipes)

(function() {
  'use strict';

  // Global State
  let logs = [];
  let currentTab = 'places'; // 'places' or 'bags'
  let placesSubMode = 'cards'; // 'cards' or 'map'
  let bagsSubMode = 'cards'; // 'cards' or 'world'
  let activeMapCountry = null; // null = all countries, or ISO code like 'FR', 'CH', 'DK'
  let activeWorldOrigin = null; // null = all origins, or ISO code like 'ET', 'CO'
  let placesMap = null;
  let placesMarkerGroup = null;
  let worldGlobeRenderer = null;
  let lastMascotIdx = -1;
  let searchQuery = '';
  let isSearchOpen = false;
  let selectedTags = new Set();
  let editingLogId = null;

  const MOKA_QUOTES = [
    'Extraction terminée ! ☕✨',
    'Quoi, encore du travail ?? (눈_눈)☕',
    'Moka sends warm coffee vibes! (◕‿◕)♡',
    'Pause flat white obligatoire ! 🥛✨',
    'Dialed in to perfection! (✧ω✧)',
    'Trop de caféine, je vibre ! ⚡☕'
  ];

  // Form State
  let currentEntryType = 'place'; // 'place' or 'bag'
  let isCurrentPhotoCutout = false;
  let formPhotos = []; // Ordered deduplicated photos[] for current entry (index 0 = cover!)
  let placeSearchTimeout = null;
  let mapsExtractTimeout = null;
  let currentPlaceSuggestions = [];
  let highlightedSuggestionIdx = -1;
  let isMapsUrlAutoFilled = false;
  let lastResolvedMapsUrl = '';
  let activeSearchController = null;
  let activeLocateController = null;
  let pendingPlaceSuggestion = null;
  let pendingAlternatives = [];
  let miniPinMap = null;
  let miniPinMarker = null;
  let userGeoLocation = null; // { lat, lng } cached from EXIF / GPS
  let lastKnownCity = (function () {
    try { return localStorage.getItem('kohilog_last_city') || ''; } catch (e) { return ''; }
  })();

  // Carousel, Lightbox & Share Card State
  let activeDetailPhotos = [];
  let activeCarouselIndex = 0;
  let activeShareResult = null;

  // Cutout Studio State
  let cutoutCanvas = null;
  let cutoutCtx = null;
  let originalImage = null;
  let originalImageData = null;
  let currentTool = 'wand'; // 'wand', 'eraser', 'brush'
  let isPointerDown = false;
  let tolerance = 35;

  // Camera State
  let cameraStream = null;
  let facingMode = 'environment';
  let countdownTimer = null;

  // Detail Modal State
  let activeDetailLog = null;

  // Context-Separated Preset Tags (Places vs Grains)
  const PLACE_PRESET_TAGS = [
    { label: '☀️ Terrace', tag: 'Terrace' },
    { label: '🛋️ Cozy', tag: 'Cozy' },
    { label: '🏷️ Roaster', tag: 'Roaster' },
    { label: '☕ Specialty', tag: 'Specialty' },
    { label: '💻 Wi-Fi', tag: 'Wi-Fi' },
    { label: '🥐 Pastries', tag: 'Pastries' },
    { label: '🌞 Sunny', tag: 'Sunny' }
  ];

  const GRAIN_PRESET_TAGS = [
    { label: '🌸 Floral', tag: 'Floral' },
    { label: '🍓 Fruity', tag: 'Fruity' },
    { label: '🍋 Citrus', tag: 'Citrus' },
    { label: '🍫 Chocolate', tag: 'Chocolate' },
    { label: '🍯 Caramel', tag: 'Caramel' },
    { label: '🫐 Berry', tag: 'Berry' },
    { label: '🍑 Stone Fruit', tag: 'Stone Fruit' },
    { label: '🌰 Nutty', tag: 'Nutty' },
    { label: '🌶️ Spiced', tag: 'Spiced' }
  ];

  // DOM Elements Cache
  const elements = {
    // Nav & Segmented Switch
    segTabs: document.querySelectorAll('.seg-tab'),
    viewSections: document.querySelectorAll('.view-section'),
    totalPlacesBadge: document.getElementById('totalPlacesBadge'),
    totalBagsBadge: document.getElementById('totalBagsBadge'),
    placesViewToggleBtn: document.getElementById('placesViewToggleBtn'),
    bagsViewToggleBtn: document.getElementById('bagsViewToggleBtn'),
    mascotBtn: document.getElementById('mascotBtn'),

    // Top-Nav Compact Search Overlay
    openSearchBtn: document.getElementById('openSearchBtn'),
    headerSearchBar: document.getElementById('headerSearchBar'),
    closeSearchBtn: document.getElementById('closeSearchBtn'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),

    // Storage Alert
    storageAlertBanner: document.getElementById('storageAlertBanner'),
    storageAlertPct: document.getElementById('storageAlertPct'),
    openBackupFromAlertBtn: document.getElementById('openBackupFromAlertBtn'),
    storageUsageText: document.getElementById('storageUsageText'),
    storageUsageBar: document.getElementById('storageUsageBar'),

    // Views
    placesGrid: document.getElementById('placesGrid'),
    placesMapView: document.getElementById('placesMapView'),
    placesMapLeaflet: document.getElementById('placesMapLeaflet'),
    mapCountryPills: document.getElementById('mapCountryPills'),
    btnMapRecenter: document.getElementById('btnMapRecenter'),
    bagsGrid: document.getElementById('bagsGrid'),
    bagsWorldView: document.getElementById('bagsWorldView'),
    coffeeWorldCanvas: document.getElementById('coffeeWorldCanvas'),
    worldOriginPills: document.getElementById('worldOriginPills'),
    resetWorldGlobeBtn: document.getElementById('resetWorldGlobeBtn'),
    worldGlobeCaption: document.getElementById('worldGlobeCaption'),
    worldOriginGrainsList: document.getElementById('worldOriginGrainsList'),

    // Stats Drawer
    openStatsBtn: document.getElementById('openStatsBtn'),
    statsModal: document.getElementById('statsModal'),
    closeStatsModalBtn: document.getElementById('closeStatsModalBtn'),
    statsTotalPlaces: document.getElementById('statsTotalPlaces'),
    statsTotalBags: document.getElementById('statsTotalBags'),
    statsScoreAverage: document.getElementById('statsScoreAverage'),
    statsTotalFavs: document.getElementById('statsTotalFavs'),
    ratingDistribution: document.getElementById('ratingDistribution'),
    roastersDistribution: document.getElementById('roastersDistribution'),
    flavorCloud: document.getElementById('flavorCloud'),

    // Modal Form Elements
    openNewEntryBtn: document.getElementById('openNewEntryBtn'),
    coffeeModal: document.getElementById('coffeeModal'),
    closeCoffeeModalBtn: document.getElementById('closeCoffeeModalBtn'),
    cancelCoffeeBtn: document.getElementById('cancelCoffeeBtn'),
    saveCoffeeBtn: document.getElementById('saveCoffeeBtn'),
    coffeeForm: document.getElementById('coffeeForm'),
    coffeeModalTitle: document.getElementById('coffeeModalTitle'),
    modalEmojiIcon: document.getElementById('modalEmojiIcon'),
    switchTypePlace: document.getElementById('switchTypePlace'),
    switchTypeBag: document.getElementById('switchTypeBag'),
    entryTypeInput: document.getElementById('entryTypeInput'),
    entryId: document.getElementById('entryId'),

    // Place Fields & Progressive Discovery
    fieldsSectionPlace: document.getElementById('fieldsSectionPlace'),
    mapsUrlInput: document.getElementById('mapsUrlInput'),
    parseMapsUrlBtn: document.getElementById('parseMapsUrlBtn'),
    searchMapsBtn: document.getElementById('searchMapsBtn'),
    placeNameInput: document.getElementById('placeNameInput'),
    placeSuggestionsDropdown: document.getElementById('placeSuggestionsDropdown'),
    placeAutofillBanner: document.getElementById('placeAutofillBanner'),
    placeAutofillText: document.getElementById('placeAutofillText'),
    placeLocatingCard: document.getElementById('placeLocatingCard'),
    placeLocatingText: document.getElementById('placeLocatingText'),
    cancelLocatingBtn: document.getElementById('cancelLocatingBtn'),
    placeConfirmCard: document.getElementById('placeConfirmCard'),
    confirmSourcePill: document.getElementById('confirmSourcePill'),
    confirmNewBadge: document.getElementById('confirmNewBadge'),
    confirmPlaceName: document.getElementById('confirmPlaceName'),
    confirmPlaceMeta: document.getElementById('confirmPlaceMeta'),
    confirmPlaceYesBtn: document.getElementById('confirmPlaceYesBtn'),
    confirmPlaceOtherBtn: document.getElementById('confirmPlaceOtherBtn'),
    placePickerWrap: document.getElementById('placePickerWrap'),
    nearMeBtn: document.getElementById('nearMeBtn'),
    togglePinAdjustBtn: document.getElementById('togglePinAdjustBtn'),
    miniPinMapWrap: document.getElementById('miniPinMapWrap'),
    miniPinLeaflet: document.getElementById('miniPinLeaflet'),
    closeMiniPinBtn: document.getElementById('closeMiniPinBtn'),
    placePrecisionPill: document.getElementById('placePrecisionPill'),
    nearbyCafesBox: document.getElementById('nearbyCafesBox'),
    nearbyCafesTitle: document.getElementById('nearbyCafesTitle'),
    nearbyCafesList: document.getElementById('nearbyCafesList'),
    closeNearbyCafesBtn: document.getElementById('closeNearbyCafesBtn'),
    mapsLinkedPill: document.getElementById('mapsLinkedPill'),
    grainExtractionToggle: document.getElementById('grainExtractionToggle'),
    grainSensoryToggle: document.getElementById('grainSensoryToggle'),
    sensoryToggleSummary: document.getElementById('sensoryToggleSummary'),
    placeVibeFieldWrap: document.getElementById('placeVibeFieldWrap'),
    extraDetailsToggle: document.getElementById('extraDetailsToggle'),
    extraDetailsSummary: document.getElementById('extraDetailsSummary'),
    mapsLinkFieldWrap: document.getElementById('mapsLinkFieldWrap'),
    placeLatInput: document.getElementById('placeLatInput'),
    placeLngInput: document.getElementById('placeLngInput'),
    placeCityInput: document.getElementById('placeCityInput'),
    placeCountryInput: document.getElementById('placeCountryInput'),
    placeLocationSourceInput: document.getElementById('placeLocationSourceInput'),
    placeLocationPrecisionInput: document.getElementById('placeLocationPrecisionInput'),
    placeExternalIdInput: document.getElementById('placeExternalIdInput'),
    placeLocationInput: document.getElementById('placeLocationInput'),
    placeDrinksInput: document.getElementById('placeDrinksInput'),
    placeVibeInput: document.getElementById('placeVibeInput'),
    placeVibeBadge: document.getElementById('placeVibeBadge'),

    // Bag Fields
    fieldsSectionBag: document.getElementById('fieldsSectionBag'),
    bagNameInput: document.getElementById('bagNameInput'),
    bagRoasterInput: document.getElementById('bagRoasterInput'),
    bagOriginInput: document.getElementById('bagOriginInput'),
    bagBoughtAtInput: document.getElementById('bagBoughtAtInput'),
    bagProcessInput: document.getElementById('bagProcessInput'),
    bagVarietyInput: document.getElementById('bagVarietyInput'),
    bagRoastDateInput: document.getElementById('bagRoastDateInput'),
    bagBrewMethodInput: document.getElementById('bagBrewMethodInput'),
    extractDoseInput: document.getElementById('extractDoseInput'),
    extractWaterInput: document.getElementById('extractWaterInput'),
    extractGrindInput: document.getElementById('extractGrindInput'),
    extractTempInput: document.getElementById('extractTempInput'),
    extractTimeInput: document.getElementById('extractTimeInput'),
    extractionRatioBadge: document.getElementById('extractionRatioBadge'),

    // Photo & Bag Scanner Fields
    photoPickerSection: document.getElementById('photoPickerSection'),
    photoSectionLabel: document.getElementById('photoSectionLabel'),
    photoBadgeTag: document.getElementById('photoBadgeTag'),
    photoPreviewImg: document.getElementById('photoPreviewImg'),
    photoPlaceholder: document.getElementById('photoPlaceholder'),
    photoPlaceholderTitle: document.getElementById('photoPlaceholderTitle'),
    photoPlaceholderSub: document.getElementById('photoPlaceholderSub'),
    cutoutActiveBadge: document.getElementById('cutoutActiveBadge'),
    startCameraBtn: document.getElementById('startCameraBtn'),
    filePhotoInput: document.getElementById('filePhotoInput'),
    scanBagLabelBtn: document.getElementById('scanBagLabelBtn'),
    bagScanBanner: document.getElementById('bagScanBanner'),
    bagScanBannerText: document.getElementById('bagScanBannerText'),
    bagPasteFallbackBox: document.getElementById('bagPasteFallbackBox'),
    bagLabelTextInput: document.getElementById('bagLabelTextInput'),
    parseBagTextBtn: document.getElementById('parseBagTextBtn'),
    btnMapsPhoto: document.getElementById('btnMapsPhoto'),
    openCutoutStudioBtn: document.getElementById('openCutoutStudioBtn'),
    removePhotoBtn: document.getElementById('removePhotoBtn'),
    placePhotosStrip: document.getElementById('placePhotosStrip'),
    exifDateBanner: document.getElementById('exifDateBanner'),
    exifDateBannerText: document.getElementById('exifDateBannerText'),
    photoDataUrl: document.getElementById('photoDataUrl'),
    isCutoutInput: document.getElementById('isCutoutInput'),

    // Ratings & Sensory
    dateInput: document.getElementById('dateInput'),
    priceInput: document.getElementById('priceInput'),
    currencyInput: document.getElementById('currencyInput'),
    ratingInput: document.getElementById('ratingInput'),
    ratingValueBadge: document.getElementById('ratingValueBadge'),
    clearRatingBtn: document.getElementById('clearRatingBtn'),
    beansRatingSelector: document.getElementById('beansRatingSelector'),
    ratingLabelText: document.getElementById('ratingLabelText'),
    applyAvgScoreBtn: document.getElementById('applyAvgScoreBtn'),
    sensoryScoresRow: document.getElementById('sensoryScoresRow'),
    flavorSlidersBox: document.getElementById('flavorSlidersBox'),
    ratingTaste: document.getElementById('ratingTaste'),
    tasteValueBadge: document.getElementById('tasteValueBadge'),
    ratingAroma: document.getElementById('ratingAroma'),
    aromaValueBadge: document.getElementById('aromaValueBadge'),
    sliderAcidity: document.getElementById('sliderAcidity'),
    valAcidity: document.getElementById('valAcidity'),
    sliderSweetness: document.getElementById('sliderSweetness'),
    valSweetness: document.getElementById('valSweetness'),
    sliderBody: document.getElementById('sliderBody'),
    valBody: document.getElementById('valBody'),
    sliderVibe: document.getElementById('sliderVibe'),
    valVibe: document.getElementById('valVibe'),
    rowVibeSlider: document.getElementById('rowVibeSlider'),
    labelVibeSlider: document.getElementById('labelVibeSlider'),
    tagsGroupLabel: document.getElementById('tagsGroupLabel'),
    presetTagsContainer: document.getElementById('presetTagsContainer'),
    customTagInput: document.getElementById('customTagInput'),
    addCustomTagBtn: document.getElementById('addCustomTagBtn'),
    selectedTagsList: document.getElementById('selectedTagsList'),
    notesInput: document.getElementById('notesInput'),
    favoriteCheckbox: document.getElementById('favoriteCheckbox'),

    // Cutout Studio Modal
    cutoutModal: document.getElementById('cutoutModal'),
    closeCutoutModalBtn: document.getElementById('closeCutoutModalBtn'),
    cancelCutoutBtn: document.getElementById('cancelCutoutBtn'),
    applyCutoutBtn: document.getElementById('applyCutoutBtn'),
    btnAutoCutout: document.getElementById('btnAutoCutout'),
    btnWandTool: document.getElementById('btnWandTool'),
    btnEraserTool: document.getElementById('btnEraserTool'),
    btnBrushTool: document.getElementById('btnBrushTool'),
    btnResetCutout: document.getElementById('btnResetCutout'),
    cutoutTolerance: document.getElementById('cutoutTolerance'),
    valTolerance: document.getElementById('valTolerance'),
    stickerBorderCheck: document.getElementById('stickerBorderCheck'),
    cutoutCanvasEl: document.getElementById('cutoutCanvas'),
    cutoutViewport: document.getElementById('cutoutViewport'),

    // Detail Modal
    detailModal: document.getElementById('detailModal'),
    closeDetailModalBtn: document.getElementById('closeDetailModalBtn'),
    detailTypeBadge: document.getElementById('detailTypeBadge'),
    detailSubBadge: document.getElementById('detailSubBadge'),
    detailRating: document.getElementById('detailRating'),
    detailPhotoWrapper: document.getElementById('detailPhotoWrapper'),
    detailCarouselTrack: document.getElementById('detailCarouselTrack'),
    carouselPrevBtn: document.getElementById('carouselPrevBtn'),
    carouselNextBtn: document.getElementById('carouselNextBtn'),
    carouselCounterBadge: document.getElementById('carouselCounterBadge'),
    carouselDots: document.getElementById('carouselDots'),
    detailPhoto: document.getElementById('detailPhoto'),
    detailFavToggleBtn: document.getElementById('detailFavToggleBtn'),
    sharePlaceBtn: document.getElementById('sharePlaceBtn'),
    detailLogShotBtn: document.getElementById('detailLogShotBtn'),

    // Lightbox & Share Card Modals
    photoLightboxModal: document.getElementById('photoLightboxModal'),
    closeLightboxBtn: document.getElementById('closeLightboxBtn'),
    lightboxPrevBtn: document.getElementById('lightboxPrevBtn'),
    lightboxNextBtn: document.getElementById('lightboxNextBtn'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCounter: document.getElementById('lightboxCounter'),
    shareCardModal: document.getElementById('shareCardModal'),
    closeShareCardModalBtn: document.getElementById('closeShareCardModalBtn'),
    shareCardLoading: document.getElementById('shareCardLoading'),
    shareCardPreviewImg: document.getElementById('shareCardPreviewImg'),
    shareNativeBtn: document.getElementById('shareNativeBtn'),
    downloadSharePngBtn: document.getElementById('downloadSharePngBtn'),
    copySharePngBtn: document.getElementById('copySharePngBtn'),
    detailName: document.getElementById('detailName'),
    detailCafeRow: document.getElementById('detailCafeRow'),
    detailCafe: document.getElementById('detailCafe'),
    detailLocBullet: document.getElementById('detailLocBullet'),
    detailLocation: document.getElementById('detailLocation'),
    detailMapsLink: document.getElementById('detailMapsLink'),
    detailDrinksBox: document.getElementById('detailDrinksBox'),
    detailDrinksText: document.getElementById('detailDrinksText'),
    detailExtractionBox: document.getElementById('detailExtractionBox'),
    detailRatioPill: document.getElementById('detailRatioPill'),
    detailRecipeGrid: document.getElementById('detailRecipeGrid'),

    // Grains Dial-In Logger & Graph
    detailDialInSection: document.getElementById('detailDialInSection'),
    dialInRoastAgeBadge: document.getElementById('dialInRoastAgeBadge'),
    toggleAddShotBtn: document.getElementById('toggleAddShotBtn'),
    quickShotForm: document.getElementById('quickShotForm'),
    shotMethodInput: document.getElementById('shotMethodInput'),
    shotLiveRatioBadge: document.getElementById('shotLiveRatioBadge'),
    shotGrindInput: document.getElementById('shotGrindInput'),
    shotDoseInput: document.getElementById('shotDoseInput'),
    shotYieldInput: document.getElementById('shotYieldInput'),
    shotTimeInput: document.getElementById('shotTimeInput'),
    shotBalanceInput: document.getElementById('shotBalanceInput'),
    shotBalanceBadge: document.getElementById('shotBalanceBadge'),
    cancelShotBtn: document.getElementById('cancelShotBtn'),
    saveShotBtn: document.getElementById('saveShotBtn'),
    dialInInsightBox: document.getElementById('dialInInsightBox'),
    dialInChartWrap: document.getElementById('dialInChartWrap'),
    dialInHistoryList: document.getElementById('dialInHistoryList'),
    detailSensoryPillsRow: document.getElementById('detailSensoryPillsRow'),
    detailTastePill: document.getElementById('detailTastePill'),
    detailAromaPill: document.getElementById('detailAromaPill'),
    detailTasteScore: document.getElementById('detailTasteScore'),
    detailAromaScore: document.getElementById('detailAromaScore'),
    detailMetaPills: document.getElementById('detailMetaPills'),
    detailFlavorBars: document.getElementById('detailFlavorBars'),
    detailRowAcidity: document.getElementById('detailRowAcidity'),
    detailRowSweetness: document.getElementById('detailRowSweetness'),
    detailRowBody: document.getElementById('detailRowBody'),
    detailBarAcidity: document.getElementById('detailBarAcidity'),
    detailValAcidity: document.getElementById('detailValAcidity'),
    detailBarSweetness: document.getElementById('detailBarSweetness'),
    detailValSweetness: document.getElementById('detailValSweetness'),
    detailBarBody: document.getElementById('detailBarBody'),
    detailValBody: document.getElementById('detailValBody'),
    detailBarVibe: document.getElementById('detailBarVibe'),
    detailValVibe: document.getElementById('detailValVibe'),
    detailRowVibe: document.getElementById('detailRowVibe'),
    detailLabelVibe: document.getElementById('detailLabelVibe'),
    detailTagsSection: document.getElementById('detailTagsSection'),
    detailTagsList: document.getElementById('detailTagsList'),
    detailNotesBox: document.getElementById('detailNotesBox'),
    detailNotes: document.getElementById('detailNotes'),
    editEntryBtn: document.getElementById('editEntryBtn'),
    deleteEntryBtn: document.getElementById('deleteEntryBtn'),

    // Camera Modal
    cameraModal: document.getElementById('cameraModal'),
    closeCameraBtn: document.getElementById('closeCameraBtn'),
    cameraVideo: document.getElementById('cameraVideo'),
    cameraCanvas: document.getElementById('cameraCanvas'),
    cameraFlash: document.getElementById('cameraFlash'),
    countdownDisplay: document.getElementById('countdownDisplay'),
    shutterBtn: document.getElementById('shutterBtn'),
    timerSnapBtn: document.getElementById('timerSnapBtn'),
    flipCameraBtn: document.getElementById('flipCameraBtn'),

    // Backup & Data Modal
    openDataModalBtn: document.getElementById('openDataModalBtn'),
    dataModal: document.getElementById('dataModal'),
    closeDataModalBtn: document.getElementById('closeDataModalBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    reloadSampleBtn: document.getElementById('reloadSampleBtn'),
    clearAllDataBtn: document.getElementById('clearAllDataBtn'),

    // Toast & PWA
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    installPwaBtn: document.getElementById('installPwaBtn')
  };

  let deferredInstallPrompt = null;

  // Initialize
  async function init() {
    setupEventListeners();
    initPWA();
    await loadInitialData();
    renderAll();
    handleLaunchShortcuts();
    updateStorageQuotaUI();
  }

  function initPWA() {
    // Register Service Worker for offline mode & Android Pixel installability
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js').catch((err) => {
          console.warn('Service Worker registration skipped:', err);
        });
      });
    }

    // Handle Android Chrome / Pixel "Install App" prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (elements.installPwaBtn) {
        elements.installPwaBtn.style.display = 'inline-flex';
      }
    });

    if (elements.installPwaBtn) {
      elements.installPwaBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          showToast('Installing KohiLog... 📲☕');
        }
        deferredInstallPrompt = null;
        elements.installPwaBtn.style.display = 'none';
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (elements.installPwaBtn) elements.installPwaBtn.style.display = 'none';
      showToast('KohiLog installed! 🎉☕');
    });

    window.addEventListener('offline', () => {
      showToast('Offline mode — your logs stay saved locally ✈️☕');
    });
    window.addEventListener('online', () => {
      showToast('Back online! 📶✨');
    });
  }

  function handleLaunchShortcuts() {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const tab = params.get('tab');

    if (!action && !tab) return;

    if (action === 'new-place') {
      openCoffeeModal(null, 'place');
    } else if (action === 'new-bag') {
      openCoffeeModal(null, 'bag');
    } else if (tab === 'places-map') {
      switchMainTab('places');
      setPlacesViewMode('map');
    }

    if (window.history && window.history.replaceState) {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }

  function setPlacesViewMode(mode) {
    placesSubMode = mode;
    const isMap = mode === 'map';
    if (elements.placesGrid) elements.placesGrid.style.display = isMap ? 'none' : 'grid';
    if (elements.placesMapView) elements.placesMapView.style.display = isMap ? 'block' : 'none';
    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.classList.toggle('is-alt-view', isMap);
      elements.placesViewToggleBtn.setAttribute('aria-label', isMap ? 'Switch to Cards view' : 'Switch to Map view');
      elements.placesViewToggleBtn.querySelector('.view-toggle-icon').textContent = isMap ? '🗂️' : '🗺️';
      elements.placesViewToggleBtn.querySelector('.view-toggle-text').textContent = isMap ? 'Cards' : 'Map';
    }
    if (isMap) initOrUpdatePlacesMap();
    else renderPlaces();
  }

  function toggleHeaderSearch(forceState) {
    isSearchOpen = typeof forceState === 'boolean' ? forceState : !isSearchOpen;
    if (elements.headerSearchBar) {
      elements.headerSearchBar.style.display = isSearchOpen ? 'block' : 'none';
    }
    if (elements.openSearchBtn) {
      elements.openSearchBtn.classList.toggle('is-active', isSearchOpen);
      elements.openSearchBtn.classList.toggle('has-query', !isSearchOpen && Boolean(searchQuery));
      elements.openSearchBtn.setAttribute('aria-expanded', isSearchOpen ? 'true' : 'false');
    }
    if (isSearchOpen && elements.searchInput) {
      setTimeout(() => elements.searchInput.focus(), 40);
    }
  }

  function setBagsViewMode(mode) {
    bagsSubMode = mode;
    const isWorld = mode === 'world';
    if (elements.bagsGrid) elements.bagsGrid.style.display = isWorld ? 'none' : 'grid';
    if (elements.bagsWorldView) elements.bagsWorldView.style.display = isWorld ? 'flex' : 'none';
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.classList.toggle('is-alt-view', isWorld);
      elements.bagsViewToggleBtn.setAttribute('aria-label', isWorld ? 'Switch to Cards view' : 'Switch to 3D Coffee World view');
      elements.bagsViewToggleBtn.querySelector('.view-toggle-icon').textContent = isWorld ? '🗂️' : '🌍';
      elements.bagsViewToggleBtn.querySelector('.view-toggle-text').textContent = isWorld ? 'Cards' : 'World';
    }
    if (isWorld) {
      initOrUpdateWorldGlobe();
    } else {
      if (worldGlobeRenderer) worldGlobeRenderer.stop();
      renderBags();
    }
  }

  function initOrUpdateWorldGlobe() {
    if (!window.CoffeeWorldGlobe) return;
    const allBags = logs.filter(l => l.entryType === 'bag');
    const origins = window.CoffeeWorldGlobe.summarizeOrigins(allBags);

    if (activeWorldOrigin && !origins.some(o => o.code === activeWorldOrigin)) {
      activeWorldOrigin = null;
    }

    renderWorldOriginPills(origins);
    renderWorldOriginGrains(allBags, origins);

    if (elements.coffeeWorldCanvas) {
      if (!worldGlobeRenderer) {
        worldGlobeRenderer = new window.CoffeeWorldGlobe.GlobeRenderer(elements.coffeeWorldCanvas, (code) => {
          activeWorldOrigin = activeWorldOrigin === code ? null : code;
          initOrUpdateWorldGlobe();
        });
      }
      worldGlobeRenderer.setOrigins(origins, activeWorldOrigin);
      worldGlobeRenderer.start();
    }
  }

  function renderWorldOriginPills(origins) {
    if (!elements.worldOriginPills) return;
    if (origins.length === 0) {
      elements.worldOriginPills.innerHTML = '';
      if (elements.worldGlobeCaption) {
        elements.worldGlobeCaption.textContent = 'Add an origin (e.g. Ethiopia, Colombia) to your grains to light up the globe!';
      }
      return;
    }

    if (elements.worldGlobeCaption) {
      const activeObj = origins.find(o => o.code === activeWorldOrigin);
      elements.worldGlobeCaption.textContent = activeObj
        ? `${activeObj.flag} ${activeObj.name} — ${activeObj.count} ${activeObj.count === 1 ? 'grain' : 'grains'} logged`
        : `${origins.length} coffee ${origins.length === 1 ? 'origin' : 'origins'} unlocked · Drag to spin the 3D globe`;
    }

    elements.worldOriginPills.innerHTML = origins.map(o => `
      <button type="button"
        class="btn-map-pill ${activeWorldOrigin === o.code ? 'active' : ''}"
        data-origin-code="${o.code}"
        title="${escapeHtml(o.name)}"
        aria-label="Focus globe on ${escapeHtml(o.name)} (${o.count})"
        aria-pressed="${activeWorldOrigin === o.code ? 'true' : 'false'}">
        ${o.flag} ${o.count}
      </button>
    `).join('');

    elements.worldOriginPills.querySelectorAll('[data-origin-code]').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.originCode;
        activeWorldOrigin = activeWorldOrigin === code ? null : code;
        initOrUpdateWorldGlobe();
      });
    });
  }

  function renderWorldOriginGrains(allBags, origins) {
    const listEl = elements.worldOriginGrainsList;
    if (!listEl) return;
    const filtered = activeWorldOrigin
      ? (origins.find(o => o.code === activeWorldOrigin)?.grains || [])
      : allBags;

    listEl.innerHTML = '';
    filtered.forEach(bag => {
      listEl.appendChild(createBagStickerCard(bag));
    });
  }

  function switchMainTab(tabName, swipeDirection = null) {
    const prevTab = currentTab;
    currentTab = tabName;

    elements.segTabs.forEach(t => {
      const active = t.dataset.tab === tabName;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    elements.viewSections.forEach(s => {
      s.classList.remove('active', 'slide-from-right', 'slide-from-left');
    });
    const targetView = document.getElementById(`view-${tabName}`);
    if (targetView) {
      targetView.classList.add('active');
      const dir = swipeDirection || (prevTab !== tabName ? (tabName === 'bags' ? 'left' : 'right') : null);
      if (dir === 'left') targetView.classList.add('slide-from-right');
      else if (dir === 'right') targetView.classList.add('slide-from-left');
    }

    // Keep the right slot permanently occupied (Map on Places, World on Grains) -> ZERO layout jump!
    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.style.display = tabName === 'places' ? 'inline-flex' : 'none';
    }
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.style.display = tabName === 'bags' ? 'inline-flex' : 'none';
    }
    if (tabName !== 'bags' && worldGlobeRenderer) {
      worldGlobeRenderer.stop();
    }
    if (elements.searchInput) {
      elements.searchInput.placeholder = tabName === 'places'
        ? 'Search places, city, tags...'
        : 'Search grains, roaster, origin...';
    }

    renderCurrentView();
  }

  function setupMainSwipeNavigation() {
    const mainEl = document.querySelector('.main-content');
    if (!mainEl) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;

    mainEl.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      if (document.querySelectorAll('.modal-overlay.is-open').length > 0) return;
      // Never hijack map panning, 3D globe rotation, or horizontal strips
      if (currentTab === 'places' && placesSubMode === 'map') return;
      if (currentTab === 'bags' && bagsSubMode === 'world') return;
      if (e.target.closest('.leaflet-container, .world-canvas-wrap, .detail-carousel-track, .place-photos-strip, .map-country-pills, input, textarea, select')) return;

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    mainEl.addEventListener('touchend', (e) => {
      if (!tracking || !e.changedTouches || e.changedTouches.length === 0) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;

      // Require intentional horizontal swipe (never interfere with vertical scroll)
      if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

      if (dx < 0 && currentTab === 'places') {
        switchMainTab('bags', 'left');
      } else if (dx > 0 && currentTab === 'bags') {
        switchMainTab('places', 'right');
      }
    }, { passive: true });
  }

  async function updateStorageQuotaUI() {
    if (!window.coffeeDB || !window.coffeeDB.getStorageInfo) return;
    const info = await window.coffeeDB.getStorageInfo();
    if (!info) {
      if (elements.storageUsageText) elements.storageUsageText.textContent = 'IndexedDB active';
      return;
    }
    const usedMB = (info.usage / (1024 * 1024)).toFixed(1);
    const quotaMB = info.quota > 0 ? Math.round(info.quota / (1024 * 1024)) : 0;
    if (elements.storageUsageText) {
      elements.storageUsageText.textContent = quotaMB > 0
        ? `${usedMB} MB / ${quotaMB} MB (${info.percent}%)`
        : `${usedMB} MB used`;
    }
    if (elements.storageUsageBar) {
      elements.storageUsageBar.style.width = `${Math.max(info.percent, info.usage > 0 ? 3 : 0)}%`;
      elements.storageUsageBar.style.backgroundColor = info.percent >= 80 ? 'var(--accent-berry)' : 'var(--accent-matcha)';
    }
    if (elements.storageAlertBanner && elements.storageAlertPct) {
      elements.storageAlertPct.textContent = `${info.percent}%`;
      elements.storageAlertBanner.style.display = info.percent >= 80 ? 'flex' : 'none';
    }
  }

  // Load Data from IndexedDB
  async function loadInitialData() {
    try {
      logs = await window.coffeeDB.getAll();
      if (!logs || logs.length === 0) {
        await window.coffeeDB.bulkAdd(window.SAMPLE_COFFEES);
        logs = await window.coffeeDB.getAll();
      }
    } catch (err) {
      console.warn('Falling back to sample data in memory:', err);
      logs = [...window.SAMPLE_COFFEES];
    }
  }

  // Event Listeners
  function setupEventListeners() {
    // Mascot click animation with rotating playful Moka quotes!
    elements.mascotBtn.addEventListener('click', () => {
      elements.mascotBtn.classList.add('wobble');
      let nextIdx = Math.floor(Math.random() * MOKA_QUOTES.length);
      if (nextIdx === lastMascotIdx) nextIdx = (nextIdx + 1) % MOKA_QUOTES.length;
      lastMascotIdx = nextIdx;
      showToast(MOKA_QUOTES[nextIdx]);
      setTimeout(() => elements.mascotBtn.classList.remove('wobble'), 600);
    });

    // Primary Segmented Control (Places | Grains) + Horizontal Swipe
    elements.segTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        switchMainTab(tab.dataset.tab);
      });
    });
    setupMainSwipeNavigation();

    // Map & 3D World Globe Mode Toggles
    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.addEventListener('click', () => {
        setPlacesViewMode(placesSubMode === 'map' ? 'cards' : 'map');
      });
    }
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.addEventListener('click', () => {
        setBagsViewMode(bagsSubMode === 'world' ? 'cards' : 'world');
      });
    }
    if (elements.resetWorldGlobeBtn) {
      elements.resetWorldGlobeBtn.addEventListener('click', () => {
        activeWorldOrigin = null;
        if (worldGlobeRenderer) worldGlobeRenderer.autoSpin = true;
        initOrUpdateWorldGlobe();
      });
    }

    if (elements.btnMapRecenter) {
      elements.btnMapRecenter.addEventListener('click', () => {
        activeMapCountry = null;
        renderMapCountryPills();
        renderPlacesMapMarkers();
      });
    }

    // Top-Nav Compact Search Overlay
    if (elements.openSearchBtn) {
      elements.openSearchBtn.addEventListener('click', () => toggleHeaderSearch());
    }
    if (elements.closeSearchBtn) {
      elements.closeSearchBtn.addEventListener('click', () => toggleHeaderSearch(false));
    }

    // Place Vibe Slider (marks touched on interaction!)
    if (elements.placeVibeInput && elements.placeVibeBadge) {
      elements.placeVibeInput.addEventListener('input', (e) => {
        e.target.dataset.touched = 'true';
        elements.placeVibeBadge.textContent = `${e.target.value}/5`;
        elements.placeVibeBadge.classList.remove('is-unset');
      });
    }

    // Search Input (inside collapsible header bar)
    if (elements.searchInput) {
      elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        if (elements.clearSearchBtn) elements.clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
        if (elements.openSearchBtn) {
          elements.openSearchBtn.classList.toggle('has-query', !isSearchOpen && Boolean(searchQuery));
        }
        renderCurrentView();
      });
    }

    if (elements.clearSearchBtn) {
      elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        searchQuery = '';
        elements.clearSearchBtn.style.display = 'none';
        if (elements.openSearchBtn) elements.openSearchBtn.classList.remove('has-query');
        renderCurrentView();
        elements.searchInput.focus();
      });
    }

    // Ratio Auto Calculator
    elements.extractDoseInput.addEventListener('input', updateLiveRatio);
    elements.extractWaterInput.addEventListener('input', updateLiveRatio);

    // Taste & Aroma Range inputs (mark touched + reveal Auto-Average helper!)
    const updateSubScoreAvgButton = () => {
      if (!elements.applyAvgScoreBtn) return;
      const tTouched = elements.ratingTaste.dataset.touched === 'true';
      const aTouched = elements.ratingAroma.dataset.touched === 'true';
      elements.applyAvgScoreBtn.style.display = (tTouched || aTouched) ? 'inline' : 'none';
    };

    elements.ratingTaste.addEventListener('input', (e) => {
      e.target.dataset.touched = 'true';
      elements.tasteValueBadge.textContent = parseFloat(e.target.value).toFixed(1);
      elements.tasteValueBadge.classList.remove('is-unset');
      updateSubScoreAvgButton();
    });

    elements.ratingAroma.addEventListener('input', (e) => {
      e.target.dataset.touched = 'true';
      elements.aromaValueBadge.textContent = parseFloat(e.target.value).toFixed(1);
      elements.aromaValueBadge.classList.remove('is-unset');
      updateSubScoreAvgButton();
    });

    if (elements.applyAvgScoreBtn) {
      elements.applyAvgScoreBtn.addEventListener('click', () => {
        const vals = [];
        if (elements.ratingTaste.dataset.touched === 'true') vals.push(parseFloat(elements.ratingTaste.value));
        if (elements.ratingAroma.dataset.touched === 'true') vals.push(parseFloat(elements.ratingAroma.value));
        if (vals.length > 0) {
          const avg = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 2) / 2;
          setRatingValue(avg);
          showToast(`Overall rating set to ${avg.toFixed(1)} ★`);
        }
      });
    }

    if (elements.clearRatingBtn) {
      elements.clearRatingBtn.addEventListener('click', () => setRatingValue(null));
    }

    // Open Modals & Drawers
    elements.openNewEntryBtn.addEventListener('click', () => openCoffeeModal(null, currentTab === 'bags' ? 'bag' : 'place'));
    if (elements.openStatsBtn) {
      elements.openStatsBtn.addEventListener('click', () => {
        renderStats();
        openModal(elements.statsModal);
      });
    }

    // Close Modals & Drawers
    elements.closeCoffeeModalBtn.addEventListener('click', closeCoffeeModal);
    elements.cancelCoffeeBtn.addEventListener('click', closeCoffeeModal);
    elements.closeDetailModalBtn.addEventListener('click', () => closeModal(elements.detailModal));
    if (elements.closeStatsModalBtn) {
      elements.closeStatsModalBtn.addEventListener('click', () => closeModal(elements.statsModal));
    }
    elements.closeCameraBtn.addEventListener('click', stopCamera);
    elements.closeDataModalBtn.addEventListener('click', () => closeModal(elements.dataModal));

    // Backdrop click-to-close + mobile swipe-down on drag handle
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          if (overlay === elements.cameraModal) stopCamera();
          else if (overlay === elements.coffeeModal) closeCoffeeModal();
          else if (overlay === elements.shareCardModal) closeShareCardModal();
          else closeModal(overlay);
        }
      });

      const handle = overlay.querySelector('.sheet-drag-handle');
      const card = overlay.querySelector('.drawer-card');
      if (handle && card) {
        let startY = 0;
        let currentDelta = 0;
        handle.addEventListener('touchstart', (e) => {
          startY = e.touches[0].clientY;
          currentDelta = 0;
          card.style.transition = 'none';
        }, { passive: true });
        handle.addEventListener('touchmove', (e) => {
          const dy = Math.max(0, e.touches[0].clientY - startY);
          currentDelta = dy;
          card.style.transform = `translateY(${dy}px)`;
        }, { passive: true });
        handle.addEventListener('touchend', () => {
          card.style.transition = 'transform 0.2s ease';
          if (currentDelta > 90) {
            card.style.transform = '';
            if (overlay === elements.coffeeModal) closeCoffeeModal();
            else if (overlay === elements.shareCardModal) closeShareCardModal();
            else closeModal(overlay);
          } else {
            card.style.transform = 'translateY(0)';
            setTimeout(() => { card.style.transition = ''; card.style.transform = ''; }, 210);
          }
        });
      }

      // Also support native pull-down-to-close from the scroll body when already scrolled to top (scrollTop <= 0)!
      const scrollBody = card && card.querySelector('.form-scroll-body, .detail-body, .data-modal-body, .share-modal-body');
      if (scrollBody && card) {
        let pullStartY = 0;
        let pullStartX = 0;
        let isPulling = false;
        let pullDelta = 0;

        scrollBody.addEventListener('touchstart', (e) => {
          if (window.innerWidth > 768 || e.touches.length !== 1) return;
          if (scrollBody.scrollTop > 1) return;
          if (e.target.closest('.detail-carousel-track, .place-photos-strip, .mini-pin-leaflet, .leaflet-container, input[type="range"]')) return;
          pullStartY = e.touches[0].clientY;
          pullStartX = e.touches[0].clientX;
          isPulling = true;
          pullDelta = 0;
        }, { passive: true });

        scrollBody.addEventListener('touchmove', (e) => {
          if (!isPulling || e.touches.length !== 1) return;
          if (scrollBody.scrollTop > 1) {
            isPulling = false;
            card.style.transform = '';
            return;
          }
          const dy = e.touches[0].clientY - pullStartY;
          const dx = e.touches[0].clientX - pullStartX;
          if (dy <= 6 || dy < Math.abs(dx) * 1.2) {
            if (pullDelta === 0) isPulling = false;
            return;
          }
          e.preventDefault();
          pullDelta = dy;
          card.style.transition = 'none';
          card.style.transform = `translateY(${Math.round(dy * 0.85)}px)`;
        }, { passive: false });

        scrollBody.addEventListener('touchend', () => {
          if (!isPulling) return;
          isPulling = false;
          if (pullDelta === 0) return;
          card.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
          if (pullDelta > 95) {
            card.style.transform = '';
            if (overlay === elements.coffeeModal) closeCoffeeModal();
            else if (overlay === elements.shareCardModal) closeShareCardModal();
            else closeModal(overlay);
          } else {
            card.style.transform = 'translateY(0)';
            setTimeout(() => { card.style.transition = ''; card.style.transform = ''; }, 230);
          }
          pullDelta = 0;
        }, { passive: true });
      }
    });

    // Escape key & Lightbox keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (elements.photoLightboxModal && elements.photoLightboxModal.classList.contains('is-open')) {
        if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); return; }
      }
      if (e.key !== 'Escape') return;
      const openOverlays = document.querySelectorAll('.modal-overlay.is-open');
      if (openOverlays.length === 0) {
        if (isSearchOpen) toggleHeaderSearch(false);
        return;
      }
      const top = openOverlays[openOverlays.length - 1];
      if (top === elements.cameraModal) stopCamera();
      else if (top === elements.coffeeModal) closeCoffeeModal();
      else if (top === elements.shareCardModal) closeShareCardModal();
      else closeModal(top);
    });

    // Favorite toggle card sync in form
    elements.favoriteCheckbox.addEventListener('change', () => {
      const favCard = elements.favoriteCheckbox.closest('.favorite-toggle-card');
      if (favCard) {
        favCard.classList.toggle('active', elements.favoriteCheckbox.checked);
        favCard.querySelector('.fav-heart-icon').textContent = elements.favoriteCheckbox.checked ? '❤️' : '🤍';
      }
    });

    // Data Modal & Storage Alert Triggers
    elements.openDataModalBtn.addEventListener('click', () => {
      resetTwoStepButtons();
      updateStorageQuotaUI();
      openModal(elements.dataModal);
    });
    if (elements.openBackupFromAlertBtn) {
      elements.openBackupFromAlertBtn.addEventListener('click', () => {
        resetTwoStepButtons();
        updateStorageQuotaUI();
        openModal(elements.dataModal);
      });
    }

    // FORM SAVE - Robust submission attached to both form & button
    elements.coffeeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      saveLog();
    });
    elements.saveCoffeeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      saveLog();
    });

    // Type Switcher
    elements.switchTypePlace.addEventListener('click', () => setEntryType('place'));
    elements.switchTypeBag.addEventListener('click', () => setEntryType('bag'));

    // Google Maps Auto Extraction & Name Autocomplete
    elements.mapsUrlInput.addEventListener('paste', () => {
      isMapsUrlAutoFilled = false;
      setTimeout(() => handleMapsUrlAutofill(true), 30);
    });
    elements.mapsUrlInput.addEventListener('input', () => {
      isMapsUrlAutoFilled = false;
      updateMapsLinkedPill();
      clearTimeout(mapsExtractTimeout);
      const val = elements.mapsUrlInput.value.trim();
      if (val && /https?:\/\/|goo\.gl|google\./i.test(val)) {
        mapsExtractTimeout = setTimeout(() => handleMapsUrlAutofill(false), 450);
      }
    });
    if (elements.parseMapsUrlBtn) {
      elements.parseMapsUrlBtn.addEventListener('click', () => handleMapsUrlAutofill(true));
    }
    if (elements.searchMapsBtn) {
      elements.searchMapsBtn.addEventListener('click', openGoogleMapsSearch);
    }

    // Place Discovery Confirmation Card, Detect GPS & Mini Pin Adjuster
    if (elements.nearMeBtn) {
      elements.nearMeBtn.addEventListener('click', () => runPlaceDiscoveryCascade({ allowGps: true, interactive: true }));
    }
    if (elements.cancelLocatingBtn) {
      elements.cancelLocatingBtn.addEventListener('click', cancelPlaceDiscovery);
    }
    if (elements.confirmPlaceYesBtn) {
      elements.confirmPlaceYesBtn.addEventListener('click', acceptPendingPlaceSuggestion);
    }
    if (elements.confirmPlaceOtherBtn) {
      elements.confirmPlaceOtherBtn.addEventListener('click', revealAlternativePlacePicker);
    }
    if (elements.togglePinAdjustBtn) {
      elements.togglePinAdjustBtn.addEventListener('click', toggleMiniPinAdjuster);
    }
    if (elements.closeMiniPinBtn) {
      elements.closeMiniPinBtn.addEventListener('click', () => {
        if (elements.miniPinMapWrap) elements.miniPinMapWrap.style.display = 'none';
      });
    }
    if (elements.closeNearbyCafesBtn) {
      elements.closeNearbyCafesBtn.addEventListener('click', () => {
        if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
      });
    }

    // Carousel, Lightbox & Share PNG Card
    if (elements.carouselPrevBtn) {
      elements.carouselPrevBtn.addEventListener('click', (e) => { e.stopPropagation(); scrollDetailCarouselBy(-1); });
    }
    if (elements.carouselNextBtn) {
      elements.carouselNextBtn.addEventListener('click', (e) => { e.stopPropagation(); scrollDetailCarouselBy(1); });
    }
    if (elements.detailCarouselTrack) {
      elements.detailCarouselTrack.addEventListener('scroll', syncCarouselIndicatorsFromScroll, { passive: true });
      elements.detailCarouselTrack.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); scrollDetailCarouselBy(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); scrollDetailCarouselBy(-1); }
      });
      // Prevent horizontal carousel swipes from triggering parent modal/drawer swipe gestures
      elements.detailCarouselTrack.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      elements.detailCarouselTrack.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
    }
    if (elements.closeLightboxBtn) {
      elements.closeLightboxBtn.addEventListener('click', () => closeModal(elements.photoLightboxModal));
    }
    if (elements.lightboxPrevBtn) {
      elements.lightboxPrevBtn.addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(-1); });
    }
    if (elements.lightboxNextBtn) {
      elements.lightboxNextBtn.addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(1); });
    }
    if (elements.sharePlaceBtn) {
      elements.sharePlaceBtn.addEventListener('click', openShareCardModal);
    }
    if (elements.closeShareCardModalBtn) {
      elements.closeShareCardModalBtn.addEventListener('click', closeShareCardModal);
    }
    if (elements.shareNativeBtn) {
      elements.shareNativeBtn.addEventListener('click', executeNativeSharePng);
    }
    if (elements.copySharePngBtn) {
      elements.copySharePngBtn.addEventListener('click', executeCopySharePng);
    }

    // Grain Bag Label Scanner
    if (elements.scanBagLabelBtn) {
      elements.scanBagLabelBtn.addEventListener('click', handleScanBagLabel);
    }
    if (elements.parseBagTextBtn) {
      elements.parseBagTextBtn.addEventListener('click', handleParseManualBagText);
    }

    // Grains Espresso Dial-In Shot Logger (header button + 3rd footer button)
    if (elements.toggleAddShotBtn) {
      elements.toggleAddShotBtn.addEventListener('click', toggleQuickShotForm);
    }
    if (elements.detailLogShotBtn) {
      elements.detailLogShotBtn.addEventListener('click', () => {
        if (elements.quickShotForm && elements.quickShotForm.style.display === 'none') {
          toggleQuickShotForm();
        }
        if (elements.detailDialInSection) {
          elements.detailDialInSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
    if (elements.cancelShotBtn) {
      elements.cancelShotBtn.addEventListener('click', () => {
        if (elements.quickShotForm) elements.quickShotForm.style.display = 'none';
      });
    }
    if (elements.saveShotBtn) {
      elements.saveShotBtn.addEventListener('click', saveQuickShot);
    }
    if (elements.shotDoseInput) elements.shotDoseInput.addEventListener('input', updateShotLiveRatio);
    if (elements.shotYieldInput) elements.shotYieldInput.addEventListener('input', updateShotLiveRatio);
    if (elements.shotBalanceInput) {
      elements.shotBalanceInput.addEventListener('input', () => {
        setShotBalanceUI(parseInt(elements.shotBalanceInput.value, 10));
      });
    }
    document.querySelectorAll('.shot-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.dataset.balance, 10);
        if (!isNaN(val)) setShotBalanceUI(val);
      });
    });

    // Place Name Live Autocomplete (no separate Find button)
    elements.placeNameInput.addEventListener('input', handlePlaceNameInput);
    elements.placeNameInput.addEventListener('keydown', handlePlaceNameKeydown);
    elements.placeNameInput.addEventListener('focus', () => {
      if (currentPlaceSuggestions.length > 0 && elements.placeNameInput.value.trim().length >= 2) {
        elements.placeSuggestionsDropdown.style.display = 'block';
      }
    });
    elements.placeNameInput.addEventListener('blur', () => {
      setTimeout(hidePlaceSuggestions, 220);
    });

    // Rating Selector
    elements.beansRatingSelector.addEventListener('click', (e) => {
      const btn = e.target.closest('.bean-star');
      if (!btn) return;
      setRatingValue(parseFloat(btn.dataset.rating));
    });

    // Sensory Sliders (mark touched only when user interacts!)
    ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
      const slider = elements[`slider${trait}`];
      const val = elements[`val${trait}`];
      if (slider && val) {
        slider.addEventListener('input', () => {
          slider.dataset.touched = 'true';
          val.textContent = `${slider.value}/5`;
          val.classList.remove('is-unset');
        });
      }
    });

    // Tags
    elements.presetTagsContainer.addEventListener('click', (e) => {
      const tag = e.target.closest('.preset-tag');
      if (!tag) return;
      const tagName = tag.dataset.tag;
      if (selectedTags.has(tagName)) {
        selectedTags.delete(tagName);
        tag.classList.remove('active');
      } else {
        selectedTags.add(tagName);
        tag.classList.add('active');
      }
      renderSelectedTags();
    });

    elements.addCustomTagBtn.addEventListener('click', addCustomTag);
    elements.customTagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomTag();
      }
    });

    // Photo input handlers
    elements.filePhotoInput.addEventListener('change', handleFileUpload);
    elements.startCameraBtn.addEventListener('click', startCamera);
    if (elements.btnMapsPhoto) elements.btnMapsPhoto.addEventListener('click', generateMapsSnapshot);
    elements.removePhotoBtn.addEventListener('click', removePhoto);
    elements.openCutoutStudioBtn.addEventListener('click', openCutoutStudio);

    // Camera viewfinder
    elements.shutterBtn.addEventListener('click', () => capturePhoto(false));
    elements.timerSnapBtn.addEventListener('click', () => capturePhoto(true));
    elements.flipCameraBtn.addEventListener('click', toggleCameraFlip);

    // Cutout Studio Handlers
    initCutoutStudioEvents();

    // Detail Modal Actions
    elements.detailFavToggleBtn.addEventListener('click', () => {
      if (activeDetailLog) toggleFavorite(activeDetailLog.id);
    });

    elements.editEntryBtn.addEventListener('click', () => {
      if (activeDetailLog) {
        closeModal(elements.detailModal);
        openCoffeeModal(activeDetailLog, activeDetailLog.entryType || 'place');
      }
    });

    elements.deleteEntryBtn.addEventListener('click', async () => {
      if (!activeDetailLog) return;
      handleTwoStepAction(elements.deleteEntryBtn, 'Tap again to delete', async () => {
        const deletedName = activeDetailLog.name;
        await window.coffeeDB.delete(activeDetailLog.id);
        logs = logs.filter(l => l.id !== activeDetailLog.id);
        closeModal(elements.detailModal);
        renderAll();
        updateStorageQuotaUI();
        showToast(`Deleted "${deletedName}"`);
      });
    });

    // Backup & Data (explicit 2-step confirmation for destructive/reset actions)
    elements.exportJsonBtn.addEventListener('click', exportCoffeeJournal);
    elements.importJsonInput.addEventListener('change', importCoffeeJournal);
    elements.reloadSampleBtn.addEventListener('click', () => {
      handleTwoStepAction(elements.reloadSampleBtn, '⚠️ Tap again to reload sample entries', reloadDefaultSamples);
    });
    elements.clearAllDataBtn.addEventListener('click', () => {
      handleTwoStepAction(elements.clearAllDataBtn, '🚨 Tap again to permanently delete all data', clearAllData);
    });
  }

  // Two-step confirmation helper (avoids accidental thumb taps on mobile)
  const twoStepTimers = new WeakMap();
  function handleTwoStepAction(btn, confirmText, actionFn) {
    if (!btn) return;
    if (btn.dataset.confirming === 'true') {
      clearTimeout(twoStepTimers.get(btn));
      resetSingleTwoStepBtn(btn);
      actionFn();
      return;
    }
    btn.dataset.origText = btn.textContent;
    btn.dataset.confirming = 'true';
    btn.textContent = confirmText;
    btn.classList.add('is-confirming');

    const timer = setTimeout(() => resetSingleTwoStepBtn(btn), 4200);
    twoStepTimers.set(btn, timer);
  }

  function resetSingleTwoStepBtn(btn) {
    if (!btn) return;
    if (btn.dataset.origText) btn.textContent = btn.dataset.origText;
    btn.dataset.confirming = 'false';
    btn.classList.remove('is-confirming');
  }

  function resetTwoStepButtons() {
    [elements.reloadSampleBtn, elements.clearAllDataBtn, elements.deleteEntryBtn].forEach(resetSingleTwoStepBtn);
  }

  // ==========================================
  // PRESET TAGS FOR FORM (Places vs Grains)
  // ==========================================

  function renderPresetTagsForType(type) {
    if (!elements.presetTagsContainer) return;
    const list = type === 'bag' ? GRAIN_PRESET_TAGS : PLACE_PRESET_TAGS;
    if (elements.tagsGroupLabel) {
      elements.tagsGroupLabel.textContent = type === 'bag' ? 'Tasting notes & tags' : 'Place & vibe tags';
    }
    elements.presetTagsContainer.innerHTML = list.map(item => `
      <button type="button" class="preset-tag ${selectedTags.has(item.tag) ? 'active' : ''}" data-tag="${escapeHtml(item.tag)}">
        ${escapeHtml(item.label)}
      </button>
    `).join('');
  }

  // ==========================================
  // TYPE SWITCHING (LOG PLACE vs LOG GRAIN)
  // ==========================================

  function setEntryType(type) {
    currentEntryType = type;
    elements.entryTypeInput.value = type;

    elements.switchTypePlace.classList.toggle('active', type === 'place');
    elements.switchTypeBag.classList.toggle('active', type === 'bag');

    const isEditing = Boolean(editingLogId);
    if (elements.coffeeForm) {
      elements.coffeeForm.classList.toggle('is-grain-mode', type === 'bag');
    }

    if (type === 'place') {
      elements.fieldsSectionPlace.style.display = 'flex';
      elements.fieldsSectionBag.style.display = 'none';
      if (elements.grainExtractionToggle) elements.grainExtractionToggle.style.display = 'none';
      if (elements.grainSensoryToggle) elements.grainSensoryToggle.style.display = 'block';
      if (elements.placeVibeFieldWrap) elements.placeVibeFieldWrap.style.display = 'flex';
      if (elements.sensoryToggleSummary) elements.sensoryToggleSummary.textContent = '🪴 Vibe & optional sensory profile';
      if (elements.extraDetailsSummary) elements.extraDetailsSummary.textContent = '➕ More details (tags, price, date & Maps)';
      if (elements.mapsLinkFieldWrap) elements.mapsLinkFieldWrap.style.display = 'flex';
      if (elements.scanBagLabelBtn) elements.scanBagLabelBtn.style.display = 'none';
      if (elements.bagScanBanner) elements.bagScanBanner.style.display = 'none';
      if (elements.bagPasteFallbackBox) elements.bagPasteFallbackBox.style.display = 'none';
      elements.coffeeModalTitle.textContent = isEditing ? 'Edit Place' : 'Log Place';
      elements.modalEmojiIcon.textContent = '☕';
      elements.saveCoffeeBtn.textContent = isEditing ? 'Update Place' : 'Save Place';
      elements.photoSectionLabel.textContent = 'Photo';
      elements.photoBadgeTag.textContent = '📸 Snap or Map';
      elements.photoPlaceholderTitle.textContent = 'Snap a photo or use a map card';
      elements.photoPlaceholderSub.textContent = 'Optional — cute placeholder used if empty';
      elements.ratingLabelText.textContent = 'Overall Rating';
      elements.openCutoutStudioBtn.style.display = 'none';
      if (elements.btnMapsPhoto) elements.btnMapsPhoto.style.display = 'inline-flex';
    } else {
      elements.fieldsSectionPlace.style.display = 'none';
      elements.fieldsSectionBag.style.display = 'flex';
      if (elements.grainExtractionToggle) elements.grainExtractionToggle.style.display = 'block';
      if (elements.grainSensoryToggle) elements.grainSensoryToggle.style.display = 'block';
      if (elements.placeVibeFieldWrap) elements.placeVibeFieldWrap.style.display = 'none';
      if (elements.sensoryToggleSummary) elements.sensoryToggleSummary.textContent = '👅 Taste, aroma & sensory profile';
      if (elements.extraDetailsSummary) elements.extraDetailsSummary.textContent = '🏷️ Notes, tasting tags, price & date';
      if (elements.mapsLinkFieldWrap) elements.mapsLinkFieldWrap.style.display = 'none';
      if (elements.scanBagLabelBtn) elements.scanBagLabelBtn.style.display = 'inline-flex';
      elements.coffeeModalTitle.textContent = isEditing ? 'Edit Grain' : 'Log Grain';
      elements.modalEmojiIcon.textContent = '🫘';
      elements.saveCoffeeBtn.textContent = isEditing ? 'Update Grain' : 'Save Grain';
      elements.photoSectionLabel.textContent = 'Scan or snap coffee bag';
      elements.photoBadgeTag.textContent = '✂️ Photo-first';
      elements.photoPlaceholderTitle.textContent = 'Snap or scan your coffee bag first';
      elements.photoPlaceholderSub.textContent = 'Tap Scan label to auto-fill or Cutout for a sticker!';
      elements.ratingLabelText.textContent = 'Overall Rating';
      if (elements.btnMapsPhoto) elements.btnMapsPhoto.style.display = 'none';

      updateLiveRatio();

      if (elements.photoDataUrl.value) {
        elements.openCutoutStudioBtn.style.display = 'inline-flex';
      }
    }

    renderPresetTagsForType(type);
  }

  function updateLiveRatio() {
    const dose = parseFloat(elements.extractDoseInput.value) || 0;
    const water = parseFloat(elements.extractWaterInput.value) || 0;
    if (dose > 0 && water > 0) {
      const ratio = (water / dose).toFixed(1);
      elements.extractionRatioBadge.textContent = `Ratio 1:${ratio}`;
    } else {
      elements.extractionRatioBadge.textContent = 'Ratio 1:--';
    }
  }

  // ==========================================
  // GOOGLE MAPS LINK EXTRACTION & AUTO-FILL
  // ==========================================

  function parseGoogleMapsUrl(url) {
    if (!url) return null;
    try {
      const decoded = decodeURIComponent(url);
      let raw = null;

      const placeMatch = decoded.match(/\/maps\/place\/([^/@?]+)/);
      if (placeMatch && placeMatch[1]) {
        raw = placeMatch[1].replace(/\+/g, ' ').trim();
      } else {
        const qMatch = decoded.match(/[?&]q=([^&]+)/);
        if (qMatch && qMatch[1]) {
          raw = qMatch[1].replace(/\+/g, ' ').trim();
        } else {
          const searchMatch = decoded.match(/\/maps\/search\/([^/@?]+)/);
          if (searchMatch && searchMatch[1]) {
            raw = searchMatch[1].replace(/\+/g, ' ').trim();
          }
        }
      }

      if (!raw || /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(raw)) return null;
      return raw;
    } catch (e) {
      console.warn('Maps URL parse error:', e);
    }
    return null;
  }

  function extractCoordinatesFromMapsUrl(url) {
    if (!url) return null;
    try {
      const decoded = decodeURIComponent(url);
      // Exact pin coords (!3dLAT!4dLNG) first — more accurate than viewport center (@LAT,LNG)
      const dMatch = decoded.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
      if (dMatch) return { lat: parseFloat(dMatch[1]), lng: parseFloat(dMatch[2]) };

      const atMatch = decoded.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };

      const qMatch = decoded.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };

      const llMatch = decoded.match(/[?&]ll=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (llMatch) return { lat: parseFloat(llMatch[1]), lng: parseFloat(llMatch[2]) };
    } catch (e) {
      console.warn('Coordinate extraction error:', e);
    }
    return null;
  }

  function buildGoogleMapsUrl(name, lat, lng, address, city) {
    if (window.MapsUrlParser && window.MapsUrlParser.buildGoogleMapsUrl) {
      return window.MapsUrlParser.buildGoogleMapsUrl(name, lat, lng, address, city);
    }
    const q = [name, address || city].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || 'Specialty Coffee')}`;
  }

  /**
   * Always open the real Google Maps café listing page (reviews, photos, hours)
   * unless the user explicitly pasted a deep Google Maps Place URL (place_id / !1s0x / short link).
   */
  function getPlaceGoogleMapsUrl(place) {
    if (!place) return 'https://www.google.com/maps/search/?api=1&query=Specialty+Coffee';
    const raw = String(place.mapsUrl || '').trim();
    const isRichPlaceUrl = /(!1s0x|place_id=|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple\.com)/i.test(raw);
    if (isRichPlaceUrl) return raw;
    return buildGoogleMapsUrl(place.name, place.lat, place.lng, place.location, place.city);
  }

  function setAutofillBanner(message, state = 'success') {
    if (!elements.placeAutofillBanner || !elements.placeAutofillText) return;
    if (!message) {
      elements.placeAutofillBanner.style.display = 'none';
      return;
    }
    elements.placeAutofillBanner.className = 'autofill-status-banner';
    if (state === 'loading') elements.placeAutofillBanner.classList.add('is-loading');
    else if (state === 'warn') elements.placeAutofillBanner.classList.add('is-warn');
    elements.placeAutofillText.textContent = message;
    elements.placeAutofillBanner.style.display = 'flex';
  }

  function flashAutofilledField(inputEl) {
    if (!inputEl) return;
    inputEl.classList.remove('field-autofilled');
    void inputEl.offsetWidth;
    inputEl.classList.add('field-autofilled');
    setTimeout(() => inputEl.classList.remove('field-autofilled'), 1600);
  }

  function addSuggestedTag(tagName) {
    const clean = (tagName || '').trim();
    if (!clean || clean.length > 26 || selectedTags.has(clean)) return;
    selectedTags.add(clean);
    const preset = elements.presetTagsContainer.querySelector(`[data-tag="${CSS.escape(clean)}"]`);
    if (preset) preset.classList.add('active');
  }

  function formatPhotonAddress(props) {
    if (!props) return '';
    const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ').trim();
    const cityLine = [props.postcode, props.city || props.town || props.village || props.locality].filter(Boolean).join(' ').trim();
    const parts = [];
    if (streetLine) parts.push(streetLine);
    else if (props.district) parts.push(props.district);
    if (cityLine) parts.push(cityLine);
    else if (props.state) parts.push(props.state);
    if (parts.length === 0 && props.country) parts.push(props.country);
    return parts.join(', ');
  }

  function formatNominatimAddress(addr, displayName) {
    if (!addr) return displayName || '';
    const streetLine = [addr.house_number, addr.road || addr.pedestrian || addr.footway].filter(Boolean).join(' ').trim();
    const city = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || '';
    const cityLine = [addr.postcode, city].filter(Boolean).join(' ').trim();
    const parts = [];
    if (streetLine) parts.push(streetLine);
    else if (addr.neighbourhood || addr.suburb) parts.push(addr.neighbourhood || addr.suburb);
    if (cityLine) parts.push(cityLine);
    if (parts.length === 0 && displayName) {
      return displayName.split(',').slice(0, 3).map(s => s.trim()).join(', ');
    }
    return parts.join(', ');
  }

  async function resolveMapsViaServer(url) {
    // Only call local Python backend resolver when running locally (skip on static hosts like GitHub Pages)
    const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    if (!isLocalHost) return null;
    try {
      const resp = await fetch(`/api/resolve-maps?url=${encodeURIComponent(url)}`);
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data && data.ok) return data;
    } catch (e) {
      // Static server / offline fallback — handled cleanly client-side
    }
    return null;
  }

  async function reverseGeocodeCoords(lat, lng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1&extratags=1&accept-language=fr`;
      const resp = await fetch(url, { headers: { 'Accept': 'application/json' } });
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data) return null;

      const addr = data.address || {};
      const extra = data.extratags || {};
      const tags = [];
      if (data.type === 'cafe' || data.category === 'amenity') tags.push('Specialty');
      if (extra.outdoor_seating === 'yes') tags.push('Terrasse');
      if (extra.internet_access === 'wlan' || extra.internet_access === 'yes') tags.push('Cozy');
      const area = addr.neighbourhood || addr.suburb || addr.city_district || addr.city || addr.town;
      if (area) tags.push(area);

      return {
        name: data.name || addr.amenity || addr.shop || null,
        address: formatNominatimAddress(addr, data.display_name),
        lat: parseFloat(data.lat) || lat,
        lng: parseFloat(data.lon) || lng,
        tags
      };
    } catch (e) {
      console.warn('Reverse geocode failed:', e);
      return null;
    }
  }

  function normalizePlaceResult(item) {
    const isCafe = Boolean(
      item.isCafe ||
      /cafe|coffee|roast|tea|bakery|patisserie/i.test(`${item.category || ''} ${item.name || ''}`)
    );
    return {
      name: (item.name || '').trim(),
      address: (item.address || '').trim(),
      lat: item.lat != null ? Number(item.lat) : null,
      lng: item.lng != null ? Number(item.lng) : null,
      category: item.category || (isCafe ? 'Café' : 'Lieu'),
      isCafe,
      tags: item.tags || []
    };
  }

  function normalizeSearchToken(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[-_'’.,/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildSearchQueryVariants(rawQuery) {
    const trimmed = String(rawQuery || '').trim();
    const variants = [];
    const push = (v) => {
      const clean = v.replace(/\s+/g, ' ').trim();
      if (clean.length >= 2 && !variants.some(x => x.toLowerCase() === clean.toLowerCase())) {
        variants.push(clean);
      }
    };

    push(trimmed);
    // Replace hyphens/punctuation with spaces (e.g. "Ko-Lab" -> "Ko Lab")
    if (/[-_'’]/.test(trimmed)) {
      push(trimmed.replace(/[-_'’]+/g, ' '));
      // Also try collapsing hyphens (e.g. "Ko-Lab" -> "Kolab")
      push(trimmed.replace(/[-_'’]+/g, ''));
    }
    // Strip diacritics (e.g. "Kō-Lab" -> "Ko-Lab", "Café" -> "Cafe")
    const noAccents = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (noAccents !== trimmed) {
      push(noAccents);
      if (/[-_'’]/.test(noAccents)) push(noAccents.replace(/[-_'’]+/g, ' '));
    }
    return variants;
  }

  function rememberCityFromAddress(address) {
    if (!address) return;
    const parts = String(address).split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length === 0) return;
    // Last or second-to-last part usually holds postal code + city (e.g. "1110 Morges", "75011 Paris")
    const candidate = parts[parts.length - 1].replace(/^\d{4,6}\s+/, '').trim();
    if (candidate && candidate.length >= 2 && candidate.length <= 32 && !/^(france|switzerland|suisse|schweiz|uk|usa|germany|italy|spain)$/i.test(candidate)) {
      lastKnownCity = candidate;
      try { localStorage.setItem('kohilog_last_city', candidate); } catch (e) {}
    }
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function getRegionalSearchBiasCoords() {
    if (userGeoLocation) return userGeoLocation;
    // Use the most recently logged Place with coordinates as a gentle local bias
    const recentPlace = logs.find(l => l.entryType === 'place' && l.lat != null && l.lng != null);
    if (recentPlace) return { lat: Number(recentPlace.lat), lng: Number(recentPlace.lng) };
    // Otherwise infer region from browser timezone (CH / IT / FR / EU — avoids US results first!)
    if (window.OsmService && window.OsmService.getTimezoneBiasCoords) {
      return window.OsmService.getTimezoneBiasCoords();
    }
    return null;
  }

  async function searchPlacesByName(query, signal) {
    if (!window.OsmService) return [];
    const bias = getRegionalSearchBiasCoords();
    return window.OsmService.searchPhoton(query, {
      lat: bias ? bias.lat : null,
      lng: bias ? bias.lng : null,
      lastKnownCity,
      limit: 6,
      signal
    });
  }

  // ---- Flow C: Progressive 5-Level Place Discovery Cascade ----
  function formatSourceBadge(source) {
    switch (source) {
      case 'cache': return '🏠 Visited before';
      case 'exif': return '📷 From photo';
      case 'gps': return '📍 Current location';
      case 'maps_url': return '🗺️ Maps link';
      case 'search': return '🔍 Search';
      default: return '✏️ Manual';
    }
  }

  function updatePlacePrecisionUI() {
    if (!elements.placePrecisionPill) return;
    const lat = parseFloat(elements.placeLatInput ? elements.placeLatInput.value : '');
    const lng = parseFloat(elements.placeLngInput ? elements.placeLngInput.value : '');
    const precision = elements.placeLocationPrecisionInput ? elements.placeLocationPrecisionInput.value : 'approx';
    const hasCoords = !isNaN(lat) && !isNaN(lng);

    if (elements.togglePinAdjustBtn) {
      elements.togglePinAdjustBtn.style.display = hasCoords ? 'inline-flex' : 'none';
    }

    if (hasCoords && precision === 'exact') {
      elements.placePrecisionPill.textContent = '✓ Exact pin';
      elements.placePrecisionPill.classList.add('is-exact');
      elements.placePrecisionPill.style.display = 'inline-block';
    } else if (hasCoords && precision === 'city_center') {
      elements.placePrecisionPill.textContent = '~ City center';
      elements.placePrecisionPill.classList.remove('is-exact');
      elements.placePrecisionPill.style.display = 'inline-block';
    } else if (elements.placeNameInput && elements.placeNameInput.value.trim()) {
      elements.placePrecisionPill.textContent = 'To refine';
      elements.placePrecisionPill.classList.remove('is-exact');
      elements.placePrecisionPill.style.display = 'inline-block';
    } else {
      elements.placePrecisionPill.style.display = 'none';
    }
  }

  function cancelPlaceDiscovery() {
    if (activeLocateController) {
      activeLocateController.abort();
      activeLocateController = null;
    }
    if (elements.placeLocatingCard) elements.placeLocatingCard.style.display = 'none';
    if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
  }

  function showPlaceConfirmationCard(candidate, alternatives = []) {
    pendingPlaceSuggestion = candidate;
    pendingAlternatives = alternatives || [];

    if (!elements.placeConfirmCard || !candidate) return;

    const distText = candidate.distance != null && window.OsmService
      ? `${window.OsmService.formatDistance(candidate.distance)} away`
      : '';
    const cityText = candidate.city || (candidate.address ? candidate.address.split(',').slice(-1)[0].trim() : '');
    const metaParts = [cityText, distText].filter(Boolean);

    elements.confirmSourcePill.textContent = formatSourceBadge(candidate.locationSource);
    elements.confirmPlaceName.textContent = candidate.name || 'Nearby Café';
    elements.confirmPlaceMeta.textContent = metaParts.join(' · ') || candidate.address || 'Specialty Coffee';

    // "First time" subtle touch
    const ft = candidate.firstTimeMeta || (window.LocationResolver
      ? window.LocationResolver.computeFirstTimeMeta(candidate, logs)
      : null);

    if (ft && ft.isNewPlace) {
      elements.confirmNewBadge.textContent = ft.city
        ? `✨ New spot · #${ft.nextCityNumber} in ${ft.city}`
        : '✨ New spot';
      elements.confirmNewBadge.style.display = 'inline-block';
    } else if (candidate.isRevisit) {
      elements.confirmNewBadge.textContent = '☕ Saved spot';
      elements.confirmNewBadge.style.display = 'inline-block';
    } else {
      elements.confirmNewBadge.style.display = 'none';
    }

    elements.placeConfirmCard.style.display = 'flex';
    if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'none';
  }

  function acceptPendingPlaceSuggestion() {
    if (!pendingPlaceSuggestion) return;
    const item = pendingPlaceSuggestion;
    applyPlaceAutofill(item, {
      overwriteName: true,
      overwriteAddress: true,
      setMapsUrl: true
    });
    if (elements.placeConfirmCard) elements.placeConfirmCard.style.display = 'none';
    if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
    if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
    pendingPlaceSuggestion = null;
  }

  function revealAlternativePlacePicker() {
    if (elements.placeConfirmCard) elements.placeConfirmCard.style.display = 'none';
    if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
    renderNearbyAlternativeChips(pendingAlternatives);
    if (elements.placeNameInput) elements.placeNameInput.focus();
  }

  function renderNearbyAlternativeChips(alternatives = []) {
    if (!elements.nearbyCafesBox || !elements.nearbyCafesList) return;
    const chips = (alternatives || []).slice(0, 3);
    if (chips.length === 0) {
      elements.nearbyCafesBox.style.display = 'none';
      return;
    }

    elements.nearbyCafesTitle.textContent = '📍 Nearby alternatives — tap to pick';
    elements.nearbyCafesList.innerHTML = chips.map((cafe, idx) => {
      const dist = cafe.distance != null && window.OsmService ? window.OsmService.formatDistance(cafe.distance) : '';
      return `
        <button type="button" class="nearby-chip-btn" data-alt-idx="${idx}">
          <span>☕ ${escapeHtml(cafe.name)}</span>
          ${dist ? `<span class="nearby-chip-dist">${escapeHtml(dist)}</span>` : ''}
        </button>
      `;
    }).join('');

    elements.nearbyCafesList.querySelectorAll('.nearby-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = chips[parseInt(btn.dataset.altIdx, 10)];
        if (!picked) return;
        applyPlaceAutofill(picked, { overwriteName: true, overwriteAddress: true, setMapsUrl: true });
        elements.nearbyCafesBox.style.display = 'none';
      });
    });

    elements.nearbyCafesBox.style.display = 'flex';
  }

  async function runPlaceDiscoveryCascade(options = {}) {
    if (!window.LocationResolver || currentEntryType !== 'place') return;

    if (activeLocateController) activeLocateController.abort();
    activeLocateController = new AbortController();
    const signal = activeLocateController.signal;

    const { photoFile = null, allowGps = true, interactive = false } = options;

    if (elements.placeLocatingCard) {
      elements.placeLocatingText.textContent = photoFile ? 'Reading photo & locating spot…' : 'Locating spot…';
      elements.placeLocatingCard.style.display = 'flex';
    }
    if (elements.placeConfirmCard) elements.placeConfirmCard.style.display = 'none';

    try {
      const res = await window.LocationResolver.resolveFromPhotoOrGps({
        photoFile,
        existingPlaces: logs,
        allowGps,
        signal
      });

      if (signal.aborted) return;

      // Apply EXIF DateTimeOriginal discreetly if detected on photo!
      if (res.exifDateStr) {
        elements.dateInput.value = res.exifDateStr;
        if (elements.exifDateBanner && elements.exifDateBannerText) {
          elements.exifDateBannerText.textContent = `📅 Photo date applied: ${formatDate(res.exifDateStr)}${res.exifTimeStr ? ` at ${res.exifTimeStr}` : ''}`;
          elements.exifDateBanner.style.display = 'flex';
        }
      }

      if (res.coords) {
        userGeoLocation = res.coords;
      }

      if (res.primary) {
        showPlaceConfirmationCard(res.primary, res.alternatives);
      } else {
        if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
        if (res.reverseAddress && res.reverseAddress.address) {
          // No café found nearby -> fill ONLY the address/city, never touch Place name!
          elements.placeLocationInput.value = res.reverseAddress.address;
          flashAutofilledField(elements.placeLocationInput);
          if (elements.placeCityInput && res.reverseAddress.city) elements.placeCityInput.value = res.reverseAddress.city;
          if (elements.placeCountryInput && res.reverseAddress.country) elements.placeCountryInput.value = res.reverseAddress.country;
          rememberCityFromAddress(res.reverseAddress.address);
          if (res.coords) {
            elements.placeLatInput.value = res.coords.lat.toFixed(6);
            elements.placeLngInput.value = res.coords.lng.toFixed(6);
            if (elements.placeLocationSourceInput) elements.placeLocationSourceInput.value = res.coordSource || 'gps';
            if (elements.placeLocationPrecisionInput) elements.placeLocationPrecisionInput.value = 'approx';
            updatePlacePrecisionUI();
          }
          if (interactive) {
            setAutofillBanner('📍 Address filled — no café listed at this spot, just type the café name above.', 'success');
          }
        } else if (interactive) {
          setAutofillBanner(
            res.gpsDenied
              ? 'Location access declined — type the café name or address manually.'
              : 'No café found nearby — type the café name above.',
            'warn'
          );
        }
      }
    } catch (e) {
      // Silent graceful fallback
      if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
    } finally {
      if (elements.placeLocatingCard) elements.placeLocatingCard.style.display = 'none';
      activeLocateController = null;
    }
  }

  function toggleMiniPinAdjuster() {
    if (!elements.miniPinMapWrap || typeof L === 'undefined') return;
    const isVisible = elements.miniPinMapWrap.style.display === 'block';
    if (isVisible) {
      elements.miniPinMapWrap.style.display = 'none';
      return;
    }

    const lat = parseFloat(elements.placeLatInput ? elements.placeLatInput.value : '');
    const lng = parseFloat(elements.placeLngInput ? elements.placeLngInput.value : '');
    if (isNaN(lat) || isNaN(lng)) {
      showToast('Search a place or tap Detect first 📍');
      return;
    }

    elements.miniPinMapWrap.style.display = 'block';
    setTimeout(() => {
      if (!miniPinMap) {
        miniPinMap = L.map('miniPinLeaflet', {
          zoomControl: true,
          attributionControl: false
        }).setView([lat, lng], 17);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19
        }).addTo(miniPinMap);

        miniPinMarker = L.marker([lat, lng], { draggable: true }).addTo(miniPinMap);
        miniPinMarker.on('dragend', () => {
          const pos = miniPinMarker.getLatLng();
          if (elements.placeLatInput) elements.placeLatInput.value = pos.lat.toFixed(6);
          if (elements.placeLngInput) elements.placeLngInput.value = pos.lng.toFixed(6);
          if (elements.placeLocationPrecisionInput) elements.placeLocationPrecisionInput.value = 'exact';
          updatePlacePrecisionUI();
          showToast('Pin adjusted 🎯');
        });
      } else {
        miniPinMap.invalidateSize();
        miniPinMap.setView([lat, lng], 17);
        if (miniPinMarker) miniPinMarker.setLatLng([lat, lng]);
      }
    }, 80);
  }

  // ---- Flow D: Bag Label Scanner (bagScanner.js) ----
  function setBagScanBanner(message, state = 'success') {
    if (!elements.bagScanBanner || !elements.bagScanBannerText) return;
    if (!message) {
      elements.bagScanBanner.style.display = 'none';
      return;
    }
    elements.bagScanBanner.className = 'autofill-status-banner';
    if (state === 'loading') elements.bagScanBanner.classList.add('is-loading');
    else if (state === 'warn') elements.bagScanBanner.classList.add('is-warn');
    elements.bagScanBannerText.textContent = message;
    elements.bagScanBanner.style.display = 'flex';
  }

  function applyBagScanFields(fields) {
    if (!fields) return 0;
    const filled = [];

    if (fields.name) {
      elements.bagNameInput.value = fields.name;
      flashAutofilledField(elements.bagNameInput);
      filled.push('Name');
    }
    if (fields.roaster) {
      elements.bagRoasterInput.value = fields.roaster;
      flashAutofilledField(elements.bagRoasterInput);
      filled.push('Roaster');
    }
    if (fields.origin) {
      elements.bagOriginInput.value = fields.origin;
      flashAutofilledField(elements.bagOriginInput);
      filled.push('Origin');
    }
    if (fields.process && elements.bagProcessInput) {
      elements.bagProcessInput.value = fields.process;
      filled.push('Process');
    }
    if (fields.variety && elements.bagVarietyInput) {
      elements.bagVarietyInput.value = fields.variety;
      filled.push('Variety');
    }
    if (Array.isArray(fields.tags) && fields.tags.length > 0) {
      const before = selectedTags.size;
      fields.tags.forEach(t => addSuggestedTag(t));
      if (selectedTags.size > before) {
        renderSelectedTags();
        filled.push('Notes');
      }
    }

    if (filled.length > 0) {
      setBagScanBanner(`✨ Auto-filled: ${filled.join(', ')} — review or edit below`, 'success');
      showToast(`Label scanned: ${filled.join(', ')} ✨`);
    }
    return filled.length;
  }

  async function handleScanBagLabel() {
    if (!window.BagScanner) return;
    const src = elements.photoDataUrl.value;

    if (!src) {
      if (elements.bagPasteFallbackBox) {
        elements.bagPasteFallbackBox.style.display = 'flex';
        elements.bagLabelTextInput.focus();
      }
      setBagScanBanner('Snap a bag photo first, or paste label text below to auto-fill!', 'warn');
      return;
    }

    setBagScanBanner('🔍 Scanning coffee bag label...', 'loading');
    const res = await window.BagScanner.scanImage(src);

    if (res.ok && res.fields) {
      const count = applyBagScanFields(res.fields);
      if (count > 0) {
        if (elements.bagPasteFallbackBox) elements.bagPasteFallbackBox.style.display = 'none';
        return;
      }
    }

    // Graceful local-first fallback: show quick paste box (Google Lens / iOS Live Text)
    if (elements.bagPasteFallbackBox) {
      elements.bagPasteFallbackBox.style.display = 'flex';
      if (elements.bagLabelTextInput) elements.bagLabelTextInput.focus();
    }
    setBagScanBanner('Instant on-device OCR not enabled in this browser — paste label text (from Google Lens / Live Text) below to auto-fill!', 'warn');
  }

  function handleParseManualBagText() {
    if (!window.BagScanner || !elements.bagLabelTextInput) return;
    const raw = elements.bagLabelTextInput.value.trim();
    if (!raw) {
      showToast('Paste bag label text first ✨');
      return;
    }
    const fields = window.BagScanner.parseBagText(raw);
    const count = applyBagScanFields(fields);
    if (count > 0) {
      elements.bagPasteFallbackBox.style.display = 'none';
      elements.bagLabelTextInput.value = '';
    } else {
      setBagScanBanner('Could not detect fields — try including roaster, origin, or process.', 'warn');
    }
  }

  function applyPlaceAutofill(data, options = {}) {
    const filledFields = [];

    if (data.name && (options.overwriteName !== false || !elements.placeNameInput.value.trim())) {
      elements.placeNameInput.value = data.name;
      elements.placeNameInput.classList.remove('input-error');
      flashAutofilledField(elements.placeNameInput);
      filledFields.push('Name');
    }

    if (data.address && (options.overwriteAddress !== false || !elements.placeLocationInput.value.trim())) {
      elements.placeLocationInput.value = data.address;
      flashAutofilledField(elements.placeLocationInput);
      rememberCityFromAddress(data.address);
      filledFields.push('Address');
    }

    if (data.lat != null && data.lng != null && !isNaN(data.lat) && !isNaN(data.lng)) {
      if (elements.placeLatInput) elements.placeLatInput.value = Number(data.lat).toFixed(6);
      if (elements.placeLngInput) elements.placeLngInput.value = Number(data.lng).toFixed(6);
      filledFields.push('GPS');
    }

    if (elements.placeCityInput && data.city) {
      elements.placeCityInput.value = data.city;
      rememberCityFromAddress(data.city);
    }
    if (elements.placeCountryInput && data.country) {
      elements.placeCountryInput.value = data.country;
    }
    if (elements.placeLocationSourceInput && data.locationSource) {
      elements.placeLocationSourceInput.value = data.locationSource;
    }
    if (elements.placeLocationPrecisionInput && data.locationPrecision) {
      elements.placeLocationPrecisionInput.value = data.locationPrecision;
    }
    if (elements.placeExternalIdInput && data.externalId) {
      elements.placeExternalIdInput.value = data.externalId;
    }
    updatePlacePrecisionUI();

    const shouldSetMapsUrl =
      options.setMapsUrl &&
      (!elements.mapsUrlInput.value.trim() || isMapsUrlAutoFilled || options.overwriteMapsUrl);

    if (shouldSetMapsUrl) {
      const targetMapsUrl =
        data.mapsUrl ||
        buildGoogleMapsUrl(
          data.name || elements.placeNameInput.value.trim(),
          data.lat,
          data.lng,
          data.address || elements.placeLocationInput.value.trim(),
          data.city || (elements.placeCityInput ? elements.placeCityInput.value.trim() : '')
        );
      elements.mapsUrlInput.value = targetMapsUrl;
      isMapsUrlAutoFilled = !options.overwriteMapsUrl;
      lastResolvedMapsUrl = targetMapsUrl;
      flashAutofilledField(elements.mapsUrlInput);
      filledFields.push('Maps');
    }

    updateMapsLinkedPill();

    if (Array.isArray(data.tags) && data.tags.length > 0) {
      const beforeCount = selectedTags.size;
      data.tags.slice(0, 3).forEach(t => addSuggestedTag(t));
      if (selectedTags.size > beforeCount) {
        renderSelectedTags();
        filledFields.push('Tags');
      }
    }

    if (data.image && !elements.photoDataUrl.value) {
      setPreviewPhoto(data.image, false);
      filledFields.push('Photo');
    }

    if (filledFields.length > 0) {
      const summary = `✨ Auto-filled: ${filledFields.join(', ')}`;
      setAutofillBanner(summary, 'success');
      if (!options.silentToast) {
        showToast(`${summary} 📍`);
      }
    }
  }

  // ---- Flow A: Level 3 Pure Client-Side Maps URL Parsing (Google, Apple, OSM) ----
  async function handleMapsUrlAutofill(force = false) {
    const url = elements.mapsUrlInput.value.trim();
    if (!url) {
      if (force) showToast('Paste a Maps link first 📍');
      return;
    }
    if (!force && url === lastResolvedMapsUrl) return;
    lastResolvedMapsUrl = url;

    const parsed = window.LocationResolver
      ? window.LocationResolver.resolveFromMapsUrl(url, logs)
      : (window.MapsUrlParser ? window.MapsUrlParser.parse(url) : null);

    if (!parsed) {
      if (force) setAutofillBanner('Paste a Google Maps, Apple Maps, or OpenStreetMap URL to extract name & pin.', 'warn');
      return;
    }

    // Short links (maps.app.goo.gl): zero failing CORS requests — clear guidance!
    if (parsed.isShortLink) {
      setAutofillBanner(parsed.shortLinkMessage, 'warn');
      elements.placeNameInput.focus();
      return;
    }

    let address = parsed.address || '';
    let city = parsed.city || '';
    let country = parsed.country || '';

    // Enrich address/city from coordinates via Photon reverse if missing
    if (parsed.lat != null && parsed.lng != null && (!address || !city) && window.OsmService) {
      const rev = await window.OsmService.reverseGeocode(parsed.lat, parsed.lng);
      if (rev) {
        if (!address && rev.address) address = rev.address;
        if (!city && rev.city) city = rev.city;
        if (!country && rev.country) country = rev.country;
      }
    }

    if (parsed.name || address || (parsed.lat != null && parsed.lng != null)) {
      applyPlaceAutofill({
        name: parsed.name,
        address,
        city,
        country,
        lat: parsed.lat,
        lng: parsed.lng,
        externalId: parsed.externalId,
        locationSource: 'maps_url',
        locationPrecision: parsed.locationPrecision || 'exact',
        tags: ['Specialty']
      }, {
        overwriteName: Boolean(parsed.name),
        overwriteAddress: Boolean(address),
        setMapsUrl: false
      });
    } else {
      setAutofillBanner('Maps link saved — type the café name above to complete.', 'warn');
    }
  }

  function updateMapsLinkedPill() {
    if (!elements.mapsLinkedPill) return;
    const hasLink = Boolean(elements.mapsUrlInput && elements.mapsUrlInput.value.trim());
    elements.mapsLinkedPill.style.display = hasLink ? 'inline-block' : 'none';
  }

  // ---- Flow B: Level 2 Single-Field Photon Search (350 ms debounce, zero Nominatim on typing!) ----
  function handlePlaceNameInput() {
    const query = elements.placeNameInput.value.trim();
    clearTimeout(placeSearchTimeout);
    updatePlacePrecisionUI();

    if (window.MapsUrlParser && window.MapsUrlParser.isMapsUrl(query)) {
      hidePlaceSuggestions();
      elements.mapsUrlInput.value = query;
      elements.placeNameInput.value = '';
      updateMapsLinkedPill();
      handleMapsUrlAutofill(true);
      return;
    }

    if (query.length < 2) {
      hidePlaceSuggestions();
      return;
    }

    placeSearchTimeout = setTimeout(async () => {
      if (activeSearchController) activeSearchController.abort();
      activeSearchController = new AbortController();

      elements.placeSuggestionsDropdown.innerHTML = `
        <div class="place-suggestion-status">🔍 Searching "${escapeHtml(query)}"…</div>
      `;
      elements.placeSuggestionsDropdown.style.display = 'block';

      const matches = await searchPlacesByName(query, activeSearchController.signal);
      if (elements.placeNameInput.value.trim() !== query) return;

      currentPlaceSuggestions = matches;
      highlightedSuggestionIdx = -1;
      renderPlaceSuggestions();
    }, 350);
  }

  function renderPlaceSuggestions() {
    const dd = elements.placeSuggestionsDropdown;
    if (!dd) return;

    // If OSM doesn't find the café, hide the dropdown cleanly and let the user type freely!
    if (!currentPlaceSuggestions || currentPlaceSuggestions.length === 0) {
      hidePlaceSuggestions();
      return;
    }

    dd.innerHTML = currentPlaceSuggestions.map((item, idx) => `
      <div class="place-suggestion-item ${idx === highlightedSuggestionIdx ? 'highlighted' : ''}" data-idx="${idx}" role="option">
        <span class="place-suggestion-icon">${item.isCafe ? '☕' : '📍'}</span>
        <div class="place-suggestion-body">
          <div class="place-suggestion-title-row">
            <span class="place-suggestion-name">${escapeHtml(item.name)}</span>
            <span class="place-suggestion-badge ${item.isCafe ? 'is-cafe' : ''}">${escapeHtml(item.category)}</span>
          </div>
          ${item.address ? `<div class="place-suggestion-addr">${escapeHtml(item.address)}</div>` : ''}
        </div>
      </div>
    `).join('');

    dd.querySelectorAll('.place-suggestion-item').forEach(el => {
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const idx = parseInt(el.dataset.idx, 10);
        selectPlaceSuggestion(idx);
      });
    });

    dd.style.display = 'block';
  }

  function selectPlaceSuggestion(idx) {
    const item = currentPlaceSuggestions[idx];
    if (!item) return;
    hidePlaceSuggestions();
    applyPlaceAutofill(item, {
      overwriteName: true,
      overwriteAddress: true,
      setMapsUrl: true
    });
  }

  function hidePlaceSuggestions() {
    if (elements.placeSuggestionsDropdown) {
      elements.placeSuggestionsDropdown.style.display = 'none';
    }
    highlightedSuggestionIdx = -1;
  }

  function handlePlaceNameKeydown(e) {
    const ddVisible = elements.placeSuggestionsDropdown && elements.placeSuggestionsDropdown.style.display === 'block';
    if (e.key === 'ArrowDown' && ddVisible && currentPlaceSuggestions.length > 0) {
      e.preventDefault();
      highlightedSuggestionIdx = (highlightedSuggestionIdx + 1) % currentPlaceSuggestions.length;
      renderPlaceSuggestions();
    } else if (e.key === 'ArrowUp' && ddVisible && currentPlaceSuggestions.length > 0) {
      e.preventDefault();
      highlightedSuggestionIdx = (highlightedSuggestionIdx - 1 + currentPlaceSuggestions.length) % currentPlaceSuggestions.length;
      renderPlaceSuggestions();
    } else if (e.key === 'Enter') {
      if (ddVisible && highlightedSuggestionIdx >= 0) {
        e.preventDefault();
        selectPlaceSuggestion(highlightedSuggestionIdx);
      } else if (ddVisible && currentPlaceSuggestions.length > 0) {
        e.preventDefault();
        selectPlaceSuggestion(0);
      }
    } else if (e.key === 'Escape') {
      hidePlaceSuggestions();
    }
  }

  async function autoFillPlaceFromName() {
    const query = elements.placeNameInput.value.trim();
    if (query.length < 2) {
      elements.placeNameInput.focus();
      showToast('Type a café name or paste a Google Maps link ☕');
      return;
    }

    // Unified experience: if the user pasted a Google Maps link into the name field, parse it directly!
    if (/^https?:\/\/.*(?:google\.|goo\.gl|g\.co|share\.google)/i.test(query)) {
      hidePlaceSuggestions();
      elements.mapsUrlInput.value = query;
      elements.placeNameInput.value = '';
      updateMapsLinkedPill();
      handleMapsUrlAutofill(true);
      return;
    }

    const btn = elements.autoFillNameBtn;
    const origBtnText = btn ? btn.textContent : '✨ Find';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳';
    }
    setAutofillBanner(`🔍 Searching "${query}"...`, 'loading');
    hidePlaceSuggestions();

    try {
      const matches = await searchPlacesByName(query);
      if (matches.length > 0) {
        applyPlaceAutofill(matches[0], {
          overwriteName: true,
          overwriteAddress: true,
          setMapsUrl: true
        });
      } else {
        setAutofillBanner(`No place found for "${query}". Try adding the city (e.g. "${query} Paris").`, 'warn');
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origBtnText;
      }
    }
  }

  function openGoogleMapsSearch() {
    const name = elements.placeNameInput.value.trim() || 'Specialty Coffee';
    const loc = elements.placeLocationInput.value.trim();
    const query = encodeURIComponent(`${name} ${loc}`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  // ==========================================
  // GOOGLE MAPS SNAPSHOT GENERATOR
  // ==========================================

  function generateMapsSnapshot() {
    const name = elements.placeNameInput.value.trim() || 'Specialty Coffee Paris';
    const location = elements.placeLocationInput.value.trim() || 'Paris, France';
    const mapsUrl = elements.mapsUrlInput.value.trim();
    const latInput = parseFloat(elements.placeLatInput ? elements.placeLatInput.value : '');
    const lngInput = parseFloat(elements.placeLngInput ? elements.placeLngInput.value : '');
    const coords = (!isNaN(latInput) && !isNaN(lngInput))
      ? { lat: latInput, lng: lngInput }
      : (extractCoordinatesFromMapsUrl(mapsUrl) || { lat: 48.8654, lng: 2.3372 });

    const latStr = coords.lat.toFixed(4);
    const lngStr = coords.lng.toFixed(4);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="100%" height="100%">
      <defs>
        <linearGradient id="mapBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FCFAF6"/>
          <stop offset="100%" stop-color="#F2EBE1"/>
        </linearGradient>
        <filter id="cardShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#2D211A" flood-opacity="0.18"/>
        </filter>
        <filter id="pinShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="2" dy="5" stdDeviation="4" flood-color="#2D211A" flood-opacity="0.25"/>
        </filter>
      </defs>

      <!-- Map Base Tile -->
      <rect width="600" height="450" fill="url(#mapBgGrad)"/>

      <!-- Pastel Parks -->
      <path d="M 30,50 Q 130,30 190,70 T 270,135 Q 210,195 130,175 T 30,110 Z" fill="#E2EDE2" opacity="0.9"/>
      <path d="M 430,230 Q 530,210 580,270 T 550,390 Q 460,410 410,340 Z" fill="#E2EDE2" opacity="0.9"/>

      <!-- Pastel Seine River Curve -->
      <path d="M -20,315 C 140,285 280,355 420,315 C 500,295 560,315 620,305 L 620,380 C 560,390 500,370 420,390 C 280,430 140,360 -20,390 Z" fill="#D9E8F0" opacity="0.85"/>

      <!-- Secondary Streets -->
      <g stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
        <line x1="0" y1="85" x2="600" y2="70"/>
        <line x1="0" y1="175" x2="600" y2="165"/>
        <line x1="0" y1="265" x2="600" y2="275"/>
        <line x1="75" y1="0" x2="105" y2="450"/>
        <line x1="215" y1="0" x2="195" y2="450"/>
        <line x1="365" y1="0" x2="385" y2="450"/>
        <line x1="505" y1="0" x2="495" y2="450"/>
        <line x1="45" y1="395" x2="395" y2="45"/>
        <line x1="195" y1="415" x2="545" y2="65"/>
      </g>

      <!-- Main Boulevards -->
      <g stroke="#EDE3D5" stroke-width="14" stroke-linecap="round">
        <path d="M -20,205 Q 300,185 620,215"/>
        <path d="M 290,-20 Q 310,225 300,470"/>
      </g>
      <g stroke="#FFFFFF" stroke-width="8" stroke-linecap="round">
        <path d="M -20,205 Q 300,185 620,215"/>
        <path d="M 290,-20 Q 310,225 300,470"/>
      </g>

      <!-- Cute Park Trees -->
      <circle cx="85" cy="105" r="12" fill="#B7CEB5"/>
      <circle cx="125" cy="125" r="15" fill="#A8C4A5"/>
      <circle cx="155" cy="90" r="10" fill="#B7CEB5"/>
      <circle cx="485" cy="295" r="14" fill="#A8C4A5"/>
      <circle cx="515" cy="335" r="12" fill="#B7CEB5"/>

      <!-- Pulse Halo on Pin Location -->
      <circle cx="300" cy="195" r="45" fill="#B05B3B" opacity="0.12"/>
      <circle cx="300" cy="195" r="28" fill="#B05B3B" opacity="0.22"/>

      <!-- Kawaii Coffee Pin -->
      <g filter="url(#pinShadow)">
        <path d="M 300,130 C 275,130 255,150 255,175 C 255,205 295,238 300,242 C 305,238 345,205 345,175 C 345,150 325,130 300,130 Z" fill="#B05B3B" stroke="#2D211A" stroke-width="3"/>
        <circle cx="300" cy="174" r="22" fill="#FFFDF8" stroke="#2D211A" stroke-width="2"/>
        <path d="M 296,160 Q 298,156 296,153" stroke="#B05B3B" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M 304,160 Q 306,156 304,153" stroke="#B05B3B" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <rect x="291" y="164" width="18" height="15" rx="4" fill="#2D211A"/>
        <path d="M 309,167 C 313,167 313,174 309,174" fill="none" stroke="#2D211A" stroke-width="2" stroke-linecap="round"/>
        <circle cx="296" cy="171" r="1.2" fill="#FFFDF8"/>
        <circle cx="304" cy="171" r="1.2" fill="#FFFDF8"/>
        <path d="M 298.5,174 Q 300,176 301.5,174" stroke="#FFFDF8" stroke-width="1" stroke-linecap="round" fill="none"/>
      </g>

      <!-- Bottom Card Overlay -->
      <g filter="url(#cardShadow)">
        <rect x="25" y="325" width="550" height="95" rx="18" fill="#FFFFFF" stroke="#2D211A" stroke-width="2.5"/>
        <rect x="42" y="342" width="60" height="60" rx="14" fill="#FDF0EC" stroke="#B05B3B" stroke-width="1.5"/>
        <text x="72" y="380" text-anchor="middle" font-size="28">📍</text>
        <text x="118" y="362" font-family="'Fredoka', 'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="20" fill="#2D211A">${escapeHtml(name)}</text>
        <text x="118" y="384" font-family="'Plus Jakarta Sans', sans-serif" font-weight="600" font-size="13" fill="#7E7068">${escapeHtml(location)}</text>
        <rect x="118" y="394" width="145" height="18" rx="9" fill="#F3EBE1"/>
        <text x="190" y="407" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="700" font-size="10" fill="#2D211A">GPS: ${latStr}°N, ${lngStr}°E</text>
        <rect x="425" y="342" width="135" height="26" rx="13" fill="#FFF4D6" stroke="#D4A373" stroke-width="1.5"/>
        <text x="492" y="359" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="11" fill="#7A5C3E">🗺️ MAPS SNAPSHOT</text>
      </g>
    </svg>`;

    const dataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    setPreviewPhoto(dataUrl, false);
    showToast(`Map card generated for "${name}" 🗺️`);
  }

  // ==========================================
  // DYNAMIC COUNTRY FLAGS FOR MAP FILTER PILLS
  // ==========================================

  const COUNTRY_CATALOG = [
    { code: 'FR', flag: '🇫🇷', name: 'France', aliases: ['france', 'francia', 'frankreich'], cities: ['paris', 'lyon', 'marseille', 'bordeaux', 'lille', 'nantes', 'strasbourg', 'toulouse', 'nice', 'montpellier', 'annecy'] },
    { code: 'CH', flag: '🇨🇭', name: 'Switzerland', aliases: ['switzerland', 'suisse', 'schweiz', 'svizzera'], cities: ['morges', 'lausanne', 'geneva', 'geneve', 'genève', 'zurich', 'zürich', 'bern', 'berne', 'basel', 'bâle', 'nyon', 'vevey', 'montreux', 'fribourg', 'lugano', 'neuchatel', 'neuchâtel'] },
    { code: 'IT', flag: '🇮🇹', name: 'Italy', aliases: ['italy', 'italia', 'italie'], cities: ['como', 'milan', 'milano', 'rome', 'roma', 'florence', 'firenze', 'turin', 'torino', 'venice', 'venezia', 'bologna', 'naples', 'napoli'] },
    { code: 'DK', flag: '🇩🇰', name: 'Denmark', aliases: ['denmark', 'danmark', 'danemark'], cities: ['copenhagen', 'københavn', 'kobenhavn', 'aarhus', 'odense'] },
    { code: 'NL', flag: '🇳🇱', name: 'Netherlands', aliases: ['netherlands', 'holland', 'pays-bas', 'nederland'], cities: ['amsterdam', 'rotterdam', 'utrecht', 'den haag', 'eindhoven'] },
    { code: 'GB', flag: '🇬🇧', name: 'United Kingdom', aliases: ['united kingdom', 'uk', 'england', 'scotland', 'wales', 'royaume-uni'], cities: ['london', 'edinburgh', 'manchester', 'bristol', 'glasgow', 'oxford', 'cambridge'] },
    { code: 'DE', flag: '🇩🇪', name: 'Germany', aliases: ['germany', 'deutschland', 'allemagne'], cities: ['berlin', 'munich', 'münchen', 'hamburg', 'frankfurt', 'cologne', 'köln', 'stuttgart'] },
    { code: 'ES', flag: '🇪🇸', name: 'Spain', aliases: ['spain', 'españa', 'espana', 'espagne'], cities: ['barcelona', 'madrid', 'valencia', 'seville', 'sevilla', 'bilbao', 'malaga', 'san sebastian'] },
    { code: 'PT', flag: '🇵🇹', name: 'Portugal', aliases: ['portugal'], cities: ['lisbon', 'lisboa', 'porto', 'faro'] },
    { code: 'BE', flag: '🇧🇪', name: 'Belgium', aliases: ['belgium', 'belgique', 'belgië', 'belgie'], cities: ['brussels', 'bruxelles', 'antwerp', 'antwerpen', 'ghent', 'gent', 'bruges'] },
    { code: 'AT', flag: '🇦🇹', name: 'Austria', aliases: ['austria', 'österreich', 'osterreich', 'autriche'], cities: ['vienna', 'wien', 'salzburg', 'innsbruck', 'graz'] },
    { code: 'SE', flag: '🇸🇪', name: 'Sweden', aliases: ['sweden', 'sverige', 'suède', 'suede'], cities: ['stockholm', 'gothenburg', 'göteborg', 'malmö', 'malmo'] },
    { code: 'NO', flag: '🇳🇴', name: 'Norway', aliases: ['norway', 'norge', 'norvège', 'norvege'], cities: ['oslo', 'bergen', 'trondheim'] },
    { code: 'JP', flag: '🇯🇵', name: 'Japan', aliases: ['japan', 'japon', 'nippon'], cities: ['tokyo', 'kyoto', 'osaka', 'fukuoka', 'sapporo', 'yokohama', 'shibuya', 'shinjuku'] },
    { code: 'US', flag: '🇺🇸', name: 'United States', aliases: ['united states', 'usa', 'us', 'états-unis', 'etats-unis'], cities: ['new york', 'san francisco', 'los angeles', 'seattle', 'portland', 'chicago', 'austin', 'boston', 'miami'] },
    { code: 'CA', flag: '🇨🇦', name: 'Canada', aliases: ['canada'], cities: ['montreal', 'montréal', 'toronto', 'vancouver', 'ottawa', 'quebec'] },
    { code: 'AU', flag: '🇦🇺', name: 'Australia', aliases: ['australia', 'australie'], cities: ['melbourne', 'sydney', 'brisbane', 'perth'] },
    { code: 'KR', flag: '🇰🇷', name: 'South Korea', aliases: ['south korea', 'korea', 'corée'], cities: ['seoul', 'busan', 'jeju'] },
    { code: 'IE', flag: '🇮🇪', name: 'Ireland', aliases: ['ireland', 'irlande'], cities: ['dublin', 'cork', 'galway'] },
    { code: 'CZ', flag: '🇨🇿', name: 'Czechia', aliases: ['czechia', 'czech republic', 'tchéquie'], cities: ['prague', 'praha', 'brno'] },
    { code: 'PL', flag: '🇵🇱', name: 'Poland', aliases: ['poland', 'polska', 'pologne'], cities: ['warsaw', 'krakow', 'kraków', 'gdansk'] },
    { code: 'GR', flag: '🇬🇷', name: 'Greece', aliases: ['greece', 'grèce', 'grece'], cities: ['athens', 'thessaloniki'] }
  ];

  function resolvePlaceCountry(place) {
    if (!place) return null;
    const rawCountry = (place.country || '').trim().toLowerCase();
    const rawCity = (place.city || '').trim().toLowerCase();
    const rawLoc = (place.location || '').trim().toLowerCase();
    const haystack = `${rawCountry} ${rawCity} ${rawLoc}`;

    for (const c of COUNTRY_CATALOG) {
      if (rawCountry && c.aliases.some(a => rawCountry === a || rawCountry.includes(a))) return c;
    }
    for (const c of COUNTRY_CATALOG) {
      if (c.aliases.some(a => new RegExp(`\\b${a}\\b`, 'i').test(haystack))) return c;
      if (c.cities.some(city => new RegExp(`\\b${city}\\b`, 'i').test(haystack))) return c;
    }

    // Coarse geographic fallback for common European regions if coordinates exist without country string
    const lat = Number(place.lat);
    const lng = Number(place.lng);
    if (!isNaN(lat) && !isNaN(lng)) {
      if (lat >= 45.82 && lat <= 47.81 && lng >= 5.95 && lng <= 10.49) return COUNTRY_CATALOG.find(c => c.code === 'CH');
      if (lat >= 54.5 && lat <= 57.8 && lng >= 8.0 && lng <= 15.2) return COUNTRY_CATALOG.find(c => c.code === 'DK');
      if (lat >= 41.3 && lat <= 51.1 && lng >= -5.2 && lng <= 9.6) return COUNTRY_CATALOG.find(c => c.code === 'FR');
      if (lat >= 36.6 && lat <= 47.1 && lng >= 6.6 && lng <= 18.6) return COUNTRY_CATALOG.find(c => c.code === 'IT');
    }
    return null;
  }

  function getMapCountryCounts(allPlaces) {
    const map = new Map();
    allPlaces.forEach(place => {
      const hasCoords = Boolean(
        (place.lat != null && place.lng != null) ||
        (place.mapsUrl && window.MapsUrlParser && (window.MapsUrlParser.parse(place.mapsUrl) || {}).lat != null)
      );
      if (!hasCoords) return;
      const info = resolvePlaceCountry(place);
      if (!info) return;
      const existing = map.get(info.code);
      if (existing) existing.count += 1;
      else map.set(info.code, { code: info.code, flag: info.flag, name: info.name, count: 1 });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  function renderMapCountryPills() {
    const container = elements.mapCountryPills;
    if (!container) return;

    const allPlaces = logs.filter(l => l.entryType === 'place');
    const countries = getMapCountryCounts(allPlaces);

    // If active country no longer has places, reset cleanly
    if (activeMapCountry && !countries.some(c => c.code === activeMapCountry)) {
      activeMapCountry = null;
    }

    if (countries.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = countries.map(c => `
      <button type="button"
        class="btn-map-pill ${activeMapCountry === c.code ? 'active' : ''}"
        data-country-code="${c.code}"
        title="${escapeHtml(c.name)}"
        aria-label="Filter map by ${escapeHtml(c.name)} (${c.count} ${c.count === 1 ? 'place' : 'places'})"
        aria-pressed="${activeMapCountry === c.code ? 'true' : 'false'}">
        ${c.flag} ${c.count}
      </button>
    `).join('');

    container.querySelectorAll('[data-country-code]').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.countryCode;
        activeMapCountry = activeMapCountry === code ? null : code;
        renderMapCountryPills();
        renderPlacesMapMarkers();
      });
    });
  }

  // ==========================================
  // LEAFLET INTERACTIVE MAP (OpenStreetMap — Free, No API Key!)
  // ==========================================

  function initOrUpdatePlacesMap() {
    renderMapCountryPills();
    if (typeof L === 'undefined') {
      console.warn('Leaflet not loaded yet');
      return;
    }

    if (!placesMap) {
      placesMap = L.map('placesMapLeaflet', {
        zoomControl: false,
        scrollWheelZoom: true,
        tap: true
      }).setView([48.865, 2.345], 13);

      // Position zoom control at bottom-left so floating top country pills stay unobstructed
      L.control.zoom({ position: 'bottomleft' }).addTo(placesMap);

      // Standard OpenStreetMap tiles: 100% free, zero API key required,
      // styled with a warm cream pastel filter in CSS (.leaflet-tile-pane)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19
      }).addTo(placesMap);

      placesMarkerGroup = L.layerGroup().addTo(placesMap);
    }

    renderMapCountryPills();

    setTimeout(() => {
      if (placesMap) {
        placesMap.invalidateSize();
        renderPlacesMapMarkers();
      }
    }, 120);
  }

  function renderPlacesMapMarkers() {
    if (!placesMap || !placesMarkerGroup) return;

    placesMarkerGroup.clearLayers();
    renderMapCountryPills();

    const allPlaces = logs.filter(l => l.entryType === 'place');
    const placesToShow = activeMapCountry
      ? allPlaces.filter(p => {
          const info = resolvePlaceCountry(p);
          return info && info.code === activeMapCountry;
        })
      : allPlaces;
    const validLatLngs = [];

    placesToShow.forEach(place => {
      let lat = place.lat;
      let lng = place.lng;

      if (!lat || !lng) {
        const parsed = extractCoordinatesFromMapsUrl(place.mapsUrl);
        if (parsed) {
          lat = parsed.lat;
          lng = parsed.lng;
          place.lat = lat;
          place.lng = lng;
        }
      }

      if (lat && lng) {
        validLatLngs.push([lat, lng]);

        const precision = place.locationPrecision || 'exact';
        const precisionClass = precision === 'city_center'
          ? 'is-city-center'
          : (precision === 'approx' ? 'is-approx' : '');
        const precisionNote = precision === 'city_center'
          ? ' (City center)'
          : (precision === 'approx' ? ' (Approx)' : '');

        const markerHtml = `
          <div class="kawaii-map-marker" title="${escapeHtml(place.name)}${precisionNote}">
            <div class="kawaii-pin-bubble ${place.favorite ? 'is-fav' : ''} ${precisionClass}">
              <span class="pin-cup-emoji">☕</span>
              ${place.favorite ? '<span class="pin-heart-dot">❤️</span>' : ''}
            </div>
            <div class="pin-pointer"></div>
          </div>
        `;

        const customIcon = L.divIcon({
          className: 'custom-leaflet-div-icon',
          html: markerHtml,
          iconSize: [42, 48],
          iconAnchor: [21, 46],
          popupAnchor: [0, -42]
        });

        const marker = L.marker([lat, lng], { icon: customIcon });

        const coverPhoto = (Array.isArray(place.photos) && place.photos[0]) || place.photo || getDefaultSVG(false);
        const mapsUrl = getPlaceGoogleMapsUrl(place);

        const popupContent = document.createElement('div');
        popupContent.className = 'map-popup-card';
        popupContent.innerHTML = `
          <div class="map-popup-photo-wrap">
            <img src="${coverPhoto}" alt="${escapeHtml(place.name)}">
            ${place.rating != null ? `<div class="map-popup-badge-rating">★ ${place.rating.toFixed(1)}</div>` : ''}
          </div>
          <div class="map-popup-body">
            <h4 class="map-popup-title">${escapeHtml(place.name)}</h4>
            <div class="map-popup-loc">📍 ${escapeHtml(place.location || place.city || 'Specialty Coffee')}${escapeHtml(precisionNote)}</div>
            <div class="map-popup-actions">
              <button class="map-popup-btn btn-view" data-action="view-detail">Details</button>
              <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="map-popup-btn btn-maps">Maps ↗</a>
            </div>
          </div>
        `;

        popupContent.querySelector('[data-action="view-detail"]').addEventListener('click', () => {
          openDetailModal(place);
        });

        marker.bindPopup(popupContent);
        placesMarkerGroup.addLayer(marker);
      }
    });

    if (validLatLngs.length > 0) {
      const bounds = L.latLngBounds(validLatLngs);
      placesMap.fitBounds(bounds, { paddingTopLeft: [36, 68], paddingBottomRight: [36, 36], maxZoom: 15 });
    } else {
      placesMap.setView([48.865, 2.345], 13);
    }
  }

  // ==========================================
  // RENDER CONTROLLERS
  // ==========================================

  function renderAll() {
    renderBadgeCounts();
    renderCurrentView();
  }

  function renderCurrentView() {
    if (currentTab === 'places') {
      renderPlaces();
    } else if (currentTab === 'bags') {
      if (bagsSubMode === 'world') initOrUpdateWorldGlobe();
      else renderBags();
    }
  }

  function renderBadgeCounts() {
    const places = logs.filter(l => l.entryType === 'place');
    const bags = logs.filter(l => l.entryType === 'bag');
    if (elements.totalPlacesBadge) elements.totalPlacesBadge.textContent = places.length;
    if (elements.totalBagsBadge) elements.totalBagsBadge.textContent = bags.length;
  }

  function getFilteredAndSortedLogs() {
    let filtered = [...logs];

    // Filter by active segment (Places | Grains)
    if (currentTab === 'places') {
      filtered = filtered.filter(l => l.entryType === 'place');
    } else if (currentTab === 'bags') {
      filtered = filtered.filter(l => l.entryType === 'bag');
    }

    // Search Query (from top-nav compact search overlay)
    if (searchQuery) {
      filtered = filtered.filter(l => {
        const haystack = [
          l.name, l.cafeName, l.roaster, l.location, l.city, l.country, l.origin, l.notes, ...(l.tags || [])
        ].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(searchQuery);
      });
    }

    // Clean default sort: top rated, then newest
    filtered.sort((a, b) => {
      return (b.rating || 0) - (a.rating || 0) || new Date(b.date) - new Date(a.date);
    });

    return filtered;
  }

  // View 1: Places
  function renderPlaces() {
    const allPlaces = logs.filter(l => l.entryType === 'place');

    if (placesSubMode === 'map') {
      renderPlacesMapMarkers();
      return;
    }

    const items = getFilteredAndSortedLogs().filter(l => l.entryType === 'place');
    elements.placesGrid.innerHTML = '';
    elements.placesGrid.classList.remove('is-single', 'is-odd');

    if (items.length === 0) {
      const hasAnyPlace = allPlaces.length > 0;

      elements.placesGrid.innerHTML = hasAnyPlace ? `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🔍</div>
          <h3 class="empty-title">No matches${searchQuery ? ` for "${escapeHtml(searchQuery)}"` : ''}</h3>
          <p class="empty-desc">You have ${allPlaces.length} place${allPlaces.length > 1 ? 's' : ''} saved — clear your search to see them all.</p>
          <div class="empty-actions">
            <button class="btn btn-secondary btn-pill" id="emptyResetPlaceFiltersBtn">Clear search</button>
          </div>
        </div>
      ` : `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">☕</div>
          <h3 class="empty-title">Welcome to KohiLog!</h3>
          <p class="empty-desc">Start your coffee map by logging your first specialty café, or load sample data to explore.</p>
          <div class="empty-actions">
            <button class="btn btn-primary btn-pill" id="emptyAddPlaceBtn">+ Log Place</button>
            <button class="btn btn-secondary btn-pill" id="emptyLoadSamplesPlaceBtn">✨ Load sample data</button>
          </div>
        </div>
      `;
      const addBtn = document.getElementById('emptyAddPlaceBtn');
      if (addBtn) addBtn.addEventListener('click', () => openCoffeeModal(null, 'place'));
      const loadBtn = document.getElementById('emptyLoadSamplesPlaceBtn');
      if (loadBtn) loadBtn.addEventListener('click', reloadDefaultSamples);
      const resetBtn = document.getElementById('emptyResetPlaceFiltersBtn');
      if (resetBtn) resetBtn.addEventListener('click', resetSearchAndFilters);
      return;
    }

    if (items.length === 1) {
      elements.placesGrid.classList.add('is-single');
    } else if (items.length % 2 === 1) {
      elements.placesGrid.classList.add('is-odd');
    }

    items.forEach((place, idx) => {
      const card = createPlaceCard(place);
      card.style.animationDelay = `${Math.min(idx * 35, 280)}ms`;
      elements.placesGrid.appendChild(card);
    });
  }

  function resetSearchAndFilters() {
    searchQuery = '';
    if (elements.searchInput) elements.searchInput.value = '';
    if (elements.clearSearchBtn) elements.clearSearchBtn.style.display = 'none';
    if (elements.openSearchBtn) elements.openSearchBtn.classList.remove('has-query');
    renderCurrentView();
  }

  // View 2: Grains Dynamic 2-Column Bento Grid
  // 1 item -> full width | Even (2,4,6...) -> 2-col | Odd (3,5,7...) -> 2-col with first item spanning full width
  function renderBags() {
    const allBags = logs.filter(l => l.entryType === 'bag');
    const items = getFilteredAndSortedLogs().filter(l => l.entryType === 'bag');
    elements.bagsGrid.innerHTML = '';
    elements.bagsGrid.classList.remove('is-single', 'is-odd');

    if (items.length === 0) {
      const hasAnyBag = allBags.length > 0;

      elements.bagsGrid.innerHTML = hasAnyBag ? `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🔍</div>
          <h3 class="empty-title">No matches${searchQuery ? ` for "${escapeHtml(searchQuery)}"` : ''}</h3>
          <p class="empty-desc">You have ${allBags.length} grain${allBags.length > 1 ? 's' : ''} saved — clear your search to view them all.</p>
          <div class="empty-actions">
            <button class="btn btn-secondary btn-pill" id="emptyResetBagFiltersBtn">Clear search</button>
          </div>
        </div>
      ` : `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🫘</div>
          <h3 class="empty-title">No coffee grains yet</h3>
          <p class="empty-desc">Snap a coffee bag, track your extraction recipe, or load sample data to explore.</p>
          <div class="empty-actions">
            <button class="btn btn-primary btn-pill" id="emptyAddBagBtn">+ Log Grain</button>
            <button class="btn btn-secondary btn-pill" id="emptyLoadSamplesBagBtn">✨ Load sample data</button>
          </div>
        </div>
      `;
      const addBtn = document.getElementById('emptyAddBagBtn');
      if (addBtn) addBtn.addEventListener('click', () => openCoffeeModal(null, 'bag'));
      const loadBtn = document.getElementById('emptyLoadSamplesBagBtn');
      if (loadBtn) loadBtn.addEventListener('click', reloadDefaultSamples);
      const resetBtn = document.getElementById('emptyResetBagFiltersBtn');
      if (resetBtn) resetBtn.addEventListener('click', resetSearchAndFilters);
      return;
    }

    if (items.length === 1) {
      elements.bagsGrid.classList.add('is-single');
    } else if (items.length % 2 === 1) {
      elements.bagsGrid.classList.add('is-odd');
    }

    items.forEach((bag, idx) => {
      const card = createBagStickerCard(bag);
      card.style.animationDelay = `${Math.min(idx * 35, 280)}ms`;
      elements.bagsGrid.appendChild(card);
    });
  }

  // View 2B: Grains Top Ranking
  function renderBagsRanking() {
    const items = [...logs.filter(l => l.entryType === 'bag')];
    items.sort((a, b) => {
      const hasA = a.rating != null || a.tasteRating != null || a.aromaRating != null;
      const hasB = b.rating != null || b.tasteRating != null || b.aromaRating != null;
      if (hasA !== hasB) return hasB ? 1 : -1;
      const scoreA = (a.rating || 0) * 2 + (a.tasteRating || a.rating || 0) + (a.aromaRating || a.rating || 0);
      const scoreB = (b.rating || 0) * 2 + (b.tasteRating || b.rating || 0) + (b.aromaRating || b.rating || 0);
      return scoreB - scoreA;
    });

    elements.bagsRankingLeaderboard.innerHTML = '';

    if (items.length === 0) {
      elements.bagsRankingLeaderboard.innerHTML = `
        <div class="empty-state">
          <div class="empty-mascot">🏆</div>
          <h3 class="empty-title">Nothing ranked yet</h3>
          <p class="empty-desc">Log a few grains with ratings to build your leaderboard.</p>
          <div class="empty-actions">
            <button class="btn btn-primary btn-pill" id="emptyAddBagRankBtn">+ Log my first grain</button>
            <button class="btn btn-secondary btn-pill" id="emptyLoadSamplesRankBtn">✨ Load sample cafés</button>
          </div>
        </div>
      `;
      const btn = document.getElementById('emptyAddBagRankBtn');
      if (btn) btn.addEventListener('click', () => openCoffeeModal(null, 'bag'));
      const loadBtn = document.getElementById('emptyLoadSamplesRankBtn');
      if (loadBtn) loadBtn.addEventListener('click', reloadDefaultSamples);
      return;
    }

    items.forEach((bag, idx) => {
      const rank = idx + 1;
      let medalClass = 'rank-standard';
      let medalIcon = `#${rank}`;
      if (rank === 1) { medalClass = 'rank-gold'; medalIcon = '🥇'; }
      else if (rank === 2) { medalClass = 'rank-silver'; medalIcon = '🥈'; }
      else if (rank === 3) { medalClass = 'rank-bronze'; medalIcon = '🥉'; }

      const photoSrc = bag.cutoutPhoto || bag.photo || getDefaultSVG(true);
      const ext = bag.extraction || {};
      const ratio = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : '');
      const subScores = [];
      if (bag.tasteRating != null) subScores.push(`<span>👅 ${bag.tasteRating.toFixed(1)}</span>`);
      if (bag.aromaRating != null) subScores.push(`<span>👃 ${bag.aromaRating.toFixed(1)}</span>`);

      const card = document.createElement('div');
      card.className = 'rank-item-card';
      card.style.animationDelay = `${Math.min(idx * 35, 280)}ms`;
      card.innerHTML = `
        <div class="rank-medal-badge ${medalClass}">${medalIcon}</div>
        <div class="rank-thumb-wrapper">
          <img src="${photoSrc}" class="rank-thumb-img" alt="${escapeHtml(bag.name)}">
        </div>
        <div class="rank-info-col">
          <h3 class="rank-coffee-title text-truncate">${escapeHtml(bag.name)}</h3>
          <p class="rank-roaster-sub text-truncate">${escapeHtml(bag.roaster || 'Roaster')}${ratio ? ` · ${escapeHtml(ratio)}` : ''}</p>
        </div>
        <div class="rank-scores-col">
          <div class="rank-main-score">${bag.rating != null ? `★ ${bag.rating.toFixed(1)}` : 'Unrated'}</div>
          ${subScores.length > 0 ? `<div class="rank-sub-scores">${subScores.join('')}</div>` : ''}
        </div>
      `;

      card.addEventListener('click', () => openDetailModal(bag));
      elements.bagsRankingLeaderboard.appendChild(card);
    });
  }

  // Stats Drawer (unbiased: only rated entries count toward Avg Rating & distribution)
  function renderStats() {
    const total = logs.length;
    const places = logs.filter(l => l.entryType === 'place');
    const bags = logs.filter(l => l.entryType === 'bag');
    const favs = logs.filter(l => l.favorite);
    const rated = logs.filter(l => typeof l.rating === 'number' && !isNaN(l.rating));

    if (elements.statsTotalPlaces) elements.statsTotalPlaces.textContent = places.length;
    if (elements.statsTotalBags) elements.statsTotalBags.textContent = bags.length;
    if (elements.statsTotalFavs) elements.statsTotalFavs.textContent = favs.length;

    const avg = rated.length > 0
      ? (rated.reduce((s, l) => s + l.rating, 0) / rated.length).toFixed(1)
      : '—';
    if (elements.statsScoreAverage) elements.statsScoreAverage.textContent = avg;

    const ratingBuckets = {
      '5.0 ★': 0,
      '4.5–4.9 ★': 0,
      '4.0–4.4 ★': 0,
      '3.0–3.9 ★': 0,
      '< 3.0 ★': 0
    };
    rated.forEach(l => {
      const r = l.rating;
      if (r >= 4.95) ratingBuckets['5.0 ★']++;
      else if (r >= 4.5) ratingBuckets['4.5–4.9 ★']++;
      else if (r >= 4.0) ratingBuckets['4.0–4.4 ★']++;
      else if (r >= 3.0) ratingBuckets['3.0–3.9 ★']++;
      else ratingBuckets['< 3.0 ★']++;
    });

    if (rated.length === 0) {
      elements.ratingDistribution.innerHTML = '<p class="text-muted">No rated entries yet.</p>';
    } else {
      elements.ratingDistribution.innerHTML = Object.entries(ratingBuckets).map(([label, count]) => {
        const pct = Math.round((count / rated.length) * 100);
        return `
          <div class="dist-bar-row">
            <span class="dist-bar-label">${label}</span>
            <div class="dist-bar-track">
              <div class="dist-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <span class="dist-bar-count">${count}</span>
          </div>
        `;
      }).join('');
    }

    const creators = {};
    logs.forEach(l => {
      const key = l.entryType === 'bag' ? (l.roaster || 'Roaster') : (l.cafeName || l.name);
      creators[key] = (creators[key] || 0) + 1;
    });

    const topCreators = Object.entries(creators).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (topCreators.length === 0) {
      elements.roastersDistribution.innerHTML = '<p class="text-muted">No entries yet.</p>';
    } else {
      elements.roastersDistribution.innerHTML = topCreators.map(([creator, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return `
          <div class="dist-bar-row">
            <span class="dist-bar-label text-truncate">${escapeHtml(creator)}</span>
            <div class="dist-bar-track">
              <div class="dist-bar-fill" style="width: ${pct}%; background-color: var(--accent-honey);"></div>
            </div>
            <span class="dist-bar-count">${count}</span>
          </div>
        `;
      }).join('');
    }

    const tagCounts = {};
    logs.forEach(l => {
      (l.tags || []).forEach(t => {
        const clean = t.trim();
        tagCounts[clean] = (tagCounts[clean] || 0) + 1;
      });
    });

    const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);
    if (sortedTags.length === 0) {
      elements.flavorCloud.innerHTML = '<p class="text-muted">No tags yet.</p>';
    } else {
      elements.flavorCloud.innerHTML = sortedTags.map(([tag, count]) => `
        <span class="flavor-bubble">
          <span>#${escapeHtml(tag)}</span>
          <span class="count">${count}</span>
        </span>
      `).join('');
    }
  }

  // ==========================================
  // CLEAN MINIMAL CARD BUILDERS
  // ==========================================

  function getPlaceAggregatedPhotos(log) {
    const out = [];
    const seen = new Set();
    const push = (src) => {
      if (typeof src === 'string' && src.trim() && !seen.has(src)) {
        seen.add(src);
        out.push(src);
      }
    };

    // 1. Primary entry's own photos first (photos[0] stays the cover!)
    if (log.isCutout && log.cutoutPhoto) push(log.cutoutPhoto);
    if (Array.isArray(log.photos)) log.photos.forEach(push);
    if (log.photo) push(log.photo);

    // 2. For Places, also aggregate photos from any other visits to the same café (deduplicated)
    if (log.entryType === 'place') {
      const normName = (log.name || '').trim().toLowerCase();
      logs.forEach(other => {
        if (!other || other.id === log.id || other.entryType !== 'place') return;
        const sameExternal = log.externalId && other.externalId && log.externalId === other.externalId;
        const sameName = normName && (other.name || '').trim().toLowerCase() === normName;
        if (sameExternal || sameName) {
          if (Array.isArray(other.photos)) other.photos.forEach(push);
          if (other.photo) push(other.photo);
        }
      });
    }

    return out;
  }

  function createPlaceCard(place) {
    const card = document.createElement('article');
    card.className = 'place-card';
    card.dataset.id = place.id;

    const aggregatedPhotos = getPlaceAggregatedPhotos(place);
    const coverSrc = aggregatedPhotos[0] || getDefaultSVG(false);
    const photoCountHtml = aggregatedPhotos.length > 1
      ? `<div class="card-photo-count-badge">📷 ${aggregatedPhotos.length}</div>`
      : '';

    const mapsLink = getPlaceGoogleMapsUrl(place);
    const tagsHtml = (place.tags || []).slice(0, 2).map(t => `<span class="tag-pill tag-flavor">${escapeHtml(t)}</span>`).join('');
    const ratingHtml = place.rating != null
      ? `<div class="card-rating-badge">★ ${place.rating.toFixed(1)}</div>`
      : '';

    card.innerHTML = `
      <div class="card-photo-box">
        <img src="${coverSrc}" alt="${escapeHtml(place.name)}" loading="lazy">
        <button class="card-fav-btn" data-action="toggle-fav" aria-label="${place.favorite ? 'Remove from favorites' : 'Add to favorites'}">
          ${place.favorite ? '❤️' : '🤍'}
        </button>
        ${ratingHtml}
        ${photoCountHtml}
      </div>

      <div class="place-card-body">
        <h3 class="place-card-title text-truncate">${escapeHtml(place.name)}</h3>
        <div class="place-card-loc text-truncate">
          <span>📍</span>
          <span class="text-truncate">${escapeHtml(place.location || place.city || 'Specialty Coffee')}</span>
        </div>

        <div class="place-card-footer">
          <div class="place-card-tags">${tagsHtml}</div>
          <a href="${mapsLink}" target="_blank" rel="noopener noreferrer" class="card-maps-shortcut" style="margin-top:0;" onclick="event.stopPropagation()">
            Maps ↗
          </a>
        </div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-action="toggle-fav"]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(place.id, favBtn);
        return;
      }
      openDetailModal(place);
    });

    return card;
  }

  function createBagStickerCard(bag) {
    const card = document.createElement('article');
    card.className = 'bag-card';
    card.dataset.id = bag.id;

    const photoSrc = bag.cutoutPhoto || bag.photo || getDefaultSVG(true);
    const ext = bag.extraction || {};
    const ratioText = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : '');
    const metaParts = [bag.origin, bag.process, ratioText].filter(Boolean);
    const ratingHtml = bag.rating != null
      ? `<div class="card-rating-badge">★ ${bag.rating.toFixed(1)}</div>`
      : '';

    card.innerHTML = `
      <div class="bag-sticker-stage">
        <img src="${photoSrc}" class="bag-sticker-img" alt="${escapeHtml(bag.name)}" loading="lazy">
        <button class="card-fav-btn" data-action="toggle-fav" aria-label="${bag.favorite ? 'Remove from favorites' : 'Add to favorites'}">
          ${bag.favorite ? '❤️' : '🤍'}
        </button>
        ${ratingHtml}
      </div>

      <div class="bag-card-content">
        <span class="bag-roaster-name text-truncate">${escapeHtml(bag.roaster || 'Roaster')}</span>
        <h3 class="bag-coffee-title text-truncate">${escapeHtml(bag.name)}</h3>
        ${metaParts.length > 0 ? `<div class="bag-meta-line">${escapeHtml(metaParts.join(' · '))}</div>` : ''}
      </div>
    `;

    card.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-action="toggle-fav"]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(bag.id, favBtn);
        return;
      }
      openDetailModal(bag);
    });

    return card;
  }

  // ==========================================
  // CAROUSEL, LIGHTBOX & SHARE PNG CARD
  // ==========================================

  function renderDetailCarousel(photos, title, isBag, isCutout) {
    activeDetailPhotos = photos || [];
    activeCarouselIndex = 0;

    const track = elements.detailCarouselTrack;
    if (!track) return;

    elements.detailPhotoWrapper.classList.toggle('is-cutout', !!isCutout);
    track.scrollLeft = 0;

    if (activeDetailPhotos.length === 0) {
      track.innerHTML = `
        <div class="detail-carousel-empty">
          <span style="font-size:2.4rem;" aria-hidden="true">${isBag ? '🫘' : '☕'}</span>
          <span>No photo yet</span>
        </div>
      `;
    } else {
      track.innerHTML = activeDetailPhotos.map((src, idx) => `
        <div class="detail-carousel-slide" data-slide-idx="${idx}">
          <img src="${src}" alt="${escapeHtml(title)} — photo ${idx + 1}" ${idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
        </div>
      `).join('');

      track.querySelectorAll('.detail-carousel-slide').forEach(slide => {
        slide.addEventListener('click', () => {
          openLightbox(parseInt(slide.dataset.slideIdx, 10) || 0);
        });
      });
    }

    const multi = activeDetailPhotos.length > 1;
    if (elements.carouselPrevBtn) elements.carouselPrevBtn.style.display = multi ? 'flex' : 'none';
    if (elements.carouselNextBtn) elements.carouselNextBtn.style.display = multi ? 'flex' : 'none';
    if (elements.carouselCounterBadge) {
      elements.carouselCounterBadge.style.display = multi ? 'block' : 'none';
      elements.carouselCounterBadge.textContent = `1 / ${activeDetailPhotos.length}`;
    }
    if (elements.carouselDots) {
      elements.carouselDots.style.display = multi ? 'flex' : 'none';
      elements.carouselDots.innerHTML = multi
        ? activeDetailPhotos.map((_, idx) => `<span class="carousel-dot ${idx === 0 ? 'active' : ''}"></span>`).join('')
        : '';
    }
  }

  function updateCarouselIndicators(index) {
    const count = activeDetailPhotos.length;
    if (count <= 1) return;
    activeCarouselIndex = Math.max(0, Math.min(count - 1, index));
    if (elements.carouselCounterBadge) {
      elements.carouselCounterBadge.textContent = `${activeCarouselIndex + 1} / ${count}`;
    }
    if (elements.carouselDots) {
      elements.carouselDots.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === activeCarouselIndex);
      });
    }
  }

  function syncCarouselIndicatorsFromScroll() {
    const track = elements.detailCarouselTrack;
    if (!track || activeDetailPhotos.length <= 1 || track.clientWidth === 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    if (idx !== activeCarouselIndex) updateCarouselIndicators(idx);
  }

  function scrollDetailCarouselBy(delta) {
    const track = elements.detailCarouselTrack;
    const count = activeDetailPhotos.length;
    if (!track || count <= 1) return;
    const nextIdx = (activeCarouselIndex + delta + count) % count;
    track.scrollTo({ left: nextIdx * track.clientWidth, behavior: 'smooth' });
    updateCarouselIndicators(nextIdx);
  }

  function openLightbox(index = 0) {
    if (!elements.photoLightboxModal || activeDetailPhotos.length === 0) return;
    activeCarouselIndex = Math.max(0, Math.min(activeDetailPhotos.length - 1, index));
    renderLightboxSlide();
    openModal(elements.photoLightboxModal);
  }

  function renderLightboxSlide() {
    const count = activeDetailPhotos.length;
    if (count === 0) return;
    elements.lightboxImg.src = activeDetailPhotos[activeCarouselIndex];
    const multi = count > 1;
    if (elements.lightboxPrevBtn) elements.lightboxPrevBtn.style.display = multi ? 'flex' : 'none';
    if (elements.lightboxNextBtn) elements.lightboxNextBtn.style.display = multi ? 'flex' : 'none';
    if (elements.lightboxCounter) {
      elements.lightboxCounter.style.display = multi ? 'block' : 'none';
      elements.lightboxCounter.textContent = `${activeCarouselIndex + 1} / ${count}`;
    }
  }

  function stepLightbox(delta) {
    const count = activeDetailPhotos.length;
    if (count <= 1) return;
    activeCarouselIndex = (activeCarouselIndex + delta + count) % count;
    renderLightboxSlide();
  }

  async function openShareCardModal() {
    if (!activeDetailLog || !window.ShareCardGenerator || !elements.shareCardModal) return;

    // Clean up any previous generated Object URL
    if (activeShareResult && activeShareResult.objectUrl && activeShareResult.objectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(activeShareResult.objectUrl);
    }
    activeShareResult = null;

    if (elements.shareCardLoading) elements.shareCardLoading.style.display = 'block';
    if (elements.shareCardPreviewImg) elements.shareCardPreviewImg.style.display = 'none';
    if (elements.shareNativeBtn) elements.shareNativeBtn.style.display = 'none';
    if (elements.copySharePngBtn) elements.copySharePngBtn.style.display = 'none';

    openModal(elements.shareCardModal);

    try {
      const place = activeDetailLog;
      const coverPhoto = activeDetailPhotos.length > 0 ? activeDetailPhotos[0] : null;
      const res = await window.ShareCardGenerator.generatePng(place, { coverPhoto });
      activeShareResult = res;

      if (elements.shareCardPreviewImg) {
        elements.shareCardPreviewImg.src = res.objectUrl;
        elements.shareCardPreviewImg.style.display = 'block';
      }
      if (elements.shareCardLoading) elements.shareCardLoading.style.display = 'none';

      if (elements.downloadSharePngBtn) {
        elements.downloadSharePngBtn.href = res.objectUrl;
        elements.downloadSharePngBtn.download = res.filename;
      }

      // Show Web Share API button if browser supports sharing files (Mobile WhatsApp/Messages!)
      let canShareFile = false;
      if (res.blob && typeof File === 'function' && navigator.canShare) {
        try {
          const testFile = new File([res.blob], res.filename, { type: 'image/png' });
          canShareFile = Boolean(navigator.canShare({ files: [testFile] }));
        } catch (e) { canShareFile = false; }
      }
      if (elements.shareNativeBtn) {
        elements.shareNativeBtn.style.display = canShareFile ? 'inline-flex' : 'none';
      }

      // Show Copy Image fallback if ClipboardItem is supported
      const canCopyImg = Boolean(res.blob && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem === 'function');
      if (elements.copySharePngBtn) {
        elements.copySharePngBtn.style.display = canCopyImg ? 'inline-flex' : 'none';
        elements.copySharePngBtn.textContent = '📋 Copy image';
      }
    } catch (err) {
      console.warn('Share card generation failed:', err);
      if (elements.shareCardLoading) elements.shareCardLoading.textContent = 'Could not generate card.';
    }
  }

  function closeShareCardModal() {
    closeModal(elements.shareCardModal);
    if (activeShareResult && activeShareResult.objectUrl && activeShareResult.objectUrl.startsWith('blob:')) {
      const toRevoke = activeShareResult.objectUrl;
      setTimeout(() => URL.revokeObjectURL(toRevoke), 250);
    }
    activeShareResult = null;
  }

  async function executeNativeSharePng() {
    if (!activeShareResult || !activeShareResult.blob || !activeDetailLog) return;
    try {
      const file = new File([activeShareResult.blob], activeShareResult.filename, { type: 'image/png' });
      await navigator.share({
        files: [file],
        title: `${activeDetailLog.name} — KohiLog`,
        text: `☕ ${activeDetailLog.name}${activeDetailLog.city ? ` (${activeDetailLog.city})` : ''} — logged on KohiLog`
      });
      showToast('Shared! ✨');
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        showToast('Share unavailable — use Download PNG ⬇️');
      }
    }
  }

  async function executeCopySharePng() {
    if (!activeShareResult || !activeShareResult.blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': activeShareResult.blob })]);
      if (elements.copySharePngBtn) {
        elements.copySharePngBtn.textContent = '✓ Copied';
        setTimeout(() => {
          if (elements.copySharePngBtn) elements.copySharePngBtn.textContent = '📋 Copy image';
        }, 2000);
      }
      showToast('Image copied to clipboard! 📋');
    } catch (err) {
      showToast('Copy not supported — use Download PNG ⬇️');
    }
  }

  // ==========================================
  // DETAIL MODAL LOGIC (Strict Place vs Grain Separation)
  // ==========================================

  function openDetailModal(log) {
    activeDetailLog = log;
    resetSingleTwoStepBtn(elements.deleteEntryBtn);
    const isBag = log.entryType === 'bag';
    const isCutout = log.isCutout;

    elements.detailTypeBadge.textContent = isBag ? '🫘 Grain' : '☕ Place';
    elements.detailSubBadge.textContent = isBag ? (log.process || 'Beans') : 'Specialty Coffee';
    elements.detailRating.textContent = log.rating != null ? `${log.rating.toFixed(1)} ★` : 'Unrated';

    if (elements.sharePlaceBtn) {
      elements.sharePlaceBtn.style.display = isBag ? 'none' : 'inline-flex';
    }
    if (elements.detailLogShotBtn) {
      elements.detailLogShotBtn.style.display = isBag ? 'inline-flex' : 'none';
    }

    const photos = getPlaceAggregatedPhotos(log);
    renderDetailCarousel(photos, log.name, isBag, isCutout);

    elements.detailFavToggleBtn.textContent = log.favorite ? '❤️' : '🤍';
    elements.detailFavToggleBtn.setAttribute('aria-label', log.favorite ? 'Remove from favorites' : 'Add to favorites');

    elements.detailName.textContent = log.name;
    elements.detailCafe.textContent = isBag ? (log.roaster || 'Roaster') : (log.cafeName || log.name);

    // Strictly hide address & Google Maps button on Grain details!
    if (isBag) {
      if (elements.detailLocation) elements.detailLocation.style.display = 'none';
      if (elements.detailLocBullet) elements.detailLocBullet.style.display = 'none';
      elements.detailMapsLink.style.display = 'none';
    } else {
      const displayLoc = log.location || [log.city, log.country].filter(Boolean).join(', ');
      const hasLoc = Boolean(displayLoc && displayLoc.trim());
      if (elements.detailLocation) {
        elements.detailLocation.textContent = displayLoc || '';
        elements.detailLocation.style.display = hasLoc ? 'inline' : 'none';
      }
      if (elements.detailLocBullet) {
        elements.detailLocBullet.style.display = hasLoc ? 'inline' : 'none';
      }
      elements.detailMapsLink.href = getPlaceGoogleMapsUrl(log);
      elements.detailMapsLink.style.display = 'inline-flex';
    }

    if (!isBag && log.drinksTasted) {
      elements.detailDrinksBox.style.display = 'block';
      elements.detailDrinksText.textContent = log.drinksTasted;
    } else {
      elements.detailDrinksBox.style.display = 'none';
    }

    // Taste & Aroma pills: show ONLY when actually scored
    if (log.tasteRating != null || log.aromaRating != null) {
      elements.detailSensoryPillsRow.style.display = 'flex';
      if (elements.detailTastePill) {
        elements.detailTastePill.style.display = log.tasteRating != null ? 'flex' : 'none';
      }
      if (log.tasteRating != null) {
        elements.detailTasteScore.textContent = `${log.tasteRating.toFixed(1)} ★`;
      }
      if (elements.detailAromaPill) {
        elements.detailAromaPill.style.display = log.aromaRating != null ? 'flex' : 'none';
      }
      if (log.aromaRating != null) {
        elements.detailAromaScore.textContent = `${log.aromaRating.toFixed(1)} ★`;
      }
    } else {
      elements.detailSensoryPillsRow.style.display = 'none';
    }

    // Extraction Recipe: Grain only, and only if at least one spec exists
    const ext = log.extraction;
    if (isBag && ext && (ext.dose || ext.water || ext.grind || ext.time || ext.temp)) {
      elements.detailExtractionBox.style.display = 'flex';
      elements.detailRatioPill.textContent = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : 'Recipe');
      elements.detailRecipeGrid.innerHTML = `
        <div class="recipe-spec-pill"><span class="spec-lbl">Method</span><span class="spec-val">${escapeHtml(ext.method || log.brewMethod || 'V60')}</span></div>
        ${ext.dose ? `<div class="recipe-spec-pill"><span class="spec-lbl">Dose</span><span class="spec-val">${escapeHtml(ext.dose)}g</span></div>` : ''}
        ${ext.water ? `<div class="recipe-spec-pill"><span class="spec-lbl">Water</span><span class="spec-val">${escapeHtml(ext.water)}g</span></div>` : ''}
        ${ext.grind ? `<div class="recipe-spec-pill"><span class="spec-lbl">Grind</span><span class="spec-val">${escapeHtml(ext.grind)}</span></div>` : ''}
        ${ext.temp ? `<div class="recipe-spec-pill"><span class="spec-lbl">Temp</span><span class="spec-val">${escapeHtml(ext.temp)}°C</span></div>` : ''}
        ${ext.time ? `<div class="recipe-spec-pill"><span class="spec-lbl">Time</span><span class="spec-val">${escapeHtml(ext.time)}</span></div>` : ''}
      `;
    } else {
      elements.detailExtractionBox.style.display = 'none';
    }

    // Grains Espresso Dial-In Logger & Calibration Graph
    if (isBag) {
      renderDetailDialIn(log);
    } else if (elements.detailDialInSection) {
      elements.detailDialInSection.style.display = 'none';
    }

    elements.detailMetaPills.innerHTML = '';
    const addPill = (label, val) => {
      if (!val) return;
      const pill = document.createElement('div');
      pill.className = 'meta-pill';
      pill.innerHTML = `<span class="meta-label">${label}</span><span class="meta-val">${escapeHtml(val)}</span>`;
      elements.detailMetaPills.appendChild(pill);
    };

    addPill('Date', formatDate(log.date));
    if (isBag) {
      addPill('Origin', log.origin);
      addPill('Bought at', log.boughtAt);
      addPill('Process', log.process);
      addPill('Variety', log.variety);
      addPill('Roast Date', formatDate(log.roastDate));
    } else if (log.vibeRating != null) {
      addPill('Vibe', `${log.vibeRating}/5`);
    }
    if (log.price) {
      addPill('Price', `${parseFloat(log.price).toFixed(2)} ${log.currency || '€'}`);
    }

    // Sensory Bars: show ONLY traits that were explicitly set (for Grain, or Place if user scored them)
    if (elements.detailFlavorBars) {
      const profile = log.flavorProfile;
      const traits = ['Acidity', 'Sweetness', 'Body', 'Vibe'];
      let anyTraitShown = false;

      if (profile) {
        traits.forEach(trait => {
          const val = profile[trait.toLowerCase()];
          // For Places, vibe is already shown cleanly in meta pills, so only render flavor bars if sensory traits exist
          if (!isBag && trait === 'Vibe') {
            if (elements.detailRowVibe) elements.detailRowVibe.style.display = 'none';
            return;
          }
          const row = elements[`detailRow${trait}`];
          if (val != null) {
            anyTraitShown = true;
            if (row) row.style.display = 'flex';
            if (elements[`detailBar${trait}`]) elements[`detailBar${trait}`].style.width = `${(val / 5) * 100}%`;
            if (elements[`detailVal${trait}`]) elements[`detailVal${trait}`].textContent = `${val}/5`;
          } else if (row) {
            row.style.display = 'none';
          }
        });
      }
      elements.detailFlavorBars.style.display = anyTraitShown ? 'block' : 'none';
      if (elements.detailLabelVibe) elements.detailLabelVibe.textContent = '✨ Finish';
    }

    const hasTags = Array.isArray(log.tags) && log.tags.length > 0;
    if (elements.detailTagsSection) elements.detailTagsSection.style.display = hasTags ? 'flex' : 'none';
    elements.detailTagsList.innerHTML = hasTags
      ? log.tags.map(t => `<span class="tag-pill tag-flavor">#${escapeHtml(t)}</span>`).join('')
      : '';

    const hasNotes = Boolean(log.notes && log.notes.trim());
    if (elements.detailNotesBox) elements.detailNotesBox.style.display = hasNotes ? 'block' : 'none';
    elements.detailNotes.textContent = hasNotes ? log.notes : '';

    openModal(elements.detailModal);
  }

  // ==========================================
  // GRAINS ESPRESSO DIAL-IN LOGGER & CALIBRATION GRAPH
  // ==========================================

  function daysBetweenDates(startStr, endStr) {
    if (!startStr || !endStr) return null;
    const a = new Date(`${startStr}T12:00:00`);
    const b = new Date(`${endStr}T12:00:00`);
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
    const diff = Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 ? diff : null;
  }

  function classifyShotBalance(val) {
    const n = Number(val);
    if (n <= 3) return { cls: 'is-sour', emoji: '🍋', label: 'Too Sour', short: 'Sour' };
    if (n >= 7) return { cls: 'is-bitter', emoji: '🍫', label: 'Too Bitter', short: 'Bitter' };
    return { cls: 'is-top', emoji: '✨', label: 'Top', short: 'Top' };
  }

  function setShotBalanceUI(val) {
    const n = Math.max(1, Math.min(10, parseInt(val, 10) || 5));
    if (elements.shotBalanceInput) elements.shotBalanceInput.value = n;
    const info = classifyShotBalance(n);
    if (elements.shotBalanceBadge) {
      elements.shotBalanceBadge.textContent = `${info.emoji} ${info.label} · ${n}/10`;
      elements.shotBalanceBadge.className = `shot-balance-badge ${info.cls}`;
    }
    document.querySelectorAll('.shot-preset-btn').forEach(btn => {
      const bVal = parseInt(btn.dataset.balance, 10);
      const active = (bVal === 2 && n <= 3) || (bVal === 5 && n >= 4 && n <= 6) || (bVal === 8 && n >= 7);
      btn.classList.toggle('active', active);
    });
  }

  function updateShotLiveRatio() {
    if (!elements.shotLiveRatioBadge) return;
    const dose = parseFloat(elements.shotDoseInput ? elements.shotDoseInput.value : '');
    const yieldG = parseFloat(elements.shotYieldInput ? elements.shotYieldInput.value : '');
    if (dose > 0 && yieldG > 0) {
      elements.shotLiveRatioBadge.textContent = `1:${(yieldG / dose).toFixed(1)}`;
    } else {
      elements.shotLiveRatioBadge.textContent = '1:2.0';
    }
  }

  function toggleQuickShotForm() {
    if (!elements.quickShotForm || !activeDetailLog) return;
    const opening = elements.quickShotForm.style.display === 'none';
    if (!opening) {
      elements.quickShotForm.style.display = 'none';
      return;
    }

    // Pre-fill from last logged shot (or crisp Double Espresso defaults: 18g -> 36g in 28s)
    const shots = Array.isArray(activeDetailLog.shots) ? activeDetailLog.shots : [];
    const last = shots.length > 0 ? shots[shots.length - 1] : null;
    if (elements.shotMethodInput) elements.shotMethodInput.value = (last && last.method) || 'Double Espresso';
    if (elements.shotGrindInput) elements.shotGrindInput.value = (last && last.grind) || '';
    if (elements.shotDoseInput) elements.shotDoseInput.value = (last && last.dose) || 18;
    if (elements.shotYieldInput) elements.shotYieldInput.value = (last && last.yieldG) || 36;
    if (elements.shotTimeInput) elements.shotTimeInput.value = (last && last.timeSec) || 28;
    setShotBalanceUI(5);
    updateShotLiveRatio();
    elements.quickShotForm.style.display = 'flex';
  }

  async function saveQuickShot() {
    if (!activeDetailLog || activeDetailLog.entryType !== 'bag') return;

    const shot = {
      id: `shot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: getTodayDateString(),
      method: elements.shotMethodInput ? elements.shotMethodInput.value : 'Double Espresso',
      grind: elements.shotGrindInput ? elements.shotGrindInput.value.trim() : '',
      dose: parseFloat(elements.shotDoseInput ? elements.shotDoseInput.value : '') || 18,
      yieldG: parseFloat(elements.shotYieldInput ? elements.shotYieldInput.value : '') || 36,
      timeSec: parseInt(elements.shotTimeInput ? elements.shotTimeInput.value : '', 10) || 28,
      balance: parseInt(elements.shotBalanceInput ? elements.shotBalanceInput.value : '5', 10) || 5
    };

    if (!Array.isArray(activeDetailLog.shots)) activeDetailLog.shots = [];
    activeDetailLog.shots.push(shot);

    await window.coffeeDB.save(activeDetailLog);
    const idx = logs.findIndex(l => l.id === activeDetailLog.id);
    if (idx >= 0) logs[idx] = activeDetailLog;

    if (elements.quickShotForm) elements.quickShotForm.style.display = 'none';
    renderDetailDialIn(activeDetailLog);
    showToast('Shot logged! ☕📊');
  }

  async function deleteShot(shotId) {
    if (!activeDetailLog || !Array.isArray(activeDetailLog.shots)) return;
    activeDetailLog.shots = activeDetailLog.shots.filter(s => s.id !== shotId);
    await window.coffeeDB.save(activeDetailLog);
    const idx = logs.findIndex(l => l.id === activeDetailLog.id);
    if (idx >= 0) logs[idx] = activeDetailLog;
    renderDetailDialIn(activeDetailLog);
    showToast('Shot removed');
  }

  function renderDialInChartSvg(shots, roastDate) {
    const W = 340;
    const H = 168;
    const padL = 34;
    const padR = 18;
    const padT = 22;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    // Y maps balance 1 (bottom = Too Sour) -> 10 (top = Too Bitter), 4..6 = Green Sweet Spot Band!
    const yFor = (bal) => padT + plotH - ((Math.max(1, Math.min(10, bal)) - 1) / 9) * plotH;
    const xFor = (idx, total) => total === 1 ? padL + plotW / 2 : padL + (idx / (total - 1)) * plotW;

    const bandTop = yFor(6.4);
    const bandBottom = yFor(3.6);

    const points = shots.map((s, idx) => ({
      x: xFor(idx, shots.length),
      y: yFor(s.balance),
      shot: s,
      info: classifyShotBalance(s.balance),
      dayPost: daysBetweenDates(roastDate, s.date)
    }));

    const polyStr = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    const dotsSvg = points.map((p, idx) => {
      const fill = p.info.cls === 'is-top' ? '#81B29A' : (p.info.cls === 'is-sour' ? '#F2CC8F' : '#E07A5F');
      const grindLabel = p.shot.grind ? `G:${p.shot.grind}` : `#${idx + 1}`;
      const xLabel = p.dayPost != null ? `D+${p.dayPost}` : (p.shot.date ? p.shot.date.slice(5) : `#${idx + 1}`);
      const labelY = p.y < padT + 20 ? p.y + 16 : p.y - 11;
      return `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6" fill="${fill}" stroke="#2D231E" stroke-width="2"/>
        <text x="${p.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-size="9" font-weight="800" fill="#251D18">${escapeHtml(grindLabel)}</text>
        <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-family="'Plus Jakarta Sans', sans-serif" font-size="9" font-weight="700" fill="#7E7068">${escapeHtml(xLabel)}</text>
      `;
    }).join('');

    return `
      <svg class="dial-in-chart-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dial-in taste balance chart">
        <!-- Green Sweet-Spot Band (4..6 = Top) -->
        <rect x="${padL}" y="${bandTop.toFixed(1)}" width="${plotW}" height="${(bandBottom - bandTop).toFixed(1)}" rx="6" fill="#EDF5F1"/>
        <line x1="${padL}" y1="${yFor(5).toFixed(1)}" x2="${W - padR}" y2="${yFor(5).toFixed(1)}" stroke="#81B29A" stroke-width="1.4" stroke-dasharray="4,3"/>

        <!-- Horizontal Guides -->
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#EFE7DF" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#2D231E" stroke-width="1.4"/>

        <!-- Y-Axis Labels -->
        <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" font-family="'Plus Jakarta Sans', sans-serif" font-size="8.5" font-weight="800" fill="#A44A33">Bitter</text>
        <text x="${padL - 5}" y="${(yFor(5) + 3).toFixed(1)}" text-anchor="end" font-family="'Plus Jakarta Sans', sans-serif" font-size="9" font-weight="800" fill="#2E604A">Top</text>
        <text x="${padL - 5}" y="${padT + plotH}" text-anchor="end" font-family="'Plus Jakarta Sans', sans-serif" font-size="8.5" font-weight="800" fill="#9A7209">Sour</text>

        ${points.length > 1 ? `<polyline fill="none" stroke="#2D231E" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${polyStr}"/>` : ''}
        ${dotsSvg}
      </svg>
    `;
  }

  function renderDetailDialIn(bag) {
    if (!elements.detailDialInSection) return;
    elements.detailDialInSection.style.display = 'flex';
    if (elements.quickShotForm) elements.quickShotForm.style.display = 'none';

    // Show today's post-roast age if roastDate is set
    const ageToday = daysBetweenDates(bag.roastDate, getTodayDateString());
    if (elements.dialInRoastAgeBadge) {
      if (ageToday != null) {
        elements.dialInRoastAgeBadge.textContent = `Day +${ageToday} post-roast`;
        elements.dialInRoastAgeBadge.style.display = 'inline-block';
      } else {
        elements.dialInRoastAgeBadge.style.display = 'none';
      }
    }

    const shots = Array.isArray(bag.shots) ? bag.shots : [];

    if (shots.length === 0) {
      if (elements.dialInChartWrap) elements.dialInChartWrap.style.display = 'none';
      if (elements.dialInInsightBox) {
        elements.dialInInsightBox.className = 'dial-in-insight is-tip';
        elements.dialInInsightBox.textContent = 'Tap + Log Shot after pulling an espresso to track grind, ratio & sour/bitter balance over time.';
        elements.dialInInsightBox.style.display = 'block';
      }
      if (elements.dialInHistoryList) elements.dialInHistoryList.innerHTML = '';
      return;
    }

    // Build calibration chart (last 8 shots chronologically)
    const chartShots = shots.slice(-8);
    if (elements.dialInChartWrap) {
      elements.dialInChartWrap.innerHTML = renderDialInChartSvg(chartShots, bag.roastDate);
      elements.dialInChartWrap.style.display = 'block';
    }

    // Smart Insight: Best Top shot OR actionable next-shot advice
    if (elements.dialInInsightBox) {
      const topShots = shots.filter(s => s.balance >= 4 && s.balance <= 6);
      if (topShots.length > 0) {
        const best = topShots.reduce((a, b) => Math.abs(b.balance - 5) <= Math.abs(a.balance - 5) ? b : a);
        const dayPost = daysBetweenDates(bag.roastDate, best.date);
        const ratio = best.dose > 0 ? `1:${(best.yieldG / best.dose).toFixed(1)}` : '';
        elements.dialInInsightBox.className = 'dial-in-insight';
        elements.dialInInsightBox.textContent = `🏆 Sweet spot${dayPost != null ? ` (D+${dayPost})` : ''}: ${best.grind ? `Grind ${best.grind} · ` : ''}${best.dose}g → ${best.yieldG}g (${ratio}) in ${best.timeSec}s`;
      } else {
        const latest = shots[shots.length - 1];
        elements.dialInInsightBox.className = 'dial-in-insight is-tip';
        elements.dialInInsightBox.textContent = latest.balance <= 3
          ? '🍋 Last shot was too sour — try grinding finer or pulling +3–5s longer.'
          : '🍫 Last shot was too bitter — try grinding coarser or stopping slightly earlier.';
      }
      elements.dialInInsightBox.style.display = 'block';
    }

    // Render newest-first compact shot history list
    if (elements.dialInHistoryList) {
      const reversed = [...shots].reverse();
      elements.dialInHistoryList.innerHTML = reversed.map(s => {
        const info = classifyShotBalance(s.balance);
        const dayPost = daysBetweenDates(bag.roastDate, s.date);
        const dateTag = dayPost != null ? `D+${dayPost} · ${formatDate(s.date)}` : formatDate(s.date);
        const specs = [
          s.grind ? `Grind ${escapeHtml(s.grind)}` : '',
          `${s.dose}g → ${s.yieldG}g`,
          `${s.timeSec}s`
        ].filter(Boolean).join(' · ');

        return `
          <div class="shot-history-row">
            <div class="shot-history-main">
              <span class="shot-history-specs">${specs}</span>
              <span class="shot-history-meta">${escapeHtml(s.method || 'Double Espresso')} · ${escapeHtml(dateTag)}</span>
            </div>
            <div class="shot-history-right">
              <span class="shot-balance-badge ${info.cls}">${info.emoji} ${info.short} ${s.balance}/10</span>
              <button type="button" class="shot-del-btn" data-shot-del="${escapeHtml(s.id)}" aria-label="Delete shot">&times;</button>
            </div>
          </div>
        `;
      }).join('');

      elements.dialInHistoryList.querySelectorAll('[data-shot-del]').forEach(btn => {
        btn.addEventListener('click', () => deleteShot(btn.dataset.shotDel));
      });
    }
  }

  // ==========================================
  // LOG PLACE / LOG GRAIN DRAWER LOGIC
  // ==========================================

  function resetUnsetSlider(sliderEl, badgeEl, unsetLabel = 'Not set') {
    if (!sliderEl) return;
    sliderEl.dataset.touched = 'false';
    if (badgeEl) {
      badgeEl.textContent = unsetLabel;
      badgeEl.classList.add('is-unset');
    }
  }

  function setTouchedSlider(sliderEl, badgeEl, value, suffix = '/5') {
    if (!sliderEl) return;
    sliderEl.value = value;
    sliderEl.dataset.touched = 'true';
    if (badgeEl) {
      badgeEl.textContent = suffix === '.1' ? parseFloat(value).toFixed(1) : `${value}${suffix}`;
      badgeEl.classList.remove('is-unset');
    }
  }

  function openCoffeeModal(existingLog = null, defaultType = 'place') {
    elements.coffeeForm.reset();
    selectedTags.clear();
    formPhotos = [];
    isCurrentPhotoCutout = false;
    pendingPlaceSuggestion = null;
    pendingAlternatives = [];
    if (activeLocateController) {
      activeLocateController.abort();
      activeLocateController = null;
    }
    elements.cutoutActiveBadge.style.display = 'none';

    currentPlaceSuggestions = [];
    highlightedSuggestionIdx = -1;
    isMapsUrlAutoFilled = false;
    lastResolvedMapsUrl = '';
    if (elements.placeLatInput) elements.placeLatInput.value = '';
    if (elements.placeLngInput) elements.placeLngInput.value = '';
    if (elements.placeCityInput) elements.placeCityInput.value = '';
    if (elements.placeCountryInput) elements.placeCountryInput.value = '';
    if (elements.placeLocationSourceInput) elements.placeLocationSourceInput.value = 'manual';
    if (elements.placeLocationPrecisionInput) elements.placeLocationPrecisionInput.value = 'approx';
    if (elements.placeExternalIdInput) elements.placeExternalIdInput.value = '';

    // Progressive disclosure: collapse optional sections cleanly on open
    if (elements.grainExtractionToggle) elements.grainExtractionToggle.open = false;
    if (elements.grainSensoryToggle) elements.grainSensoryToggle.open = false;
    if (elements.extraDetailsToggle) elements.extraDetailsToggle.open = false;
    if (elements.applyAvgScoreBtn) elements.applyAvgScoreBtn.style.display = 'none';
    if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
    if (elements.placeLocatingCard) elements.placeLocatingCard.style.display = 'none';
    if (elements.placeConfirmCard) elements.placeConfirmCard.style.display = 'none';
    if (elements.placePickerWrap) elements.placePickerWrap.style.display = 'flex';
    if (elements.miniPinMapWrap) elements.miniPinMapWrap.style.display = 'none';
    if (elements.exifDateBanner) elements.exifDateBanner.style.display = 'none';
    if (elements.bagScanBanner) elements.bagScanBanner.style.display = 'none';
    if (elements.bagPasteFallbackBox) elements.bagPasteFallbackBox.style.display = 'none';

    hidePlaceSuggestions();
    setAutofillBanner('');
    updateMapsLinkedPill();

    elements.placeNameInput.classList.remove('input-error');
    elements.bagNameInput.classList.remove('input-error');
    elements.bagRoasterInput.classList.remove('input-error');

    // Reset all optional sliders to unbiased "unset" state first
    resetUnsetSlider(elements.placeVibeInput, elements.placeVibeBadge, 'Not set');
    resetUnsetSlider(elements.ratingTaste, elements.tasteValueBadge, 'Not set');
    resetUnsetSlider(elements.ratingAroma, elements.aromaValueBadge, 'Not set');
    ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
      resetUnsetSlider(elements[`slider${trait}`], elements[`val${trait}`], '—');
    });

    if (existingLog) {
      editingLogId = existingLog.id;
      const type = existingLog.entryType || 'place';
      if (existingLog.tags) {
        existingLog.tags.forEach(t => selectedTags.add(t));
      }
      setEntryType(type);
      elements.entryId.value = existingLog.id;

      if (type === 'place') {
        elements.placeNameInput.value = existingLog.name || '';
        elements.placeLocationInput.value = existingLog.location || existingLog.city || '';
        elements.mapsUrlInput.value = existingLog.mapsUrl || '';
        lastResolvedMapsUrl = existingLog.mapsUrl || '';
        updateMapsLinkedPill();
        elements.placeDrinksInput.value = existingLog.drinksTasted || '';
        if (elements.placeLatInput && existingLog.lat != null) elements.placeLatInput.value = existingLog.lat;
        if (elements.placeLngInput && existingLog.lng != null) elements.placeLngInput.value = existingLog.lng;
        if (elements.placeCityInput) elements.placeCityInput.value = existingLog.city || '';
        if (elements.placeCountryInput) elements.placeCountryInput.value = existingLog.country || '';
        if (elements.placeLocationSourceInput) elements.placeLocationSourceInput.value = existingLog.locationSource || 'manual';
        if (elements.placeLocationPrecisionInput) elements.placeLocationPrecisionInput.value = existingLog.locationPrecision || (existingLog.lat != null ? 'exact' : 'approx');
        if (elements.placeExternalIdInput) elements.placeExternalIdInput.value = existingLog.externalId || '';
        updatePlacePrecisionUI();
        if (existingLog.vibeRating != null) {
          setTouchedSlider(elements.placeVibeInput, elements.placeVibeBadge, existingLog.vibeRating, '/5');
          if (elements.grainSensoryToggle) elements.grainSensoryToggle.open = true;
        }
      } else {
        elements.bagNameInput.value = existingLog.name || '';
        elements.bagRoasterInput.value = existingLog.roaster || '';
        elements.bagOriginInput.value = existingLog.origin || '';
        if (elements.bagBoughtAtInput) elements.bagBoughtAtInput.value = existingLog.boughtAt || '';
        elements.bagProcessInput.value = existingLog.process || '';
        elements.bagVarietyInput.value = existingLog.variety || '';
        elements.bagRoastDateInput.value = existingLog.roastDate || '';
        elements.bagBrewMethodInput.value = existingLog.brewMethod || 'V60 / Pour Over';

        const ext = existingLog.extraction || {};
        elements.extractDoseInput.value = ext.dose || '';
        elements.extractWaterInput.value = ext.water || '';
        elements.extractGrindInput.value = ext.grind || '';
        elements.extractTempInput.value = ext.temp || '';
        elements.extractTimeInput.value = ext.time || '';
        updateLiveRatio();

        if (existingLog.process || existingLog.variety || ext.dose || ext.water || ext.grind) {
          if (elements.grainExtractionToggle) elements.grainExtractionToggle.open = true;
        }
      }

      // Restore optional Taste / Aroma / Sensory profile for both Grain & Place
      if (existingLog.tasteRating != null) {
        setTouchedSlider(elements.ratingTaste, elements.tasteValueBadge, existingLog.tasteRating, '.1');
      }
      if (existingLog.aromaRating != null) {
        setTouchedSlider(elements.ratingAroma, elements.aromaValueBadge, existingLog.aromaRating, '.1');
      }
      if (existingLog.tasteRating != null || existingLog.aromaRating != null) {
        if (elements.applyAvgScoreBtn) elements.applyAvgScoreBtn.style.display = 'inline';
      }

      const p = existingLog.flavorProfile;
      if (p) {
        ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
          const val = p[trait.toLowerCase()];
          if (val != null) {
            setTouchedSlider(elements[`slider${trait}`], elements[`val${trait}`], val, '/5');
          }
        });
      }
      if (existingLog.tasteRating != null || existingLog.aromaRating != null || p) {
        if (elements.grainSensoryToggle) elements.grainSensoryToggle.open = true;
      }

      elements.dateInput.value = existingLog.date || getTodayDateString();
      elements.priceInput.value = existingLog.price || '';
      elements.currencyInput.value = existingLog.currency || '€';
      elements.notesInput.value = existingLog.notes || '';
      if (existingLog.notes || (existingLog.tags && existingLog.tags.length > 0) || existingLog.price) {
        if (elements.extraDetailsToggle) elements.extraDetailsToggle.open = true;
      }

      elements.favoriteCheckbox.checked = !!existingLog.favorite;
      const favCard = elements.favoriteCheckbox.closest('.favorite-toggle-card');
      favCard.classList.toggle('active', !!existingLog.favorite);
      favCard.querySelector('.fav-heart-icon').textContent = existingLog.favorite ? '❤️' : '🤍';

      setRatingValue(existingLog.rating != null ? existingLog.rating : null);

      const existingPhotos = Array.isArray(existingLog.photos) && existingLog.photos.length > 0
        ? [...existingLog.photos]
        : (existingLog.cutoutPhoto ? [existingLog.cutoutPhoto] : (existingLog.photo ? [existingLog.photo] : []));

      if (existingLog.cutoutPhoto) {
        formPhotos = existingPhotos;
        setPreviewPhoto(existingLog.cutoutPhoto, true);
      } else if (existingPhotos.length > 0) {
        formPhotos = existingPhotos;
        setPreviewPhoto(existingPhotos[0], false);
      } else {
        clearPhotoPreview();
      }
    } else {
      editingLogId = null;
      setEntryType(defaultType);
      elements.entryId.value = '';
      elements.dateInput.value = getTodayDateString();
      updatePlacePrecisionUI();

      // Unbiased default: Not rated yet! User taps stars if they want to rate.
      setRatingValue(null);

      elements.extractDoseInput.value = '';
      elements.extractWaterInput.value = '';
      elements.extractTempInput.value = '';
      elements.extractGrindInput.value = '';
      elements.extractTimeInput.value = '';
      updateLiveRatio();

      clearPhotoPreview();

      elements.favoriteCheckbox.checked = false;
      const favCard = elements.favoriteCheckbox.closest('.favorite-toggle-card');
      favCard.classList.remove('active');
      favCard.querySelector('.fav-heart-icon').textContent = '🤍';
    }

    renderSelectedTags();
    openModal(elements.coffeeModal);

    // Avoid auto-focusing inputs on touch mobile so keyboard doesn't jump over the bottom sheet
    if (window.innerWidth > 768) {
      if (defaultType === 'place') elements.placeNameInput.focus();
      else elements.bagNameInput.focus();
    }
  }

  function closeCoffeeModal() {
    closeModal(elements.coffeeModal);
    editingLogId = null;
  }

  function setRatingValue(rating) {
    const stars = elements.beansRatingSelector.querySelectorAll('.bean-star');
    if (rating == null || isNaN(rating)) {
      elements.ratingInput.value = '';
      elements.ratingValueBadge.textContent = 'Not rated';
      elements.ratingValueBadge.classList.add('is-unset');
      if (elements.clearRatingBtn) elements.clearRatingBtn.style.display = 'none';
      stars.forEach(s => s.classList.remove('active'));
      return;
    }

    elements.ratingInput.value = rating;
    elements.ratingValueBadge.textContent = `${rating.toFixed(1)} / 5`;
    elements.ratingValueBadge.classList.remove('is-unset');
    if (elements.clearRatingBtn) elements.clearRatingBtn.style.display = 'inline';

    stars.forEach(s => {
      const val = parseFloat(s.dataset.rating);
      s.classList.toggle('active', val <= rating);
    });
  }

  function addCustomTag() {
    const raw = elements.customTagInput.value.trim();
    if (raw) {
      const clean = raw.replace(/^#/, '').trim();
      if (clean) {
        selectedTags.add(clean);
        renderSelectedTags();
      }
      elements.customTagInput.value = '';
    }
  }

  function renderSelectedTags() {
    elements.selectedTagsList.innerHTML = '';
    selectedTags.forEach(tag => {
      const pill = document.createElement('span');
      pill.className = 'selected-tag-item';
      pill.innerHTML = `
        <span>#${escapeHtml(tag)}</span>
        <span class="tag-remove-x" title="Remove" aria-label="Remove tag">&times;</span>
      `;
      pill.querySelector('.tag-remove-x').addEventListener('click', () => {
        selectedTags.delete(tag);
        const preset = elements.presetTagsContainer.querySelector(`[data-tag="${CSS.escape(tag)}"]`);
        if (preset) preset.classList.remove('active');
        renderSelectedTags();
      });
      elements.selectedTagsList.appendChild(pill);
    });
  }

  // ==========================================
  // FORM SAVE / SUBMISSION (Unbiased & Rock-Solid)
  // ==========================================

  async function saveLog() {
    const type = currentEntryType;
    let name = '';
    let location = '';
    let cafeName = '';
    let roaster = '';

    // Clear previous errors
    elements.placeNameInput.classList.remove('input-error');
    elements.bagNameInput.classList.remove('input-error');
    elements.bagRoasterInput.classList.remove('input-error');

    if (type === 'place') {
      name = elements.placeNameInput.value.trim();
      location = elements.placeLocationInput.value.trim();
      cafeName = name;
      if (!name) {
        elements.placeNameInput.classList.add('input-error');
        elements.placeNameInput.focus();
        showToast('Please enter a place name 📍');
        return;
      }
    } else {
      name = elements.bagNameInput.value.trim();
      roaster = elements.bagRoasterInput.value.trim();
      location = elements.bagOriginInput.value.trim();
      cafeName = roaster;

      if (!name) {
        elements.bagNameInput.classList.add('input-error');
        elements.bagNameInput.focus();
        showToast('Please enter a coffee name 🫘');
        return;
      }
      if (!roaster) {
        elements.bagRoasterInput.classList.add('input-error');
        elements.bagRoasterInput.focus();
        showToast('Please enter the roaster name 🏷️');
        return;
      }
    }

    const priceVal = elements.priceInput.value ? parseFloat(elements.priceInput.value) : null;
    const ratingVal = elements.ratingInput.value !== '' ? parseFloat(elements.ratingInput.value) : null;

    // Only persist sensory profile if the user actually touched at least one slider
    let flavorProfile = null;
    const fp = {};
    ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
      const slider = elements[`slider${trait}`];
      if (slider && slider.dataset.touched === 'true') {
        fp[trait.toLowerCase()] = parseInt(slider.value, 10);
      }
    });
    if (Object.keys(fp).length > 0) flavorProfile = fp;

    const tasteRating = (elements.ratingTaste && elements.ratingTaste.dataset.touched === 'true')
      ? parseFloat(elements.ratingTaste.value)
      : null;
    const aromaRating = (elements.ratingAroma && elements.ratingAroma.dataset.touched === 'true')
      ? parseFloat(elements.ratingAroma.value)
      : null;

    const coverPhotoVal = formPhotos[0] || elements.photoDataUrl.value || '';

    // Custom personalized backup illustration (uses actual logged café name or grain details!)
    const backupIllustration = type === 'bag'
      ? (window.createCustomGrainBagSVG
          ? window.createCustomGrainBagSVG({
              name,
              roaster,
              origin: elements.bagOriginInput.value.trim(),
              process: elements.bagProcessInput.value,
              tags: Array.from(selectedTags)
            })
          : getDefaultSVG(true))
      : (window.createCustomPlaceFacadeSVG
          ? window.createCustomPlaceFacadeSVG(name, location)
          : getDefaultSVG(false));

    const logData = {
      id: editingLogId || (type + '-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4)),
      entryType: type,
      name: name,
      cafeName: cafeName,
      location: location,
      date: elements.dateInput.value || getTodayDateString(),
      rating: ratingVal,
      tasteRating: tasteRating,
      aromaRating: aromaRating,
      price: priceVal,
      currency: elements.currencyInput.value,
      favorite: elements.favoriteCheckbox.checked,
      flavorProfile: flavorProfile,
      tags: Array.from(selectedTags),
      notes: elements.notesInput.value.trim(),
      photo: coverPhotoVal || backupIllustration,
      photos: formPhotos.length > 0 ? [...formPhotos] : (coverPhotoVal ? [coverPhotoVal] : []),
      isCutout: coverPhotoVal ? isCurrentPhotoCutout : (type === 'bag')
    };

    if (isCurrentPhotoCutout) {
      logData.cutoutPhoto = coverPhotoVal;
    }

    if (type === 'place') {
      logData.mapsUrl = elements.mapsUrlInput.value.trim();
      logData.drinksTasted = elements.placeDrinksInput.value.trim();
      logData.vibeRating = (elements.placeVibeInput && elements.placeVibeInput.dataset.touched === 'true')
        ? parseInt(elements.placeVibeInput.value, 10)
        : null;
      logData.brewMethod = 'Specialty Coffee';
      rememberCityFromAddress(location);

      let city = (elements.placeCityInput ? elements.placeCityInput.value.trim() : '')
        || (window.LocationResolver ? window.LocationResolver.extractCityFromLocation(location) : '');
      let country = elements.placeCountryInput ? elements.placeCountryInput.value.trim() : '';
      let locationSource = elements.placeLocationSourceInput ? elements.placeLocationSourceInput.value : 'manual';
      let locationPrecision = elements.placeLocationPrecisionInput ? elements.placeLocationPrecisionInput.value : 'approx';
      const externalId = elements.placeExternalIdInput ? elements.placeExternalIdInput.value.trim() : '';

      let latFromInput = parseFloat(elements.placeLatInput ? elements.placeLatInput.value : '');
      let lngFromInput = parseFloat(elements.placeLngInput ? elements.placeLngInput.value : '');

      if ((isNaN(latFromInput) || isNaN(lngFromInput)) && logData.mapsUrl && window.MapsUrlParser) {
        const parsed = window.MapsUrlParser.parse(logData.mapsUrl);
        if (parsed && parsed.lat != null && parsed.lng != null) {
          latFromInput = parsed.lat;
          lngFromInput = parsed.lng;
          locationSource = 'maps_url';
          locationPrecision = parsed.locationPrecision || 'exact';
        }
      }

      // Level 4: If user typed Name + City (no coords yet), first try finding the exact café in that city, then fallback to city_center!
      if ((isNaN(latFromInput) || isNaN(lngFromInput)) && (city || location)) {
        try {
          let exactHit = null;
          if (window.OsmService && name && (city || location)) {
            const matches = await window.OsmService.searchPhoton(`${name} ${city || location}`, { limit: 3 });
            exactHit = matches.find(m => m.isCafe && !m.isCityLike);
          }
          if (exactHit && exactHit.lat != null && exactHit.lng != null) {
            latFromInput = exactHit.lat;
            lngFromInput = exactHit.lng;
            if (!city && exactHit.city) city = exactHit.city;
            if (!country && exactHit.country) country = exactHit.country;
            locationSource = 'search';
            locationPrecision = 'exact';
          } else if (window.LocationResolver) {
            const fallback = await window.LocationResolver.resolveManualFallback({ name, city, address: location });
            if (fallback) {
              if (fallback.city) city = fallback.city;
              if (fallback.country) country = fallback.country;
              if (fallback.lat != null && fallback.lng != null) {
                latFromInput = fallback.lat;
                lngFromInput = fallback.lng;
                locationSource = 'manual';
                locationPrecision = 'city_center';
              }
            }
          }
        } catch (e) {
          // Offline or timeout — save anyway with locationPrecision: 'approx'
        }
      }

      logData.city = city;
      logData.country = country;
      logData.locationSource = locationSource || 'manual';
      logData.locationPrecision = (!isNaN(latFromInput) && !isNaN(lngFromInput))
        ? (locationPrecision || 'exact')
        : 'approx';
      if (externalId) logData.externalId = externalId;

      if (!isNaN(latFromInput) && !isNaN(lngFromInput)) {
        logData.lat = latFromInput;
        logData.lng = lngFromInput;
      }
    } else {
      logData.roaster = roaster;
      const existingBag = editingLogId ? logs.find(l => l.id === editingLogId) : null;
      logData.shots = (existingBag && Array.isArray(existingBag.shots)) ? existingBag.shots : [];
      logData.origin = elements.bagOriginInput.value.trim();
      logData.boughtAt = elements.bagBoughtAtInput ? elements.bagBoughtAtInput.value.trim() : '';
      logData.process = elements.bagProcessInput.value;
      logData.variety = elements.bagVarietyInput.value.trim();
      logData.roastDate = elements.bagRoastDateInput.value;
      logData.brewMethod = elements.bagBrewMethodInput.value;

      const dose = parseFloat(elements.extractDoseInput.value) || null;
      const water = parseFloat(elements.extractWaterInput.value) || null;
      const temp = parseInt(elements.extractTempInput.value, 10) || null;
      const grind = elements.extractGrindInput.value.trim();
      const time = elements.extractTimeInput.value.trim();
      const ratio = (dose && water) ? `1:${(water / dose).toFixed(1)}` : '';

      if (dose || water || temp || grind || time) {
        logData.extraction = {
          method: elements.bagBrewMethodInput.value,
          dose,
          water,
          ratio,
          grind,
          temp,
          time
        };
      } else {
        logData.extraction = null;
      }
    }

    try {
      await window.coffeeDB.save(logData);

      const idx = logs.findIndex(l => l.id === logData.id);
      if (idx >= 0) logs[idx] = logData;
      else logs.unshift(logData);

      closeCoffeeModal();
      switchMainTab(type === 'bag' ? 'bags' : 'places');
      renderAll();
      updateStorageQuotaUI();
      showToast(type === 'place' ? 'Place logged! ☕✨' : 'Grain logged! 🫘✨');
    } catch (err) {
      console.error('Save error:', err);
      if (err && err.code === 'QUOTA_EXCEEDED') {
        if (elements.storageAlertBanner) elements.storageAlertBanner.style.display = 'flex';
        showToast('⚠️ Local storage full! Export a JSON backup in Backup & Data.');
        return;
      }
      const idx = logs.findIndex(l => l.id === logData.id);
      if (idx >= 0) logs[idx] = logData;
      else logs.unshift(logData);
      closeCoffeeModal();
      renderAll();
      showToast('Saved locally ☕');
    }
  }

  async function toggleFavorite(id, triggerEl = null) {
    const log = logs.find(l => l.id === id);
    if (!log) return;

    log.favorite = !log.favorite;
    await window.coffeeDB.save(log);

    if (activeDetailLog && activeDetailLog.id === id) {
      activeDetailLog.favorite = log.favorite;
      elements.detailFavToggleBtn.textContent = log.favorite ? '❤️' : '🤍';
      elements.detailFavToggleBtn.classList.remove('just-liked');
      void elements.detailFavToggleBtn.offsetWidth;
      if (log.favorite) elements.detailFavToggleBtn.classList.add('just-liked');
    }

    renderAll();

    // Trigger tactile heart pop on re-rendered card button
    if (log.favorite) {
      const updatedCardBtn = document.querySelector(`[data-id="${CSS.escape(id)}"] .card-fav-btn`);
      if (updatedCardBtn) {
        updatedCardBtn.classList.add('just-liked');
        setTimeout(() => updatedCardBtn.classList.remove('just-liked'), 420);
      }
    }

    showToast(log.favorite ? 'Added to favorites ❤️' : 'Removed from favorites');
  }

  // ==========================================
  // PHOTO & CAMERA HANDLING
  // ==========================================

  function renderFormPhotosStrip() {
    const strip = elements.placePhotosStrip;
    if (!strip) return;
    if (formPhotos.length <= 1) {
      strip.style.display = 'none';
      strip.innerHTML = '';
      return;
    }

    strip.style.display = 'flex';
    strip.innerHTML = formPhotos.map((src, idx) => `
      <div class="photo-thumb-item ${idx === 0 ? 'is-cover' : ''}" data-thumb-idx="${idx}" title="${idx === 0 ? 'Cover photo' : 'Tap to set as cover'}">
        <img src="${src}" alt="Photo ${idx + 1}">
        ${idx === 0 ? '<span class="photo-thumb-cover-tag">Cover</span>' : ''}
        <button type="button" class="photo-thumb-del" data-del-idx="${idx}" aria-label="Remove photo ${idx + 1}">&times;</button>
      </div>
    `).join('');

    strip.querySelectorAll('.photo-thumb-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-del-idx]');
        if (delBtn) {
          e.stopPropagation();
          const delIdx = parseInt(delBtn.dataset.delIdx, 10);
          formPhotos.splice(delIdx, 1);
          if (formPhotos.length === 0) clearPhotoPreview();
          else setPreviewPhoto(formPhotos[0], isCurrentPhotoCutout && delIdx !== 0);
          return;
        }
        const idx = parseInt(item.dataset.thumbIdx, 10);
        if (idx > 0 && formPhotos[idx]) {
          const [picked] = formPhotos.splice(idx, 1);
          formPhotos.unshift(picked);
          setPreviewPhoto(formPhotos[0], false);
          showToast('Cover photo updated ✨');
        }
      });
    });
  }

  function setPreviewPhoto(dataUrl, isCutout = false, append = false) {
    if (append && currentEntryType === 'place') {
      if (!formPhotos.includes(dataUrl)) formPhotos.push(dataUrl);
    } else if (formPhotos.length === 0) {
      formPhotos = [dataUrl];
    } else {
      formPhotos[0] = dataUrl;
    }

    const cover = formPhotos[0] || dataUrl;
    elements.photoPreviewImg.src = cover;
    elements.photoPreviewImg.style.display = 'block';
    elements.photoPlaceholder.style.display = 'none';
    elements.photoDataUrl.value = cover;
    elements.removePhotoBtn.style.display = 'inline-flex';
    isCurrentPhotoCutout = isCutout;
    elements.isCutoutInput.value = isCutout ? 'true' : 'false';

    elements.cutoutActiveBadge.style.display = isCutout ? 'block' : 'none';

    if (currentEntryType === 'bag') {
      elements.openCutoutStudioBtn.style.display = 'inline-flex';
    }
    renderFormPhotosStrip();
  }

  function clearPhotoPreview() {
    formPhotos = [];
    elements.photoPreviewImg.src = '';
    elements.photoPreviewImg.style.display = 'none';
    elements.photoPlaceholder.style.display = 'block';
    elements.photoDataUrl.value = '';
    elements.removePhotoBtn.style.display = 'none';
    elements.openCutoutStudioBtn.style.display = 'none';
    elements.cutoutActiveBadge.style.display = 'none';
    isCurrentPhotoCutout = false;
    renderFormPhotosStrip();
  }

  function removePhoto() {
    if (formPhotos.length > 1) {
      formPhotos.shift();
      setPreviewPhoto(formPhotos[0], false);
    } else {
      clearPhotoPreview();
    }
  }

  function generateDoodlePhoto() {
    const isBag = currentEntryType === 'bag';
    const doodle = isBag ? window.SAMPLE_COFFEES[1].photo : window.SAMPLE_COFFEES[2].photo;
    setPreviewPhoto(doodle, isBag);
    showToast('Doodle generated! 🎨');
  }

  function handleFileUpload(e) {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    // Level 1 Cascade: Extract EXIF GPS + DateTimeOriginal on first photo when logging a Place!
    if (currentEntryType === 'place' && !elements.placeNameInput.value.trim()) {
      runPlaceDiscoveryCascade({ photoFile: files[0], allowGps: true, interactive: false });
    } else if (currentEntryType === 'place' && window.ExifService) {
      // Even if name is already typed, still discreetly grab EXIF date if available
      window.ExifService.extract(files[0]).then(exif => {
        if (exif && exif.dateStr && elements.exifDateBanner && elements.exifDateBannerText) {
          elements.dateInput.value = exif.dateStr;
          elements.exifDateBannerText.textContent = `📅 Photo date applied: ${formatDate(exif.dateStr)}${exif.timeStr ? ` at ${exif.timeStr}` : ''}`;
          elements.exifDateBanner.style.display = 'flex';
        }
      });
    }

    files.forEach((file, idx) => {
      compressAndProcessImage(file, (dataUrl) => {
        const shouldAppend = currentEntryType === 'place' && (formPhotos.length > 0 || idx > 0);
        setPreviewPhoto(dataUrl, false, shouldAppend);
        if (idx === files.length - 1) {
          showToast(files.length > 1 ? `${files.length} photos added 📷` : 'Photo loaded 📷');
          if (currentEntryType === 'bag') {
            setTimeout(() => {
              if (confirm('Cut out the coffee bag background into a sticker?')) {
                openCutoutStudio();
              }
            }, 300);
          }
        }
      });
    });
    e.target.value = '';
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Camera access is not supported in this browser. Use Gallery instead.');
      return;
    }

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      elements.cameraVideo.srcObject = cameraStream;
      openModal(elements.cameraModal);
    } catch (err) {
      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        elements.cameraVideo.srcObject = cameraStream;
        openModal(elements.cameraModal);
      } catch (e2) {
        alert('Unable to access camera. Allow camera permission or pick a photo from Gallery.');
      }
    }
  }

  function stopCamera() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      elements.countdownDisplay.style.display = 'none';
    }
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      cameraStream = null;
    }
    elements.cameraVideo.srcObject = null;
    closeModal(elements.cameraModal);
  }

  async function toggleCameraFlip() {
    facingMode = (facingMode === 'environment') ? 'user' : 'environment';
    if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
    await startCamera();
  }

  function capturePhoto(withTimer = false) {
    if (!cameraStream) return;

    if (withTimer) {
      let count = 3;
      elements.countdownDisplay.textContent = count;
      elements.countdownDisplay.style.display = 'block';

      countdownTimer = setInterval(() => {
        count--;
        if (count > 0) {
          elements.countdownDisplay.textContent = count;
        } else {
          clearInterval(countdownTimer);
          countdownTimer = null;
          elements.countdownDisplay.style.display = 'none';
          executeSnap();
        }
      }, 1000);
    } else {
      executeSnap();
    }
  }

  function executeSnap() {
    elements.cameraFlash.classList.add('flash-active');
    setTimeout(() => elements.cameraFlash.classList.remove('flash-active'), 150);

    const video = elements.cameraVideo;
    const canvas = elements.cameraCanvas;
    const maxDim = 1000;
    let width = video.videoWidth || 640;
    let height = video.videoHeight || 480;

    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = encodeCanvasPhoto(canvas, 0.82);
    setPreviewPhoto(dataUrl, false, currentEntryType === 'place' && formPhotos.length > 0);
    stopCamera();
    showToast('Photo captured! 📸');

    if (currentEntryType === 'bag') {
      setTimeout(() => {
        if (confirm('Cut out the coffee bag background into a sticker?')) {
          openCutoutStudio();
        }
      }, 300);
    }
  }

  function encodeCanvasPhoto(canvas, quality = 0.82) {
    try {
      const webp = canvas.toDataURL('image/webp', quality);
      if (webp && webp.startsWith('data:image/webp')) return webp;
    } catch (e) { /* fallback to JPEG */ }
    return canvas.toDataURL('image/jpeg', quality);
  }

  function compressAndProcessImage(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1080;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        callback(encodeCanvasPhoto(canvas, 0.82));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ==========================================
  // STUDIO DÉTOURAGE AESTHETIC (CUTOUT STUDIO)
  // ==========================================

  function initCutoutStudioEvents() {
    cutoutCanvas = elements.cutoutCanvasEl;
    cutoutCtx = cutoutCanvas.getContext('2d', { willReadFrequently: true });

    elements.closeCutoutModalBtn.addEventListener('click', () => closeModal(elements.cutoutModal));
    elements.cancelCutoutBtn.addEventListener('click', () => closeModal(elements.cutoutModal));

    elements.btnWandTool.addEventListener('click', () => setActiveCutoutTool('wand'));
    elements.btnEraserTool.addEventListener('click', () => setActiveCutoutTool('eraser'));
    elements.btnBrushTool.addEventListener('click', () => setActiveCutoutTool('brush'));
    elements.btnAutoCutout.addEventListener('click', performAutoCutout);
    elements.btnResetCutout.addEventListener('click', resetCutoutToOriginal);

    elements.cutoutTolerance.addEventListener('input', (e) => {
      tolerance = parseInt(e.target.value, 10);
      elements.valTolerance.textContent = tolerance;
    });

    elements.applyCutoutBtn.addEventListener('click', applyCutoutAndClose);

    cutoutCanvas.addEventListener('mousedown', onCanvasPointerDown);
    cutoutCanvas.addEventListener('mousemove', onCanvasPointerMove);
    window.addEventListener('mouseup', () => { isPointerDown = false; });

    cutoutCanvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent('mousedown', { clientX: touch.clientX, clientY: touch.clientY });
      cutoutCanvas.dispatchEvent(mouseEvent);
    }, { passive: false });

    cutoutCanvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent('mousemove', { clientX: touch.clientX, clientY: touch.clientY });
      cutoutCanvas.dispatchEvent(mouseEvent);
    }, { passive: false });
  }

  function setActiveCutoutTool(tool) {
    currentTool = tool;
    elements.btnWandTool.classList.toggle('active-tool', tool === 'wand');
    elements.btnEraserTool.classList.toggle('active-tool', tool === 'eraser');
    elements.btnBrushTool.classList.toggle('active-tool', tool === 'brush');
  }

  function openCutoutStudio() {
    const src = elements.photoDataUrl.value;
    if (!src) {
      showToast('Add a photo first before cutting out 📷');
      return;
    }

    originalImage = new Image();
    originalImage.crossOrigin = 'anonymous';
    originalImage.onload = () => {
      const maxDim = 800;
      let w = originalImage.width;
      let h = originalImage.height;

      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }

      cutoutCanvas.width = w;
      cutoutCanvas.height = h;

      cutoutCtx.clearRect(0, 0, w, h);
      cutoutCtx.drawImage(originalImage, 0, 0, w, h);
      originalImageData = cutoutCtx.getImageData(0, 0, w, h);

      setActiveCutoutTool('wand');
      openModal(elements.cutoutModal);

      setTimeout(performAutoCutout, 150);
    };
    originalImage.src = src;
  }

  function resetCutoutToOriginal() {
    if (!originalImageData) return;
    cutoutCtx.putImageData(originalImageData, 0, 0);
    showToast('Image reset');
  }

  function performAutoCutout() {
    if (!cutoutCtx) return;

    const width = cutoutCanvas.width;
    const height = cutoutCanvas.height;
    const imgData = cutoutCtx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const cornerCoords = [
      [2, 2],
      [width - 3, 2],
      [2, height - 3],
      [width - 3, height - 3]
    ];

    let targetR = 0, targetG = 0, targetB = 0;
    cornerCoords.forEach(([x, y]) => {
      const idx = (y * width + x) * 4;
      targetR += data[idx];
      targetG += data[idx + 1];
      targetB += data[idx + 2];
    });
    targetR = Math.round(targetR / 4);
    targetG = Math.round(targetG / 4);
    targetB = Math.round(targetB / 4);

    const visited = new Uint8Array(width * height);
    const queue = [];

    for (let x = 0; x < width; x++) {
      queue.push([x, 0]);
      queue.push([x, height - 1]);
    }
    for (let y = 0; y < height; y++) {
      queue.push([0, y]);
      queue.push([width - 1, y]);
    }

    const tolSq = tolerance * tolerance * 3;

    while (queue.length > 0) {
      const [cx, cy] = queue.pop();
      const pIdx = cy * width + cx;
      if (visited[pIdx]) continue;
      visited[pIdx] = 1;

      const idx = pIdx * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const diff = (r - targetR) * (r - targetR) +
                   (g - targetG) * (g - targetG) +
                   (b - targetB) * (b - targetB);

      if (diff <= tolSq) {
        data[idx + 3] = 0;

        if (cx > 0 && !visited[pIdx - 1]) queue.push([cx - 1, cy]);
        if (cx < width - 1 && !visited[pIdx + 1]) queue.push([cx + 1, cy]);
        if (cy > 0 && !visited[pIdx - width]) queue.push([cx, cy - 1]);
        if (cy < height - 1 && !visited[pIdx + width]) queue.push([cx, cy + 1]);
      }
    }

    cutoutCtx.putImageData(imgData, 0, 0);
    showToast('Auto cutout applied ✨');
  }

  function onCanvasPointerDown(e) {
    isPointerDown = true;
    const rect = cutoutCanvas.getBoundingClientRect();
    const scaleX = cutoutCanvas.width / rect.width;
    const scaleY = cutoutCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    if (currentTool === 'wand') {
      floodEraseAtPoint(x, y);
    } else {
      drawBrushAtPoint(x, y);
    }
  }

  function onCanvasPointerMove(e) {
    if (!isPointerDown) return;
    if (currentTool === 'wand') return;

    const rect = cutoutCanvas.getBoundingClientRect();
    const scaleX = cutoutCanvas.width / rect.width;
    const scaleY = cutoutCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    drawBrushAtPoint(x, y);
  }

  function floodEraseAtPoint(startX, startY) {
    const width = cutoutCanvas.width;
    const height = cutoutCanvas.height;
    if (startX < 0 || startX >= width || startY < 0 || startY >= height) return;

    const imgData = cutoutCtx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const startIdx = (startY * width + startX) * 4;

    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];

    if (targetA === 0) return;

    const visited = new Uint8Array(width * height);
    const queue = [[startX, startY]];
    const tolSq = tolerance * tolerance * 3;

    while (queue.length > 0) {
      const [cx, cy] = queue.pop();
      const pIdx = cy * width + cx;
      if (visited[pIdx]) continue;
      visited[pIdx] = 1;

      const idx = pIdx * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      if (a > 0) {
        const diff = (r - targetR) * (r - targetR) +
                     (g - targetG) * (g - targetG) +
                     (b - targetB) * (b - targetB);

        if (diff <= tolSq) {
          data[idx + 3] = 0;
          if (cx > 0 && !visited[pIdx - 1]) queue.push([cx - 1, cy]);
          if (cx < width - 1 && !visited[pIdx + 1]) queue.push([cx + 1, cy]);
          if (cy > 0 && !visited[pIdx - width]) queue.push([cx, cy - 1]);
          if (cy < height - 1 && !visited[pIdx + width]) queue.push([cx, cy + 1]);
        }
      }
    }

    cutoutCtx.putImageData(imgData, 0, 0);
  }

  function drawBrushAtPoint(cx, cy) {
    const radius = 18;
    const width = cutoutCanvas.width;
    const height = cutoutCanvas.height;
    const imgData = cutoutCtx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const origData = originalImageData.data;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const px = cx + dx;
          const py = cy + dy;
          if (px >= 0 && px < width && py >= 0 && py < height) {
            const idx = (py * width + px) * 4;
            if (currentTool === 'eraser') {
              data[idx + 3] = 0;
            } else if (currentTool === 'brush') {
              data[idx] = origData[idx];
              data[idx + 1] = origData[idx + 1];
              data[idx + 2] = origData[idx + 2];
              data[idx + 3] = origData[idx + 3];
            }
          }
        }
      }
    }

    cutoutCtx.putImageData(imgData, 0, 0);
  }

  function applyWhiteStickerBorder(canvas, borderThickness = 5) {
    const width = canvas.width;
    const height = canvas.height;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const alphaMask = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      alphaMask[i] = data[i * 4 + 3] > 20 ? 1 : 0;
    }

    const dilatedMask = new Uint8Array(width * height);
    const r = borderThickness;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (alphaMask[y * width + x] === 1) continue;

        let found = false;
        for (let dy = -r; dy <= r && !found; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            if (dx * dx + dy * dy <= r * r && alphaMask[ny * width + nx] === 1) {
              found = true;
              break;
            }
          }
        }
        if (found) dilatedMask[y * width + x] = 1;
      }
    }

    for (let i = 0; i < width * height; i++) {
      if (dilatedMask[i] === 1) {
        const idx = i * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  function applyCutoutAndClose() {
    if (elements.stickerBorderCheck.checked) {
      applyWhiteStickerBorder(cutoutCanvas, 4);
    }

    // Prefer lossless/high-quality WebP (preserves alpha transparency at ~70% smaller size than PNG)
    let cutoutDataUrl = '';
    try {
      const webp = cutoutCanvas.toDataURL('image/webp', 0.88);
      if (webp && webp.startsWith('data:image/webp')) cutoutDataUrl = webp;
    } catch (e) { /* fallback to PNG */ }
    if (!cutoutDataUrl) {
      cutoutDataUrl = cutoutCanvas.toDataURL('image/png');
    }

    setPreviewPhoto(cutoutDataUrl, true);
    closeModal(elements.cutoutModal);
    showToast('Sticker cutout applied! ✨');
  }

  // ==========================================
  // BACKUP & RESTORE DATA
  // ==========================================

  function exportCoffeeJournal() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(logs, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `kohilog-backup-${getTodayDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Backup exported! 📥');
  }

  function importCoffeeJournal(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (Array.isArray(imported)) {
          await window.coffeeDB.bulkAdd(imported);
          logs = await window.coffeeDB.getAll();
          renderAll();
          updateStorageQuotaUI();
          closeModal(elements.dataModal);
          showToast(`Imported ${imported.length} entries 🎉`);
        } else {
          alert('Invalid backup format (expected a JSON array).');
        }
      } catch (err) {
        alert('Error reading file: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function reloadDefaultSamples() {
    await window.coffeeDB.bulkAdd(window.SAMPLE_COFFEES);
    logs = await window.coffeeDB.getAll();
    renderAll();
    updateStorageQuotaUI();
    closeModal(elements.dataModal);
    showToast('Sample cafés loaded ☕✨');
  }

  async function clearAllData() {
    await window.coffeeDB.clearAll();
    logs = [];
    renderAll();
    updateStorageQuotaUI();
    closeModal(elements.dataModal);
    showToast('All data cleared');
  }

  // ==========================================
  // HELPERS (Smooth Animated Drawers & Scroll Lock)
  // ==========================================

  const modalCloseTimers = new WeakMap();

  function openModal(modalEl) {
    if (!modalEl) return;
    const pending = modalCloseTimers.get(modalEl);
    if (pending) {
      clearTimeout(pending);
      modalCloseTimers.delete(modalEl);
    }

    modalEl.classList.remove('is-closing');
    modalEl.style.display = 'flex';
    // Force reflow so open animation triggers cleanly every time
    void modalEl.offsetWidth;
    modalEl.classList.add('is-open');

    // Reset internal scroll area cleanly so sheets always open at the top
    const scrollBox = modalEl.querySelector('.form-scroll-body, .detail-body, .cutout-body, .data-modal-body');
    if (scrollBox) scrollBox.scrollTop = 0;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalEl) {
    if (!modalEl || modalEl.style.display === 'none') return;
    const pending = modalCloseTimers.get(modalEl);
    if (pending) clearTimeout(pending);

    modalEl.classList.remove('is-open');
    modalEl.classList.add('is-closing');

    // Only unlock page scroll when NO modals/drawers remain open
    if (document.querySelectorAll('.modal-overlay.is-open').length === 0) {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }

    const timer = setTimeout(() => {
      modalEl.style.display = 'none';
      modalEl.classList.remove('is-closing');
      modalCloseTimers.delete(modalEl);
    }, 210);
    modalCloseTimers.set(modalEl, timer);
  }

  function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.style.display = 'flex';
    clearTimeout(elements.toastTimeout);
    elements.toastTimeout = setTimeout(() => {
      elements.toast.style.display = 'none';
    }, 2600);
  }

  function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getDefaultSVG(isBag) {
    return isBag ? window.SAMPLE_COFFEES[0].photo : window.SAMPLE_COFFEES[2].photo;
  }

  // Boot on DOM ready
  document.addEventListener('DOMContentLoaded', init);

})();
