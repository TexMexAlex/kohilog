// app.js - KohiLog Application Logic (Kawaii Mascot, Context Filters, Mes Cafés Ranking, Extraction Recipes)

(function() {
  'use strict';

  // Global State
  let logs = [];
  let currentTab = 'places'; // 'places' or 'bags'
  let placesSubMode = 'cards'; // 'cards' or 'map'
  let mapFilter = 'all'; // 'all' or 'fav'
  let placesMap = null;
  let placesMarkerGroup = null;
  let bagSubMode = 'gallery'; // 'gallery' or 'ranking'
  let searchQuery = '';
  let activeContextFilter = 'all';
  let currentSort = 'rating-desc';
  let onlyFavorites = false;
  let selectedTags = new Set();
  let editingLogId = null;

  // Form State
  let currentEntryType = 'place'; // 'place' or 'bag'
  let isCurrentPhotoCutout = false;
  let placeSearchTimeout = null;
  let mapsExtractTimeout = null;
  let currentPlaceSuggestions = [];
  let highlightedSuggestionIdx = -1;
  let isMapsUrlAutoFilled = false;
  let lastResolvedMapsUrl = '';
  let activeSearchController = null;
  let userGeoLocation = null; // { lat, lng } cached from Near me GPS
  let lastKnownCity = (function () {
    try { return localStorage.getItem('kohilog_last_city') || ''; } catch (e) { return ''; }
  })();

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

    // Storage Alert
    storageAlertBanner: document.getElementById('storageAlertBanner'),
    storageAlertPct: document.getElementById('storageAlertPct'),
    openBackupFromAlertBtn: document.getElementById('openBackupFromAlertBtn'),
    storageUsageText: document.getElementById('storageUsageText'),
    storageUsageBar: document.getElementById('storageUsageBar'),

    // Toolbar
    filterToolbar: document.getElementById('filterToolbar'),
    chipsScrollWrap: document.getElementById('chipsScrollWrap'),
    contextFilterChips: document.getElementById('contextFilterChips'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    sortSelect: document.getElementById('sortSelect'),

    // Views
    placesGrid: document.getElementById('placesGrid'),
    placesMapView: document.getElementById('placesMapView'),
    placesMapLeaflet: document.getElementById('placesMapLeaflet'),
    btnMapFilterAll: document.getElementById('btnMapFilterAll'),
    btnMapFilterFav: document.getElementById('btnMapFilterFav'),
    btnMapRecenter: document.getElementById('btnMapRecenter'),
    mapCountAll: document.getElementById('mapCountAll'),
    mapCountFav: document.getElementById('mapCountFav'),
    bagsGrid: document.getElementById('bagsGrid'),
    bagsRankingLeaderboard: document.getElementById('bagsRankingLeaderboard'),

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

    // Place Fields
    fieldsSectionPlace: document.getElementById('fieldsSectionPlace'),
    mapsUrlInput: document.getElementById('mapsUrlInput'),
    parseMapsUrlBtn: document.getElementById('parseMapsUrlBtn'),
    searchMapsBtn: document.getElementById('searchMapsBtn'),
    placeNameInput: document.getElementById('placeNameInput'),
    autoFillNameBtn: document.getElementById('autoFillNameBtn'),
    placeSuggestionsDropdown: document.getElementById('placeSuggestionsDropdown'),
    placeAutofillBanner: document.getElementById('placeAutofillBanner'),
    placeAutofillText: document.getElementById('placeAutofillText'),
    nearMeBtn: document.getElementById('nearMeBtn'),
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
    doodlePhotoBtn: document.getElementById('doodlePhotoBtn'),
    removePhotoBtn: document.getElementById('removePhotoBtn'),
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
    detailPhoto: document.getElementById('detailPhoto'),
    detailFavToggleBtn: document.getElementById('detailFavToggleBtn'),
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
    if (elements.placesMapView) elements.placesMapView.style.display = isMap ? 'flex' : 'none';
    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.classList.toggle('is-alt-view', isMap);
      elements.placesViewToggleBtn.setAttribute('aria-label', isMap ? 'Switch to Cards view' : 'Switch to Map view');
      elements.placesViewToggleBtn.querySelector('.view-toggle-icon').textContent = isMap ? '🗂️' : '🗺️';
      elements.placesViewToggleBtn.querySelector('.view-toggle-text').textContent = isMap ? 'Cards' : 'Map';
    }
    if (currentTab === 'places') {
      if (elements.filterToolbar) elements.filterToolbar.style.display = isMap ? 'none' : 'flex';
      if (elements.chipsScrollWrap) elements.chipsScrollWrap.style.display = isMap ? 'none' : 'block';
    }
    if (isMap) initOrUpdatePlacesMap();
    else renderPlaces();
  }

  function setBagsViewMode(mode) {
    bagSubMode = mode;
    const isRank = mode === 'ranking';
    if (elements.bagsGrid) elements.bagsGrid.style.display = isRank ? 'none' : 'grid';
    if (elements.bagsRankingLeaderboard) elements.bagsRankingLeaderboard.style.display = isRank ? 'flex' : 'none';
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.classList.toggle('is-alt-view', isRank);
      elements.bagsViewToggleBtn.setAttribute('aria-label', isRank ? 'Switch to Cards view' : 'Switch to Top Ranking view');
      elements.bagsViewToggleBtn.querySelector('.view-toggle-icon').textContent = isRank ? '🗂️' : '🏆';
      elements.bagsViewToggleBtn.querySelector('.view-toggle-text').textContent = isRank ? 'Cards' : 'Top';
    }
    if (isRank) renderBagsRanking();
    else renderBags();
  }

  function switchMainTab(tabName) {
    currentTab = tabName;
    activeContextFilter = 'all';

    elements.segTabs.forEach(t => {
      const active = t.dataset.tab === tabName;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    elements.viewSections.forEach(s => s.classList.remove('active'));
    const targetView = document.getElementById(`view-${tabName}`);
    if (targetView) targetView.classList.add('active');

    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.style.display = tabName === 'places' ? 'inline-flex' : 'none';
    }
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.style.display = tabName === 'bags' ? 'inline-flex' : 'none';
    }
    if (elements.searchInput) {
      elements.searchInput.placeholder = tabName === 'places'
        ? 'Search places, neighborhood, tags...'
        : 'Search grains, roaster, origin...';
    }

    const showToolbar = !(tabName === 'places' && placesSubMode === 'map');
    if (elements.filterToolbar) elements.filterToolbar.style.display = showToolbar ? 'flex' : 'none';
    if (elements.chipsScrollWrap) elements.chipsScrollWrap.style.display = showToolbar ? 'block' : 'none';

    renderContextFilterChips();
    renderCurrentView();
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
    // Mascot click animation
    elements.mascotBtn.addEventListener('click', () => {
      elements.mascotBtn.classList.add('wobble');
      showToast('Moka sends warm coffee vibes! (◕‿◕)♡');
      setTimeout(() => elements.mascotBtn.classList.remove('wobble'), 600);
    });

    // Primary Segmented Control (Places | Grains)
    elements.segTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        switchMainTab(tab.dataset.tab);
      });
    });

    // Secondary View Mode Toggle (Cards <-> Map / Rank)
    if (elements.placesViewToggleBtn) {
      elements.placesViewToggleBtn.addEventListener('click', () => {
        setPlacesViewMode(placesSubMode === 'map' ? 'cards' : 'map');
      });
    }
    if (elements.bagsViewToggleBtn) {
      elements.bagsViewToggleBtn.addEventListener('click', () => {
        setBagsViewMode(bagSubMode === 'ranking' ? 'gallery' : 'ranking');
      });
    }

    elements.btnMapFilterAll.addEventListener('click', () => {
      mapFilter = 'all';
      elements.btnMapFilterAll.classList.add('active');
      elements.btnMapFilterFav.classList.remove('active');
      renderPlacesMapMarkers();
    });

    elements.btnMapFilterFav.addEventListener('click', () => {
      mapFilter = 'fav';
      elements.btnMapFilterFav.classList.add('active');
      elements.btnMapFilterAll.classList.remove('active');
      renderPlacesMapMarkers();
    });

    elements.btnMapRecenter.addEventListener('click', () => {
      recenterPlacesMap();
    });

    // Place Vibe Slider (marks touched on interaction!)
    if (elements.placeVibeInput && elements.placeVibeBadge) {
      elements.placeVibeInput.addEventListener('input', (e) => {
        e.target.dataset.touched = 'true';
        elements.placeVibeBadge.textContent = `${e.target.value}/5`;
        elements.placeVibeBadge.classList.remove('is-unset');
      });
    }

    // Search and Sort
    elements.searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      elements.clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
      renderCurrentView();
    });

    elements.clearSearchBtn.addEventListener('click', () => {
      elements.searchInput.value = '';
      searchQuery = '';
      elements.clearSearchBtn.style.display = 'none';
      renderCurrentView();
      elements.searchInput.focus();
    });

    elements.sortSelect.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderCurrentView();
    });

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
            else closeModal(overlay);
          } else {
            card.style.transform = 'translateY(0)';
            setTimeout(() => { card.style.transition = ''; card.style.transform = ''; }, 210);
          }
        });
      }
    });

    // Escape key closes top open modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const openOverlays = document.querySelectorAll('.modal-overlay.is-open');
      if (openOverlays.length === 0) return;
      const top = openOverlays[openOverlays.length - 1];
      if (top === elements.cameraModal) stopCamera();
      else if (top === elements.coffeeModal) closeCoffeeModal();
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

    // Near Me GPS Quick-Pick
    if (elements.nearMeBtn) {
      elements.nearMeBtn.addEventListener('click', handleNearMeGeolocation);
    }
    if (elements.closeNearbyCafesBtn) {
      elements.closeNearbyCafesBtn.addEventListener('click', () => {
        if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
      });
    }

    // Grain Bag Label Scanner
    if (elements.scanBagLabelBtn) {
      elements.scanBagLabelBtn.addEventListener('click', handleScanBagLabel);
    }
    if (elements.parseBagTextBtn) {
      elements.parseBagTextBtn.addEventListener('click', handleParseManualBagText);
    }

    // Place Name Live Autocomplete & Unified Auto-Fill
    elements.placeNameInput.addEventListener('input', handlePlaceNameInput);
    elements.placeNameInput.addEventListener('keydown', handlePlaceNameKeydown);
    elements.placeNameInput.addEventListener('focus', () => {
      if (currentPlaceSuggestions.length > 0 && elements.placeNameInput.value.trim().length >= 2) {
        elements.placeSuggestionsDropdown.style.display = 'block';
      }
    });
    elements.placeNameInput.addEventListener('blur', () => {
      setTimeout(hidePlaceSuggestions, 180);
    });
    if (elements.autoFillNameBtn) {
      elements.autoFillNameBtn.addEventListener('click', autoFillPlaceFromName);
    }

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
    elements.doodlePhotoBtn.addEventListener('click', generateDoodlePhoto);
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
  // CONTEXT-AWARE FILTER CHIPS
  // ==========================================

  function renderContextFilterChips() {
    let chipsData = [];

    if (currentTab === 'places') {
      chipsData = [
        { label: 'All', val: 'all' },
        { label: '❤️ Loved', val: 'fav' },
        { label: '☀️ Terrace', val: 'Terrace' },
        { label: '🛋️ Cozy', val: 'Cozy' },
        { label: '🏷️ Roaster', val: 'Roaster' },
        { label: '☕ Specialty', val: 'Specialty' }
      ];
    } else if (currentTab === 'bags') {
      chipsData = [
        { label: 'All', val: 'all' },
        { label: '❤️ Loved', val: 'fav' },
        { label: 'Pour Over', val: 'Pour Over' },
        { label: 'Espresso', val: 'Espresso' },
        { label: 'Aeropress', val: 'Aeropress' },
        { label: 'Washed', val: 'Washed' },
        { label: 'Natural', val: 'Natural' }
      ];
    }

    elements.contextFilterChips.innerHTML = chipsData.map(chip => `
      <button class="chip ${activeContextFilter === chip.val ? 'active' : ''}" data-val="${chip.val}">
        ${chip.label}
      </button>
    `).join('');

    elements.contextFilterChips.querySelectorAll('.chip').forEach(btn => {
      btn.addEventListener('click', () => {
        elements.contextFilterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        activeContextFilter = btn.dataset.val;
        renderCurrentView();
      });
    });
  }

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

  function buildGoogleMapsUrl(name, lat, lng, address) {
    const query = encodeURIComponent(name || address || 'Specialty Coffee');
    if (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) {
      return `https://www.google.com/maps/place/${query}/@${Number(lat).toFixed(6)},${Number(lng).toFixed(6)},17z`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, address].filter(Boolean).join(' '))}`;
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

  async function searchPlacesByName(query, signal) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) return [];

    const results = [];
    const seen = new Set();

    const pushUnique = (rawItem) => {
      const item = normalizePlaceResult(rawItem);
      if (!item.name) return;
      const key = `${normalizeSearchToken(item.name)}|${item.lat ? item.lat.toFixed(3) : ''}|${item.lng ? item.lng.toFixed(3) : ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      results.push(item);
    };

    const parsePhotonFeatures = (data) => {
      if (!data || !Array.isArray(data.features)) return;
      data.features.forEach(feat => {
        const p = feat.properties || {};
        const coords = (feat.geometry && feat.geometry.coordinates) || [];
        const name = p.name || p.street || '';
        if (!name) return;

        const osmVal = (p.osm_value || '').toLowerCase();
        const osmKey = (p.osm_key || '').toLowerCase();
        const isCafe = ['cafe', 'coffee', 'bakery', 'tea', 'fast_food', 'restaurant', 'bar', 'roaster'].includes(osmVal)
          || /coffee|caf[ée]|roast|espresso|torr[ée]fact/i.test(name);
        let category = 'Place';
        if (osmVal === 'cafe' || osmVal === 'coffee') category = 'Café';
        else if (osmVal === 'bakery') category = 'Bakery / Café';
        else if (osmVal === 'restaurant') category = 'Restaurant';
        else if (osmKey === 'shop') category = 'Shop';

        const tags = [];
        if (isCafe) tags.push('Specialty');
        if (p.district) tags.push(p.district);
        else if (p.city) tags.push(p.city);

        pushUnique({
          name,
          address: formatPhotonAddress(p),
          lat: coords[1],
          lng: coords[0],
          category,
          isCafe,
          tags
        });
      });
    };

    const parseNominatimItems = (items) => {
      if (!Array.isArray(items)) return;
      items.forEach(n => {
        const addr = n.address || {};
        const extra = n.extratags || {};
        const name = n.name || (n.display_name || '').split(',')[0];
        const isCafe = ['cafe', 'coffee', 'bakery', 'tea', 'bar', 'roaster'].includes(n.type)
          || /coffee|caf[ée]|roast|espresso/i.test(name);
        const tags = [];
        if (isCafe) tags.push('Specialty');
        if (extra.outdoor_seating === 'yes') tags.push('Terrace');
        if (extra.internet_access === 'wlan' || extra.internet_access === 'yes') tags.push('Cozy');
        const area = addr.neighbourhood || addr.suburb || addr.city || addr.town;
        if (area) tags.push(area);

        pushUnique({
          name,
          address: formatNominatimAddress(addr, n.display_name),
          lat: parseFloat(n.lat),
          lng: parseFloat(n.lon),
          category: isCafe ? 'Café' : (n.type || 'Place'),
          isCafe,
          tags
        });
      });
    };

    // Geo-bias params when user tapped Near Me or we have a reference point
    const photonGeoParams = userGeoLocation
      ? `&lat=${userGeoLocation.lat.toFixed(5)}&lon=${userGeoLocation.lng.toFixed(5)}`
      : '';
    const nomGeoParams = userGeoLocation
      ? `&viewbox=${(userGeoLocation.lng - 0.35).toFixed(4)},${(userGeoLocation.lat + 0.25).toFixed(4)},${(userGeoLocation.lng + 0.35).toFixed(4)},${(userGeoLocation.lat - 0.25).toFixed(4)}&bounded=0`
      : '';

    const runPhoton = async (q) => {
      const cafeUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&osm_tag=amenity:cafe&limit=5${photonGeoParams}`;
      const genUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6${photonGeoParams}`;
      const [cafeRes, genRes] = await Promise.allSettled([
        fetch(cafeUrl, { signal }).then(r => (r.ok ? r.json() : null)),
        fetch(genUrl, { signal }).then(r => (r.ok ? r.json() : null))
      ]);
      if (cafeRes.status === 'fulfilled' && cafeRes.value) parsePhotonFeatures(cafeRes.value);
      if (genRes.status === 'fulfilled' && genRes.value) parsePhotonFeatures(genRes.value);
    };

    const runNominatim = async (q) => {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&addressdetails=1&extratags=1&limit=5${nomGeoParams}`;
      const resp = await fetch(nomUrl, { signal, headers: { 'Accept': 'application/json' } });
      if (resp.ok) parseNominatimItems(await resp.json());
    };

    const variants = buildSearchQueryVariants(trimmed);
    const hasCityInQuery = /,/.test(trimmed) || trimmed.split(/\s+/).length >= 3;

    try {
      // 1. Primary query across Photon (café + general)
      await runPhoton(variants[0]);

      // 2. If few results or hyphenated query like "Ko-Lab", try normalized variants + Nominatim in parallel!
      if (results.length < 3) {
        const extraPromises = [runNominatim(variants[0])];
        variants.slice(1, 3).forEach(v => {
          extraPromises.push(runPhoton(v));
          extraPromises.push(runNominatim(v));
        });
        // If user has a recent city (e.g. Morges, Paris) and didn't include one yet, try biased fallback!
        if (!hasCityInQuery && lastKnownCity && !trimmed.toLowerCase().includes(lastKnownCity.toLowerCase())) {
          extraPromises.push(runPhoton(`${variants[0]} ${lastKnownCity}`));
          extraPromises.push(runNominatim(`${variants[0]} ${lastKnownCity}`));
        }
        await Promise.allSettled(extraPromises);
      }
    } catch (e) {
      if (e.name === 'AbortError') return [];
    }

    // Rank: cafés first, then fuzzy normalized match quality, then proximity to userGeoLocation
    const normQ = normalizeSearchToken(trimmed);
    const scoreItem = (item) => {
      let score = item.isCafe ? 40 : 0;
      const normName = normalizeSearchToken(item.name);
      if (normName === normQ) score += 50;
      else if (normName.startsWith(normQ) || normName.includes(normQ)) score += 30;
      else if (normQ.split(' ').every(tok => normName.includes(tok))) score += 20;
      if (userGeoLocation && item.lat != null && item.lng != null) {
        const distKm = haversineMeters(userGeoLocation.lat, userGeoLocation.lng, item.lat, item.lng) / 1000;
        score += Math.max(0, 25 - distKm * 0.4);
      }
      return score;
    };

    results.sort((a, b) => scoreItem(b) - scoreItem(a));
    return results.slice(0, 6);
  }

  // ---- Flow C: 📍 Near Me GPS + Overpass Nearby Cafés ----
  async function fetchNearbyCafesOverpass(lat, lng, radiusMeters = 160) {
    const query = `[out:json][timeout:8];(node["amenity"="cafe"](around:${radiusMeters},${lat},${lng});way["amenity"="cafe"](around:${radiusMeters},${lat},${lng});node["shop"="coffee"](around:${radiusMeters},${lat},${lng});node["craft"="roaster"](around:${radiusMeters},${lat},${lng}););out center 12;`;
    const resp = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!data || !Array.isArray(data.elements)) return [];

    const places = [];
    const seen = new Set();
    data.elements.forEach(el => {
      const tags = el.tags || {};
      const name = tags.name || tags.brand || '';
      if (!name) return;
      const pLat = el.lat != null ? el.lat : (el.center && el.center.lat);
      const pLng = el.lon != null ? el.lon : (el.center && el.center.lon);
      if (pLat == null || pLng == null) return;

      const key = normalizeSearchToken(name);
      if (seen.has(key)) return;
      seen.add(key);

      const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
      const city = [tags['addr:postcode'], tags['addr:city']].filter(Boolean).join(' ').trim();
      const addr = [street, city].filter(Boolean).join(', ');
      const extraTags = ['Specialty'];
      if (tags.outdoor_seating === 'yes') extraTags.push('Terrace');
      if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') extraTags.push('Wi-Fi');
      if (tags.craft === 'roaster' || /roast|torr[ée]fact/i.test(name)) extraTags.push('Roaster');

      places.push({
        name,
        address: addr,
        lat: pLat,
        lng: pLng,
        distance: haversineMeters(lat, lng, pLat, pLng),
        tags: extraTags
      });
    });

    places.sort((a, b) => a.distance - b.distance);
    return places.slice(0, 6);
  }

  async function handleNearMeGeolocation() {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported in this browser 📍');
      return;
    }

    const btn = elements.nearMeBtn;
    const origText = btn ? btn.textContent : '📍 Near me';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Locating...';
    }
    setAutofillBanner('📡 Getting your GPS position...', 'loading');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        userGeoLocation = { lat, lng };

        try {
          const [revRes, nearbyRes] = await Promise.allSettled([
            reverseGeocodeCoords(lat, lng),
            fetchNearbyCafesOverpass(lat, lng, 160).then(list =>
              list.length > 0 ? list : fetchNearbyCafesOverpass(lat, lng, 420)
            )
          ]);

          const rev = revRes.status === 'fulfilled' ? revRes.value : null;
          const nearby = nearbyRes.status === 'fulfilled' ? nearbyRes.value : [];

          if (rev && rev.address) {
            elements.placeLocationInput.value = rev.address;
            flashAutofilledField(elements.placeLocationInput);
            rememberCityFromAddress(rev.address);
          }
          if (elements.placeLatInput) elements.placeLatInput.value = lat.toFixed(6);
          if (elements.placeLngInput) elements.placeLngInput.value = lng.toFixed(6);

          if (nearby.length > 0 && elements.nearbyCafesBox && elements.nearbyCafesList) {
            elements.nearbyCafesTitle.textContent = `📍 ${nearby.length} café${nearby.length > 1 ? 's' : ''} near you — tap to fill`;
            elements.nearbyCafesList.innerHTML = nearby.map((cafe, idx) => `
              <button type="button" class="nearby-cafe-item" data-nearby-idx="${idx}">
                <div>
                  <div class="nearby-cafe-name">☕ ${escapeHtml(cafe.name)}</div>
                  ${cafe.address ? `<div class="nearby-cafe-sub">${escapeHtml(cafe.address)}</div>` : ''}
                </div>
                <span class="nearby-cafe-dist">${cafe.distance}m</span>
              </button>
            `).join('');

            elements.nearbyCafesList.querySelectorAll('.nearby-cafe-item').forEach(itemBtn => {
              itemBtn.addEventListener('click', () => {
                const cafe = nearby[parseInt(itemBtn.dataset.nearbyIdx, 10)];
                if (!cafe) return;
                applyPlaceAutofill({
                  name: cafe.name,
                  address: cafe.address || (rev ? rev.address : ''),
                  lat: cafe.lat,
                  lng: cafe.lng,
                  tags: cafe.tags
                }, { overwriteName: true, overwriteAddress: true, setMapsUrl: true });
                elements.nearbyCafesBox.style.display = 'none';
              });
            });

            elements.nearbyCafesBox.style.display = 'flex';
            setAutofillBanner(`📍 Found ${nearby.length} cafés nearby! Tap one or keep typing.`, 'success');
          } else {
            if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
            setAutofillBanner('📍 Address filled from GPS — type the café name above (searches now prioritize your area!).', 'success');
          }
        } catch (err) {
          console.warn('Near me lookup error:', err);
          setAutofillBanner('📍 GPS locked! Type the café name to search nearby.', 'warn');
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
          }
        }
      },
      (err) => {
        if (btn) {
          btn.disabled = false;
          btn.textContent = origText;
        }
        const msg = err.code === 1
          ? 'Location permission denied — allow GPS or paste a Google Maps link.'
          : 'Could not get GPS signal — try again or paste a Google Maps link.';
        setAutofillBanner(msg, 'warn');
        showToast('Location unavailable 📍');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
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
          data.address || elements.placeLocationInput.value.trim()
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

  // ---- Flow A: Google Maps URL Paste / Extract ----
  async function handleMapsUrlAutofill(force = false) {
    const url = elements.mapsUrlInput.value.trim();
    if (!url) {
      if (force) showToast('Paste a Google Maps link first 📍');
      return;
    }
    if (!force && url === lastResolvedMapsUrl) return;
    lastResolvedMapsUrl = url;

    const btn = elements.autoFillNameBtn;
    const origBtnText = btn ? btn.textContent : '✨ Find';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳';
    }
    setAutofillBanner('🔍 Reading Google Maps link...', 'loading');

    try {
      const isShortLink = /(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google)/i.test(url);

      let name = parseGoogleMapsUrl(url);
      let coords = extractCoordinatesFromMapsUrl(url);
      let address = null;
      let image = null;
      let tags = ['Specialty'];

      if (name && name.includes(',')) {
        const parts = name.split(',').map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2 && /\d/.test(parts.slice(1).join(' '))) {
          name = parts[0];
          address = parts.slice(1).join(', ');
        }
      }

      const serverData = await resolveMapsViaServer(url);
      if (serverData) {
        if (serverData.name) name = serverData.name;
        if (serverData.address) address = serverData.address;
        if (serverData.lat != null && serverData.lng != null) {
          coords = { lat: serverData.lat, lng: serverData.lng };
        }
        if (serverData.image) image = serverData.image;
        if (serverData.category && /torréfact|roast/i.test(serverData.category)) {
          tags.push('Roaster');
        }
      }

      if (coords && (!address || !name)) {
        const rev = await reverseGeocodeCoords(coords.lat, coords.lng);
        if (rev) {
          if (!address && rev.address) address = rev.address;
          if (!name && rev.name) name = rev.name;
          if (rev.tags) tags = [...tags, ...rev.tags];
        }
      }

      if (name && (!address || !coords)) {
        const matches = await searchPlacesByName(name);
        if (matches.length > 0) {
          const best = matches[0];
          if (!address && best.address) address = best.address;
          if (!coords && best.lat != null && best.lng != null) {
            coords = { lat: best.lat, lng: best.lng };
          }
          if (best.tags) tags = [...tags, ...best.tags];
        }
      }

      if (name || address || coords) {
        applyPlaceAutofill({
          name,
          address,
          lat: coords ? coords.lat : null,
          lng: coords ? coords.lng : null,
          image,
          tags
        }, {
          overwriteName: true,
          overwriteAddress: true,
          setMapsUrl: false
        });
      } else if (isShortLink) {
        setAutofillBanner('Short link detected — type the café name above to auto-fill address & GPS!', 'warn');
        elements.placeNameInput.focus();
      } else {
        setAutofillBanner('Link pasted! Type the café name above to auto-fill address.', 'warn');
      }
    } catch (e) {
      console.warn('Maps autofill error:', e);
      setAutofillBanner('Could not parse this link. Try typing the café name instead.', 'warn');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origBtnText;
      }
    }
  }

  function updateMapsLinkedPill() {
    if (!elements.mapsLinkedPill) return;
    const hasLink = Boolean(elements.mapsUrlInput && elements.mapsUrlInput.value.trim());
    elements.mapsLinkedPill.style.display = hasLink ? 'inline-block' : 'none';
  }

  // ---- Flow B: Place Name Live Autocomplete & Auto-Fill ----
  function handlePlaceNameInput() {
    const query = elements.placeNameInput.value.trim();
    clearTimeout(placeSearchTimeout);

    if (/^https?:\/\/.*(?:google\.|goo\.gl|g\.co|share\.google)/i.test(query)) {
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
        <div class="place-suggestion-status">🔍 Searching "${escapeHtml(query)}"...</div>
      `;
      elements.placeSuggestionsDropdown.style.display = 'block';

      const matches = await searchPlacesByName(query, activeSearchController.signal);
      if (elements.placeNameInput.value.trim() !== query) return;

      currentPlaceSuggestions = matches;
      highlightedSuggestionIdx = -1;
      renderPlaceSuggestions();
    }, 280);
  }

  function renderPlaceSuggestions() {
    const dd = elements.placeSuggestionsDropdown;
    if (!dd) return;

    if (!currentPlaceSuggestions || currentPlaceSuggestions.length === 0) {
      dd.innerHTML = `
        <div class="place-suggestion-status">No places found — try adding the city (e.g. "${escapeHtml(elements.placeNameInput.value.trim())} Paris")</div>
      `;
      dd.style.display = 'block';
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
      } else if (elements.placeNameInput.value.trim().length >= 2 && !elements.placeLocationInput.value.trim()) {
        e.preventDefault();
        autoFillPlaceFromName();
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
  // LEAFLET INTERACTIVE MAP (OpenStreetMap — Free, No API Key!)
  // ==========================================

  function initOrUpdatePlacesMap() {
    if (typeof L === 'undefined') {
      console.warn('Leaflet not loaded yet');
      return;
    }

    if (!placesMap) {
      placesMap = L.map('placesMapLeaflet', {
        zoomControl: true,
        scrollWheelZoom: true,
        tap: true
      }).setView([48.865, 2.345], 13);

      // Standard OpenStreetMap tiles: 100% free, zero API key required,
      // styled with a warm cream pastel filter in CSS (.leaflet-tile-pane)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19
      }).addTo(placesMap);

      placesMarkerGroup = L.layerGroup().addTo(placesMap);
    }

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

    const allPlaces = logs.filter(l => l.entryType === 'place');
    const favPlaces = allPlaces.filter(l => l.favorite);

    if (elements.mapCountAll) elements.mapCountAll.textContent = allPlaces.length;
    if (elements.mapCountFav) elements.mapCountFav.textContent = favPlaces.length;

    const placesToShow = mapFilter === 'fav' ? favPlaces : allPlaces;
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

        const markerHtml = `
          <div class="kawaii-map-marker" title="${escapeHtml(place.name)}">
            <div class="kawaii-pin-bubble ${place.favorite ? 'is-fav' : ''}">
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

        const photoSrc = place.photo || getDefaultSVG(false);
        const mapsUrl = place.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + (place.location || ''))}`;

        const popupContent = document.createElement('div');
        popupContent.className = 'map-popup-card';
        popupContent.innerHTML = `
          <div class="map-popup-photo-wrap">
            <img src="${photoSrc}" alt="${escapeHtml(place.name)}">
            ${place.rating != null ? `<div class="map-popup-badge-rating">★ ${place.rating.toFixed(1)}</div>` : ''}
          </div>
          <div class="map-popup-body">
            <h4 class="map-popup-title">${escapeHtml(place.name)}</h4>
            <div class="map-popup-loc">📍 ${escapeHtml(place.location || 'Specialty Coffee')}</div>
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
      placesMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
    } else {
      placesMap.setView([48.865, 2.345], 13);
    }
  }

  function recenterPlacesMap() {
    if (!placesMap) return;
    const allPlaces = logs.filter(l => l.entryType === 'place');
    const validLatLngs = [];
    allPlaces.forEach(p => {
      let lat = p.lat || (extractCoordinatesFromMapsUrl(p.mapsUrl) || {}).lat;
      let lng = p.lng || (extractCoordinatesFromMapsUrl(p.mapsUrl) || {}).lng;
      if (lat && lng) validLatLngs.push([lat, lng]);
    });

    if (validLatLngs.length > 0) {
      placesMap.fitBounds(L.latLngBounds(validLatLngs), { padding: [50, 50], maxZoom: 15 });
    } else {
      placesMap.setView([48.865, 2.345], 13);
    }
  }

  // ==========================================
  // RENDER CONTROLLERS
  // ==========================================

  function renderAll() {
    renderBadgeCounts();
    renderContextFilterChips();
    renderCurrentView();
  }

  function renderCurrentView() {
    if (currentTab === 'places') {
      renderPlaces();
    } else if (currentTab === 'bags') {
      if (bagSubMode === 'ranking') renderBagsRanking();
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

    // Context filter chip
    if (activeContextFilter === 'fav') {
      filtered = filtered.filter(l => l.favorite);
    } else if (activeContextFilter !== 'all') {
      const term = activeContextFilter.toLowerCase();
      filtered = filtered.filter(l => {
        const m = (l.brewMethod || '').toLowerCase();
        const p = (l.process || '').toLowerCase();
        const tags = (l.tags || []).join(' ').toLowerCase();
        // Match both English and legacy French tags cleanly
        if (term === 'terrace') return tags.includes('terrace') || tags.includes('terrasse');
        if (term === 'roaster') return tags.includes('roaster') || tags.includes('torréfacteur');
        if (term === 'washed') return p.includes('washed') || p.includes('lavé');
        if (term === 'natural') return p.includes('natural') || p.includes('naturel');
        return m.includes(term) || p.includes(term) || tags.includes(term);
      });
    }

    // Search Query
    if (searchQuery) {
      filtered = filtered.filter(l => {
        const haystack = [
          l.name, l.cafeName, l.roaster, l.location, l.origin, l.notes, ...(l.tags || [])
        ].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(searchQuery);
      });
    }

    // Favorites Only
    if (onlyFavorites) {
      filtered = filtered.filter(l => l.favorite);
    }

    // Sorting
    filtered.sort((a, b) => {
      switch (currentSort) {
        case 'rating-desc':
          return (b.rating || 0) - (a.rating || 0) || new Date(b.date) - new Date(a.date);
        case 'date-desc':
          return new Date(b.date) - new Date(a.date);
        case 'name-asc':
          return (a.name || '').localeCompare(b.name || '');
        default:
          return 0;
      }
    });

    return filtered;
  }

  // View 1: Places
  function renderPlaces() {
    const allPlaces = logs.filter(l => l.entryType === 'place');
    const favPlaces = allPlaces.filter(l => l.favorite);
    if (elements.mapCountAll) elements.mapCountAll.textContent = allPlaces.length;
    if (elements.mapCountFav) elements.mapCountFav.textContent = favPlaces.length;

    if (placesSubMode === 'map') {
      renderPlacesMapMarkers();
      return;
    }

    const items = getFilteredAndSortedLogs().filter(l => l.entryType === 'place');
    elements.placesGrid.innerHTML = '';

    if (items.length === 0) {
      const hasAnyPlace = allPlaces.length > 0;
      const activeDesc = [
        activeContextFilter !== 'all' ? (activeContextFilter === 'fav' ? 'Loved' : activeContextFilter) : '',
        searchQuery ? `"${searchQuery}"` : ''
      ].filter(Boolean).join(' + ');

      elements.placesGrid.innerHTML = hasAnyPlace ? `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🔍</div>
          <h3 class="empty-title">No matches${activeDesc ? ` for ${escapeHtml(activeDesc)}` : ''}</h3>
          <p class="empty-desc">You have ${allPlaces.length} place${allPlaces.length > 1 ? 's' : ''} saved — clear your filter or search to see them.</p>
          <div class="empty-actions">
            <button class="btn btn-secondary btn-pill" id="emptyResetPlaceFiltersBtn">Reset filters</button>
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

    items.forEach((place, idx) => {
      const card = createPlaceCard(place);
      card.style.animationDelay = `${Math.min(idx * 35, 280)}ms`;
      elements.placesGrid.appendChild(card);
    });
  }

  function resetSearchAndFilters() {
    searchQuery = '';
    activeContextFilter = 'all';
    if (elements.searchInput) elements.searchInput.value = '';
    if (elements.clearSearchBtn) elements.clearSearchBtn.style.display = 'none';
    renderContextFilterChips();
    renderCurrentView();
  }

  // View 2A: Grains Cards
  function renderBags() {
    const allBags = logs.filter(l => l.entryType === 'bag');
    const items = getFilteredAndSortedLogs().filter(l => l.entryType === 'bag');
    elements.bagsGrid.innerHTML = '';

    if (items.length === 0) {
      const hasAnyBag = allBags.length > 0;
      const activeDesc = [
        activeContextFilter !== 'all' ? (activeContextFilter === 'fav' ? 'Loved' : activeContextFilter) : '',
        searchQuery ? `"${searchQuery}"` : ''
      ].filter(Boolean).join(' + ');

      elements.bagsGrid.innerHTML = hasAnyBag ? `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🔍</div>
          <h3 class="empty-title">No matches${activeDesc ? ` for ${escapeHtml(activeDesc)}` : ''}</h3>
          <p class="empty-desc">You have ${allBags.length} grain${allBags.length > 1 ? 's' : ''} saved — reset filters to view them all.</p>
          <div class="empty-actions">
            <button class="btn btn-secondary btn-pill" id="emptyResetBagFiltersBtn">Reset filters</button>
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

  function createPlaceCard(place) {
    const card = document.createElement('article');
    card.className = 'place-card';
    card.dataset.id = place.id;

    const mapsLink = place.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + (place.location || ''))}`;
    const tagsHtml = (place.tags || []).slice(0, 2).map(t => `<span class="tag-pill tag-flavor">${escapeHtml(t)}</span>`).join('');
    const ratingHtml = place.rating != null
      ? `<div class="card-rating-badge">★ ${place.rating.toFixed(1)}</div>`
      : '';

    card.innerHTML = `
      <div class="card-photo-box">
        <img src="${place.photo || getDefaultSVG(false)}" alt="${escapeHtml(place.name)}" loading="lazy">
        <button class="card-fav-btn" data-action="toggle-fav" aria-label="${place.favorite ? 'Remove from favorites' : 'Add to favorites'}">
          ${place.favorite ? '❤️' : '🤍'}
        </button>
        ${ratingHtml}
      </div>

      <div class="place-card-body">
        <h3 class="place-card-title text-truncate">${escapeHtml(place.name)}</h3>
        <div class="place-card-loc text-truncate">
          <span>📍</span>
          <span class="text-truncate">${escapeHtml(place.location || 'Specialty Coffee')}</span>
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

    const photoSrc = isCutout ? (log.cutoutPhoto || log.photo) : (log.photo || getDefaultSVG(isBag));
    elements.detailPhoto.src = photoSrc;
    elements.detailPhotoWrapper.classList.toggle('is-cutout', !!isCutout);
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
      const hasLoc = Boolean(log.location && log.location.trim());
      if (elements.detailLocation) {
        elements.detailLocation.textContent = log.location || '';
        elements.detailLocation.style.display = hasLoc ? 'inline' : 'none';
      }
      if (elements.detailLocBullet) {
        elements.detailLocBullet.style.display = hasLoc ? 'inline' : 'none';
      }
      if (log.mapsUrl) {
        elements.detailMapsLink.href = log.mapsUrl;
      } else {
        const q = encodeURIComponent(`${log.name} ${log.location || ''}`);
        elements.detailMapsLink.href = `https://www.google.com/maps/search/?api=1&query=${q}`;
      }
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
    isCurrentPhotoCutout = false;
    elements.cutoutActiveBadge.style.display = 'none';

    currentPlaceSuggestions = [];
    highlightedSuggestionIdx = -1;
    isMapsUrlAutoFilled = false;
    lastResolvedMapsUrl = '';
    if (elements.placeLatInput) elements.placeLatInput.value = '';
    if (elements.placeLngInput) elements.placeLngInput.value = '';

    // Progressive disclosure: collapse optional sections cleanly on open
    if (elements.grainExtractionToggle) elements.grainExtractionToggle.open = false;
    if (elements.grainSensoryToggle) elements.grainSensoryToggle.open = false;
    if (elements.extraDetailsToggle) elements.extraDetailsToggle.open = false;
    if (elements.applyAvgScoreBtn) elements.applyAvgScoreBtn.style.display = 'none';
    if (elements.nearbyCafesBox) elements.nearbyCafesBox.style.display = 'none';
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
        elements.placeLocationInput.value = existingLog.location || '';
        elements.mapsUrlInput.value = existingLog.mapsUrl || '';
        lastResolvedMapsUrl = existingLog.mapsUrl || '';
        updateMapsLinkedPill();
        elements.placeDrinksInput.value = existingLog.drinksTasted || '';
        if (elements.placeLatInput && existingLog.lat != null) elements.placeLatInput.value = existingLog.lat;
        if (elements.placeLngInput && existingLog.lng != null) elements.placeLngInput.value = existingLog.lng;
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

      if (existingLog.cutoutPhoto) {
        setPreviewPhoto(existingLog.cutoutPhoto, true);
      } else if (existingLog.photo) {
        setPreviewPhoto(existingLog.photo, false);
      } else {
        clearPhotoPreview();
      }
    } else {
      editingLogId = null;
      setEntryType(defaultType);
      elements.entryId.value = '';
      elements.dateInput.value = getTodayDateString();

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
      photo: elements.photoDataUrl.value || getDefaultSVG(type === 'bag'),
      isCutout: isCurrentPhotoCutout
    };

    if (isCurrentPhotoCutout) {
      logData.cutoutPhoto = elements.photoDataUrl.value;
    }

    if (type === 'place') {
      logData.mapsUrl = elements.mapsUrlInput.value.trim();
      logData.drinksTasted = elements.placeDrinksInput.value.trim();
      logData.vibeRating = (elements.placeVibeInput && elements.placeVibeInput.dataset.touched === 'true')
        ? parseInt(elements.placeVibeInput.value, 10)
        : null;
      logData.brewMethod = 'Specialty Coffee';
      rememberCityFromAddress(location);

      const latFromInput = parseFloat(elements.placeLatInput ? elements.placeLatInput.value : '');
      const lngFromInput = parseFloat(elements.placeLngInput ? elements.placeLngInput.value : '');
      if (!isNaN(latFromInput) && !isNaN(lngFromInput)) {
        logData.lat = latFromInput;
        logData.lng = lngFromInput;
      } else {
        const coords = extractCoordinatesFromMapsUrl(logData.mapsUrl);
        if (coords) {
          logData.lat = coords.lat;
          logData.lng = coords.lng;
        }
      }
    } else {
      logData.roaster = roaster;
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

  function setPreviewPhoto(dataUrl, isCutout = false) {
    elements.photoPreviewImg.src = dataUrl;
    elements.photoPreviewImg.style.display = 'block';
    elements.photoPlaceholder.style.display = 'none';
    elements.photoDataUrl.value = dataUrl;
    elements.removePhotoBtn.style.display = 'inline-flex';
    isCurrentPhotoCutout = isCutout;
    elements.isCutoutInput.value = isCutout ? 'true' : 'false';

    elements.cutoutActiveBadge.style.display = isCutout ? 'block' : 'none';

    if (currentEntryType === 'bag') {
      elements.openCutoutStudioBtn.style.display = 'inline-flex';
    }
  }

  function clearPhotoPreview() {
    elements.photoPreviewImg.src = '';
    elements.photoPreviewImg.style.display = 'none';
    elements.photoPlaceholder.style.display = 'block';
    elements.photoDataUrl.value = '';
    elements.removePhotoBtn.style.display = 'none';
    elements.openCutoutStudioBtn.style.display = 'none';
    elements.cutoutActiveBadge.style.display = 'none';
    isCurrentPhotoCutout = false;
  }

  function removePhoto() {
    clearPhotoPreview();
  }

  function generateDoodlePhoto() {
    const isBag = currentEntryType === 'bag';
    const doodle = isBag ? window.SAMPLE_COFFEES[1].photo : window.SAMPLE_COFFEES[2].photo;
    setPreviewPhoto(doodle, isBag);
    showToast('Doodle generated! 🎨');
  }

  function handleFileUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    compressAndProcessImage(file, (dataUrl) => {
      setPreviewPhoto(dataUrl, false);
      showToast('Photo loaded 📷');
      if (currentEntryType === 'bag') {
        setTimeout(() => {
          if (confirm('Cut out the coffee bag background into a sticker?')) {
            openCutoutStudio();
          }
        }, 300);
      }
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
    setPreviewPhoto(dataUrl, false);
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
