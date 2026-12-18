import { useI18n, type LanguageCode } from './i18n';

export interface FormTranslations {
  cancel: string;
  submit: string;
  submitting: string;
  saving: string;
  saveChanges: string;
  phonePlaceholder: string;
  optional: string;
  callBroker: string;
  telegram: string;
  dismiss: string;
  callShort: string;

  delalaw: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    callBrokerBtn: string;
    telegramBrokerBtn: string;
    adminUnlocked: string;
    activeHouses: string;
    availableHelpers: string;
    phonePrivacy: string;
    adminOnly: string;
    directBroker: string;
    tabHouses: string;
    tabHelpers: string;
    refreshListings: string;
    housesHeading: string;
    housesSubtitle: string;
    postYourHouse: string;
    closePostForm: string;
    requestHouseBtn: string;
    allHouses: string;
    forSale: string;
    forRent: string;
    allSubcities: string;
    searchHousesPlaceholder: string;
    postHouseTitle: string;
    postHouseNote: string;
    listingTypeLabel: string;
    sellHouseOpt: string;
    rentHouseOpt: string;
    subcityLabel: string;
    knownPlaceLabel: string;
    knownPlacePlaceholder: string;
    sellingPriceLabel: string;
    monthlyRentLabel: string;
    ownerPhoneLabel: string;
    ownerNameLabel: string;
    ownerNamePlaceholder: string;
    bedroomsLabel: string;
    houseTitleLabel: string;
    houseTitlePlaceholder: string;
    houseDescLabel: string;
    houseDescPlaceholder: string;
    privacyHouseFooter: string;
    publishHouseBtn: string;
    publishingHouseBtn: string;
    inquireHouseTitle: string;
    requestHouseTitle: string;
    inquireBrokerHint: string;
    yourNameLabel: string;
    fullNamePlaceholder: string;
    yourPhoneLabel: string;
    iWantToLabel: string;
    buyHouseOpt: string;
    rentOpt: string;
    preferredSubcityLabel: string;
    maxBudgetLabel: string;
    budgetPlaceholder: string;
    viewingMsgLabel: string;
    viewingMsgPlaceholder: string;
    sendBrokerReqBtn: string;
    sendingBtn: string;
    noHousesMatch: string;
    noHousesMatchSub: string;
    ownerPhoneHidden: string;
    inquireBtn: string;
    helpersHeading: string;
    helpersSubtitle: string;
    workAsHelperBtn: string;
    closeWorkerForm: string;
    hireHelperBtn: string;
    closeHireForm: string;
    allPrefSubcities: string;
    searchHelpersPlaceholder: string;
    workerFormTitle: string;
    workerFormSubtitle: string;
    workerSubcityLabel: string;
    workerPlaceLabel: string;
    workerPlacePlaceholder: string;
    workerPhoneLabel: string;
    minSalaryLabel: string;
    workScheduleLabel: string;
    schedFlexible: string;
    schedLiveIn: string;
    schedDaily: string;
    skillsLabel: string;
    skillsPlaceholder: string;
    privacyWorkerFooter: string;
    postHelperBtn: string;
    postingHelperBtn: string;
    hireFormTitle: string;
    hireFormSubtitle: string;
    maxSalaryLabel: string;
    workSubcityLabel: string;
    workPlaceLabel: string;
    workPlacePlaceholder: string;
    hireNotesLabel: string;
    hireNotesPlaceholder: string;
    sendHireReqBtn: string;
    noHelpersMatch: string;
    noHelpersMatchSub: string;
    helperLabel: string;
    wantsToWorkIn: string;
    minSalaryShort: string;
    workerPhoneHidden: string;
    hireRequestBtn: string;
    activeHireRequestsTitle: string;
    activeHireRequestsSub: string;
    clientPhoneProtected: string;
    perMonth: string;
  };

  misa: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    createTeamBtn: string;
    closeCreateForm: string;
    joinTeamBtn: string;
    closeJoinForm: string;
    signInStartBtn: string;
    dishPrice: string;
    teamDaily: string;
    recommendedDistance: string;
    freeMeal: string;
    createFormTitle: string;
    createFormSubtitle: string;
    teamSubcityLabel: string;
    creatorNameLabel: string;
    creatorNamePlaceholder: string;
    phoneLabel: string;
    specificPlaceLabel: string;
    specificPlacePlaceholder: string;
    distanceRecPrefix: string;
    distanceRecText: string;
    createTeamSubmit: string;
    creatingTeam: string;
    joinFormTitle: string;
    joinFormSubtitle: string;
    inviteCodeLabel: string;
    previewTeamBtn: string;
    checkingBtn: string;
    pickDishLabel: string;
    joinThisTeamBtn: string;
    joiningBtn: string;
    teamRosterTitle: string;
    teammateNamePlaceholder: string;
    teammatePhonePlaceholder: string;
    addToTeamBtn: string;
    addingBtn: string;
    walletTitle: string;
    singlePayer: string;
    equbRotation: string;
    daysToFund: string;
    methodLabel: string;
    refPlaceholder: string;
    paySingleBtn: string;
    payEqubBtn: string;
    orderPanelTitle: string;
    mesobModeTitle: string;
    mesobModeDesc: string;
    separateModeTitle: string;
    separateModeDesc: string;
    teamLineupTitle: string;
    placeOrderBtn: string;
    placingOrder: string;
    streakTitle: string;
    claimFreeBtn: string;
    claimingFreeBtn: string;
    menuHeading: string;
    menuSubtitle: string;
    autoMixBtn: string;
    autoAdvanceLabel: string;
    selectForTeamBtn: string;
    selectedDishBtn: string;
  };

  services: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    searchPlaceholder: string;
    catAll: string;
    catWeb: string;
    catApps: string;
    catLicensing: string;
    catCertificates: string;
    aboutServiceBtn: string;
    requestServiceBtn: string;
    noResultsTitle: string;
    noResultsSub: string;
    resetFiltersBtn: string;
    modalTitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    phoneLabel: string;
    preferredModeLabel: string;
    modeOnline: string;
    modeInPerson: string;
    modeOnsite: string;
    visitLocationLabel: string;
    visitLocationOnsiteLabel: string;
    visitLocationPlaceholder: string;
    sendingMethodLabel: string;
    receivingMethodLabel: string;
    sendOptUpload: string;
    sendOptChat: string;
    sendOptText: string;
    recvOptLiveLink: string;
    recvOptFiles: string;
    recvOptConfirm: string;
    recvOptStatus: string;
    attachDocsLabel: string;
    chooseFilesBtn: string;
    attachHint: string;
    shortDetailsLabel: string;
    shortDetailsPlaceholder: string;
    submitRequestBtn: string;
    submittingRequest: string;
    orDirectChat: string;
    callDirectly: string;
    submittedTitle: string;
    backToServicesBtn: string;
    closeBtn: string;
  };

  forms: {
    rfqModalTitle: string;
    rfqModalSub: string;
    rfqTitleLabel: string;
    rfqTitlePlaceholder: string;
    rfqCategoryLabel: string;
    rfqQtyLabel: string;
    rfqUnitLabel: string;
    rfqTargetPriceLabel: string;
    rfqDestCityLabel: string;
    rfqSpecsLabel: string;
    rfqSpecsPlaceholder: string;
    rfqPublishBtn: string;
    rfqPublishing: string;
    contactTitlePrefix: string;
    contactSub: string;
    contactSubjectLabel: string;
    contactMsgLabel: string;
    contactMsgPlaceholder: string;
    contactSendBtn: string;
    contactSending: string;
    reportTitle: string;
    reportReasonLabel: string;
    reportNotesLabel: string;
    reportNotesPlaceholder: string;
    reportSubmitBtn: string;

    forgotPassword: string;
    sendingReset: string;
    regPhoneLabel: string;
    regEmailLabel: string;
    regZoneLabel: string;
    regPickupLabel: string;
    regPasswordLabel: string;
    profFullNameLabel: string;
    profMobileLabel: string;
    profEmailLabel: string;
    profZoneLabel: string;
    profPickupLabel: string;
    changePasswordHeader: string;
    curPasswordPlaceholder: string;
    newPasswordPlaceholder: string;

    deliveryRegionLabel: string;
    insideAddisBtn: string;
    regionalCityBtn: string;
    outsideAddisOpt: string;
    addisSubcityLabel: string;
    destCityLabel: string;
    addressLabelField: string;
    recipientNameLabel: string;
    recipientPhoneLabel: string;
    streetBldgLabel: string;
    landmarkLabel: string;
    saveAddressBtn: string;
    saveUseAddressBtn: string;
    addrLabelHome: string;
    addrLabelOffice: string;
    addrLabelWarehouse: string;
    addrLabelOther: string;
    transRefPlaceholderCbe: string;
    transRefPlaceholderTelebirr: string;

    sellerShopSetupTitle: string;
    sellerShopNameLabel: string;
    sellerCategoryLabel: string;
    sellerCityLabel: string;
    sellerSubcityLabel: string;
    sellerRegionLabel: string;
    sellerPickupAddrLabel: string;
    sellerContactPhoneLabel: string;
    sellerBioLabel: string;
    sellerLaunchShopBtn: string;
    sellerCreatingShop: string;
    sellerEditProductTitle: string;
    sellerCreateProductTitle: string;
    sellerProductPhotosLabel: string;
    sellerUploadPhotoBtn: string;
    sellerTiktokLabel: string;
    sellerTitleDetailsLabel: string;
    sellerNameEnPlaceholder: string;
    sellerNameAmPlaceholder: string;
    sellerDescEnPlaceholder: string;
    sellerDescAmPlaceholder: string;
    sellerPriceLabel: string;
    sellerStockLabel: string;
    sellerConditionLabel: string;
    sellerMoqLabel: string;
    sellerUnitLabel: string;
    sellerLeadDaysLabel: string;
    sellerSupplyAbilityLabel: string;
    sellerDeliveryRuleLabel: string;
    sellerDiscountsLabel: string;
    sellerPublishProductBtn: string;
    sellerQuoteBtn: string;
    sellerQuoteUnitPriceLabel: string;
    sellerQuoteLinkProductLabel: string;
    sellerQuoteNoteLabel: string;
  };
}

const EN: FormTranslations = {
  cancel: 'Cancel',
  submit: 'Submit',
  submitting: 'Submitting...',
  saving: 'Saving...',
  saveChanges: 'Save Changes',
  phonePlaceholder: '09... or 07...',
  optional: 'Optional',
  callBroker: 'Call Broker',
  telegram: 'Telegram',
  dismiss: 'Dismiss',
  callShort: 'Call',

  delalaw: {
    eyebrow: 'Delalaw (ደላላው) · Verified Brokerage · Privacy Protected',
    heroTitle: 'Houses for Sale & Rent, plus Trusted Home Helpers.',
    heroSubtitle:
      'Post houses to sell or rent, or connect home helpers with families looking to hire. All owner, worker, and client phone numbers stay strictly hidden on our server and visible only to Admin—contact the Delalaw Broker directly to close deals safely.',
    callBrokerBtn: 'Call Broker: 0949497301',
    telegramBrokerBtn: 'Telegram Broker',
    adminUnlocked: 'Admin View Active · All Customer Phones Unlocked',
    activeHouses: 'Active Houses',
    availableHelpers: 'Available Helpers',
    phonePrivacy: 'Phone Privacy',
    adminOnly: 'Admin Only',
    directBroker: 'Direct Broker',
    tabHouses: '1. Houses (Sell · Buy · Rent)',
    tabHelpers: '2. Home Helpers (Hire · Work)',
    refreshListings: 'Refresh Listings',
    housesHeading: 'Houses Marketplace (Sell, Buy & Rent)',
    housesSubtitle:
      'Post a house with Subcity, Known Place, Price, and Phone. Owner phones are hidden from public view and visible only to Admin.',
    postYourHouse: 'Post Your House',
    closePostForm: 'Close Post Form',
    requestHouseBtn: 'Request House (Buy / Rent)',
    allHouses: 'All Houses',
    forSale: 'For Sale',
    forRent: 'For Rent',
    allSubcities: 'All Subcities',
    searchHousesPlaceholder: 'Search subcity, known place, or code...',
    postHouseTitle: 'Post House for Sale or Rent',
    postHouseNote:
      'Your phone number is stored confidentially for Admin (0949497301) only and is never shown publicly.',
    listingTypeLabel: 'Listing Type *',
    sellHouseOpt: 'Sell House (መሸጥ)',
    rentHouseOpt: 'Rent Out House (ማከራየት)',
    subcityLabel: 'Subcity *',
    knownPlaceLabel: 'Known Place / Area *',
    knownPlacePlaceholder: 'e.g. Medhanialem, behind Edna Mall',
    sellingPriceLabel: 'Selling Price (ETB) *',
    monthlyRentLabel: 'Monthly Rent (ETB) *',
    ownerPhoneLabel: 'Your Phone Number (Hidden from Public) *',
    ownerNameLabel: 'Owner / Contact Name',
    ownerNamePlaceholder: 'Optional full name',
    bedroomsLabel: 'Bedrooms',
    houseTitleLabel: 'House Title & Details',
    houseTitlePlaceholder: 'e.g. G+1 Villa with Parking, Water Tanker, Compound',
    houseDescLabel: 'Additional Property Notes',
    houseDescPlaceholder: 'Floor level, compound size, finishing, or viewing hours...',
    privacyHouseFooter: 'Only Admin sees your phone number. Buyers call Broker (0949497301).',
    publishHouseBtn: 'Publish House Listing',
    publishingHouseBtn: 'Posting House...',
    inquireHouseTitle: 'Inquire About House',
    requestHouseTitle: 'Request a House to Buy or Rent',
    inquireBrokerHint: 'Send your contact to our broker or call 0949497301 directly.',
    yourNameLabel: 'Your Name *',
    fullNamePlaceholder: 'Full name',
    yourPhoneLabel: 'Your Phone Number *',
    iWantToLabel: 'I Want To',
    buyHouseOpt: 'Buy a House',
    rentOpt: 'Rent a House',
    preferredSubcityLabel: 'Preferred Subcity',
    maxBudgetLabel: 'Max Budget (ETB)',
    budgetPlaceholder: 'Optional budget',
    viewingMsgLabel: 'Preferred Viewing Time or Details',
    viewingMsgPlaceholder: 'When would you like to visit or what size house do you need?',
    sendBrokerReqBtn: 'Send Request to Broker',
    sendingBtn: 'Sending...',
    noHousesMatch: 'No houses match your filter yet',
    noHousesMatchSub: 'Post the first house in this subcity or send a Buy/Rent request to Broker (0949497301).',
    ownerPhoneHidden: 'Owner phone hidden (Admin only). Contact Broker to view.',
    inquireBtn: 'Inquire',
    helpersHeading: 'Home Helper Placement (Hire or Work)',
    helpersSubtitle:
      'Helpers post their work area and minimum salary; families submit hiring needs and max salary. Worker & employer phones remain strictly hidden for Admin (0949497301).',
    workAsHelperBtn: 'Work as Home Helper',
    closeWorkerForm: 'Close Worker Form',
    hireHelperBtn: 'Hire a Home Helper',
    closeHireForm: 'Close Hire Form',
    allPrefSubcities: 'All Preferred Subcities',
    searchHelpersPlaceholder: 'Search helper name, subcity, place, or skills...',
    workerFormTitle: 'Work as a Home Helper (Post Your Details)',
    workerFormSubtitle:
      'Your phone number is kept strictly private for Admin (0949497301) only. You can also call or message us on Telegram directly.',
    workerSubcityLabel: 'Preferred Work Subcity *',
    workerPlaceLabel: 'Specific Place You Want to Work *',
    workerPlacePlaceholder: 'e.g. CMC, Gerji, Bole Bulbula',
    workerPhoneLabel: 'Phone Number (Hidden from Employers) *',
    minSalaryLabel: 'Minimum Monthly Salary (ETB) *',
    workScheduleLabel: 'Work Schedule',
    schedFlexible: 'Live-In or Daily Commute',
    schedLiveIn: 'Live-In Only',
    schedDaily: 'Daily Commute Only',
    skillsLabel: 'Skills & Experience (Optional)',
    skillsPlaceholder: 'e.g. Cooking Ethiopian dishes, childcare, house cleaning, laundry',
    privacyWorkerFooter: 'Your phone number is protected and visible only to Admin (0949497301).',
    postHelperBtn: 'Post My Helper Profile',
    postingHelperBtn: 'Posting Profile...',
    hireFormTitle: 'Send Home Helper Hiring Request',
    hireFormSubtitle:
      'Found a matching helper below or want us to match one? Submit your details or contact us directly at 0949497301 or on Telegram.',
    maxSalaryLabel: 'Maximum Monthly Salary (ETB) *',
    workSubcityLabel: 'Subcity of Work *',
    workPlaceLabel: 'Specific Place of Work *',
    workPlacePlaceholder: 'e.g. Bole Atlas, behind European Union Building',
    hireNotesLabel: 'Household Needs / Schedule Notes',
    hireNotesPlaceholder: 'Family size, cooking/childcare needs, live-in or daily schedule...',
    sendHireReqBtn: 'Send Hiring Request',
    noHelpersMatch: 'No posted home helpers match yet',
    noHelpersMatchSub: 'Submit a Hiring Request above or call 0949497301 so we can match a vetted helper for you.',
    helperLabel: 'Home Helper',
    wantsToWorkIn: 'Wants to work in',
    minSalaryShort: 'Minimum Salary:',
    workerPhoneHidden: 'Worker phone hidden (Admin only). Contact us to hire.',
    hireRequestBtn: 'Hire Request',
    activeHireRequestsTitle: 'Active Family Hiring Requests',
    activeHireRequestsSub:
      'Families looking for helpers right now. Call 0949497301 or message Telegram if any location fits you.',
    clientPhoneProtected: 'Client phone protected',
    perMonth: '/ month',
  },

  misa: {
    eyebrow: 'iSaw Foods · Team Lunch & iSaw Wallet Card',
    heroTitle: 'ምሳ በ 150 (Foods)',
    heroSubtitle:
      'Build a 5-member lunch team (recommended within ~100m at the same building, road, or office). Pick different 150 ETB foods in 1 shared Mesob or 5 separate plates, pay via Green-to-Red iSaw Wallet Card or Equb, and earn 1 free meal after 5 streak days.',
    createTeamBtn: 'Create Team',
    closeCreateForm: 'Close Team Form',
    joinTeamBtn: 'Join Team via Code',
    closeJoinForm: 'Close Join Form',
    signInStartBtn: 'Sign In or Create Account to Start a Team',
    dishPrice: 'Per Member',
    teamDaily: 'Team Size',
    recommendedDistance: 'Recommended Radius',
    freeMeal: '5-Day Bonus',
    createFormTitle: 'Create a ምሳ በ 150 Team',
    createFormSubtitle:
      'Enter your subcity, creator name, phone number, and specific place. After creating, share your team code or add teammates and choose different 150 ETB foods.',
    teamSubcityLabel: 'Team Subcity *',
    creatorNameLabel: 'Creator Name *',
    creatorNamePlaceholder: 'Full name',
    phoneLabel: 'Phone Number *',
    specificPlaceLabel: 'Specific Place (Building, Road, Office) *',
    specificPlacePlaceholder: 'e.g. Medhanialem Road, Abyssinia Bldg, 3rd Floor Office 304',
    distanceRecPrefix: 'Distance Recommendation:',
    distanceRecText:
      'No GPS is required, but we recommend your 5 teammates work or stay within roughly 100m (same building, road, or neighboring offices) so meals arrive hot together.',
    createTeamSubmit: 'Create Team & Generate Wallet Card',
    creatingTeam: 'Creating Team...',
    joinFormTitle: 'Join a Team With Your Account',
    joinFormSubtitle:
      'Enter your team invite code (e.g. MISA-4821) and pick your 150 ETB dish. Recommended within ~100m of the team building.',
    inviteCodeLabel: 'Team Invite Code',
    previewTeamBtn: 'Preview Team',
    checkingBtn: 'Checking...',
    pickDishLabel: 'Pick Your 150 ETB Dish',
    joinThisTeamBtn: 'Join Team',
    joiningBtn: 'Joining...',
    teamRosterTitle: 'Team Members & Different Meal Choices',
    teammateNamePlaceholder: 'Teammate name *',
    teammatePhonePlaceholder: 'Phone (optional)',
    addToTeamBtn: 'Add Teammate',
    addingBtn: 'Adding...',
    walletTitle: 'Fund iSaw Wallet Card',
    singlePayer: 'Single Payer',
    equbRotation: 'Equb',
    daysToFund: 'Days to Fund',
    methodLabel: 'Method',
    refPlaceholder: 'Optional Telebirr / CBE reference ID',
    paySingleBtn: 'Pay Once for Team',
    payEqubBtn: 'Pay Equb Round',
    orderPanelTitle: 'Place Daily Team Order',
    mesobModeTitle: '5 Foods in 1 Mesob',
    mesobModeDesc: 'Shared platter delivered together',
    separateModeTitle: '5 Separate Dishes',
    separateModeDesc: '5 individual packed trays',
    teamLineupTitle: "Today's Team Meal Lineup",
    placeOrderBtn: 'Place Daily Order',
    placingOrder: 'Placing Team Order...',
    streakTitle: '5-Day Streak Free Meal',
    claimFreeBtn: 'Deliver Free Meal to Creator',
    claimingFreeBtn: 'Dispatching Free Meal...',
    menuHeading: "Today's 150 ETB Menu (ምሳ በ 150)",
    menuSubtitle:
      'Click different foods once each to assign them across your team slots, or auto-mix 5 different dishes.',
    autoMixBtn: 'Mix Different Foods Automatically',
    autoAdvanceLabel: 'Auto-advance to next member on click',
    selectForTeamBtn: 'Select For Team',
    selectedDishBtn: 'Selected Dish',
  },

  services: {
    eyebrow: 'ISAW Market Digital Hub · Online, In-Person & On-Site Technician Visits',
    heroTitle: 'ISAW Market Services — Digital, Maintenance & Online Applications',
    heroSubtitle:
      'Click About Service on any card to view details and required files, or Request Service to upload documents or book an on-site visit.',
    searchPlaceholder: 'Search services (website, maintenance, DV, passport, ንግድ ፈቃድ)...',
    catAll: 'All',
    catWeb: 'Web & Maintenance',
    catApps: 'Online Applications',
    catLicensing: 'Licensing & IDs',
    catCertificates: 'Certificates & Documents',
    aboutServiceBtn: 'About Service',
    requestServiceBtn: 'Request Service',
    noResultsTitle: 'No matching services found',
    noResultsSub: 'Clear your search or choose All categories to view all 5 core ISAW Market services.',
    resetFiltersBtn: 'Reset Filters',
    modalTitle: 'Request Service',
    fullNameLabel: 'Full Name *',
    fullNamePlaceholder: 'e.g. Abebe Kebede',
    phoneLabel: 'Phone Number (+251...) *',
    preferredModeLabel: 'Preferred Mode *',
    modeOnline: 'Online via Telegram/WhatsApp',
    modeInPerson: 'In-Person Visit',
    modeOnsite: 'In-Person / On-Site Visit (We can come to you)',
    visitLocationLabel: 'Preferred Meeting / Visit Location',
    visitLocationOnsiteLabel: 'Your Location / Address (So we can come to you)',
    visitLocationPlaceholder: 'e.g. Bole Medhanialem, office/shop name or landmark',
    sendingMethodLabel: 'How You Send Files / Details *',
    receivingMethodLabel: 'How You Receive Output *',
    sendOptUpload: 'Upload Digital Files (PDF/JPG/PNG/DOCX)',
    sendOptChat: 'Share via Telegram / WhatsApp / Email',
    sendOptText: 'Enter Text Details Only',
    recvOptLiveLink: 'Live Website Link / Preview',
    recvOptFiles: 'Digital Files (PDF/ZIP/Images)',
    recvOptConfirm: 'Application / Submission Confirmation & Reference Info',
    recvOptStatus: 'Status Update via Phone / Telegram / WhatsApp',
    attachDocsLabel: 'Attach Documents (PDF, JPG, PNG, DOCX · max 5 files)',
    chooseFilesBtn: 'Choose Files',
    attachHint: 'Optional now — or send files right after via Telegram / WhatsApp.',
    shortDetailsLabel: 'Short Details',
    shortDetailsPlaceholder: 'Describe your request, issue, target deadline, or required details...',
    submitRequestBtn: 'Submit Request',
    submittingRequest: 'Submitting Request...',
    orDirectChat: 'or instant direct chat',
    callDirectly: 'Call directly:',
    submittedTitle: 'Service Request Submitted',
    backToServicesBtn: 'Back to Services',
    closeBtn: 'Close',
  },

  forms: {
    rfqModalTitle: 'Post Wholesale Buying Request (RFQ)',
    rfqModalSub: 'Verified iSaw market suppliers receive instant alerts to bid on your order.',
    rfqTitleLabel: 'Product / Sourcing Title',
    rfqTitlePlaceholder: 'e.g. 25x Studio Headphones for Addis Office',
    rfqCategoryLabel: 'Category',
    rfqQtyLabel: 'Quantity',
    rfqUnitLabel: 'Unit',
    rfqTargetPriceLabel: 'Target Price (ETB, optional)',
    rfqDestCityLabel: 'Destination City',
    rfqSpecsLabel: 'Specifications & Delivery Requirements',
    rfqSpecsPlaceholder: 'Describe specs, warranty expectations, packaging, or required delivery timeline...',
    rfqPublishBtn: 'Publish Buying Request',
    rfqPublishing: 'Publishing...',
    contactTitlePrefix: 'Contact',
    contactSub: 'Direct wholesale messaging via iSaw market',
    contactSubjectLabel: 'Subject',
    contactMsgLabel: 'Message to Supplier',
    contactMsgPlaceholder: 'Ask about bulk pricing, stock availability, lead time, or custom packaging...',
    contactSendBtn: 'Send Inquiry',
    contactSending: 'Sending...',
    reportTitle: 'Report Off-Platform Deal',
    reportReasonLabel: 'Violation Reason',
    reportNotesLabel: 'Additional Context (optional)',
    reportNotesPlaceholder: 'Briefly describe what happened...',
    reportSubmitBtn: 'Submit Report',
    forgotPassword: 'Forgot password?',
    sendingReset: 'Sending reset link...',
    regPhoneLabel: 'Phone Number (09... / 07...)',
    regEmailLabel: 'Email Address (Firebase Auth)',
    regZoneLabel: 'Assigned Delivery Zone',
    regPickupLabel: 'Store / Pickup Address',
    regPasswordLabel: 'Password (min 6 chars) *',
    profFullNameLabel: 'Full Name',
    profMobileLabel: 'Mobile Number (09... or 07...)',
    profEmailLabel: 'Email Address',
    profZoneLabel: 'Delivery Zone',
    profPickupLabel: 'Store / Fleet Pickup Address',
    changePasswordHeader: 'Change Password (Optional)',
    curPasswordPlaceholder: 'Current password',
    newPasswordPlaceholder: 'New password (min 6 characters)',
    deliveryRegionLabel: 'Delivery Region *',
    insideAddisBtn: 'Inside Addis Ababa',
    regionalCityBtn: 'Regional City (Ethiopia)',
    outsideAddisOpt: 'Outside Addis (Regional)',
    addisSubcityLabel: 'Addis Ababa Subcity *',
    destCityLabel: 'Destination City *',
    addressLabelField: 'Address Label',
    recipientNameLabel: 'Recipient Name *',
    recipientPhoneLabel: 'Mobile Phone *',
    streetBldgLabel: 'Street / Building / Kebele *',
    landmarkLabel: 'Nearby Landmark (Optional)',
    saveAddressBtn: 'Save Delivery Address',
    saveUseAddressBtn: 'Save & Use Address',
    addrLabelHome: 'Home',
    addrLabelOffice: 'Office',
    addrLabelWarehouse: 'Warehouse',
    addrLabelOther: 'Other',
    transRefPlaceholderCbe: 'Transaction ID (e.g. FT26050D5LKK)',
    transRefPlaceholderTelebirr: 'Telebirr Ref ID',
    sellerShopSetupTitle: 'Open Your Verified Shop',
    sellerShopNameLabel: 'Shop Name *',
    sellerCategoryLabel: 'Primary Category',
    sellerCityLabel: 'City *',
    sellerSubcityLabel: 'Subcity *',
    sellerRegionLabel: 'Region / Zone',
    sellerPickupAddrLabel: 'Store / Warehouse Pickup Address (for Fleet Agent) *',
    sellerContactPhoneLabel: 'Shop Contact Phone (Fleet & Ops Only)',
    sellerBioLabel: 'Shop Bio / Description (Optional)',
    sellerLaunchShopBtn: 'Launch My Shop',
    sellerCreatingShop: 'Creating Shop...',
    sellerEditProductTitle: 'Edit Product Listing',
    sellerCreateProductTitle: 'Create New Product',
    sellerProductPhotosLabel: 'Product Photos (first photo is primary)',
    sellerUploadPhotoBtn: 'Upload Photo',
    sellerTiktokLabel: 'TikTok Product Video Link (optional)',
    sellerTitleDetailsLabel: 'Title & Bilingual Details',
    sellerNameEnPlaceholder: 'Product Name (English) *',
    sellerNameAmPlaceholder: 'Product Name (አማርኛ — optional)',
    sellerDescEnPlaceholder: 'English specifications, warranty, and included accessories *',
    sellerDescAmPlaceholder: 'Amharic description (የምርት ዝርዝር መግለጫ — optional)',
    sellerPriceLabel: 'Price (ETB) *',
    sellerStockLabel: 'Stock Qty *',
    sellerConditionLabel: 'Condition',
    sellerMoqLabel: 'Min. Order (MOQ)',
    sellerUnitLabel: 'Unit Label',
    sellerLeadDaysLabel: 'Lead Time (Days)',
    sellerSupplyAbilityLabel: 'Supply Ability',
    sellerDeliveryRuleLabel: 'Delivery Fee & Payment Rule',
    sellerDiscountsLabel: 'Bulk Quantity Discounts (optional)',
    sellerPublishProductBtn: 'Publish Product',
    sellerQuoteBtn: 'Submit Quote',
    sellerQuoteUnitPriceLabel: 'Unit Price (ETB) *',
    sellerQuoteLinkProductLabel: 'Link Catalog Listing (allows buyer 1-click Bag checkout)',
    sellerQuoteNoteLabel: 'Supplier Note (optional)',
  },
};

const AM: FormTranslations = {
  cancel: 'ሰርዝ',
  submit: 'ላክ',
  submitting: 'በመላክ ላይ...',
  saving: 'በማስቀመጥ ላይ...',
  saveChanges: 'ለውጦችን አስቀምጥ',
  phonePlaceholder: '09... ወይም 07...',
  optional: 'አማራጭ',
  callBroker: 'ደላላውን ይደውሉ',
  telegram: 'ቴሌግራም',
  dismiss: 'ዝጋ',
  callShort: 'ደውል',

  delalaw: {
    eyebrow: 'ደላላው · የተረጋገጠ የድለላ አገልግሎት · ሚስጥራዊ ስልክ ጥበቃ',
    heroTitle: 'የቤት ሽያጭ፣ ግዢ እና ኪራይ እንዲሁም የታመኑ የቤት ሰራተኞች።',
    heroSubtitle:
      'ለሽያጭ ወይም ለኪራይ ቤት ይለጥፉ፣ ወይም የቤት ሰራተኛ ከአሰሪ ጋር ያገናኙ። የባለቤት፣ የሰራተኛ እና የደንበኛ ስልክ ቁጥሮች በሰርቨር ተደብቀው ለአስተዳዳሪ ብቻ ይታያሉ — ስምምነቱን ለመፈጸም ደላላውን በቀጥታ ያግኙ።',
    callBrokerBtn: 'ደላላውን ይደውሉ: 0949497301',
    telegramBrokerBtn: 'ቴሌግራም ደላላ',
    adminUnlocked: 'የአስተዳዳሪ እይታ · ሁሉም የደንበኛ ስልኮች ክፍት ናቸው',
    activeHouses: 'ያሉ ቤቶች',
    availableHelpers: 'ያሉ የቤት ሰራተኞች',
    phonePrivacy: 'የስልክ ጥበቃ',
    adminOnly: 'ለአስተዳዳሪ ብቻ',
    directBroker: 'ቀጥታ ደላላ',
    tabHouses: '1. ቤቶች (መሸጥ · መግዛት · መከራየት)',
    tabHelpers: '2. የቤት ሰራተኞች (መቅጠር · መስራት)',
    refreshListings: 'ዝርዝሩን አድስ',
    housesHeading: 'የቤቶች ገበያ (መሸጥ፣ መግዛት እና ማከራየት)',
    housesSubtitle:
      'ክፍለ ከተማ፣ የሚታወቅ ቦታ፣ ዋጋ እና ስልክ በማስገባት ቤት ይለጥፉ። የባለቤቱ ስልክ ለህዝብ አይታይም፤ ለአስተዳዳሪ ብቻ ነው።',
    postYourHouse: 'ቤትዎን ይለጥፉ',
    closePostForm: 'ቅጹን ዝጋ',
    requestHouseBtn: 'ቤት ይጠይቁ (ግዢ / ኪራይ)',
    allHouses: 'ሁሉም ቤቶች',
    forSale: 'ለሽያጭ',
    forRent: 'ለኪራይ',
    allSubcities: 'ሁሉም ክፍለ ከተሞች',
    searchHousesPlaceholder: 'ክፍለ ከተማ፣ ቦታ ወይም ኮድ ይፈልጉ...',
    postHouseTitle: 'ለሽያጭ ወይም ለኪራይ ቤት መለጠፊያ ቅጽ',
    postHouseNote: 'ስልክ ቁጥርዎ ለአስተዳዳሪ (0949497301) ብቻ በሚስጥር ይቀመጣል፤ ለገዢዎች አይታይም።',
    listingTypeLabel: 'የአገልግሎት አይነት *',
    sellHouseOpt: 'ቤት መሸጥ',
    rentHouseOpt: 'ቤት ማከራየት',
    subcityLabel: 'ክፍለ ከተማ *',
    knownPlaceLabel: 'የሚታወቅ ቦታ / አካባቢ *',
    knownPlacePlaceholder: 'ለምሳሌ፡ መድኃኒዓለም ከኤድና ሞል ጀርባ',
    sellingPriceLabel: 'የመሸጫ ዋጋ (ብር) *',
    monthlyRentLabel: 'ወርሃዊ ኪራይ (ብር) *',
    ownerPhoneLabel: 'ስልክ ቁጥርዎ (ከህዝብ የተደበቀ) *',
    ownerNameLabel: 'የባለቤት / የአቅራቢ ስም',
    ownerNamePlaceholder: 'ሙሉ ስም (አማራጭ)',
    bedroomsLabel: 'መኝታ ክፍሎች',
    houseTitleLabel: 'የቤቱ ርዕስ እና መግለጫ',
    houseTitlePlaceholder: 'ለምሳሌ፡ G+1 ቪላ ከመኪና ማቆሚያ ጋር',
    houseDescLabel: 'ተጨማሪ መረጃ',
    houseDescPlaceholder: 'ፎቅ፣ የግቢ ስፋት ወይም የጉብኝት ሰዓት...',
    privacyHouseFooter: 'ስልክዎን የሚያየው አስተዳዳሪ ብቻ ነው። ገዢዎች ወደ 0949497301 ይደውላሉ።',
    publishHouseBtn: 'ቤቱን ልቀቅ',
    publishingHouseBtn: 'በመለጠፍ ላይ...',
    inquireHouseTitle: 'ስለ ቤቱ መጠየቂያ ቅጽ',
    requestHouseTitle: 'የሚገዛ ወይም የሚከራይ ቤት መጠየቂያ ቅጽ',
    inquireBrokerHint: 'መረጃዎን ለደላላው ይላኩ ወይም በቀጥታ በ 0949497301 ይደውሉ።',
    yourNameLabel: 'ስምዎ *',
    fullNamePlaceholder: 'ሙሉ ስም',
    yourPhoneLabel: 'ስልክ ቁጥርዎ *',
    iWantToLabel: 'የምፈልገው',
    buyHouseOpt: 'ቤት መግዛት',
    rentOpt: 'ቤት መከራየት',
    preferredSubcityLabel: 'የሚፈለግ ክፍለ ከተማ',
    maxBudgetLabel: 'ከፍተኛ በጀት (ብር)',
    budgetPlaceholder: 'አማራጭ በጀት',
    viewingMsgLabel: 'መጎብኘት የሚፈልጉበት ሰዓት ወይም ተጨማሪ ማብራሪያ',
    viewingMsgPlaceholder: 'መቼ ማየት ይፈልጋሉ ወይም ምን አይነት ቤት ይፈልጋሉ?',
    sendBrokerReqBtn: 'ጥያቄውን ለደላላው ላክ',
    sendingBtn: 'በመላክ ላይ...',
    noHousesMatch: 'ከፍለጋዎ ጋር የሚመሳሰል ቤት አልተገኘም',
    noHousesMatchSub: 'በዚህ ክፍለ ከተማ ቤት ይለጥፉ ወይም ወደ 0949497301 ጥያቄ ይላኩ።',
    ownerPhoneHidden: 'የባለቤቱ ስልክ ተደብቋል (ለአስተዳዳሪ ብቻ)። ደላላውን ያግኙ።',
    inquireBtn: 'ጠይቅ',
    helpersHeading: 'የቤት ሰራተኛ ማገናኛ (መቅጠር ወይም መስራት)',
    helpersSubtitle:
      'የቤት ሰራተኞች የሚሰሩበትን ቦታና ዝቅተኛ ደመወዝ ይለጥፋሉ፤ አሰሪዎችም የቅጥር ጥያቄ ይልካሉ። ሁሉም ስልኮች ለአስተዳዳሪ (0949497301) ብቻ ይታያሉ።',
    workAsHelperBtn: 'እንደ ቤት ሰራተኛ ለመስራት',
    closeWorkerForm: 'ቅጹን ዝጋ',
    hireHelperBtn: 'የቤት ሰራተኛ ለመቅጠር',
    closeHireForm: 'የቅጥር ቅጹን ዝጋ',
    allPrefSubcities: 'ሁሉም ክፍለ ከተሞች',
    searchHelpersPlaceholder: 'ስም፣ ክፍለ ከተማ፣ ቦታ ወይም ልምድ ይፈልጉ...',
    workerFormTitle: 'የቤት ሰራተኛ መመዝገቢያ ቅጽ',
    workerFormSubtitle:
      'ስልክ ቁጥርዎ ከአሰሪዎች ተደብቆ ለአስተዳዳሪ (0949497301) ብቻ ይታያል። በቴሌግራም ወይም በስልክ ሊያገኙን ይችላሉ።',
    workerSubcityLabel: 'መስራት የሚፈልጉት ክፍለ ከተማ *',
    workerPlaceLabel: 'መስራት የሚፈልጉት ልዩ ቦታ *',
    workerPlacePlaceholder: 'ለምሳሌ፡ ሲኤምሲ፣ ገርጂ፣ ቦሌ ቡልቡላ',
    workerPhoneLabel: 'ስልክ ቁጥር (ከአሰሪ የተደበቀ) *',
    minSalaryLabel: 'ዝቅተኛ ወርሃዊ ደመወዝ (ብር) *',
    workScheduleLabel: 'የስራ ሁኔታ',
    schedFlexible: 'አዳሪ ወይም ተመላላሽ',
    schedLiveIn: 'አዳሪ ብቻ',
    schedDaily: 'ተመላላሽ ብቻ',
    skillsLabel: 'ችሎታ እና ልምድ (አማራጭ)',
    skillsPlaceholder: 'ለምሳሌ፡ ምግብ ማብሰል፣ ልጅ መንከባከብ፣ ቤት ማጽዳት',
    privacyWorkerFooter: 'ስልክዎ ተደብቆ ለአስተዳዳሪ (0949497301) ብቻ ይታያል።',
    postHelperBtn: 'መረጃዬን ለጥፍ',
    postingHelperBtn: 'በመላክ ላይ...',
    hireFormTitle: 'የቤት ሰራተኛ መቅጠሪያ ጥያቄ ቅጽ',
    hireFormSubtitle:
      'ተስማሚ ሰራተኛ ካዩ ወይም እንድናፈላልግልዎ ቅጹን ይሙሉ፤ ወይም በቀጥታ በ 0949497301 / ቴሌግራም ያግኙን።',
    maxSalaryLabel: 'ከፍተኛ ወርሃዊ ደመወዝ (ብር) *',
    workSubcityLabel: 'የስራ ቦታ ክፍለ ከተማ *',
    workPlaceLabel: 'ልዩ የስራ ቦታ *',
    workPlacePlaceholder: 'ለምሳሌ፡ ቦሌ አትላስ ከአውሮፓ ህብረት ጀርባ',
    hireNotesLabel: 'ተጨማሪ የስራ መስፈርት',
    hireNotesPlaceholder: 'የቤተሰብ ብዛት፣ የምግብ/ልጅ እንክብካቤ ወይም የሰዓት ሁኔታ...',
    sendHireReqBtn: 'የቅጥር ጥያቄ ላክ',
    noHelpersMatch: 'እስካሁን የተመዘገበ ሰራተኛ አልተገኘም',
    noHelpersMatchSub: 'ከላይ የቅጥር ጥያቄ ይላኩ ወይም በ 0949497301 ይደውሉ።',
    helperLabel: 'የቤት ሰራተኛ',
    wantsToWorkIn: 'መስራት የምትፈልገው ቦታ፡',
    minSalaryShort: 'ዝቅተኛ ደመወዝ:',
    workerPhoneHidden: 'የሰራተኛው ስልክ ተደብቋል (ለአስተዳዳሪ ብቻ)። እኛን ያግኙ።',
    hireRequestBtn: 'ለመቅጠር ጠይቅ',
    activeHireRequestsTitle: 'ክፍት የቤት ሰራተኛ ቅጥር ጥያቄዎች',
    activeHireRequestsSub: 'ሰራተኛ የሚፈልጉ ቤተሰቦች። ቦታው ከተመቸዎት በ 0949497301 ወይም በቴሌግራም ያግኙን።',
    clientPhoneProtected: 'የደንበኛ ስልክ የተጠበቀ',
    perMonth: '/ በወር',
  },

  misa: {
    eyebrow: 'ምሳ በ 150 · የ5 አባላት የምሳ ቡድን',
    heroTitle: 'ምሳ በ 150 (Foods)',
    heroSubtitle:
      '5 አባላት ያሉት ቡድን ይፍጠሩ (በ100 ሜትር አካባቢ)፣ ለእያንዳንዱ ሰው የተለያየ የ150 ብር ምግብ በአንድ መሶብ ወይም በ5 የተለያየ ሳህን ይምረጡ፣ በiSaw ዋሌት ካርድ ወይም በእቁብ ይክፈሉ እና በ5 ቀን 1 ነጻ ምሳ ያግኙ።',
    createTeamBtn: 'ቡድን ፍጠር',
    closeCreateForm: 'ቅጹን ዝጋ',
    joinTeamBtn: 'በኮድ ቡድን ተቀላቀል',
    closeJoinForm: 'መቀላቀያ ዝጋ',
    signInStartBtn: 'ቡድን ለመጀመር ወይም ለመቀላቀል ይግቡ',
    dishPrice: 'የአንድ ሰው ዋጋ',
    teamDaily: 'የቡድን ብዛት',
    recommendedDistance: 'የሚመከር ርቀት',
    freeMeal: 'የ5 ቀን ሽልማት',
    createFormTitle: 'የምሳ በ 150 ቡድን መፍጠሪያ ቅጽ',
    createFormSubtitle:
      'ክፍለ ከተማ፣ የመስራች ስም፣ ስልክ ቁጥር እና ልዩ ቦታ ብቻ ያስገቡ። ከፈጠሩ በኋላ ለቡድኑ የተለያዩ ምግቦችን ይምረጡ።',
    teamSubcityLabel: 'የቡድኑ ክፍለ ከተማ *',
    creatorNameLabel: 'የመስራች ስም *',
    creatorNamePlaceholder: 'ሙሉ ስም',
    phoneLabel: 'ስልክ ቁጥር *',
    specificPlaceLabel: 'ልዩ ቦታ (ህንጻ፣ መንገድ፣ ቢሮ) *',
    specificPlacePlaceholder: 'ለምሳሌ፡ መድኃኒዓለም መንገድ፣ አቢሲኒያ ህንጻ 3ኛ ፎቅ ቢሮ 304',
    distanceRecPrefix: 'የርቀት ምክር:',
    distanceRecText:
      'GPS አያስፈልግም፤ ነገር ግን ምግቡ ትኩስ ሆኖ አብሮ እንዲደርስ 5ቱም አባላት በ100 ሜትር አካባቢ (አንድ ህንጻ ወይም መንገድ) እንዲሆኑ ይመከራል።',
    createTeamSubmit: 'ቡድን ፍጠር እና ዋሌት ካርድ አውጣ',
    creatingTeam: 'በመፍጠር ላይ...',
    joinFormTitle: 'በመለያዎ ቡድን ይቀላቀሉ',
    joinFormSubtitle: 'የቡድኑን ኮድ (ለምሳሌ MISA-4821) ያስገቡ እና የሚፈልጉትን የ150 ብር ምግብ ይምረጡ።',
    inviteCodeLabel: 'የቡድን መጋበዣ ኮድ',
    previewTeamBtn: 'ቡድኑን እይ',
    checkingBtn: 'በማየት ላይ...',
    pickDishLabel: 'የ150 ብር ምግብዎን ይምረጡ',
    joinThisTeamBtn: 'ቡድኑን ተቀላቀል',
    joiningBtn: 'በመቀላቀል ላይ...',
    teamRosterTitle: 'የቡድን አባላት እና የመረጡት ምግብ',
    teammateNamePlaceholder: 'የአባሉ ስም *',
    teammatePhonePlaceholder: 'ስልክ (አማራጭ)',
    addToTeamBtn: 'ወደ ቡድኑ ጨምር',
    addingBtn: 'በመጨመር ላይ...',
    walletTitle: 'iSaw ዋሌት ካርድ ክፍያ',
    singlePayer: 'አንድ ከፋይ',
    equbRotation: 'እቁብ',
    daysToFund: 'የሚከፈልባቸው ቀናት',
    methodLabel: 'የክፍያ መንገድ',
    refPlaceholder: 'አማራጭ የቴሌብር / CBE መለያ ቁጥር',
    paySingleBtn: 'ለቡድኑ አንድ ጊዜ ክፈል',
    payEqubBtn: 'የእቁብ ተራ ክፈል',
    orderPanelTitle: 'የቀኑን የቡድን ትዕዛዝ ይዘዙ',
    mesobModeTitle: '5 ምግቦች በ1 መሶብ',
    mesobModeDesc: 'አንድ ላይ በመሶብ ይቀርባል',
    separateModeTitle: '5 የተለያየ ሳህን/ዕቃ',
    separateModeDesc: '5 የተለያዩ የግል ትዕዛዞች',
    teamLineupTitle: 'የዛሬው የቡድን ምግብ ዝርዝር',
    placeOrderBtn: 'የዛሬውን ትዕዛዝ ላክ',
    placingOrder: 'በማዘዝ ላይ...',
    streakTitle: 'የ5 ቀን ተከታታይ ነጻ ምሳ',
    claimFreeBtn: 'ነጻ ምሳውን ለመስራቹ ላክ',
    claimingFreeBtn: 'በመላክ ላይ...',
    menuHeading: 'የዛሬው የ150 ብር ምናሌ (ምሳ በ 150)',
    menuSubtitle: 'የተለያዩ ምግቦችን አንዴ ጠቅ በማድረግ ለቡድን አባላት ይመድቡ።',
    autoMixBtn: 'የተለያዩ ምግቦችን በራስ ሰር ደባልቅ',
    autoAdvanceLabel: 'ሲመርጡ ወደ ቀጣዩ አባል በራስ ሰር ይለፍ',
    selectForTeamBtn: 'ለቡድን ምረጥ',
    selectedDishBtn: 'የተመረጠ ምግብ',
  },

  services: {
    eyebrow: 'የiSaw ቴክ ዲጂታል እና የሰነድ አገልግሎት',
    heroTitle: 'የiSaw ማርኬት አገልግሎቶች — ዌብሳይት፣ ጥገና እና የሰነድ ማመልከቻ',
    heroSubtitle:
      'ዝርዝር መረጃ ለማየት ስለ አገልግሎቱ የሚለውን ይጫኑ ወይም ፋይል ለመላክ እና ቀጠሮ ለመያዝ አገልግሎት ጠይቅን ይምረጡ።',
    searchPlaceholder: 'አገልግሎት ይፈልጉ (ዌብሳይት፣ ፓስፖርት፣ ቲን፣ ፈቃድ)...',
    catAll: 'ሁሉም',
    catWeb: 'ዌብ እና ጥገና',
    catApps: 'የኦንላይን ማመልከቻዎች',
    catLicensing: 'ንግድ ፈቃድ እና መታወቂያ',
    catCertificates: 'ማስረጃዎች እና ሰነዶች',
    aboutServiceBtn: 'ስለ አገልግሎቱ',
    requestServiceBtn: 'አገልግሎት ጠይቅ',
    noResultsTitle: 'የሚመሳሰል አገልግሎት አልተገኘም',
    noResultsSub: 'ፍለጋዎን ያጽዱ ወይም ሁሉንም አገልግሎቶች ለማየት ሁሉም የሚለውን ይምረጡ።',
    resetFiltersBtn: 'ማጣሪያ አጽዳ',
    modalTitle: 'የአገልግሎት መጠየቂያ ቅጽ',
    fullNameLabel: 'ሙሉ ስም *',
    fullNamePlaceholder: 'ለምሳሌ፡ አበበ ከበደ',
    phoneLabel: 'ስልክ ቁጥር (+251...) *',
    preferredModeLabel: 'የአገልግሎት አሰጣጥ *',
    modeOnline: 'በኦንላይን (ቴሌግራም/ዋትስአፕ)',
    modeInPerson: 'በአካል ቀጠሮ',
    modeOnsite: 'በአካል / ወደ ቦታዎ መጥተን',
    visitLocationLabel: 'የሚገናኙበት ቦታ',
    visitLocationOnsiteLabel: 'አድራሻዎ / የስራ ቦታ (እኛ እንድንመጣ)',
    visitLocationPlaceholder: 'ለምሳሌ፡ ቦሌ መድኃኒዓለም ቢሮ/ሱቅ',
    sendingMethodLabel: 'ፋይል / መረጃ እንዴት ይልካሉ? *',
    receivingMethodLabel: 'ውጤቱን እንዴት መቀበል ይፈልጋሉ? *',
    sendOptUpload: 'ፋይሎችን እዚህ ይጫኑ (PDF/JPG/PNG/DOCX)',
    sendOptChat: 'በቴሌግራም / ዋትስአፕ / ኢሜይል ይላኩ',
    sendOptText: 'በጽሁፍ ብቻ መረጃ ይስጡ',
    recvOptLiveLink: 'የዌብሳይት ሊንክ / ቅድመ እይታ',
    recvOptFiles: 'ዲጂታል ፋይሎች (PDF/ZIP/ምስሎች)',
    recvOptConfirm: 'የማመልከቻ ማረጋገጫ እና መለያ ቁጥር',
    recvOptStatus: 'በስልክ / ቴሌግራም / ዋትስአፕ ማሳወቂያ',
    attachDocsLabel: 'ሰነዶችን ያያይዙ (PDF, JPG, PNG, DOCX · እስከ 5)',
    chooseFilesBtn: 'ፋይሎችን ምረጥ',
    attachHint: 'አማራጭ — ወይም በኋላ በቴሌግራም/ዋትስአፕ ይላኩ።',
    shortDetailsLabel: 'አጭር መግለጫ',
    shortDetailsPlaceholder: 'ጥያቄዎን ወይም የጊዜ ገደቡን እዚህ ይጻፉ...',
    submitRequestBtn: 'ጥያቄውን ላክ',
    submittingRequest: 'በመላክ ላይ...',
    orDirectChat: 'ወይም በቀጥታ ያውሩን',
    callDirectly: 'በቀጥታ ይደውሉ:',
    submittedTitle: 'ጥያቄው ተልኳል!',
    backToServicesBtn: 'ወደ አገልግሎቶች ተመለስ',
    closeBtn: 'ዝጋ',
  },

  forms: {
    rfqModalTitle: 'የጅምላ ግዢ ጥያቄ (RFQ) ይለጥፉ',
    rfqModalSub: 'የተረጋገጡ አቅራቢዎች ዋጋ እንዲሰጡዎት ማሳወቂያ ይደርሳቸዋል።',
    rfqTitleLabel: 'የምርት / የጥያቄ ርዕስ',
    rfqTitlePlaceholder: 'ለምሳሌ፡ 25 ስቱዲዮ ሄድፎን ለአዲስ አበባ ቢሮ',
    rfqCategoryLabel: 'ምድብ',
    rfqQtyLabel: 'ብዛት',
    rfqUnitLabel: 'መለኪያ',
    rfqTargetPriceLabel: 'የታሰበ ዋጋ (ብር - አማራጭ)',
    rfqDestCityLabel: 'የመድረሻ ከተማ',
    rfqSpecsLabel: 'ዝርዝር መስፈርት እና የመላኪያ ሁኔታ',
    rfqSpecsPlaceholder: 'ጥራት፣ ዋስትና፣ ማሸጊያ ወይም የጊዜ ገደብ ይግለጹ...',
    rfqPublishBtn: 'የግዢ ጥያቄውን ልቀቅ',
    rfqPublishing: 'በመልቀቅ ላይ...',
    contactTitlePrefix: 'አግኝ:',
    contactSub: 'በiSaw market ውስጥ ቀጥታ የጅምላ መልዕክት',
    contactSubjectLabel: 'ርዕስ',
    contactMsgLabel: 'ለአቅራቢው መልዕክት',
    contactMsgPlaceholder: 'ስለ ጅምላ ዋጋ፣ ክምችት ወይም ማሸጊያ ይጠይቁ...',
    contactSendBtn: 'መልዕክት ላክ',
    contactSending: 'በመላክ ላይ...',
    reportTitle: 'ከመድረክ ውጪ ስምምነትን ሪፖርት አድርግ',
    reportReasonLabel: 'የጥሰት ምክንያት',
    reportNotesLabel: 'ተጨማሪ ማብራሪያ (አማራጭ)',
    reportNotesPlaceholder: 'የተከሰተውን በአጭሩ ይግለጹ...',
    reportSubmitBtn: 'ሪፖርት ላክ',
    forgotPassword: 'የይለፍ ቃል ረስተዋል?',
    sendingReset: 'በመላክ ላይ...',
    regPhoneLabel: 'ስልክ ቁጥር (09... / 07...)',
    regEmailLabel: 'ኢሜይል አድራሻ',
    regZoneLabel: 'የመላኪያ አካባቢ',
    regPickupLabel: 'የሱቅ / መቀበያ አድራሻ',
    regPasswordLabel: 'የይለፍ ቃል (ቢያንስ 6 ፊደላት) *',
    profFullNameLabel: 'ሙሉ ስም',
    profMobileLabel: 'ሞባይል ቁጥር (09... ወይም 07...)',
    profEmailLabel: 'ኢሜይል አድራሻ',
    profZoneLabel: 'የመላኪያ ዞን',
    profPickupLabel: 'የሱቅ / የመላኪያ አድራሻ',
    changePasswordHeader: 'የይለፍ ቃል ቀይር (አማራጭ)',
    curPasswordPlaceholder: 'የአሁኑ የይለፍ ቃል',
    newPasswordPlaceholder: 'አዲስ የይለፍ ቃል (ቢያንስ 6 ፊደላት)',
    deliveryRegionLabel: 'የመላኪያ ክልል *',
    insideAddisBtn: 'አዲስ አበባ ውስጥ',
    regionalCityBtn: 'የክልል ከተማ (ኢትዮጵያ)',
    outsideAddisOpt: 'ከአዲስ አበባ ውጪ (ክልል)',
    addisSubcityLabel: 'የአዲስ አበባ ክፍለ ከተማ *',
    destCityLabel: 'የመድረሻ ከተማ *',
    addressLabelField: 'የአድራሻ ስም',
    recipientNameLabel: 'የተቀባዩ ስም *',
    recipientPhoneLabel: 'ስልክ ቁጥር *',
    streetBldgLabel: 'ልዩ መንገድ / ህንጻ / ፎቅ *',
    landmarkLabel: 'የሚታወቅ ምልክት (አማራጭ)',
    saveAddressBtn: 'አድራሻውን አስቀምጥ',
    saveUseAddressBtn: 'አድራሻውን አስቀምጥ እና ተጠቀም',
    addrLabelHome: 'ቤት',
    addrLabelOffice: 'ቢሮ',
    addrLabelWarehouse: 'መጋዘን',
    addrLabelOther: 'ሌላ',
    transRefPlaceholderCbe: 'የግብይት መለያ (ለምሳሌ FT26050D5LKK)',
    transRefPlaceholderTelebirr: 'የቴሌብር መለያ ቁጥር',
    sellerShopSetupTitle: 'የተረጋገጠ ሱቅዎን ይክፈቱ',
    sellerShopNameLabel: 'የሱቅ ስም *',
    sellerCategoryLabel: 'ዋና ምድብ',
    sellerCityLabel: 'ከተማ *',
    sellerSubcityLabel: 'ክፍለ ከተማ *',
    sellerRegionLabel: 'ዞን / ክልል',
    sellerPickupAddrLabel: 'የሱቅ / መጋዘን መቀበያ አድራሻ *',
    sellerContactPhoneLabel: 'የሱቅ ስልክ ቁጥር',
    sellerBioLabel: 'የሱቅ መግለጫ (አማራጭ)',
    sellerLaunchShopBtn: 'ሱቄን ክፈት',
    sellerCreatingShop: 'ሱቅ በመክፈት ላይ...',
    sellerEditProductTitle: 'ምርት አስተካክል',
    sellerCreateProductTitle: 'አዲስ ምርት አስገባ',
    sellerProductPhotosLabel: 'የምርት ፎቶዎች',
    sellerUploadPhotoBtn: 'ፎቶ ጫን',
    sellerTiktokLabel: 'የቲክቶክ ምርት ቪዲዮ ሊንክ (አማራጭ)',
    sellerTitleDetailsLabel: 'ርዕስ እና ዝርዝር መግለጫ',
    sellerNameEnPlaceholder: 'የምርት ስም (በእንግሊዝኛ) *',
    sellerNameAmPlaceholder: 'የምርት ስም (በአማርኛ — አማራጭ)',
    sellerDescEnPlaceholder: 'ዝርዝር መግለጫ በእንግሊዝኛ *',
    sellerDescAmPlaceholder: 'ዝርዝር መግለጫ በአማርኛ (አማራጭ)',
    sellerPriceLabel: 'ዋጋ (ብር) *',
    sellerStockLabel: 'ክምችት ብዛት *',
    sellerConditionLabel: 'ሁኔታ',
    sellerMoqLabel: 'ዝቅተኛ ትዕዛዝ (MOQ)',
    sellerUnitLabel: 'መለኪያ',
    sellerLeadDaysLabel: 'የዝግጅት ቀናት',
    sellerSupplyAbilityLabel: 'የአቅርቦት አቅም',
    sellerDeliveryRuleLabel: 'የመላኪያ እና ክፍያ ደንብ',
    sellerDiscountsLabel: 'የጅምላ ቅናሽ (አማራጭ)',
    sellerPublishProductBtn: 'ምርቱን ልቀቅ',
    sellerQuoteBtn: 'የዋጋ ግምት ላክ',
    sellerQuoteUnitPriceLabel: 'የአንድ ዋጋ (ብር) *',
    sellerQuoteLinkProductLabel: 'ካታሎግ ምርት ያገናኙ (አማራጭ)',
    sellerQuoteNoteLabel: 'የአቅራቢ ማስታወሻ (አማራጭ)',
  },
};

const OM: FormTranslations = {
  ...EN,
  cancel: 'Haqi',
  submit: 'Ergi',
  submitting: 'Ergamaa jira...',
  saving: 'Olkaaʼamaa jira...',
  saveChanges: 'Jijjiirama Olkaaʼi',
  phonePlaceholder: '09... ykn 07...',
  optional: 'Filannoo',
  callBroker: 'Dallaalaa Bilbili',
  telegram: 'Telegiraamii',
  dismiss: 'Cufi',
  callShort: 'Bilbili',
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Tajaajila Dallaalaa Amanamaa · Iccitii Bilbilaa',
    heroTitle: 'Gurgurtaa fi Kiraa Manaa, akkasumas Hojjettoota Manaa.',
    heroSubtitle:
      'Mana gurguramu ykn kireeffamu maxxansaa, ykn hojjettuu manaa maatii waliin wal qunnamsiisaa. Bilbilli abbaa manaa fi hojjetaa iccitiidhaan Admin qofaaf mulʼata.',
    callBrokerBtn: 'Dallaalaa Bilbili: 0949497301',
    telegramBrokerBtn: 'Telegiraamii Dallaalaa',
    adminUnlocked: 'Ilaalcha Admin · Bilbiloonni Banamaniiru',
    activeHouses: 'Manneen Jiran',
    availableHelpers: 'Hojjettoota Jiran',
    phonePrivacy: 'Iccitii Bilbilaa',
    adminOnly: 'Admin Qofa',
    directBroker: 'Dallaalaa Kallattii',
    tabHouses: '1. Manneen (Gurguruu · Bitachuu · Kireessuu)',
    tabHelpers: '2. Hojjettoota Manaa (Qaxaruu · Hojjechuu)',
    refreshListings: 'Haaromsi',
    housesHeading: 'Gabaa Manneenii (Gurguruu, Bitachuu fi Kireessuu)',
    housesSubtitle: 'Kutaa magaalaa, iddoo beekamaa, gatii fi bilbila galchaa. Bilbilli abbaa manaa dhokataadha.',
    postYourHouse: 'Mana Kee Maxxansi',
    closePostForm: 'Unka Cufi',
    requestHouseBtn: 'Mana Gaafadhu (Bitachuu / Kiraa)',
    allHouses: 'Manneen Hunda',
    forSale: 'Kan Gurguramu',
    forRent: 'Kan Kireeffamu',
    allSubcities: 'Kutaa Magaalaa Hunda',
    searchHousesPlaceholder: 'Kutaa magaalaa, iddoo ykn koodii barbaadi...',
    postHouseTitle: 'Mana Gurgurtaa ykn Kiraa Maxxansi',
    postHouseNote: 'Bilbilli kee iccitiidhaan Admin (0949497301) qofaaf qabama.',
    listingTypeLabel: 'Gosa Tajaajilaa *',
    sellHouseOpt: 'Mana Gurguruu',
    rentHouseOpt: 'Mana Kireessuu',
    subcityLabel: 'Kutaa Magaalaa *',
    knownPlaceLabel: 'Iddoo Beekamaa *',
    knownPlacePlaceholder: 'fkn. Madhaaniyaalem duuba Edna Mall',
    sellingPriceLabel: 'Gatii Gurgurtaa (ETB) *',
    monthlyRentLabel: 'Kiraa Jiʼaa (ETB) *',
    ownerPhoneLabel: 'Lakkoofsa Bilbilaa Kee (Dhokataa) *',
    ownerNameLabel: 'Maqaa Abbaa Manaa',
    ownerNamePlaceholder: 'Maqaa guutuu',
    bedroomsLabel: 'Kutaa Ciisichaa',
    houseTitleLabel: 'Mata Duree fi Ibsa Manaa',
    houseDescLabel: 'Ibsa Dabalataa',
    privacyHouseFooter: 'Admin qofti bilbila kee arga. Maamiltoonni 0949497301 bilbilu.',
    publishHouseBtn: 'Mana Maxxansi',
    publishingHouseBtn: 'Maxxansamaa jira...',
    inquireHouseTitle: 'Waaʼee Manaa Gaafadhu',
    requestHouseTitle: 'Mana Bitachuu ykn Kireeffachuu Gaafadhu',
    inquireBrokerHint: 'Odeeffannoo kee ergi ykn kallattiin 0949497301 bilbili.',
    yourNameLabel: 'Maqaa Kee *',
    fullNamePlaceholder: 'Maqaa guutuu',
    yourPhoneLabel: 'Lakkoofsa Bilbilaa Kee *',
    iWantToLabel: 'Maal Barbaadda',
    buyHouseOpt: 'Mana Bitachuu',
    rentOpt: 'Mana Kireeffachuu',
    preferredSubcityLabel: 'Kutaa Magaalaa Filatamu',
    maxBudgetLabel: 'Baajata Olʼaanaa (ETB)',
    viewingMsgLabel: 'Yeroo Ilaalchaa ykn Ibsa',
    sendBrokerReqBtn: 'Gaaffii Ergi',
    sendingBtn: 'Ergamaa jira...',
    noHousesMatch: 'Manni barbaacha keetiin walsimu hin argamne',
    ownerPhoneHidden: 'Bilbilli abbaa manaa dhokataadha. Dallaalaa qunnamaa.',
    inquireBtn: 'Gaafadhu',
    helpersHeading: 'Walqunnamsiisa Hojjettoota Manaa',
    helpersSubtitle: 'Hojjettoonni iddoo hojii fi mindaa xiqqaa maxxansu; maatiin immoo gaaffii ergu.',
    workAsHelperBtn: 'Akka Hojjetaa Manaatti Hojjechuu',
    closeWorkerForm: 'Unka Cufi',
    hireHelperBtn: 'Hojjetaa Manaa Qaxaruu',
    closeHireForm: 'Unka Qaxarii Cufi',
    allPrefSubcities: 'Kutaa Magaalaa Hunda',
    searchHelpersPlaceholder: 'Maqaa, iddoo ykn dandeettii barbaadi...',
    workerFormTitle: 'Galmee Hojjetaa Manaa',
    workerFormSubtitle: 'Bilbilli kee iccitiidhaan Admin (0949497301) qofaaf mulʼata.',
    workerSubcityLabel: 'Kutaa Magaalaa Hojii Filatamu *',
    workerPlaceLabel: 'Iddoo Hojjechuu Barbaaddu *',
    workerPhoneLabel: 'Lakkoofsa Bilbilaa (Dhokataa) *',
    minSalaryLabel: 'Mindaa Jiʼaa Xiqqaa (ETB) *',
    workScheduleLabel: 'Haala Hojii',
    schedFlexible: 'Bultii ykn Guyyaa',
    schedLiveIn: 'Bultii Qofa',
    schedDaily: 'Guyyaa Qofa',
    skillsLabel: 'Dandeettii fi Muuxannoo',
    privacyWorkerFooter: 'Bilbilli kee eegamaa fi Admin (0949497301) qofaaf mulʼata.',
    postHelperBtn: 'Odeeffannoo Koo Maxxansi',
    postingHelperBtn: 'Maxxansamaa jira...',
    hireFormTitle: 'Gaaffii Qaxarii Hojjetaa Manaa Ergi',
    hireFormSubtitle: 'Odeeffannoo kee ergi ykn 0949497301 irratti bilbili.',
    maxSalaryLabel: 'Mindaa Jiʼaa Olʼaanaa (ETB) *',
    workSubcityLabel: 'Kutaa Magaalaa Hojii *',
    workPlaceLabel: 'Iddoo Hojii *',
    hireNotesLabel: 'Fedhii Maatii / Ibsa',
    sendHireReqBtn: 'Gaaffii Qaxarii Ergi',
    noHelpersMatch: 'Hojjetaan ammaaf hin argamne',
    helperLabel: 'Hojjetaa Manaa',
    wantsToWorkIn: 'Bakka hojii barbaadu:',
    minSalaryShort: 'Mindaa Xiqqaa:',
    workerPhoneHidden: 'Bilbilli hojjetaa dhokataadha. Nu qunnamaa.',
    hireRequestBtn: 'Qaxaruuf Gaafadhu',
    activeHireRequestsTitle: 'Gaaffii Qaxarii Maatiiwwanii',
    activeHireRequestsSub: 'Maatiin hojjetaa barbaadan. 0949497301 bilbili.',
    clientPhoneProtected: 'Bilbilli maamilaa eegamaa dha',
    perMonth: '/ jiʼaan',
  },
  misa: {
    ...EN.misa,
    eyebrow: 'iSaw Foods · Garee Laaqanaa fi Kaardii iSaw',
    heroSubtitle:
      'Garee miseensota 5 uumi (~100m keessatti), nyaata garaagaraa 150 ETB filadhu, kaardii Magariisa/Diimaa ykn Equb kaffali.',
    createTeamBtn: 'Garee Uumi',
    closeCreateForm: 'Unka Cufi',
    joinTeamBtn: 'Koodiin Makami',
    closeJoinForm: 'Cufi',
    signInStartBtn: 'Garee Jalqabuuf Seeni',
    dishPrice: 'Gatii Miseensaa',
    teamDaily: 'Baayʼina Garee',
    recommendedDistance: 'Fageenya Gorfamu',
    freeMeal: 'Badhaasa Guyyaa 5',
    createFormTitle: 'Garee ምሳ በ 150 Uumi',
    teamSubcityLabel: 'Kutaa Magaalaa Garee *',
    creatorNameLabel: 'Maqaa Uumaa *',
    creatorNamePlaceholder: 'Maqaa guutuu',
    phoneLabel: 'Lakkoofsa Bilbilaa *',
    specificPlaceLabel: 'Iddoo Addaa (Gamoo, Daandii, Biiroo) *',
    distanceRecPrefix: 'Gorsa Fageenyaa:',
    distanceRecText: 'GPS hin barbaachisu; miseensonni 5 naannoo 100m keessa yoo taʼan gaarii dha.',
    createTeamSubmit: 'Garee Uumi & Kaardii Baasi',
    creatingTeam: 'Uumamaa jira...',
    joinFormTitle: 'Koodiin Gareetti Makami',
    inviteCodeLabel: 'Koodii Afeerraa Garee',
    previewTeamBtn: 'Garee Ilaali',
    checkingBtn: 'Mirkaneeffamaa...',
    pickDishLabel: 'Nyaata 150 ETB Filadhu',
    joinThisTeamBtn: 'Garee Kanatti Makami',
    joiningBtn: 'Makamaa jira...',
    teamRosterTitle: 'Miseensota Garee fi Filannoo Nyaataa',
    teammateNamePlaceholder: 'Maqaa miseensaa *',
    teammatePhonePlaceholder: 'Bilbila (filannoo)',
    addToTeamBtn: 'Miseensa Dabali',
    addingBtn: 'Dabalamaa jira...',
    walletTitle: 'Kaardii iSaw Guuti',
    singlePayer: 'Kaffalaa Tokko',
    equbRotation: 'Iqubii',
    daysToFund: 'Guyyoota Kaffalaman',
    methodLabel: 'Haala Kaffaltii',
    paySingleBtn: 'Gareef Kaffali',
    payEqubBtn: 'Marsaa Iqubii Kaffali',
    orderPanelTitle: 'Ajaja Guyyaa Ergi',
    mesobModeTitle: 'Nyaata 5 Masoobii 1 Keessatti',
    separateModeTitle: 'Saahina Garaagaraa 5',
    placeOrderBtn: 'Ajaja Harʼaa Ergi',
    placingOrder: 'Ergamaa jira...',
    streakTitle: 'Nyaata Bilisaa Guyyaa 5',
    claimFreeBtn: 'Nyaata Bilisaa Ergi',
    autoMixBtn: 'Nyaata Garaagaraa Makii',
    selectForTeamBtn: 'Gareef Filadhu',
    selectedDishBtn: 'Nyaata Filatame',
  },
  services: {
    ...EN.services,
    searchPlaceholder: 'Tajaajila barbaadi...',
    catAll: 'Hunda',
    catWeb: 'Weebsaayitii & Suphaa',
    catApps: 'Iyyannoo Onlaayinii',
    catLicensing: 'Hayyama Daldalaa & Paaspoortii',
    catCertificates: 'Waraqaa Ragaa & Sanadoota',
    aboutServiceBtn: 'Waaʼee Tajaajilaa',
    requestServiceBtn: 'Tajaajila Gaafadhu',
    modalTitle: 'Unka Gaaffii Tajaajilaa',
    fullNameLabel: 'Maqaa Guutuu *',
    phoneLabel: 'Lakkoofsa Bilbilaa (+251...) *',
    preferredModeLabel: 'Haala Filatamu *',
    modeOnline: 'Onlaayiniin (Telegram/WhatsApp)',
    modeInPerson: 'Qaamaan Dhiyaachuu',
    modeOnsite: 'Qaamaan Bakka Keessanitti',
    sendingMethodLabel: 'Akkaataa Ergaa Faayilaa *',
    receivingMethodLabel: 'Akkaataa Fudhannaa Buʼaa *',
    chooseFilesBtn: 'Faayila Filadhu',
    shortDetailsLabel: 'Ibsa Gabaabaa',
    submitRequestBtn: 'Gaaffii Ergi',
    submittingRequest: 'Ergamaa jira...',
    backToServicesBtn: 'Gara Tajaajilootaatti Deebiʼi',
    closeBtn: 'Cufi',
  },
  forms: {
    ...EN.forms,
    rfqModalTitle: 'Gaaffii Bittaa Jiblaa (RFQ) Maxxansi',
    rfqTitleLabel: 'Mata Duree Oomishaa',
    rfqCategoryLabel: 'Ramaddii',
    rfqQtyLabel: 'Baayʼina',
    rfqUnitLabel: 'Safartuu',
    rfqDestCityLabel: 'Magaalaa Gaʼumsaa',
    rfqSpecsLabel: 'Ibsa fi Haala Geejjibaa',
    rfqPublishBtn: 'Gaaffii Bittaa Maxxansi',
    contactSubjectLabel: 'Mata Duree',
    contactMsgLabel: 'Ergaa Dhiyeessaaf',
    contactSendBtn: 'Ergaa Ergi',
    reportTitle: 'Waliigaltee Ala Platformii Gabaasi',
    reportSubmitBtn: 'Gabaasa Ergi',
    forgotPassword: 'Jecha darbii dagattee?',
    regPhoneLabel: 'Lakkoofsa Bilbilaa (09... / 07...)',
    regEmailLabel: 'Teessoo Iimeelii',
    regZoneLabel: 'Naannoo Geejjibaa',
    regPickupLabel: 'Teessoo Suuqii',
    regPasswordLabel: 'Jecha Darbii (xiqqaate 6) *',
    profFullNameLabel: 'Maqaa Guutuu',
    profMobileLabel: 'Lakkoofsa Moobaayilaa',
    profEmailLabel: 'Iimeelii',
    profZoneLabel: 'Naannoo Geejjibaa',
    profPickupLabel: 'Teessoo Suuqii',
    changePasswordHeader: 'Jecha Darbii Jijjiiri (Filannoo)',
    curPasswordPlaceholder: 'Jecha darbii ammaa',
    newPasswordPlaceholder: 'Jecha darbii haaraa',
    deliveryRegionLabel: 'Naannoo Geejjibaa *',
    insideAddisBtn: 'Finfinnee Keessa',
    regionalCityBtn: 'Magaalaa Naannoo',
    outsideAddisOpt: 'Finfinnee Alaa (Naannoo)',
    addisSubcityLabel: 'Kutaa Magaalaa Finfinnee *',
    destCityLabel: 'Magaalaa Gaʼumsaa *',
    addressLabelField: 'Maqaa Teessoo',
    recipientNameLabel: 'Maqaa Fudhataa *',
    recipientPhoneLabel: 'Bilbila *',
    streetBldgLabel: 'Daandii / Gamoo Addaa *',
    landmarkLabel: 'Mallattoo Dhiyoo (Filannoo)',
    saveAddressBtn: 'Teessoo Olkaaʼi',
    saveUseAddressBtn: 'Olkaaʼi & Fayyadami',
    addrLabelHome: 'Mana',
    addrLabelOffice: 'Biiroo',
    addrLabelWarehouse: 'Kuusaa',
    addrLabelOther: 'Kan Biraa',
  },
};

const TI: FormTranslations = {
  ...EN,
  cancel: 'ስረዝ',
  submit: 'ስደድ',
  submitting: 'ይስደድ ኣሎ...',
  saving: 'ይዕቀብ ኣሎ...',
  saveChanges: 'ለውጥታት ዓቅብ',
  phonePlaceholder: '09... ወይ 07...',
  optional: 'ኣማራጺ',
  callBroker: 'ደላላ ደውል',
  telegram: 'ቴሌግራም',
  dismiss: 'ዕጾ',
  callShort: 'ደውል',
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'ደላላው · እሙን አገልግሎት · ምስጢራዊ ቁጽሪ ተሌፎን',
    heroTitle: 'መሸጣን ክራይን ገዛ፣ ከምኡውን እሙናት ሰራሕተኛታት ገዛ።',
    heroSubtitle:
      'ዝሽየጥ ወይ ዝካረ ገዛ ጠቕዕ፣ ወይ ሰራሕተኛ ገዛ ምስ ስድራቤት ኣራኽብ። ቁጽሪ ተሌፎን ዋናን ሰራሕተኛን ንኣድሚን ጥራይ ይርአ።',
    callBrokerBtn: 'ደላላ ደውል: 0949497301',
    telegramBrokerBtn: 'ቴሌግራም ደላላ',
    adminUnlocked: 'ናይ ኣድሚን ትርኢት · ኩሉ ተሌፎን ክፉት እዩ',
    activeHouses: 'ዘለዉ ገዛውቲ',
    availableHelpers: 'ዘለዉ ሰራሕተኛታት',
    phonePrivacy: 'ምስጢር ተሌፎን',
    adminOnly: 'ንኣድሚን ጥራይ',
    directBroker: 'ቀጥታ ደላላ',
    tabHouses: '1. ገዛውቲ (መሸጣ · ግዝኣት · ክራይ)',
    tabHelpers: '2. ሰራሕተኛታት ገዛ (ምቑጻር · ስራሕ)',
    refreshListings: 'ኣሐድስ',
    housesHeading: 'ዕዳጋ ገዛውቲ (መሸጣ፣ ግዝኣትን ክራይን)',
    postYourHouse: 'ገዛኻ ጠቕዕ',
    closePostForm: 'ፎርም ዕጾ',
    requestHouseBtn: 'ገዛ ሕተት (ግዝኣት / ክራይ)',
    allHouses: 'ኩሎም ገዛውቲ',
    forSale: 'ንመሸጣ',
    forRent: 'ንክራይ',
    allSubcities: 'ኩለን ክፍለ ከተማታት',
    searchHousesPlaceholder: 'ክፍለ ከተማ ወይ ቦታ ድለ...',
    postHouseTitle: 'ገዛ ንመሸጣ ወይ ንክራይ ጠቕዕ',
    listingTypeLabel: 'ዓይነት አገልግሎት *',
    sellHouseOpt: 'ገዛ መሸጣ',
    rentHouseOpt: 'ገዛ ክራይ',
    subcityLabel: 'ክፍለ ከተማ *',
    knownPlaceLabel: 'ፍሉጥ ቦታ *',
    sellingPriceLabel: 'ዋጋ መሸጣ (ETB) *',
    monthlyRentLabel: 'ወርሓዊ ክራይ (ETB) *',
    ownerPhoneLabel: 'ቁጽሪ ተሌፎንካ (ዝተሓብአ) *',
    ownerNameLabel: 'ስም ዋና ገዛ',
    bedroomsLabel: 'መደቀሲ ክፍልታት',
    houseTitleLabel: 'ኣርእስትን ዝርዝርን ገዛ',
    houseDescLabel: 'ተወሳኺ መግለጺ',
    publishHouseBtn: 'ገዛ ሕተም',
    publishingHouseBtn: 'ይሕተም ኣሎ...',
    yourNameLabel: 'ስምካ *',
    fullNamePlaceholder: 'ሙሉእ ስም',
    yourPhoneLabel: 'ቁጽሪ ተሌፎንካ *',
    iWantToLabel: 'ዝደልዮ',
    buyHouseOpt: 'ገዛ ምግዛእ',
    rentOpt: 'ገዛ ምክራይ',
    preferredSubcityLabel: 'ዝድለ ክፍለ ከተማ',
    maxBudgetLabel: 'ዝለዓለ ባጀት (ETB)',
    viewingMsgLabel: 'ዝርዝር ወይ ሰዓት ምርኣይ',
    sendBrokerReqBtn: 'ሕቶ ስደድ',
    sendingBtn: 'ይስደድ ኣሎ...',
    noHousesMatch: 'ዝሳነ ገዛ ኣይተረኽበን',
    ownerPhoneHidden: 'ተሌፎን ዋና ዝተሓብአ እዩ። ንደላላ ደውል።',
    inquireBtn: 'ሕተት',
    helpersHeading: 'ምርኻብ ሰራሕተኛታት ገዛ',
    workAsHelperBtn: 'ከም ሰራሕተኛ ገዛ ስራሕ',
    closeWorkerForm: 'ፎርም ዕጾ',
    hireHelperBtn: 'ሰራሕተኛ ገዛ ቁጸር',
    closeHireForm: 'ፎርም ምቑጻር ዕጾ',
    allPrefSubcities: 'ኩለን ክፍለ ከተማታት',
    searchHelpersPlaceholder: 'ስም፣ ቦታ ወይ ክእለት ድለ...',
    workerFormTitle: 'መመዝገቢ ሰራሕተኛ ገዛ',
    workerSubcityLabel: 'ክፍለ ከተማ ስራሕ *',
    workerPlaceLabel: 'ፍሉይ ቦታ ስራሕ *',
    workerPhoneLabel: 'ቁጽሪ ተሌፎን (ዝተሓብአ) *',
    minSalaryLabel: 'ዝተሓተ ወርሓዊ ደሞዝ (ETB) *',
    workScheduleLabel: 'ኩነታት ስራሕ',
    schedFlexible: 'ሓዳሪ ወይ ተመላላሲ',
    schedLiveIn: 'ሓዳሪ ጥራይ',
    schedDaily: 'ተመላላሲ ጥራይ',
    skillsLabel: 'ክእለትን ልምድን',
    postHelperBtn: 'ሓበሬታይ ጠቕዕ',
    postingHelperBtn: 'ይስደድ ኣሎ...',
    hireFormTitle: 'ሕቶ ምቑጻር ሰራሕተኛ ገዛ ስደድ',
    maxSalaryLabel: 'ዝለዓለ ወርሓዊ ደሞዝ (ETB) *',
    workSubcityLabel: 'ክፍለ ከተማ ስራሕ *',
    workPlaceLabel: 'ፍሉይ ቦታ ስራሕ *',
    hireNotesLabel: 'ተወሳኺ ድሌት ስድራቤት',
    sendHireReqBtn: 'ሕቶ ምቑጻር ስደድ',
    helperLabel: 'ሰራሕተኛ ገዛ',
    wantsToWorkIn: 'ክትሰርሕ ትደልዮ ቦታ፡',
    minSalaryShort: 'ዝተሓተ ደሞዝ:',
    workerPhoneHidden: 'ተሌፎን ሰራሕተኛ ዝተሓብአ እዩ።',
    hireRequestBtn: 'ንምቑጻር ሕተት',
    activeHireRequestsTitle: 'ክፉት ሕቶታት ምቑጻር ስድራቤት',
    clientPhoneProtected: 'ተሌፎን ዓሚል ዝተሓብአ',
    perMonth: '/ ወርሒ',
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'ጉጅለ ፍጠር',
    closeCreateForm: 'ፎርም ዕጾ',
    joinTeamBtn: 'ብኮድ ተጸንበር',
    closeJoinForm: 'ዕጾ',
    signInStartBtn: 'ጉጅለ ንምጅማር እቶ',
    createFormTitle: 'ጉጅለ ምሳ በ 150 ፍጠር',
    teamSubcityLabel: 'ክፍለ ከተማ ጉጅለ *',
    creatorNameLabel: 'ስም መስራቲ *',
    creatorNamePlaceholder: 'ሙሉእ ስም',
    phoneLabel: 'ቁጽሪ ተሌፎን *',
    specificPlaceLabel: 'ፍሉይ ቦታ (ህንጻ፣ ጽርግያ፣ ቢሮ) *',
    createTeamSubmit: 'ጉጅለ ፍጠር',
    creatingTeam: 'ይፍጠር ኣሎ...',
    inviteCodeLabel: 'ኮድ ጉጅለ',
    previewTeamBtn: 'ጉጅለ ርአ',
    joinThisTeamBtn: 'ተጸንበር',
    addToTeamBtn: 'ኣባል ወስኽ',
    walletTitle: 'iSaw ዋሌት ካርድ ክፈል',
    paySingleBtn: 'ንጉጅለ ክፈል',
    payEqubBtn: 'ተራ እቁብ ክፈል',
    placeOrderBtn: 'ትእዛዝ ስደድ',
    autoMixBtn: 'ዝተፈላለየ መግቢ ሓውስ',
    selectForTeamBtn: 'ንጉጅለ ምረጽ',
    selectedDishBtn: 'ዝተመርጸ መግቢ',
  },
  services: {
    ...EN.services,
    catAll: 'ኩሉ',
    aboutServiceBtn: 'ብዛዕባ ኣገልግሎት',
    requestServiceBtn: 'ኣገልግሎት ሕተት',
    modalTitle: 'ፎርም ሕቶ ኣገልግሎት',
    fullNameLabel: 'ሙሉእ ስም *',
    phoneLabel: 'ቁጽሪ ተሌፎን (+251...) *',
    preferredModeLabel: 'ኣገባብ ኣገልግሎት *',
    sendingMethodLabel: 'ፋይል ከመይ ትሰድድ *',
    receivingMethodLabel: 'ውጽኢት ከመይ ትቕበል *',
    chooseFilesBtn: 'ፋይላት ምረጽ',
    shortDetailsLabel: 'ሓጺር መግለጺ',
    submitRequestBtn: 'ሕቶ ስደድ',
    closeBtn: 'ዕጾ',
  },
  forms: {
    ...EN.forms,
    rfqTitleLabel: 'ኣርእስቲ ኣቕሓ',
    rfqPublishBtn: 'ሕቶ ሕተም',
    contactSendBtn: 'መልእኽቲ ስደድ',
    reportSubmitBtn: 'ጸብጻብ ስደድ',
    forgotPassword: 'ፓስዎርድ ረሲዕካ?',
    regPhoneLabel: 'ቁጽሪ ተሌፎን (09... / 07...)',
    regEmailLabel: 'ኢመይል ኣድራሻ',
    regPasswordLabel: 'ፓስዎርድ (ብውሕዱ 6) *',
    profFullNameLabel: 'ሙሉእ ስም',
    profMobileLabel: 'ቁጽሪ ሞባይል',
    profEmailLabel: 'ኢመይል',
    deliveryRegionLabel: 'ዞባ መጓዓዝያ *',
    insideAddisBtn: 'ኣብ ውሽጢ ኣዲስ ኣበባ',
    regionalCityBtn: 'ከተማ ክልል',
    recipientNameLabel: 'ስም ተቐባሊ *',
    recipientPhoneLabel: 'ተሌፎን *',
    streetBldgLabel: 'ጽርግያ / ህንጻ *',
    saveAddressBtn: 'ኣድራሻ ዓቅብ',
    saveUseAddressBtn: 'ዓቅብን ተጠቐምን',
    addrLabelHome: 'ገዛ',
    addrLabelOffice: 'ቢሮ',
    addrLabelWarehouse: 'መኽዘን',
    addrLabelOther: 'ካልእ',
  },
};

const SO: FormTranslations = {
  ...EN,
  cancel: 'Jooji',
  submit: 'Dir',
  submitting: 'Waa la dirayaa...',
  saving: 'Waa la keydinayaa...',
  saveChanges: 'Keydi Isbeddelka',
  phonePlaceholder: '09... ama 07...',
  optional: 'Ikhtiyaari',
  callBroker: 'Wac Dilaalka',
  telegram: 'Telegram',
  dismiss: 'Xir',
  callShort: 'Wac',
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Adeegga Dilaalka · Qarsoodiga Taleefanka',
    heroTitle: 'Guryo la Iibiyo & la Kireeyo, iyo Shaqaale Guri oo la Aamino.',
    heroSubtitle:
      'Soo dhig guryo la iibiyo ama la kireeyo, ama isku xir shaqaale guri iyo qoysas. Lambarrada taleefanka waxay u qarsoon yihiin Admin keliya.',
    callBrokerBtn: 'Wac Dilaalka: 0949497301',
    telegramBrokerBtn: 'Telegram Dilaal',
    tabHouses: '1. Guryaha (Iib · Gadasho · Kiro)',
    tabHelpers: '2. Shaqaalaha Guriga (Shaqaaleyn · Shaqo)',
    refreshListings: 'Cusbooneysii',
    postYourHouse: 'Soo Dhig Gurigaaga',
    closePostForm: 'Xir Foomka',
    requestHouseBtn: 'Codso Guri (Iib / Kiro)',
    allHouses: 'Guryaha Dhan',
    forSale: 'Iib ah',
    forRent: 'Kiro ah',
    allSubcities: 'Degmooyinka Dhan',
    listingTypeLabel: 'Nooca Adeegga *',
    sellHouseOpt: 'Guri Iib ah',
    rentHouseOpt: 'Guri Kiro ah',
    subcityLabel: 'Degmada *',
    knownPlaceLabel: 'Goobta la Yaqaan *',
    sellingPriceLabel: 'Qiimaha Iibka (ETB) *',
    monthlyRentLabel: 'Kirada Bishiiba (ETB) *',
    ownerPhoneLabel: 'Taleefankaaga (Qarsoon) *',
    ownerNameLabel: 'Magaca Milkiilaha',
    bedroomsLabel: 'Qolalka Jiifka',
    publishHouseBtn: 'Daabac Guriga',
    yourNameLabel: 'Magacaaga *',
    fullNamePlaceholder: 'Magaca buuxa',
    yourPhoneLabel: 'Taleefankaaga *',
    sendBrokerReqBtn: 'U Dir Dilaalka',
    inquireBtn: 'Weydii',
    workAsHelperBtn: 'Ka Shaqee Shaqaale Guri',
    hireHelperBtn: 'Shaqaaleyso Shaqaale Guri',
    workerSubcityLabel: 'Degmada Shaqada *',
    workerPlaceLabel: 'Goobta Shaqada *',
    workerPhoneLabel: 'Taleefanka (Qarsoon) *',
    minSalaryLabel: 'Mushaharka Ugu Yar (ETB) *',
    postHelperBtn: 'Soo Dhig Xogtayda',
    maxSalaryLabel: 'Mushaharka Ugu Badan (ETB) *',
    workSubcityLabel: 'Degmada Shaqada *',
    workPlaceLabel: 'Goobta Shaqada *',
    sendHireReqBtn: 'Dir Codsiga Shaqaaleynta',
    hireRequestBtn: 'Codso Shaqaaleyn',
    perMonth: '/ bishii',
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'Samee Koox',
    closeCreateForm: 'Xir',
    joinTeamBtn: 'Ku Biir Kood',
    teamSubcityLabel: 'Degmada Kooxda *',
    creatorNameLabel: 'Magaca Aasaasaha *',
    phoneLabel: 'Lambarka Taleefanka *',
    specificPlaceLabel: 'Goobta Gaarka ah (Dhismo, Wado, Xafiis) *',
    createTeamSubmit: 'Samee Koox & Kaar',
    joinThisTeamBtn: 'Ku Biir Kooxda',
    addToTeamBtn: 'Ku Dar Xubin',
    paySingleBtn: 'U Bixi Kooxda',
    payEqubBtn: 'Bixi Wareegga Equb',
    placeOrderBtn: 'Dir Dalabka Maanta',
    autoMixBtn: 'Isku Dar Cuntooyin Kala Duwan',
    selectForTeamBtn: 'U Xulo Kooxda',
    selectedDishBtn: 'La Xushay',
  },
  services: {
    ...EN.services,
    catAll: 'Dhammaan',
    aboutServiceBtn: 'Faahfaahin',
    requestServiceBtn: 'Codso Adeeg',
    fullNameLabel: 'Magaca Buuxa *',
    phoneLabel: 'Taleefanka (+251...) *',
    preferredModeLabel: 'Qaabka Adeegga *',
    submitRequestBtn: 'Dir Codsiga',
    closeBtn: 'Xir',
  },
  forms: {
    ...EN.forms,
    forgotPassword: 'Ma ilowday erayga sirta ah?',
    regPhoneLabel: 'Taleefanka (09... / 07...)',
    regEmailLabel: 'Ciwaanka Iimaylka',
    regPasswordLabel: 'Erayga Sirta ah *',
    profFullNameLabel: 'Magaca Buuxa',
    profMobileLabel: 'Taleefanka Gacanta',
    profEmailLabel: 'Iimaylka',
    deliveryRegionLabel: 'Gobolka Gaarsiinta *',
    insideAddisBtn: 'Addis Ababa Gudaheeda',
    regionalCityBtn: 'Magaalo Gobol',
    recipientNameLabel: 'Magaca Qaataha *',
    recipientPhoneLabel: 'Taleefanka *',
    streetBldgLabel: 'Wadada / Dhismaha *',
    saveAddressBtn: 'Keydi Ciwaanka',
    saveUseAddressBtn: 'Keydi & Isticmaal',
    addrLabelHome: 'Guri',
    addrLabelOffice: 'Xafiis',
    addrLabelWarehouse: 'Bakhaar',
    addrLabelOther: 'Kale',
  },
};

const SW: FormTranslations = {
  ...EN,
  cancel: 'Ghairi',
  submit: 'Tuma',
  submitting: 'Inatuma...',
  saving: 'Inahifadhi...',
  saveChanges: 'Hifadhi Mabadiliko',
  phonePlaceholder: '09... au 07...',
  optional: 'Hiari',
  callBroker: 'Piga Dalali',
  telegram: 'Telegram',
  dismiss: 'Funga',
  callShort: 'Piga',
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Udalali Uliothibitishwa · Faragha ya Simu',
    heroTitle: 'Nyumba za Kuuza na Kukodisha, na Wasaidizi wa Nyumbani.',
    heroSubtitle:
      'Tangaza nyumba za kuuza au kukodisha, au unganisha wasaidizi wa nyumbani na familia. Namba za simu zinafichwa kwa Admin pekee.',
    callBrokerBtn: 'Piga Dalali: 0949497301',
    telegramBrokerBtn: 'Telegram Dalali',
    tabHouses: '1. Nyumba (Uza · Nunua · Kodisha)',
    tabHelpers: '2. Wasaidizi wa Nyumbani (Ajiri · Fanya Kazi)',
    refreshListings: 'Onyesha Upya',
    postYourHouse: 'Tangaza Nyumba Yako',
    closePostForm: 'Funga Fomu',
    requestHouseBtn: 'Omba Nyumba (Nunua / Kodisha)',
    allHouses: 'Nyumba Zote',
    forSale: 'Za Kuuza',
    forRent: 'Za Kukodisha',
    allSubcities: 'Wilaya Zote',
    listingTypeLabel: 'Aina ya Tangazo *',
    sellHouseOpt: 'Uza Nyumba',
    rentHouseOpt: 'Kodisha Nyumba',
    subcityLabel: 'Wilaya / Mtaa *',
    knownPlaceLabel: 'Mahali Maarufu *',
    sellingPriceLabel: 'Bei ya Kuuza (ETB) *',
    monthlyRentLabel: 'Kodi ya Mwezi (ETB) *',
    ownerPhoneLabel: 'Namba Yako ya Simu (Imefichwa) *',
    ownerNameLabel: 'Jina la Mmiliki',
    bedroomsLabel: 'Vyumba vya Kulala',
    publishHouseBtn: 'Chapisha Nyumba',
    yourNameLabel: 'Jina Lako *',
    fullNamePlaceholder: 'Jina kamili',
    yourPhoneLabel: 'Namba Yako ya Simu *',
    sendBrokerReqBtn: 'Tuma Ombi kwa Dalali',
    inquireBtn: 'Uliza',
    workAsHelperBtn: 'Fanya Kazi kama Msaidizi wa Nyumbani',
    hireHelperBtn: 'Ajiri Msaidizi wa Nyumbani',
    workerSubcityLabel: 'Eneo Unalotaka Kufanya Kazi *',
    workerPlaceLabel: 'Mahali Maalum *',
    workerPhoneLabel: 'Namba ya Simu (Imefichwa) *',
    minSalaryLabel: 'Mshahara wa Chini wa Mwezi (ETB) *',
    postHelperBtn: 'Chapisha Wasifu Wangu',
    maxSalaryLabel: 'Mshahara wa Juu wa Mwezi (ETB) *',
    workSubcityLabel: 'Wilaya ya Kazi *',
    workPlaceLabel: 'Mahali pa Kazi *',
    sendHireReqBtn: 'Tuma Ombi la Kuajiri',
    hireRequestBtn: 'Omba Kuajiri',
    perMonth: '/ mwezi',
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'Unda Timu',
    closeCreateForm: 'Funga',
    joinTeamBtn: 'Jiunge kwa Msimbo',
    teamSubcityLabel: 'Eneo la Timu *',
    creatorNameLabel: 'Jina la Mwanzilishi *',
    phoneLabel: 'Namba ya Simu *',
    specificPlaceLabel: 'Mahali Maalum (Jengo, Barabara, Ofisi) *',
    createTeamSubmit: 'Unda Timu na Kadi',
    joinThisTeamBtn: 'Jiunge na Timu Hii',
    addToTeamBtn: 'Ongeza Mwanachama',
    paySingleBtn: 'Lipa Kwa Timu Yote',
    payEqubBtn: 'Lipa Zamu ya Equb',
    placeOrderBtn: 'Agiza Chakula cha Leo',
    autoMixBtn: 'Changanya Vyakula Moja kwa Moja',
    selectForTeamBtn: 'Chagua kwa Timu',
    selectedDishBtn: 'Chakula Kilichochaguliwa',
  },
  services: {
    ...EN.services,
    catAll: 'Zote',
    aboutServiceBtn: 'Kuhusu Huduma',
    requestServiceBtn: 'Omba Huduma',
    fullNameLabel: 'Jina Kamili *',
    phoneLabel: 'Namba ya Simu (+251...) *',
    preferredModeLabel: 'Njia Unayopendelea *',
    submitRequestBtn: 'Tuma Ombi',
    closeBtn: 'Funga',
  },
  forms: {
    ...EN.forms,
    forgotPassword: 'Umesahau nenosiri?',
    regPhoneLabel: 'Namba ya Simu (09... / 07...)',
    regEmailLabel: 'Barua Pepe',
    regPasswordLabel: 'Nenosiri (angalau herufi 6) *',
    profFullNameLabel: 'Jina Kamili',
    profMobileLabel: 'Namba ya Simu',
    profEmailLabel: 'Barua Pepe',
    deliveryRegionLabel: 'Eneo la Uwasilishaji *',
    insideAddisBtn: 'Ndani ya Addis Ababa',
    regionalCityBtn: 'Mji wa Mkoa',
    recipientNameLabel: 'Jina la Mpokeaji *',
    recipientPhoneLabel: 'Simu ya Mkononi *',
    streetBldgLabel: 'Mtaa / Jengo Maalum *',
    saveAddressBtn: 'Hifadhi Anwani',
    saveUseAddressBtn: 'Hifadhi na Tumia',
    addrLabelHome: 'Nyumbani',
    addrLabelOffice: 'Ofisi',
    addrLabelWarehouse: 'Ghala',
    addrLabelOther: 'Nyingine',
  },
};

const AR: FormTranslations = {
  cancel: 'إلغاء',
  submit: 'إرسال',
  submitting: 'جاري الإرسال...',
  saving: 'جاري الحفظ...',
  saveChanges: 'حفظ التغييرات',
  phonePlaceholder: '09... أو 07...',
  optional: 'اختياري',
  callBroker: 'اتصل بالوسيط',
  telegram: 'تيليجرام',
  dismiss: 'إغلاق',
  callShort: 'اتصال',

  delalaw: {
    eyebrow: 'ديلالو · وساطة موثقة · حماية خصوصية الهاتف',
    heroTitle: 'منازل للبيع والإيجار، ومساعدات منزليات موثوقات.',
    heroSubtitle:
      'انشر منزلك للبيع أو الإيجار، أو تواصل لتوظيف مساعدة منزلية. تبقى أرقام هواتف الملاك والعاملات والعملاء مخفية تماماً على الخادم وتظهر للإدارة فقط — تواصل مع الوسيط مباشرة لإتمام الاتفاق بأمان.',
    callBrokerBtn: 'اتصل بالوسيط: 0949497301',
    telegramBrokerBtn: 'تيليجرام الوسيط',
    adminUnlocked: 'وضع الإدارة نشط · جميع أرقام الهواتف ظاهرة',
    activeHouses: 'المنازل المتاحة',
    availableHelpers: 'العاملات المتاحات',
    phonePrivacy: 'خصوصية الهاتف',
    adminOnly: 'للإدارة فقط',
    directBroker: 'الوسيط المباشر',
    tabHouses: '1. المنازل (بيع · شراء · إيجار)',
    tabHelpers: '2. المساعدات المنزليات (توظيف · عمل)',
    refreshListings: 'تحديث القوائم',
    housesHeading: 'سوق المنازل (بيع، شراء وإيجار)',
    housesSubtitle:
      'انشر المنزل مع المدينة الفرعية والمكان المعروف والسعر والهاتف. يظل رقم المالك مخفياً عن العامة وللإدارة فقط.',
    postYourHouse: 'انشر منزلك',
    closePostForm: 'إغلاق النموذج',
    requestHouseBtn: 'اطلب منزلاً (شراء / إيجار)',
    allHouses: 'كل المنازل',
    forSale: 'للبيع',
    forRent: 'للإيجار',
    allSubcities: 'كل الأحياء',
    searchHousesPlaceholder: 'ابحث بالحي أو المكان أو الرمز...',
    postHouseTitle: 'نشر منزل للبيع أو الإيجار',
    postHouseNote: 'يُحفظ رقم هاتفك بسرية للإدارة (0949497301) فقط ولا يظهر للعامة أبداً.',
    listingTypeLabel: 'نوع العرض *',
    sellHouseOpt: 'بيع منزل',
    rentHouseOpt: 'تأجير منزل',
    subcityLabel: 'المدينة الفرعية *',
    knownPlaceLabel: 'المكان المعروف / المنطقة *',
    knownPlacePlaceholder: 'مثال: بولي مدهانيالم خلف إدنا مول',
    sellingPriceLabel: 'سعر البيع (ETB) *',
    monthlyRentLabel: 'الإيجار الشهري (ETB) *',
    ownerPhoneLabel: 'رقم هاتفك (مخفي عن العامة) *',
    ownerNameLabel: 'اسم المالك',
    ownerNamePlaceholder: 'الاسم الكامل (اختياري)',
    bedroomsLabel: 'غرف النوم',
    houseTitleLabel: 'عنوان وتفاصيل المنزل',
    houseTitlePlaceholder: 'مثال: فيلا G+1 مع موقف سيارات',
    houseDescLabel: 'ملاحظات إضافية',
    houseDescPlaceholder: 'الطابق، المساحة أو أوقات المعاينة...',
    privacyHouseFooter: 'الإدارة فقط ترى رقم هاتفك. يتواصل المشترون عبر الوسيط (0949497301).',
    publishHouseBtn: 'نشر إعلان المنزل',
    publishingHouseBtn: 'جاري النشر...',
    inquireHouseTitle: 'الاستفسار عن منزل',
    requestHouseTitle: 'طلب منزل للشراء أو الإيجار',
    inquireBrokerHint: 'أرسل بياناتك للوسيط أو اتصل مباشرة على 0949497301.',
    yourNameLabel: 'اسمك *',
    fullNamePlaceholder: 'الاسم الكامل',
    yourPhoneLabel: 'رقم هاتفك *',
    iWantToLabel: 'أرغب في',
    buyHouseOpt: 'شراء منزل',
    rentOpt: 'استئجار منزل',
    preferredSubcityLabel: 'المدينة الفرعية المفضلة',
    maxBudgetLabel: 'أقصى ميزانية (ETB)',
    budgetPlaceholder: 'ميزانية اختيارية',
    viewingMsgLabel: 'موعد المعاينة أو التفاصيل',
    viewingMsgPlaceholder: 'متى ترغب في المعاينة أو ما المساحة المطلوبة؟',
    sendBrokerReqBtn: 'إرسال الطلب للوسيط',
    sendingBtn: 'جاري الإرسال...',
    noHousesMatch: 'لا توجد منازل مطابقة للبحث حالياً',
    noHousesMatchSub: 'انشر أول منزل أو أرسل طلب شراء/إيجار إلى 0949497301.',
    ownerPhoneHidden: 'هاتف المالك مخفي (للإدارة فقط). تواصل مع الوسيط.',
    inquireBtn: 'استفسار',
    helpersHeading: 'توظيف المساعدات المنزليات',
    helpersSubtitle:
      'تنشر العاملة مكان العمل والحد الأدنى للراتب، ويرسل أصحاب العمل طلباتهم. جميع الأرقام مخفية وتظهر للإدارة (0949497301) فقط.',
    workAsHelperBtn: 'العمل كمساعدة منزلية',
    closeWorkerForm: 'إغلاق نموذج العاملة',
    hireHelperBtn: 'طلب توظيف مساعدة منزلية',
    closeHireForm: 'إغلاق نموذج التوظيف',
    allPrefSubcities: 'كل مناطق العمل المفضلة',
    searchHelpersPlaceholder: 'ابحث بالاسم أو المنطقة أو المهارات...',
    workerFormTitle: 'تسجيل كمساعدة منزلية',
    workerFormSubtitle:
      'رقم هاتفك مخفي تماماً عن أصحاب العمل ويظهر للإدارة (0949497301) فقط. يمكنك أيضاً التواصل عبر تيليجرام.',
    workerSubcityLabel: 'المنطقة المفضلة للعمل *',
    workerPlaceLabel: 'المكان المحدد للعمل *',
    workerPlacePlaceholder: 'مثال: CMC، جيرجي، بولي بلبولا',
    workerPhoneLabel: 'رقم الهاتف (مخفي عن أصحاب العمل) *',
    minSalaryLabel: 'الحد الأدنى للراتب الشهري (ETB) *',
    workScheduleLabel: 'نظام العمل',
    schedFlexible: 'إقامة أو دوام يومي',
    schedLiveIn: 'إقامة فقط',
    schedDaily: 'دوام يومي فقط',
    skillsLabel: 'المهارات والخبرة (اختياري)',
    skillsPlaceholder: 'مثال: الطبخ الإثيوبي، رعاية الأطفال، تنظيف المنزل',
    privacyWorkerFooter: 'رقم هاتفك محمي ويظهر للإدارة (0949497301) فقط.',
    postHelperBtn: 'نشر ملفي',
    postingHelperBtn: 'جاري النشر...',
    hireFormTitle: 'إرسال طلب توظيف مساعدة منزلية',
    hireFormSubtitle:
      'أرسل تفاصيل طلبك أو تواصل معنا مباشرة على 0949497301 أو تيليجرام لترتيب التوظيف.',
    maxSalaryLabel: 'الحد الأقصى للراتب الشهري (ETB) *',
    workSubcityLabel: 'مدينة العمل الفرعية *',
    workPlaceLabel: 'مكان العمل المحدد *',
    workPlacePlaceholder: 'مثال: بولي أطلس، خلف مبنى الاتحاد الأوروبي',
    hireNotesLabel: 'احتياجات المنزل وملاحظات الدوام',
    hireNotesPlaceholder: 'حجم العائلة أو متطلبات العمل...',
    sendHireReqBtn: 'إرسال طلب التوظيف',
    noHelpersMatch: 'لا توجد طلبات عاملات مطابقة حالياً',
    noHelpersMatchSub: 'أرسل طلب توظيف أعلاه أو اتصل على 0949497301.',
    helperLabel: 'مساعدة منزلية',
    wantsToWorkIn: 'ترغب بالعمل في',
    minSalaryShort: 'الحد الأدنى للراتب:',
    workerPhoneHidden: 'هاتف العاملة مخفي (للإدارة فقط). تواصل معنا للتوظيف.',
    hireRequestBtn: 'طلب توظيف',
    activeHireRequestsTitle: 'طلبات التوظيف النشطة من العائلات',
    activeHireRequestsSub: 'عائلات تبحث عن عاملات حالياً. اتصل على 0949497301 أو راسلنا على تيليجرام.',
    clientPhoneProtected: 'هاتف العميل محمي',
    perMonth: '/ شهرياً',
  },

  misa: {
    eyebrow: 'ምሳ በ 150 · نادي غداء الفريق المكون من 5 أعضاء',
    heroTitle: 'ምሳ በ 150 (Foods)',
    heroSubtitle:
      'أنشئ فريقاً من 5 أعضاء (يُنصح ضمن 100 متر)، واختر أطباقاً مختلفة بـ 150 بر في ميسوب واحد أو 5 أطباق، وادفع عبر بطاقة iSaw أو الإيكوب.',
    createTeamBtn: 'إنشاء فريق',
    closeCreateForm: 'إغلاق النموذج',
    joinTeamBtn: 'انضمام برمز الدعوة',
    closeJoinForm: 'إغلاق الانضمام',
    signInStartBtn: 'سجّل الدخول لإنشاء أو الانضمام لفريق',
    dishPrice: 'سعر الطبق',
    teamDaily: 'إجمالي 5 أعضاء',
    recommendedDistance: 'النطاق الموصى به',
    freeMeal: 'مكافأة 5 أيام',
    createFormTitle: 'إنشاء فريق ምሳ በ 150',
    createFormSubtitle: 'أدخل المدينة الفرعية، اسم المنشئ، رقم الهاتف، والمكان المحدد.',
    teamSubcityLabel: 'المدينة الفرعية للفريق *',
    creatorNameLabel: 'اسم المنشئ *',
    creatorNamePlaceholder: 'الاسم الكامل',
    phoneLabel: 'رقم الهاتف *',
    specificPlaceLabel: 'المكان المحدد (المبنى، الشارع، المكتب) *',
    specificPlacePlaceholder: 'مثال: شارع مدهانيالم، مبنى أبسينيا الطابق 3 مكتب 304',
    distanceRecPrefix: 'توصية المسافة:',
    distanceRecText:
      'لا يلزم GPS، ولكن يُنصح بأن يكون الأعضاء الخمسة ضمن مسافة 100 متر تقريباً ليصل الطعام ساخناً معاً.',
    createTeamSubmit: 'إنشاء الفريق وإصدار البطاقة',
    creatingTeam: 'جاري الإنشاء...',
    joinFormTitle: 'انضم إلى فريق بحسابك',
    joinFormSubtitle: 'أدخل رمز الدعوة (مثل MISA-4821) واختر طبقك بـ 150 بر.',
    inviteCodeLabel: 'رمز دعوة الفريق',
    previewTeamBtn: 'معاينة الفريق',
    checkingBtn: 'جاري الفحص...',
    pickDishLabel: 'اختر طبقك بـ 150 بر',
    joinThisTeamBtn: 'انضم إلى هذا الفريق',
    joiningBtn: 'جاري الانضمام...',
    teamRosterTitle: 'أعضاء الفريق والأطباق المختارة',
    teammateNamePlaceholder: 'اسم العضو *',
    teammatePhonePlaceholder: 'الهاتف (اختياري)',
    addToTeamBtn: 'إضافة للفريق',
    addingBtn: 'جاري الإضافة...',
    walletTitle: 'شحن بطاقة محفظة iSaw',
    singlePayer: 'دافع واحد',
    equbRotation: 'إيكوب',
    daysToFund: 'عدد الأيام المدفوعة',
    methodLabel: 'طريقة الدفع',
    refPlaceholder: 'رقم مرجع اختياري',
    paySingleBtn: 'ادفع مرة واحدة للفريق',
    payEqubBtn: 'ادفع جولة الإيكوب',
    orderPanelTitle: 'طلب الغداء اليومي للفريق',
    mesobModeTitle: '5 أطباق في ميسوب واحد',
    mesobModeDesc: 'تقديم مشترك معاً',
    separateModeTitle: '5 أطباق منفصلة',
    separateModeDesc: '5 علب فردية',
    teamLineupTitle: 'قائمة وجبات الفريق اليوم',
    placeOrderBtn: 'إرسال طلب اليوم',
    placingOrder: 'جاري إرسال الطلب...',
    streakTitle: 'وجبة مجانية كل 5 أيام',
    claimFreeBtn: 'إرسال الوجبة المجانية للمنشئ',
    claimingFreeBtn: 'جاري الإرسال...',
    menuHeading: 'قائمة اليوم بـ 150 بر (ምሳ በ 150)',
    menuSubtitle: 'انقر على أطباق مختلفة لتعيينها لأعضاء فريقك.',
    autoMixBtn: 'تنويع الأطباق تلقائياً',
    autoAdvanceLabel: 'الانتقال تلقائياً للعضو التالي عند النقر',
    selectForTeamBtn: 'اختر للفريق',
    selectedDishBtn: 'الطبق المختار',
  },

  services: {
    eyebrow: 'مكتب iSaw للخدمات الرقمية والمستندات',
    heroTitle: 'خدمات الويب، التراخيص ومعالجة المستندات.',
    heroSubtitle: 'أرسل طلبات المواقع والصيانة والتقديم الإلكتروني مع رفع الملفات أو الدعم المباشر.',
    searchPlaceholder: 'ابحث عن خدمة (موقع، جواز، رخصة، شهادة)...',
    catAll: 'الكل',
    catWeb: 'الويب والصيانة',
    catApps: 'التقديم الإلكتروني',
    catLicensing: 'التراخيص والهويات',
    catCertificates: 'الشهادات والمستندات',
    aboutServiceBtn: 'حول الخدمة',
    requestServiceBtn: 'اطلب الخدمة',
    noResultsTitle: 'لم يتم العثور على خدمات مطابقة',
    noResultsSub: 'امسح البحث أو اختر الكل لعرض جميع الخدمات.',
    resetFiltersBtn: 'إعادة ضبط البحث',
    modalTitle: 'نموذج طلب الخدمة',
    fullNameLabel: 'الاسم الكامل *',
    fullNamePlaceholder: 'مثال: أحمد محمد',
    phoneLabel: 'رقم الهاتف (+251...) *',
    preferredModeLabel: 'طريقة التنفيذ المفضلة *',
    modeOnline: 'عبر الإنترنت (تيليجرام / واتساب)',
    modeInPerson: 'زيارة شخصية',
    modeOnsite: 'زيارة شخصية / ميدانية لموقعك',
    visitLocationLabel: 'موقع اللقاء / الزيارة المفضل',
    visitLocationOnsiteLabel: 'عنوانك / موقعك للزيارة',
    visitLocationPlaceholder: 'مثال: بولي مدهانيالم، المكتب أو المتجر',
    sendingMethodLabel: 'طريقة إرسال الملفات *',
    receivingMethodLabel: 'طريقة استلام النتيجة *',
    sendOptUpload: 'رفع ملفات رقمية (PDF/JPG/PNG/DOCX)',
    sendOptChat: 'إرسال عبر تيليجرام / واتساب / البريد',
    sendOptText: 'كتابة التفاصيل نصياً فقط',
    recvOptLiveLink: 'رابط موقع مباشر / معاينة',
    recvOptFiles: 'ملفات رقمية (PDF/ZIP/صور)',
    recvOptConfirm: 'تأكيد التقديم ورقم المرجع',
    recvOptStatus: 'تحديث الحالة عبر الهاتف / تيليجرام',
    attachDocsLabel: 'إرفاق مستندات (PDF, JPG, PNG, DOCX)',
    chooseFilesBtn: 'اختر الملفات',
    attachHint: 'اختياري الآن — أو أرسل الملفات لاحقاً عبر تيليجرام/واتساب.',
    shortDetailsLabel: 'تفاصيل مختصرة',
    shortDetailsPlaceholder: 'اشرح طلبك والموعد المطلوب...',
    submitRequestBtn: 'إرسال الطلب',
    submittingRequest: 'جاري الإرسال...',
    orDirectChat: 'أو محادثة فورية مباشرة',
    callDirectly: 'اتصل مباشرة:',
    submittedTitle: 'تم إرسال الطلب!',
    backToServicesBtn: 'العودة للخدمات',
    closeBtn: 'إغلاق',
  },

  forms: {
    rfqModalTitle: 'نشر طلب شراء بالجملة (RFQ)',
    rfqModalSub: 'يتلقى الموردون المعتمدون تنبيهات فورية لتقديم عروض أسعار.',
    rfqTitleLabel: 'عنوان المنتج / الطلب',
    rfqTitlePlaceholder: 'مثال: 25 سماعة استوديو لمكتب أديس أبابا',
    rfqCategoryLabel: 'الفئة',
    rfqQtyLabel: 'الكمية',
    rfqUnitLabel: 'الوحدة',
    rfqTargetPriceLabel: 'السعر المستهدف (ETB اختياري)',
    rfqDestCityLabel: 'مدينة التوصيل',
    rfqSpecsLabel: 'المواصفات ومتطلبات التوصيل',
    rfqSpecsPlaceholder: 'اذكر المواصفات والضمان وموعد التسليم...',
    rfqPublishBtn: 'نشر طلب الشراء',
    rfqPublishing: 'جاري النشر...',
    contactTitlePrefix: 'تواصل مع',
    contactSub: 'مراسلة تجارية مباشرة عبر iSaw market',
    contactSubjectLabel: 'الموضوع',
    contactMsgLabel: 'الرسالة إلى المورد',
    contactMsgPlaceholder: 'اسأل عن أسعار الجملة أو التوفر أو وقت التجهيز...',
    contactSendBtn: 'إرسال الاستفسار',
    contactSending: 'جاري الإرسال...',
    reportTitle: 'الإبلاغ عن تعامل خارج المنصة',
    reportReasonLabel: 'سبب المخالفة',
    reportNotesLabel: 'ملاحظات إضافية (اختياري)',
    reportNotesPlaceholder: 'صف ما حدث بإيجاز...',
    reportSubmitBtn: 'إرسال البلاغ',
    forgotPassword: 'نسيت كلمة المرور؟',
    sendingReset: 'جاري الإرسال...',
    regPhoneLabel: 'رقم الهاتف (09... / 07...)',
    regEmailLabel: 'البريد الإلكتروني',
    regZoneLabel: 'منطقة التوصيل المخصصة',
    regPickupLabel: 'عنوان المتجر / الاستلام',
    regPasswordLabel: 'كلمة المرور (6 أحرف على الأقل) *',
    profFullNameLabel: 'الاسم الكامل',
    profMobileLabel: 'رقم الجوال (09... أو 07...)',
    profEmailLabel: 'البريد الإلكتروني',
    profZoneLabel: 'منطقة التوصيل',
    profPickupLabel: 'عنوان المتجر / الاستلام',
    changePasswordHeader: 'تغيير كلمة المرور (اختياري)',
    curPasswordPlaceholder: 'كلمة المرور الحالية',
    newPasswordPlaceholder: 'كلمة المرور الجديدة (6 أحرف على الأقل)',
    deliveryRegionLabel: 'منطقة التوصيل *',
    insideAddisBtn: 'داخل أديس أبابا',
    regionalCityBtn: 'مدينة إقليمية (إثيوبيا)',
    outsideAddisOpt: 'خارج أديس أبابا (إقليمي)',
    addisSubcityLabel: 'المدينة الفرعية في أديس أبابا *',
    destCityLabel: 'مدينة الوجهة *',
    addressLabelField: 'تسمية العنوان',
    recipientNameLabel: 'اسم المستلم *',
    recipientPhoneLabel: 'رقم الجوال *',
    streetBldgLabel: 'الشارع / المبنى / الطابق *',
    landmarkLabel: 'أقرب معلم معروف (اختياري)',
    saveAddressBtn: 'حفظ عنوان التوصيل',
    saveUseAddressBtn: 'حفظ واستخدام العنوان',
    addrLabelHome: 'المنزل',
    addrLabelOffice: 'المكتب',
    addrLabelWarehouse: 'المستودع',
    addrLabelOther: 'أخرى',
    transRefPlaceholderCbe: 'رقم المعاملة (مثل FT26050D5LKK)',
    transRefPlaceholderTelebirr: 'رقم مرجع Telebirr',
    sellerShopSetupTitle: 'افتح متجرك المعتمد',
    sellerShopNameLabel: 'اسم المتجر *',
    sellerCategoryLabel: 'الفئة الرئيسية',
    sellerCityLabel: 'المدينة *',
    sellerSubcityLabel: 'الحي / المدينة الفرعية *',
    sellerRegionLabel: 'المنطقة',
    sellerPickupAddrLabel: 'عنوان المتجر / المستودع للاستلام *',
    sellerContactPhoneLabel: 'هاتف المتجر',
    sellerBioLabel: 'نبذة عن المتجر (اختياري)',
    sellerLaunchShopBtn: 'إطلاق متجري',
    sellerCreatingShop: 'جاري الإنشاء...',
    sellerEditProductTitle: 'تعديل المنتج',
    sellerCreateProductTitle: 'إضافة منتج جديد',
    sellerProductPhotosLabel: 'صور المنتج',
    sellerUploadPhotoBtn: 'رفع صورة',
    sellerTiktokLabel: 'رابط فيديو تيك توك (اختياري)',
    sellerTitleDetailsLabel: 'العنوان والتفاصيل الثنائية',
    sellerNameEnPlaceholder: 'اسم المنتج (بالإنجليزية) *',
    sellerNameAmPlaceholder: 'اسم المنتج (بالأمهرية — اختياري)',
    sellerDescEnPlaceholder: 'المواصفات والضمان بالإنجليزية *',
    sellerDescAmPlaceholder: 'الوصف بالأمهرية (اختياري)',
    sellerPriceLabel: 'السعر (ETB) *',
    sellerStockLabel: 'الكمية المتوفرة *',
    sellerConditionLabel: 'الحالة',
    sellerMoqLabel: 'أقل كمية طلب (MOQ)',
    sellerUnitLabel: 'الوحدة',
    sellerLeadDaysLabel: 'مدة التجهيز (أيام)',
    sellerSupplyAbilityLabel: 'القدرة التوريدية',
    sellerDeliveryRuleLabel: 'قاعدة التوصيل والدفع',
    sellerDiscountsLabel: 'خصومات الجملة (اختياري)',
    sellerPublishProductBtn: 'نشر المنتج',
    sellerQuoteBtn: 'إرسال عرض السعر',
    sellerQuoteUnitPriceLabel: 'سعر الوحدة (ETB) *',
    sellerQuoteLinkProductLabel: 'ربط منتج من الكتالوج (اختياري)',
    sellerQuoteNoteLabel: 'ملاحظة المورد (اختياري)',
  },
};

const FORM_BUNDLES: Record<LanguageCode, FormTranslations> = {
  en: EN,
  am: AM,
  om: OM,
  ti: TI,
  so: SO,
  sw: SW,
  ar: AR,
};

export function useFormTranslations(): FormTranslations {
  const { lang } = useI18n();
  return FORM_BUNDLES[lang] || EN;
}
