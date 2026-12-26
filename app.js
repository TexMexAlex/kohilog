// app.js - KohiLog Application Logic (Kawaii Mascot, Context Filters, Mes Cafés Ranking, Extraction Recipes)

(function() {
  'use strict';

  // Global State
  let logs = [];
  let currentTab = 'all'; // 'all', 'places', 'bags', 'stats'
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

  // DOM Elements Cache
  const elements = {
    // Nav & Tabs
    navTabs: document.querySelectorAll('.nav-tab'),
    viewSections: document.querySelectorAll('.view-section'),
    totalAllBadge: document.getElementById('totalAllBadge'),
    totalPlacesBadge: document.getElementById('totalPlacesBadge'),
    totalBagsBadge: document.getElementById('totalBagsBadge'),
    statAvgRating: document.getElementById('statAvgRating'),
    statFavoriteCafe: document.getElementById('statFavoriteCafe'),
    statBagsCount: document.getElementById('statBagsCount'),
    mascotBtn: document.getElementById('mascotBtn'),

    // Toolbar
    filterToolbar: document.getElementById('filterToolbar'),
    chipsScrollWrap: document.getElementById('chipsScrollWrap'),
    contextFilterChips: document.getElementById('contextFilterChips'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    sortSelect: document.getElementById('sortSelect'),
    favFilterBtn: document.getElementById('favFilterBtn'),

    // Views
    allGrid: document.getElementById('allGrid'),
    placesGrid: document.getElementById('placesGrid'),
    placesMapView: document.getElementById('placesMapView'),
    placesMapLeaflet: document.getElementById('placesMapLeaflet'),
    btnPlacesModeCards: document.getElementById('btnPlacesModeCards'),
    btnPlacesModeMap: document.getElementById('btnPlacesModeMap'),
    btnMapFilterAll: document.getElementById('btnMapFilterAll'),
    btnMapFilterFav: document.getElementById('btnMapFilterFav'),
    btnMapRecenter: document.getElementById('btnMapRecenter'),
    mapCountAll: document.getElementById('mapCountAll'),
    mapCountFav: document.getElementById('mapCountFav'),
    bagsGrid: document.getElementById('bagsGrid'),
    bagsRankingLeaderboard: document.getElementById('bagsRankingLeaderboard'),
    btnModeGallery: document.getElementById('btnModeGallery'),
    btnModeRanking: document.getElementById('btnModeRanking'),
    emptyState: document.getElementById('emptyState'),
    emptyAddBtn: document.getElementById('emptyAddBtn'),
    quickAddPlaceBtn: document.getElementById('quickAddPlaceBtn'),
    quickAddBagBtn: document.getElementById('quickAddBagBtn'),

    // Stats View
    statsTotalLogs: document.getElementById('statsTotalLogs'),
    statsTotalPlaces: document.getElementById('statsTotalPlaces'),
    statsTotalBags: document.getElementById('statsTotalBags'),
    statsScoreAverage: document.getElementById('statsScoreAverage'),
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
    extractMapsBtn: document.getElementById('extractMapsBtn'),
    searchMapsBtn: document.getElementById('searchMapsBtn'),
    placeNameInput: document.getElementById('placeNameInput'),
    autoFillNameBtn: document.getElementById('autoFillNameBtn'),
    placeSuggestionsDropdown: document.getElementById('placeSuggestionsDropdown'),
    placeAutofillBanner: document.getElementById('placeAutofillBanner'),
    placeAutofillText: document.getElementById('placeAutofillText'),
    mapsLinkedPill: document.getElementById('mapsLinkedPill'),
    mapsOptionalDetails: document.getElementById('mapsOptionalDetails'),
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

    // Photo Fields
    photoSectionLabel: document.getElementById('photoSectionLabel'),
    photoBadgeTag: document.getElementById('photoBadgeTag'),
    photoPreviewImg: document.getElementById('photoPreviewImg'),
    photoPlaceholder: document.getElementById('photoPlaceholder'),
    photoPlaceholderTitle: document.getElementById('photoPlaceholderTitle'),
    photoPlaceholderSub: document.getElementById('photoPlaceholderSub'),
    cutoutActiveBadge: document.getElementById('cutoutActiveBadge'),
    startCameraBtn: document.getElementById('startCameraBtn'),
    filePhotoInput: document.getElementById('filePhotoInput'),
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
    beansRatingSelector: document.getElementById('beansRatingSelector'),
    ratingLabelText: document.getElementById('ratingLabelText'),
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
    detailLocation: document.getElementById('detailLocation'),
    detailMapsLink: document.getElementById('detailMapsLink'),
    detailDrinksBox: document.getElementById('detailDrinksBox'),
    detailDrinksText: document.getElementById('detailDrinksText'),
    detailExtractionBox: document.getElementById('detailExtractionBox'),
    detailRatioPill: document.getElementById('detailRatioPill'),
    detailRecipeGrid: document.getElementById('detailRecipeGrid'),
    detailSensoryPillsRow: document.getElementById('detailSensoryPillsRow'),
    detailTasteScore: document.getElementById('detailTasteScore'),
    detailAromaScore: document.getElementById('detailAromaScore'),
    detailMetaPills: document.getElementById('detailMetaPills'),
    detailFlavorBars: document.getElementById('detailFlavorBars'),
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
    detailTagsList: document.getElementById('detailTagsList'),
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
    footerBackupBtn: document.getElementById('footerBackupBtn'),
    footerResetBtn: document.getElementById('footerResetBtn'),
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
          showToast('Installation de KohiLog en cours ! 📲☕');
        }
        deferredInstallPrompt = null;
        elements.installPwaBtn.style.display = 'none';
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (elements.installPwaBtn) elements.installPwaBtn.style.display = 'none';
      showToast('KohiLog est installé sur votre téléphone ! 🎉☕');
    });

    // Subtle offline/online notifications
    window.addEventListener('offline', () => {
      showToast('Mode hors-ligne actif — vos cafés restent enregistrés en local ✈️☕');
    });
    window.addEventListener('online', () => {
      showToast('Connexion retrouvée ! 📶✨');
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
      const placesTab = document.querySelector('.nav-tab[data-tab="places"]');
      if (placesTab) placesTab.click();
      if (elements.btnPlacesModeMap) elements.btnPlacesModeMap.click();
    }

    // Clean query string so refreshing doesn't re-trigger shortcut
    if (window.history && window.history.replaceState) {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }

  // Load Data from IndexedDB
  async function loadInitialData() {
    try {
      logs = await window.coffeeDB.getAll();
      if (!logs || logs.length === 0) {
        console.log('Seeding initial coffee places and bags...');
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
      showToast('Moka vous envoie plein d\'amour et de bon café ! (◕‿◕)♡');
      setTimeout(() => elements.mascotBtn.classList.remove('wobble'), 600);
    });

    // Nav Tabs Switching
    elements.navTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        elements.navTabs.forEach(t => t.classList.remove('active'));
        elements.viewSections.forEach(s => s.classList.remove('active'));

        tab.classList.add('active');
        currentTab = tab.dataset.tab;
        activeContextFilter = 'all'; // Reset sub-filter on tab change

        const targetView = document.getElementById(`view-${currentTab}`);
        if (targetView) targetView.classList.add('active');

        // Hide toolbar on stats view
        if (currentTab === 'stats') {
          elements.filterToolbar.style.display = 'none';
          elements.chipsScrollWrap.style.display = 'none';
          renderStats();
        } else {
          elements.filterToolbar.style.display = 'flex';
          elements.chipsScrollWrap.style.display = 'block';
          renderContextFilterChips();
          renderCurrentView();
        }
      });
    });

    // Specialty Coffee Places Sub-mode switcher (Cartes vs Carte Interactive)
    elements.btnPlacesModeCards.addEventListener('click', () => {
      placesSubMode = 'cards';
      elements.btnPlacesModeCards.classList.add('active');
      elements.btnPlacesModeMap.classList.remove('active');
      elements.placesGrid.style.display = 'grid';
      elements.placesMapView.style.display = 'none';
      renderPlaces();
    });

    elements.btnPlacesModeMap.addEventListener('click', () => {
      placesSubMode = 'map';
      elements.btnPlacesModeMap.classList.add('active');
      elements.btnPlacesModeCards.classList.remove('active');
      elements.placesGrid.style.display = 'none';
      elements.placesMapView.style.display = 'flex';
      initOrUpdatePlacesMap();
    });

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

    // Place Ambiance Slider
    if (elements.placeVibeInput && elements.placeVibeBadge) {
      elements.placeVibeInput.addEventListener('input', (e) => {
        elements.placeVibeBadge.textContent = `${e.target.value}/5`;
      });
    }

    // Mes Cafés Sub-mode switcher (Galerie vs Classement)
    elements.btnModeGallery.addEventListener('click', () => {
      bagSubMode = 'gallery';
      elements.btnModeGallery.classList.add('active');
      elements.btnModeRanking.classList.remove('active');
      elements.bagsGrid.style.display = 'grid';
      elements.bagsRankingLeaderboard.style.display = 'none';
      renderBags();
    });

    elements.btnModeRanking.addEventListener('click', () => {
      bagSubMode = 'ranking';
      elements.btnModeRanking.classList.add('active');
      elements.btnModeGallery.classList.remove('active');
      elements.bagsGrid.style.display = 'none';
      elements.bagsRankingLeaderboard.style.display = 'flex';
      renderBagsRanking();
    });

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

    elements.favFilterBtn.addEventListener('click', () => {
      onlyFavorites = !onlyFavorites;
      elements.favFilterBtn.classList.toggle('active', onlyFavorites);
      elements.favFilterBtn.querySelector('.heart-icon').textContent = onlyFavorites ? '❤️' : '🤍';
      renderCurrentView();
    });

    // Ratio Auto Calculator
    elements.extractDoseInput.addEventListener('input', updateLiveRatio);
    elements.extractWaterInput.addEventListener('input', updateLiveRatio);

    // Taste & Aroma Range inputs
    elements.ratingTaste.addEventListener('input', (e) => {
      elements.tasteValueBadge.textContent = parseFloat(e.target.value).toFixed(1);
    });
    elements.ratingAroma.addEventListener('input', (e) => {
      elements.aromaValueBadge.textContent = parseFloat(e.target.value).toFixed(1);
    });

    // Open Modals
    elements.openNewEntryBtn.addEventListener('click', () => openCoffeeModal(null, currentTab === 'bags' ? 'bag' : 'place'));
    elements.emptyAddBtn.addEventListener('click', () => openCoffeeModal(null, 'place'));
    elements.quickAddPlaceBtn.addEventListener('click', () => openCoffeeModal(null, 'place'));
    elements.quickAddBagBtn.addEventListener('click', () => openCoffeeModal(null, 'bag'));

    // Close Modals
    elements.closeCoffeeModalBtn.addEventListener('click', closeCoffeeModal);
    elements.cancelCoffeeBtn.addEventListener('click', closeCoffeeModal);
    elements.closeDetailModalBtn.addEventListener('click', () => closeModal(elements.detailModal));
    elements.closeCameraBtn.addEventListener('click', stopCamera);
    elements.closeDataModalBtn.addEventListener('click', () => closeModal(elements.dataModal));

    // Data Modal Triggers
    elements.openDataModalBtn.addEventListener('click', () => openModal(elements.dataModal));
    elements.footerBackupBtn.addEventListener('click', () => openModal(elements.dataModal));
    elements.footerResetBtn.addEventListener('click', reloadDefaultSamples);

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
    elements.extractMapsBtn.addEventListener('click', () => handleMapsUrlAutofill(true));
    elements.searchMapsBtn.addEventListener('click', openGoogleMapsSearch);

    // Place Name Live Autocomplete & Auto-Fill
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

    // Sliders
    ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
      const slider = elements[`slider${trait}`];
      const val = elements[`val${trait}`];
      if (slider && val) {
        slider.addEventListener('input', () => {
          val.textContent = slider.value;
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
      if (confirm(`Voulez-vous vraiment supprimer "${activeDetailLog.name}" ?`)) {
        await window.coffeeDB.delete(activeDetailLog.id);
        logs = logs.filter(l => l.id !== activeDetailLog.id);
        closeModal(elements.detailModal);
        renderAll();
        showToast('Entrée supprimée du carnet');
      }
    });

    // Backup & Data
    elements.exportJsonBtn.addEventListener('click', exportCoffeeJournal);
    elements.importJsonInput.addEventListener('change', importCoffeeJournal);
    elements.reloadSampleBtn.addEventListener('click', reloadDefaultSamples);
    elements.clearAllDataBtn.addEventListener('click', clearAllData);
  }

  // ==========================================
  // CONTEXT-AWARE FILTER CHIPS (Fix sub-menus)
  // ==========================================

  function renderContextFilterChips() {
    let chipsData = [];

    if (currentTab === 'all') {
      chipsData = [
        { label: 'Tous les logs', val: 'all' },
        { label: '🫘 Mes Cafés uniquement', val: 'bag' },
        { label: '☕ Specialty Coffee', val: 'place' },
        { label: '❤️ Coups de cœur', val: 'fav' }
      ];
    } else if (currentTab === 'places') {
      chipsData = [
        { label: 'Tous les Specialty Coffees', val: 'all' },
        { label: '☀️ Terrasse', val: 'Terrasse' },
        { label: '🛋️ Cozy & Wi-Fi', val: 'Cozy' },
        { label: '🏷️ Torréfacteurs', val: 'Torréfacteur' },
        { label: '❤️ Favoris', val: 'fav' }
      ];
    } else if (currentTab === 'bags') {
      chipsData = [
        { label: 'Tous mes cafés', val: 'all' },
        { label: 'V60 / Pour Over', val: 'Pour Over' },
        { label: 'Espresso', val: 'Espresso' },
        { label: 'Aeropress', val: 'Aeropress' },
        { label: 'Lavé (Washed)', val: 'Lavé' },
        { label: 'Anaérobie / Naturel', val: 'Naturel' },
        { label: '❤️ Favoris', val: 'fav' }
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

  // ==========================================
  // TYPE SWITCHING (PLACE vs BAG)
  // ==========================================

  function setEntryType(type) {
    currentEntryType = type;
    elements.entryTypeInput.value = type;

    elements.switchTypePlace.classList.toggle('active', type === 'place');
    elements.switchTypeBag.classList.toggle('active', type === 'bag');

    if (type === 'place') {
      elements.fieldsSectionPlace.style.display = 'flex';
      elements.fieldsSectionBag.style.display = 'none';
      elements.sensoryScoresRow.style.display = 'none';
      if (elements.flavorSlidersBox) elements.flavorSlidersBox.style.display = 'none';
      elements.rowVibeSlider.style.display = 'none';
      elements.photoSectionLabel.textContent = 'Photo du Specialty Coffee ou Aperçu Maps';
      elements.photoBadgeTag.textContent = '📍 Lieu & Carte';
      elements.photoPlaceholderTitle.textContent = 'Prenez une photo ou générez l\'aperçu Google Maps';
      elements.photoPlaceholderSub.textContent = 'Capturez le lieu ou cliquez sur "Aperçu Carte Maps" !';
      elements.ratingLabelText.textContent = 'Note Globale du Specialty Coffee *';
      elements.openCutoutStudioBtn.style.display = 'none';
      if (elements.btnMapsPhoto) elements.btnMapsPhoto.style.display = 'inline-flex';
    } else {
      elements.fieldsSectionPlace.style.display = 'none';
      elements.fieldsSectionBag.style.display = 'flex';
      elements.sensoryScoresRow.style.display = 'grid';
      if (elements.flavorSlidersBox) elements.flavorSlidersBox.style.display = 'block';
      elements.rowVibeSlider.style.display = 'flex';
      elements.labelVibeSlider.textContent = '✨ Finale / Longueur en bouche';
      elements.photoSectionLabel.textContent = 'Photo de Mon Café';
      elements.photoBadgeTag.textContent = '✂️ Sachet Détouré Aesthetic';
      elements.photoPlaceholderTitle.textContent = 'Prenez en photo votre paquet de café';
      elements.photoPlaceholderSub.textContent = 'Cliquez ensuite sur "Détourer le Sachet" pour un effet autocollant !';
      elements.ratingLabelText.textContent = 'Note Globale du Café en Grains *';
      if (elements.btnMapsPhoto) elements.btnMapsPhoto.style.display = 'none';

      updateLiveRatio();

      if (elements.photoDataUrl.value) {
        elements.openCutoutStudioBtn.style.display = 'inline-flex';
      }
    }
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

  async function searchPlacesByName(query, signal) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) return [];

    const results = [];
    const seen = new Set();

    const pushUnique = (rawItem) => {
      const item = normalizePlaceResult(rawItem);
      if (!item.name) return;
      const key = `${item.name.toLowerCase()}|${item.lat ? item.lat.toFixed(3) : ''}|${item.lng ? item.lng.toFixed(3) : ''}`;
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
        const isCafe = ['cafe', 'coffee', 'bakery', 'tea', 'fast_food', 'restaurant'].includes(osmVal);
        let category = 'Lieu';
        if (osmVal === 'cafe' || osmVal === 'coffee') category = 'Café';
        else if (osmVal === 'bakery') category = 'Boulangerie / Café';
        else if (osmVal === 'restaurant') category = 'Restaurant';
        else if (osmKey === 'shop') category = 'Boutique';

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

    // 1. Query Photon in parallel: café-scoped first + general search
    const photonCafeUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&osm_tag=amenity:cafe&limit=5`;
    const photonGeneralUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6`;

    try {
      const [cafeRes, genRes] = await Promise.allSettled([
        fetch(photonCafeUrl, { signal }).then(r => (r.ok ? r.json() : null)),
        fetch(photonGeneralUrl, { signal }).then(r => (r.ok ? r.json() : null))
      ]);
      if (cafeRes.status === 'fulfilled' && cafeRes.value) parsePhotonFeatures(cafeRes.value);
      if (genRes.status === 'fulfilled' && genRes.value) parsePhotonFeatures(genRes.value);
    } catch (e) {
      if (e.name === 'AbortError') return [];
    }

    // 2. Fallback / supplement with Nominatim if few results
    if (results.length < 3) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(trimmed)}&addressdetails=1&extratags=1&limit=5&accept-language=fr`;
        const resp = await fetch(nomUrl, { signal, headers: { 'Accept': 'application/json' } });
        if (resp.ok) {
          const items = await resp.json();
          if (Array.isArray(items)) {
            items.forEach(n => {
              const addr = n.address || {};
              const extra = n.extratags || {};
              const isCafe = ['cafe', 'coffee', 'bakery', 'tea'].includes(n.type);
              const tags = [];
              if (isCafe) tags.push('Specialty');
              if (extra.outdoor_seating === 'yes') tags.push('Terrasse');
              if (extra.internet_access === 'wlan' || extra.internet_access === 'yes') tags.push('Cozy');
              const area = addr.neighbourhood || addr.suburb || addr.city || addr.town;
              if (area) tags.push(area);

              pushUnique({
                name: n.name || (n.display_name || '').split(',')[0],
                address: formatNominatimAddress(addr, n.display_name),
                lat: parseFloat(n.lat),
                lng: parseFloat(n.lon),
                category: isCafe ? 'Café' : (n.type || 'Lieu'),
                isCafe,
                tags
              });
            });
          }
        }
      } catch (e) {
        if (e.name === 'AbortError') return [];
      }
    }

    // Sort cafés to the top while preserving relevance order
    results.sort((a, b) => Number(b.isCafe) - Number(a.isCafe));
    return results.slice(0, 6);
  }

  function applyPlaceAutofill(data, options = {}) {
    const filledFields = [];

    if (data.name && (options.overwriteName !== false || !elements.placeNameInput.value.trim())) {
      elements.placeNameInput.value = data.name;
      elements.placeNameInput.classList.remove('input-error');
      flashAutofilledField(elements.placeNameInput);
      filledFields.push('Nom');
    }

    if (data.address && (options.overwriteAddress !== false || !elements.placeLocationInput.value.trim())) {
      elements.placeLocationInput.value = data.address;
      flashAutofilledField(elements.placeLocationInput);
      filledFields.push('Adresse');
    }

    if (data.lat != null && data.lng != null && !isNaN(data.lat) && !isNaN(data.lng)) {
      if (elements.placeLatInput) elements.placeLatInput.value = Number(data.lat).toFixed(6);
      if (elements.placeLngInput) elements.placeLngInput.value = Number(data.lng).toFixed(6);
      filledFields.push('GPS');
    }

    // Populate Google Maps URL automatically when searching by name (or when resolved URL is better)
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
      filledFields.push('Lien Maps');
    }

    updateMapsLinkedPill();

    // Apply helpful tags without cluttering
    if (Array.isArray(data.tags) && data.tags.length > 0) {
      const beforeCount = selectedTags.size;
      data.tags.slice(0, 3).forEach(t => addSuggestedTag(t));
      if (selectedTags.size > beforeCount) {
        renderSelectedTags();
        filledFields.push('Tags');
      }
    }

    // Use real Google Maps photo if available and user hasn't chosen a custom photo yet
    if (data.image && !elements.photoDataUrl.value) {
      setPreviewPhoto(data.image, false);
      filledFields.push('Photo Maps');
    }

    if (filledFields.length > 0) {
      const summary = `✨ Rempli automatiquement : ${filledFields.join(', ')}`;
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
      if (force) showToast('Collez d\'abord un lien Google Maps ! 📍');
      return;
    }
    if (!force && url === lastResolvedMapsUrl) return;
    lastResolvedMapsUrl = url;

    const btn = elements.extractMapsBtn;
    const origBtnText = btn ? btn.textContent : '⚡ Remplir';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ ...';
    }
    setAutofillBanner('🔍 Lecture du lien Google Maps et récupération de l\'adresse...', 'loading');

    try {
      const isShortLink = /(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)/i.test(url);

      let name = parseGoogleMapsUrl(url);
      let coords = extractCoordinatesFromMapsUrl(url);
      let address = null;
      let image = null;
      let tags = ['Specialty'];

      // Split "Cafe Name, 12 Rue..." if URL encoded both
      if (name && name.includes(',')) {
        const parts = name.split(',').map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2 && /\d/.test(parts.slice(1).join(' '))) {
          name = parts[0];
          address = parts.slice(1).join(', ');
        }
      }

      // Try local backend resolver (expands maps.app.goo.gl & fetches Google og:title / og:image)
      const serverData = await resolveMapsViaServer(url);
      if (serverData) {
        if (serverData.name) name = serverData.name;
        if (serverData.address) address = serverData.address;
        if (serverData.lat != null && serverData.lng != null) {
          coords = { lat: serverData.lat, lng: serverData.lng };
        }
        if (serverData.image) image = serverData.image;
        if (serverData.category && /torréfact|roast/i.test(serverData.category)) {
          tags.push('Torréfacteur');
        }
      }

      // If we have coordinates but still no address (or no name), reverse-geocode directly from browser
      if (coords && (!address || !name)) {
        const rev = await reverseGeocodeCoords(coords.lat, coords.lng);
        if (rev) {
          if (!address && rev.address) address = rev.address;
          if (!name && rev.name) name = rev.name;
          if (rev.tags) tags = [...tags, ...rev.tags];
        }
      }

      // If we have a name but no address or no coordinates, search Photon/Nominatim directly from browser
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
        setAutofillBanner('ℹ️ Lien court détecté : tapez le nom du café ci-dessous pour auto-remplir l\'adresse et le GPS !', 'warn');
        elements.placeNameInput.focus();
      } else {
        setAutofillBanner('ℹ️ Lien collé ! Tapez le nom du café ci-dessous pour compléter l\'adresse automatiquement.', 'warn');
      }
    } catch (e) {
      console.warn('Maps autofill error:', e);
      setAutofillBanner('⚠️ Impossible d\'analyser ce lien automatiquement. Essayez en tapant le nom du café.', 'warn');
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

    // If user pasted a Google Maps link directly into the name field, handle it seamlessly!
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
        <div class="place-suggestion-status">🔍 Recherche de « ${escapeHtml(query)} »...</div>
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
        <div class="place-suggestion-status">Aucun café trouvé — essayez avec la ville (ex: « ${escapeHtml(elements.placeNameInput.value.trim())} Paris »)</div>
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
      showToast('Tapez le nom d\'un café (ex: Ten Belles, Kitsuné)... ☕');
      return;
    }

    const btn = elements.autoFillNameBtn;
    const origBtnText = btn ? btn.textContent : '✨ Remplir';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ ...';
    }
    setAutofillBanner(`🔍 Recherche de « ${query} »...`, 'loading');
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
        setAutofillBanner(`Aucun lieu trouvé pour « ${query} ». Essayez d'ajouter la ville (ex: « ${query} Paris »).`, 'warn');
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
    showToast(`Aperçu Google Maps créé pour "${name}" ! 🗺️✨`);
  }

  // ==========================================
  // LEAFLET INTERACTIVE MAP CONTROLLER
  // ==========================================

  function initOrUpdatePlacesMap() {
    if (typeof L === 'undefined') {
      console.warn('Leaflet not loaded yet');
      return;
    }

    if (!placesMap) {
      placesMap = L.map('placesMapLeaflet', {
        zoomControl: true,
        scrollWheelZoom: true
      }).setView([48.865, 2.345], 13);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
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
            <div class="map-popup-badge-rating">★ ${(place.rating || 5).toFixed(1)}</div>
          </div>
          <div class="map-popup-body">
            <h4 class="map-popup-title">${escapeHtml(place.name)}</h4>
            <div class="map-popup-loc">📍 ${escapeHtml(place.location || 'Specialty Coffee')}</div>
            ${place.drinksTasted ? `<div style="font-size:0.75rem; color:#7A5C3E;">☕ ${escapeHtml(place.drinksTasted)}</div>` : ''}
            <div class="map-popup-actions">
              <button class="map-popup-btn btn-view" data-action="view-detail">Voir la fiche</button>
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
      placesMap.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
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
    renderTickerStats();
    renderContextFilterChips();
    renderCurrentView();
  }

  function renderCurrentView() {
    if (currentTab === 'all') renderAllLogs();
    else if (currentTab === 'places') renderPlaces();
    else if (currentTab === 'bags') {
      if (bagSubMode === 'ranking') renderBagsRanking();
      else renderBags();
    }
    else if (currentTab === 'stats') renderStats();
  }

  function renderTickerStats() {
    const total = logs.length;
    elements.totalAllBadge.textContent = total;

    const places = logs.filter(l => l.entryType === 'place');
    const bags = logs.filter(l => l.entryType === 'bag');

    elements.totalPlacesBadge.textContent = places.length;
    elements.totalBagsBadge.textContent = bags.length;
    elements.statBagsCount.textContent = bags.length;

    if (total > 0) {
      const avg = (logs.reduce((acc, l) => acc + (l.rating || 0), 0) / total).toFixed(1);
      elements.statAvgRating.textContent = avg;
    } else {
      elements.statAvgRating.textContent = '0.0';
    }

    if (places.length > 0) {
      const topPlace = [...places].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
      elements.statFavoriteCafe.textContent = topPlace.name || '-';
    } else {
      elements.statFavoriteCafe.textContent = '-';
    }
  }

  function getFilteredAndSortedLogs() {
    let filtered = [...logs];

    // Filter by Tab
    if (currentTab === 'places') {
      filtered = filtered.filter(l => l.entryType === 'place');
    } else if (currentTab === 'bags') {
      filtered = filtered.filter(l => l.entryType === 'bag');
    }

    // Context filter chip
    if (activeContextFilter === 'bag') {
      filtered = filtered.filter(l => l.entryType === 'bag');
    } else if (activeContextFilter === 'place') {
      filtered = filtered.filter(l => l.entryType === 'place');
    } else if (activeContextFilter === 'fav') {
      filtered = filtered.filter(l => l.favorite);
    } else if (activeContextFilter !== 'all') {
      // Substring match on brewMethod, tags, or process
      const term = activeContextFilter.toLowerCase();
      filtered = filtered.filter(l => {
        const m = (l.brewMethod || '').toLowerCase();
        const p = (l.process || '').toLowerCase();
        const tags = (l.tags || []).join(' ').toLowerCase();
        return m.includes(term) || p.includes(term) || tags.includes(term);
      });
    }

    // Search Query
    if (searchQuery) {
      filtered = filtered.filter(l => {
        const name = (l.name || '').toLowerCase();
        const cafe = (l.cafeName || '').toLowerCase();
        const roaster = (l.roaster || '').toLowerCase();
        const loc = (l.location || '').toLowerCase();
        const origin = (l.origin || '').toLowerCase();
        const notes = (l.notes || '').toLowerCase();
        const tags = (l.tags || []).join(' ').toLowerCase();
        return name.includes(searchQuery) || cafe.includes(searchQuery) || 
               roaster.includes(searchQuery) || loc.includes(searchQuery) || 
               origin.includes(searchQuery) || notes.includes(searchQuery) || tags.includes(searchQuery);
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
        case 'taste-desc':
          return (b.tasteRating || b.rating || 0) - (a.tasteRating || a.rating || 0);
        case 'aroma-desc':
          return (b.aromaRating || b.rating || 0) - (a.aromaRating || a.rating || 0);
        case 'date-desc':
          return new Date(b.date) - new Date(a.date);
        case 'date-asc':
          return new Date(a.date) - new Date(b.date);
        case 'name-asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'place-asc':
          const nameA = a.entryType === 'bag' ? (a.roaster || a.name) : (a.cafeName || a.name);
          const nameB = b.entryType === 'bag' ? (b.roaster || b.name) : (b.cafeName || b.name);
          return nameA.localeCompare(nameB);
        default:
          return 0;
      }
    });

    return filtered;
  }

  // View 1: All Logs
  function renderAllLogs() {
    const items = getFilteredAndSortedLogs();
    elements.allGrid.innerHTML = '';

    if (items.length === 0) {
      elements.emptyState.style.display = 'flex';
      return;
    }
    elements.emptyState.style.display = 'none';

    items.forEach(log => {
      const card = createCard(log);
      elements.allGrid.appendChild(card);
    });
  }

  // View 2: Specialty Coffee Places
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
      elements.placesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🏬☕</div>
          <h3 class="empty-title">Aucun Specialty Coffee enregistré !</h3>
          <p class="empty-desc">Enregistrez vos Specialty Coffees favoris avec leur lien Google Maps ou photo.</p>
          <button class="btn btn-primary btn-pill" id="emptyAddPlaceBtn">+ Ajouter un Specialty Coffee</button>
        </div>
      `;
      const btn = document.getElementById('emptyAddPlaceBtn');
      if (btn) btn.addEventListener('click', () => openCoffeeModal(null, 'place'));
      return;
    }

    items.forEach(place => {
      const card = createPlaceCard(place);
      elements.placesGrid.appendChild(card);
    });
  }

  // View 3A: Mes Cafés Galerie
  function renderBags() {
    const items = getFilteredAndSortedLogs().filter(l => l.entryType === 'bag');
    elements.bagsGrid.innerHTML = '';

    if (items.length === 0) {
      elements.bagsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-mascot">🫘✨</div>
          <h3 class="empty-title">Aucun café dans votre collection !</h3>
          <p class="empty-desc">Ajoutez un café en grains, votre recette d'extraction et notez les arômes.</p>
          <button class="btn btn-primary btn-pill" id="emptyAddBagBtn">+ Ajouter un Café</button>
        </div>
      `;
      const btn = document.getElementById('emptyAddBagBtn');
      if (btn) btn.addEventListener('click', () => openCoffeeModal(null, 'bag'));
      return;
    }

    items.forEach(bag => {
      const card = createBagStickerCard(bag);
      elements.bagsGrid.appendChild(card);
    });
  }

  // View 3B: Mes Cafés Ranking / Classement
  function renderBagsRanking() {
    const items = [...logs.filter(l => l.entryType === 'bag')];
    // Sort primarily by overall rating, then taste, then aroma
    items.sort((a, b) => {
      const scoreA = (a.rating || 0) * 2 + (a.tasteRating || a.rating || 0) + (a.aromaRating || a.rating || 0);
      const scoreB = (b.rating || 0) * 2 + (b.tasteRating || b.rating || 0) + (b.aromaRating || b.rating || 0);
      return scoreB - scoreA;
    });

    elements.bagsRankingLeaderboard.innerHTML = '';

    if (items.length === 0) {
      elements.bagsRankingLeaderboard.innerHTML = `
        <div class="empty-state">
          <div class="empty-mascot">🏆☕</div>
          <h3 class="empty-title">Aucun café à classer !</h3>
          <p class="empty-desc">Ajoutez quelques cafés pour voir votre classement et palmarès.</p>
          <button class="btn btn-primary btn-pill" id="emptyAddBagRankBtn">+ Ajouter un Café</button>
        </div>
      `;
      const btn = document.getElementById('emptyAddBagRankBtn');
      if (btn) btn.addEventListener('click', () => openCoffeeModal(null, 'bag'));
      return;
    }

    items.forEach((bag, idx) => {
      const rank = idx + 1;
      let medalClass = 'rank-standard';
      let medalIcon = `#${rank}`;
      if (rank === 1) { medalClass = 'rank-gold'; medalIcon = '🥇 1er'; }
      else if (rank === 2) { medalClass = 'rank-silver'; medalIcon = '🥈 2e'; }
      else if (rank === 3) { medalClass = 'rank-bronze'; medalIcon = '🥉 3e'; }

      const photoSrc = bag.cutoutPhoto || bag.photo || getDefaultSVG(true);
      const ext = bag.extraction || {};
      const ratio = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : '');

      const card = document.createElement('div');
      card.className = 'rank-item-card';
      card.innerHTML = `
        <div class="rank-medal-badge ${medalClass}">${medalIcon}</div>
        <div class="rank-thumb-wrapper">
          <img src="${photoSrc}" class="rank-thumb-img" alt="${escapeHtml(bag.name)}">
        </div>
        <div class="rank-info-col">
          <h3 class="rank-coffee-title">${escapeHtml(bag.name)}</h3>
          <p class="rank-roaster-sub">${escapeHtml(bag.roaster || 'Torréfacteur')} • ${escapeHtml(bag.origin || 'Origine')}</p>
          <div class="card-tags-row" style="margin-top:6px;">
            ${bag.process ? `<span class="tag-pill tag-brew">${escapeHtml(bag.process)}</span>` : ''}
            ${ratio ? `<span class="tag-pill tag-ratio">⚖️ ${escapeHtml(ratio)}</span>` : ''}
          </div>
        </div>
        <div class="rank-scores-col">
          <div class="rank-main-score">★ ${(bag.rating || 5).toFixed(1)}</div>
          <div class="rank-sub-scores">
            <span>👅 Goût : <strong>${(bag.tasteRating || bag.rating || 5).toFixed(1)}</strong></span>
            <span>👃 Arôme : <strong>${(bag.aromaRating || bag.rating || 5).toFixed(1)}</strong></span>
          </div>
        </div>
      `;

      card.addEventListener('click', () => openDetailModal(bag));
      elements.bagsRankingLeaderboard.appendChild(card);
    });
  }

  // View 4: Stats
  function renderStats() {
    const total = logs.length;
    elements.statsTotalLogs.textContent = total;

    const places = logs.filter(l => l.entryType === 'place');
    const bags = logs.filter(l => l.entryType === 'bag');

    elements.statsTotalPlaces.textContent = places.length;
    elements.statsTotalBags.textContent = bags.length;

    const avg = total > 0 ? (logs.reduce((s, l) => s + (l.rating || 0), 0) / total).toFixed(1) : '0.0';
    elements.statsScoreAverage.textContent = avg;

    const ratingBuckets = { '5 Étoiles': 0, '4 Étoiles': 0, '3 Étoiles': 0, '2 Étoiles': 0, '1 Étoile': 0 };
    logs.forEach(l => {
      const r = Math.round(l.rating || 5);
      if (r >= 5) ratingBuckets['5 Étoiles']++;
      else if (r === 4) ratingBuckets['4 Étoiles']++;
      else if (r === 3) ratingBuckets['3 Étoiles']++;
      else if (r === 2) ratingBuckets['2 Étoiles']++;
      else ratingBuckets['1 Étoile']++;
    });

    elements.ratingDistribution.innerHTML = Object.entries(ratingBuckets).map(([label, count]) => {
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return `
        <div class="dist-bar-row">
          <span class="dist-bar-label">${label}</span>
          <div class="dist-bar-track">
            <div class="dist-bar-fill" style="width: ${pct}%;"></div>
          </div>
          <span class="dist-bar-count">${count} (${pct}%)</span>
        </div>
      `;
    }).join('');

    const creators = {};
    logs.forEach(l => {
      const key = l.entryType === 'bag' ? (l.roaster || 'Torréfacteur') : (l.cafeName || l.name);
      creators[key] = (creators[key] || 0) + 1;
    });

    const topCreators = Object.entries(creators).sort((a, b) => b[1] - a[1]).slice(0, 5);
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

    const tagCounts = {};
    logs.forEach(l => {
      (l.tags || []).forEach(t => {
        const clean = t.trim();
        tagCounts[clean] = (tagCounts[clean] || 0) + 1;
      });
    });

    const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    if (sortedTags.length === 0) {
      elements.flavorCloud.innerHTML = '<p class="text-muted">Aucun arôme enregistré.</p>';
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
  // CARD BUILDERS
  // ==========================================

  function createCard(log) {
    const isBag = log.entryType === 'bag';
    const isCutout = log.isCutout;
    const card = document.createElement('article');
    card.className = 'coffee-card';
    card.dataset.id = log.id;

    const dateFormatted = formatDate(log.date);
    const tagsHtml = (log.tags || []).slice(0, 3).map(tag => 
      `<span class="tag-pill tag-flavor">#${escapeHtml(tag)}</span>`
    ).join('');

    const typeBadge = isBag
      ? `<span class="card-type-pill type-bag-badge">🫘 Mon Café</span>`
      : `<span class="card-type-pill type-place-badge">☕ Specialty Coffee</span>`;

    const subTitle = isBag
      ? (log.roaster ? escapeHtml(log.roaster) : 'Torréfacteur')
      : (log.cafeName || escapeHtml(log.name));

    const priceText = log.price ? `${parseFloat(log.price).toFixed(2)} ${log.currency || '€'}` : '';
    const photoSrc = isCutout ? (log.cutoutPhoto || log.photo) : (log.photo || getDefaultSVG(isBag));

    const ext = log.extraction || {};
    const ratioBadge = ext.ratio ? `<span class="tag-pill tag-ratio">⚖️ ${escapeHtml(ext.ratio)}</span>` : '';

    card.innerHTML = `
      <div class="card-photo-box ${isCutout ? 'is-cutout-preview' : ''}">
        <img src="${photoSrc}" alt="${escapeHtml(log.name)}" loading="lazy">
        ${typeBadge}
        <button class="card-fav-btn" data-action="toggle-fav" title="${log.favorite ? 'Retirer favori' : 'Ajouter favori'}">
          ${log.favorite ? '❤️' : '🤍'}
        </button>
        <div class="card-rating-badge">
          <span>★</span>
          <span>${(log.rating || 5).toFixed(1)}</span>
        </div>
        <div class="card-date-badge">${dateFormatted}</div>
      </div>

      <div class="card-content">
        <div class="card-header-line">
          <h3 class="card-title text-truncate" title="${escapeHtml(log.name)}">${escapeHtml(log.name)}</h3>
          ${priceText ? `<span class="card-price">${priceText}</span>` : ''}
        </div>

        <div class="card-cafe-row">
          <span class="cafe-pin">${isBag ? '🏷️' : '📍'}</span>
          <span class="cafe-name text-truncate">${subTitle}</span>
          ${log.location ? `<span class="bullet">•</span><span class="cafe-loc text-truncate">${escapeHtml(log.location)}</span>` : ''}
        </div>

        <div class="card-tags-row">
          ${log.brewMethod ? `<span class="tag-pill tag-brew">${escapeHtml(log.brewMethod)}</span>` : ''}
          ${ratioBadge}
          ${tagsHtml}
        </div>

        ${log.mapsUrl ? `
          <a href="${log.mapsUrl}" target="_blank" rel="noopener noreferrer" class="card-maps-shortcut" onclick="event.stopPropagation()">
            🗺️ Google Maps
          </a>
        ` : ''}

        ${log.notes ? `<p class="card-notes-preview">"${escapeHtml(log.notes)}"</p>` : ''}
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="toggle-fav"]')) {
        e.stopPropagation();
        toggleFavorite(log.id);
        return;
      }
      openDetailModal(log);
    });

    return card;
  }

  function createPlaceCard(place) {
    const card = document.createElement('div');
    card.className = 'place-card';
    card.dataset.id = place.id;

    const mapsLink = place.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + (place.location || ''))}`;

    card.innerHTML = `
      <div class="card-photo-box" style="height: 180px;">
        <img src="${place.photo || getDefaultSVG(false)}" alt="${escapeHtml(place.name)}" loading="lazy">
        <button class="card-fav-btn" data-action="toggle-fav">
          ${place.favorite ? '❤️' : '🤍'}
        </button>
        <div class="card-rating-badge">★ ${(place.rating || 5).toFixed(1)}</div>
      </div>

      <div class="place-card-body">
        <div class="place-card-header">
          <div>
            <h3 class="place-card-title">${escapeHtml(place.name)}</h3>
            <div class="place-card-loc">
              <span>📍</span>
              <span>${escapeHtml(place.location || 'Adresse')}</span>
            </div>
          </div>
        </div>

        ${place.drinksTasted ? `
          <div class="place-card-drinks">
            <div class="place-drinks-label">☕ Boissons & Douceurs testées :</div>
            <div>${escapeHtml(place.drinksTasted)}</div>
          </div>
        ` : ''}

        ${place.notes ? `<p class="card-notes-preview">"${escapeHtml(place.notes)}"</p>` : ''}

        <div class="place-card-actions">
          <a href="${mapsLink}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" onclick="event.stopPropagation()">
            🗺️ Google Maps
          </a>
          <button class="btn btn-primary btn-sm btn-pill" data-action="view-details">
            Voir Détails
          </button>
        </div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="toggle-fav"]')) {
        e.stopPropagation();
        toggleFavorite(place.id);
        return;
      }
      openDetailModal(place);
    });

    return card;
  }

  function createBagStickerCard(bag) {
    const card = document.createElement('div');
    card.className = 'bag-card';
    card.dataset.id = bag.id;

    const photoSrc = bag.cutoutPhoto || bag.photo || getDefaultSVG(true);
    const ext = bag.extraction || {};
    const ratioText = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : '');

    card.innerHTML = `
      <div class="bag-sticker-stage">
        <img src="${photoSrc}" class="bag-sticker-img" alt="${escapeHtml(bag.name)}" loading="lazy">
        <button class="card-fav-btn" data-action="toggle-fav">
          ${bag.favorite ? '❤️' : '🤍'}
        </button>
        <div class="card-rating-badge">★ ${(bag.rating || 5).toFixed(1)}</div>
      </div>

      <div class="bag-card-content">
        <span class="bag-roaster-name">${escapeHtml(bag.roaster || 'Torréfacteur')}</span>
        <h3 class="bag-coffee-title text-truncate">${escapeHtml(bag.name)}</h3>
        
        <div class="bag-specs-row">
          ${bag.origin ? `<span class="tag-pill tag-roaster">🌍 ${escapeHtml(bag.origin)}</span>` : ''}
          ${bag.process ? `<span class="tag-pill tag-brew">⚙️ ${escapeHtml(bag.process)}</span>` : ''}
          ${ratioText ? `<span class="tag-pill tag-ratio">⚖️ ${escapeHtml(ratioText)}</span>` : ''}
        </div>

        <div class="bag-scores-mini-row">
          <span class="mini-score-pill">👅 Goût ${(bag.tasteRating || bag.rating || 5).toFixed(1)}</span>
          <span class="mini-score-pill">👃 Arôme ${(bag.aromaRating || bag.rating || 5).toFixed(1)}</span>
        </div>

        ${bag.notes ? `<p class="card-notes-preview">"${escapeHtml(bag.notes)}"</p>` : ''}
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="toggle-fav"]')) {
        e.stopPropagation();
        toggleFavorite(bag.id);
        return;
      }
      openDetailModal(bag);
    });

    return card;
  }

  // ==========================================
  // DETAIL MODAL LOGIC
  // ==========================================

  function openDetailModal(log) {
    activeDetailLog = log;
    const isBag = log.entryType === 'bag';
    const isCutout = log.isCutout;

    elements.detailTypeBadge.textContent = isBag ? '🫘 Mon Café' : '☕ Specialty Coffee';
    elements.detailSubBadge.textContent = isBag ? (log.process || 'Grain') : (log.brewMethod || 'Specialty');
    elements.detailRating.textContent = `${(log.rating || 5).toFixed(1)} ★`;

    const photoSrc = isCutout ? (log.cutoutPhoto || log.photo) : (log.photo || getDefaultSVG(isBag));
    elements.detailPhoto.src = photoSrc;
    elements.detailPhotoWrapper.classList.toggle('is-cutout', !!isCutout);
    elements.detailFavToggleBtn.textContent = log.favorite ? '❤️' : '🤍';

    elements.detailName.textContent = log.name;
    elements.detailCafe.textContent = isBag ? (log.roaster || 'Torréfacteur') : (log.cafeName || log.name);
    elements.detailLocation.textContent = log.location || (isBag ? log.origin : 'Lieu');

    // Google Maps Link
    if (log.mapsUrl) {
      elements.detailMapsLink.href = log.mapsUrl;
      elements.detailMapsLink.style.display = 'inline-flex';
    } else if (!isBag) {
      const q = encodeURIComponent(`${log.name} ${log.location || ''}`);
      elements.detailMapsLink.href = `https://www.google.com/maps/search/?api=1&query=${q}`;
      elements.detailMapsLink.style.display = 'inline-flex';
    } else {
      elements.detailMapsLink.style.display = 'none';
    }

    // Drinks box for places
    if (!isBag && log.drinksTasted) {
      elements.detailDrinksBox.style.display = 'block';
      elements.detailDrinksText.textContent = log.drinksTasted;
    } else {
      elements.detailDrinksBox.style.display = 'none';
    }

    // Sensory Pills (Goût & Arôme)
    if (isBag) {
      elements.detailSensoryPillsRow.style.display = 'flex';
      elements.detailTasteScore.textContent = `${(log.tasteRating || log.rating || 5).toFixed(1)} ★`;
      elements.detailAromaScore.textContent = `${(log.aromaRating || log.rating || 5).toFixed(1)} ★`;
      elements.detailLabelVibe.textContent = '✨ Finale en bouche';
    } else {
      elements.detailSensoryPillsRow.style.display = 'none';
      elements.detailLabelVibe.textContent = '🪴 Vibe / Ambiance';
    }

    // Extraction Recipe Box for bags
    const ext = log.extraction;
    if (isBag && ext && (ext.dose || ext.water || ext.method || ext.grind)) {
      elements.detailExtractionBox.style.display = 'flex';
      elements.detailRatioPill.textContent = ext.ratio || (ext.dose && ext.water ? `1:${(ext.water / ext.dose).toFixed(1)}` : '1:--');
      
      elements.detailRecipeGrid.innerHTML = `
        <div class="recipe-spec-pill"><span class="spec-lbl">Méthode</span><span class="spec-val">${escapeHtml(ext.method || log.brewMethod || 'V60')}</span></div>
        ${ext.dose ? `<div class="recipe-spec-pill"><span class="spec-lbl">Dose</span><span class="spec-val">${escapeHtml(ext.dose)}g</span></div>` : ''}
        ${ext.water ? `<div class="recipe-spec-pill"><span class="spec-lbl">Eau</span><span class="spec-val">${escapeHtml(ext.water)}g</span></div>` : ''}
        ${ext.grind ? `<div class="recipe-spec-pill"><span class="spec-lbl">Mouture</span><span class="spec-val">${escapeHtml(ext.grind)}</span></div>` : ''}
        ${ext.temp ? `<div class="recipe-spec-pill"><span class="spec-lbl">Température</span><span class="spec-val">${escapeHtml(ext.temp)}°C</span></div>` : ''}
        ${ext.time ? `<div class="recipe-spec-pill"><span class="spec-lbl">Temps</span><span class="spec-val">${escapeHtml(ext.time)}</span></div>` : ''}
      `;
    } else {
      elements.detailExtractionBox.style.display = 'none';
    }

    // Meta Pills
    elements.detailMetaPills.innerHTML = '';
    const addPill = (label, val) => {
      if (!val) return;
      const pill = document.createElement('div');
      pill.className = 'meta-pill';
      pill.innerHTML = `<span class="meta-label">${label}</span><span class="meta-val">${val}</span>`;
      elements.detailMetaPills.appendChild(pill);
    };

    addPill('Date', formatDate(log.date));
    if (isBag) {
      addPill('Origine', log.origin);
      addPill('Process', log.process);
      addPill('Variété', log.variety);
      addPill('Torréfaction', formatDate(log.roastDate));
    }
    if (log.price) {
      addPill('Prix', `${parseFloat(log.price).toFixed(2)} ${log.currency || '€'}`);
    }

    // Sensory Bars (Mes Cafés only)
    if (elements.detailFlavorBars) {
      elements.detailFlavorBars.style.display = isBag ? 'block' : 'none';
    }
    if (isBag) {
      const profile = log.flavorProfile || { acidity: 3, sweetness: 4, body: 4, vibe: 5 };
      ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
        const val = profile[trait.toLowerCase()] || 3;
        if (elements[`detailBar${trait}`]) elements[`detailBar${trait}`].style.width = `${(val / 5) * 100}%`;
        if (elements[`detailVal${trait}`]) elements[`detailVal${trait}`].textContent = `${val}/5`;
      });
    }

    // Tags
    elements.detailTagsList.innerHTML = (log.tags && log.tags.length > 0)
      ? log.tags.map(t => `<span class="tag-pill tag-flavor">#${escapeHtml(t)}</span>`).join('')
      : '<span class="text-muted">Aucun tag</span>';

    // Notes
    elements.detailNotes.textContent = log.notes || 'Aucun commentaire enregistré.';

    openModal(elements.detailModal);
  }

  // ==========================================
  // ADD / EDIT COFFEE MODAL LOGIC
  // ==========================================

  function openCoffeeModal(existingLog = null, defaultType = 'place') {
    elements.coffeeForm.reset();
    selectedTags.clear();
    isCurrentPhotoCutout = false;
    elements.cutoutActiveBadge.style.display = 'none';

    // Reset auto-fill state
    currentPlaceSuggestions = [];
    highlightedSuggestionIdx = -1;
    isMapsUrlAutoFilled = false;
    lastResolvedMapsUrl = '';
    if (elements.placeLatInput) elements.placeLatInput.value = '';
    if (elements.placeLngInput) elements.placeLngInput.value = '';
    if (elements.mapsOptionalDetails) elements.mapsOptionalDetails.open = false;
    hidePlaceSuggestions();
    setAutofillBanner('');
    updateMapsLinkedPill();

    // Remove any previous error highlights
    elements.placeNameInput.classList.remove('input-error');
    elements.bagNameInput.classList.remove('input-error');
    elements.bagRoasterInput.classList.remove('input-error');

    if (existingLog) {
      editingLogId = existingLog.id;
      const type = existingLog.entryType || 'place';
      setEntryType(type);

      elements.coffeeModalTitle.textContent = type === 'place' ? 'Modifier le Specialty Coffee' : 'Modifier Mon Café';
      elements.modalEmojiIcon.textContent = type === 'place' ? '🏬' : '🫘';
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
        if (elements.placeVibeInput) {
          elements.placeVibeInput.value = existingLog.vibeRating || (existingLog.flavorProfile ? existingLog.flavorProfile.vibe : 5) || 5;
          if (elements.placeVibeBadge) elements.placeVibeBadge.textContent = `${elements.placeVibeInput.value}/5`;
        }
      } else {
        elements.bagNameInput.value = existingLog.name || '';
        elements.bagRoasterInput.value = existingLog.roaster || '';
        elements.bagOriginInput.value = existingLog.origin || '';
        elements.bagProcessInput.value = existingLog.process || 'Anaérobie Naturel';
        elements.bagVarietyInput.value = existingLog.variety || '';
        elements.bagRoastDateInput.value = existingLog.roastDate || '';
        elements.bagBrewMethodInput.value = existingLog.brewMethod || 'V60 / Pour Over';

        const ext = existingLog.extraction || {};
        elements.extractDoseInput.value = ext.dose || 15;
        elements.extractWaterInput.value = ext.water || 250;
        elements.extractGrindInput.value = ext.grind || '';
        elements.extractTempInput.value = ext.temp || 93;
        elements.extractTimeInput.value = ext.time || '';
        updateLiveRatio();

        elements.ratingTaste.value = existingLog.tasteRating || existingLog.rating || 5;
        elements.tasteValueBadge.textContent = (existingLog.tasteRating || existingLog.rating || 5).toFixed(1);

        elements.ratingAroma.value = existingLog.aromaRating || existingLog.rating || 5;
        elements.aromaValueBadge.textContent = (existingLog.aromaRating || existingLog.rating || 5).toFixed(1);
      }

      elements.dateInput.value = existingLog.date || getTodayDateString();
      elements.priceInput.value = existingLog.price || '';
      elements.currencyInput.value = existingLog.currency || '€';
      elements.notesInput.value = existingLog.notes || '';

      elements.favoriteCheckbox.checked = !!existingLog.favorite;
      const favCard = elements.favoriteCheckbox.closest('.favorite-toggle-card');
      favCard.classList.toggle('active', !!existingLog.favorite);
      favCard.querySelector('.fav-heart-icon').textContent = existingLog.favorite ? '❤️' : '🤍';

      setRatingValue(existingLog.rating || 5);

      const p = existingLog.flavorProfile || { acidity: 3, sweetness: 4, body: 4, vibe: 5 };
      ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
        elements[`slider${trait}`].value = p[trait.toLowerCase()] || 3;
        elements[`val${trait}`].textContent = p[trait.toLowerCase()] || 3;
      });

      if (existingLog.cutoutPhoto) {
        setPreviewPhoto(existingLog.cutoutPhoto, true);
      } else if (existingLog.photo) {
        setPreviewPhoto(existingLog.photo, false);
      } else {
        clearPhotoPreview();
      }

      if (existingLog.tags) {
        existingLog.tags.forEach(t => selectedTags.add(t));
      }
    } else {
      // New Entry Defaults
      editingLogId = null;
      setEntryType(defaultType);

      elements.coffeeModalTitle.textContent = defaultType === 'place' ? 'Loguer un Specialty Coffee' : 'Loguer un Café';
      elements.modalEmojiIcon.textContent = defaultType === 'place' ? '🏬' : '🫘';
      elements.entryId.value = '';
      elements.dateInput.value = getTodayDateString();
      setRatingValue(5.0);

      elements.extractDoseInput.value = 15;
      elements.extractWaterInput.value = 250;
      elements.extractTempInput.value = 93;
      elements.extractGrindInput.value = '';
      elements.extractTimeInput.value = '';
      updateLiveRatio();

      elements.ratingTaste.value = 5;
      elements.tasteValueBadge.textContent = '5.0';
      elements.ratingAroma.value = 5;
      elements.aromaValueBadge.textContent = '5.0';

      clearPhotoPreview();

      ['Acidity', 'Sweetness', 'Body', 'Vibe'].forEach(trait => {
        elements[`slider${trait}`].value = trait === 'Vibe' ? 5 : 4;
        elements[`val${trait}`].textContent = trait === 'Vibe' ? 5 : 4;
      });

      elements.favoriteCheckbox.checked = false;
      const favCard = elements.favoriteCheckbox.closest('.favorite-toggle-card');
      favCard.classList.remove('active');
      favCard.querySelector('.fav-heart-icon').textContent = '🤍';
    }

    elements.presetTagsContainer.querySelectorAll('.preset-tag').forEach(tag => {
      tag.classList.toggle('active', selectedTags.has(tag.dataset.tag));
    });

    renderSelectedTags();
    openModal(elements.coffeeModal);

    if (defaultType === 'place') {
      elements.placeNameInput.focus();
    } else {
      elements.bagNameInput.focus();
    }
  }

  function closeCoffeeModal() {
    closeModal(elements.coffeeModal);
    editingLogId = null;
  }

  function setRatingValue(rating) {
    elements.ratingInput.value = rating;
    elements.ratingValueBadge.textContent = `${rating.toFixed(1)} / 5`;

    const stars = elements.beansRatingSelector.querySelectorAll('.bean-star');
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
        <span class="tag-remove-x" title="Supprimer">&times;</span>
      `;
      pill.querySelector('.tag-remove-x').addEventListener('click', () => {
        selectedTags.delete(tag);
        const preset = elements.presetTagsContainer.querySelector(`[data-tag="${tag}"]`);
        if (preset) preset.classList.remove('active');
        renderSelectedTags();
      });
      elements.selectedTagsList.appendChild(pill);
    });
  }

  // ==========================================
  // FORM SAVE / SUBMISSION (Rock-solid flow)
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
        showToast('Veuillez saisir le nom du café / lieu ! 📍');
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
        showToast('Veuillez saisir le nom du café ! 🫘');
        return;
      }
      if (!roaster) {
        elements.bagRoasterInput.classList.add('input-error');
        elements.bagRoasterInput.focus();
        showToast('Veuillez saisir le nom du torréfacteur ! 🏷️');
        return;
      }
    }

    const priceVal = elements.priceInput.value ? parseFloat(elements.priceInput.value) : null;
    const ratingVal = parseFloat(elements.ratingInput.value) || 5.0;

    const logData = {
      id: editingLogId || (type + '-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4)),
      entryType: type,
      name: name,
      cafeName: cafeName,
      location: location,
      date: elements.dateInput.value || getTodayDateString(),
      rating: ratingVal,
      price: priceVal,
      currency: elements.currencyInput.value,
      favorite: elements.favoriteCheckbox.checked,
      flavorProfile: type === 'bag' ? {
        acidity: parseInt(elements.sliderAcidity.value, 10),
        sweetness: parseInt(elements.sliderSweetness.value, 10),
        body: parseInt(elements.sliderBody.value, 10),
        vibe: parseInt(elements.sliderVibe.value, 10)
      } : {
        vibe: parseInt(elements.placeVibeInput ? elements.placeVibeInput.value : 5, 10)
      },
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
      logData.vibeRating = parseInt(elements.placeVibeInput ? elements.placeVibeInput.value : 5, 10);
      logData.brewMethod = 'Espresso & Filter';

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
      logData.process = elements.bagProcessInput.value;
      logData.variety = elements.bagVarietyInput.value.trim();
      logData.roastDate = elements.bagRoastDateInput.value;
      logData.brewMethod = elements.bagBrewMethodInput.value;

      const dose = parseFloat(elements.extractDoseInput.value) || 0;
      const water = parseFloat(elements.extractWaterInput.value) || 0;
      const ratio = (dose > 0 && water > 0) ? `1:${(water / dose).toFixed(1)}` : '';

      logData.tasteRating = parseFloat(elements.ratingTaste.value) || ratingVal;
      logData.aromaRating = parseFloat(elements.ratingAroma.value) || ratingVal;

      logData.extraction = {
        method: elements.bagBrewMethodInput.value,
        dose: dose,
        water: water,
        ratio: ratio,
        grind: elements.extractGrindInput.value.trim(),
        temp: parseInt(elements.extractTempInput.value, 10) || 93,
        time: elements.extractTimeInput.value.trim()
      };
    }

    try {
      await window.coffeeDB.save(logData);

      const idx = logs.findIndex(l => l.id === logData.id);
      if (idx >= 0) logs[idx] = logData;
      else logs.unshift(logData);

      closeCoffeeModal();
      renderAll();
      showToast(type === 'place' ? 'Specialty Coffee enregistré avec succès ! ☕✨' : 'Café enregistré dans votre collection ! 🫘✨');
    } catch (err) {
      console.error('Save error:', err);
      // Fallback in memory
      const idx = logs.findIndex(l => l.id === logData.id);
      if (idx >= 0) logs[idx] = logData;
      else logs.unshift(logData);
      closeCoffeeModal();
      renderAll();
      showToast('Enregistré dans la session locale ! ☕');
    }
  }

  async function toggleFavorite(id) {
    const log = logs.find(l => l.id === id);
    if (!log) return;

    log.favorite = !log.favorite;
    await window.coffeeDB.save(log);

    if (activeDetailLog && activeDetailLog.id === id) {
      activeDetailLog.favorite = log.favorite;
      elements.detailFavToggleBtn.textContent = log.favorite ? '❤️' : '🤍';
    }

    renderAll();
    showToast(log.favorite ? 'Ajouté aux favoris ❤️' : 'Retiré des favoris');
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
    const doodle = isBag ? window.SAMPLE_COFFEES[1].photo : window.SAMPLE_COFFEES[0].photo;
    setPreviewPhoto(doodle, isBag);
    showToast('Illustration générée ! 🎨');
  }

  function handleFileUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    compressAndProcessImage(file, (dataUrl) => {
      setPreviewPhoto(dataUrl, false);
      showToast('Image importée ! 📷');
      if (currentEntryType === 'bag') {
        setTimeout(() => {
          if (confirm('Souhaitez-vous détourer ce sachet de café ?')) {
            openCutoutStudio();
          }
        }, 300);
      }
    });
    e.target.value = '';
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('L\'accès caméra n\'est pas supporté par ce navigateur. Utilisez le bouton "Choisir Image".');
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
        alert('Impossible d\'accéder à la caméra. Autorisez l\'accès ou utilisez l\'import d\'image.');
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

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setPreviewPhoto(dataUrl, false);
    stopCamera();
    showToast('Photo capturée ! 📸✨');

    if (currentEntryType === 'bag') {
      setTimeout(() => {
        if (confirm('Voulez-vous détourer le sachet maintenant ?')) {
          openCutoutStudio();
        }
      }, 300);
    }
  }

  function compressAndProcessImage(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1200;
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

        callback(canvas.toDataURL('image/jpeg', 0.88));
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
      alert('Veuillez d\'abord ajouter une photo à détourer.');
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
    showToast('Image réinitialisée');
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
    showToast('Auto-détourage effectué ✨');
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

    const cutoutPngDataUrl = cutoutCanvas.toDataURL('image/png');
    setPreviewPhoto(cutoutPngDataUrl, true);
    closeModal(elements.cutoutModal);
    showToast('Sachet détouré avec effet sticker appliqué ! ✨');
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
    showToast('Journal exporté au format JSON ! 📥');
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
          closeModal(elements.dataModal);
          showToast(`Importation réussie (${imported.length} entrées) ! 🎉`);
        } else {
          alert('Format de sauvegarde invalide (tableau JSON attendu).');
        }
      } catch (err) {
        alert('Erreur lors de la lecture du fichier : ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function reloadDefaultSamples() {
    if (confirm('Recharger les exemples initiaux (Café Kitsuné, Partisan Café, Kawa Coffee, Dak Roasters) ?')) {
      await window.coffeeDB.bulkAdd(window.SAMPLE_COFFEES);
      logs = await window.coffeeDB.getAll();
      renderAll();
      closeModal(elements.dataModal);
      showToast('Exemples rechargés ! ☕');
    }
  }

  async function clearAllData() {
    if (confirm('Êtes-vous sûr de vouloir tout supprimer ? Cette action est irréversible.')) {
      await window.coffeeDB.clearAll();
      logs = [];
      renderAll();
      closeModal(elements.dataModal);
      showToast('Toutes les données ont été effacées.');
    }
  }

  // ==========================================
  // HELPERS
  // ==========================================

  function openModal(modalEl) {
    modalEl.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalEl) {
    modalEl.style.display = 'none';
    document.body.style.overflow = '';
  }

  function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.style.display = 'flex';
    clearTimeout(elements.toastTimeout);
    elements.toastTimeout = setTimeout(() => {
      elements.toast.style.display = 'none';
    }, 2800);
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
        return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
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
