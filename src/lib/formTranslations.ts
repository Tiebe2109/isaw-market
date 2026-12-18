import { useI18n, type LanguageCode } from './i18n';

export interface FormTranslations {
  // Shared
  cancel: string;
  submit: string;
  submitting: string;
  saving: string;
  saveChanges: string;
  phonePlaceholder: string;
  optional: string;
  callBroker: string;
  telegram: string;

  // Delalaw (Broker) Page & 4 Forms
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
    bedroomsLabel: string;
    houseTitleLabel: string;
    houseDescLabel: string;
    privacyHouseFooter: string;
    publishHouseBtn: string;
    publishingHouseBtn: string;
    inquireHouseTitle: string;
    requestHouseTitle: string;
    inquireBrokerHint: string;
    yourNameLabel: string;
    yourPhoneLabel: string;
    iWantToLabel: string;
    buyHouseOpt: string;
    rentOpt: string;
    preferredSubcityLabel: string;
    maxBudgetLabel: string;
    viewingMsgLabel: string;
    sendBrokerReqBtn: string;
    sendingBtn: string;
    noHousesMatch: string;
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
    sendHireReqBtn: string;
    noHelpersMatch: string;
    wantsToWorkIn: string;
    minSalaryShort: string;
    workerPhoneHidden: string;
    hireRequestBtn: string;
    activeHireRequestsTitle: string;
    activeHireRequestsSub: string;
    clientPhoneProtected: string;
    perMonth: string;
  };

  // Misa 150 (Foods) Page & Forms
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
    addTeammateBtn: string;
    closeAddTeammate: string;
    teammateNameLabel: string;
    teammatePhoneLabel: string;
    teammateDishLabel: string;
    addToTeamBtn: string;
    addingBtn: string;
    walletTitle: string;
    paymentModeLabel: string;
    singlePayer: string;
    equbRotation: string;
    daysToFund: string;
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
    selectForTeamBtn: string;
    selectedDishBtn: string;
  };

  // Services Page & Request Form
  services: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    searchPlaceholder: string;
    requestServiceBtn: string;
    moreDetailsBtn: string;
    modalTitle: string;
    fullNameLabel: string;
    phoneLabel: string;
    preferredModeLabel: string;
    modeOnline: string;
    modeInPerson: string;
    modeOnsite: string;
    visitLocationLabel: string;
    visitLocationPlaceholder: string;
    sendingMethodLabel: string;
    receivingMethodLabel: string;
    attachDocsLabel: string;
    chooseFilesBtn: string;
    shortDetailsLabel: string;
    shortDetailsPlaceholder: string;
    submitRequestBtn: string;
    submittingRequest: string;
    orDirectChat: string;
    callDirectly: string;
    submittedTitle: string;
    sendAnotherBtn: string;
  };

  // Storefront, Account, Destination, Checkout & Seller Forms
  forms: {
    // Storefront RFQ / Contact / Report Modals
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
    reportSubmitBtn: string;

    // Account Login / Register / Profile Forms
    forgotPassword: string;
    sendingReset: string;
    regPhoneLabel: string;
    regEmailLabel: string;
    regZoneLabel: string;
    regPickupLabel: string;
    profFullNameLabel: string;
    profMobileLabel: string;
    profEmailLabel: string;
    profZoneLabel: string;
    profPickupLabel: string;
    changePasswordHeader: string;
    curPasswordPlaceholder: string;
    newPasswordPlaceholder: string;

    // Destination & Cart Address Forms
    deliveryRegionLabel: string;
    insideAddisBtn: string;
    regionalCityBtn: string;
    addisSubcityLabel: string;
    destCityLabel: string;
    addressLabelField: string;
    recipientNameLabel: string;
    recipientPhoneLabel: string;
    streetBldgLabel: string;
    landmarkLabel: string;
    saveAddressBtn: string;
    addrLabelHome: string;
    addrLabelOffice: string;
    addrLabelWarehouse: string;
    addrLabelOther: string;
    transRefLabel: string;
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
    bedroomsLabel: 'Bedrooms',
    houseTitleLabel: 'House Title & Details',
    houseDescLabel: 'Additional Property Notes',
    privacyHouseFooter: 'Only Admin sees your phone number. Buyers call Broker (0949497301).',
    publishHouseBtn: 'Publish House Listing',
    publishingHouseBtn: 'Posting House...',
    inquireHouseTitle: 'Inquire About House',
    requestHouseTitle: 'Request a House to Buy or Rent',
    inquireBrokerHint: 'Send your contact to our broker or call 0949497301 directly.',
    yourNameLabel: 'Your Name *',
    yourPhoneLabel: 'Your Phone Number *',
    iWantToLabel: 'I Want To',
    buyHouseOpt: 'Buy a House',
    rentOpt: 'Rent a House',
    preferredSubcityLabel: 'Preferred Subcity',
    maxBudgetLabel: 'Max Budget (ETB)',
    viewingMsgLabel: 'Preferred Viewing Time or Details',
    sendBrokerReqBtn: 'Send Request to Broker',
    sendingBtn: 'Sending...',
    noHousesMatch: 'No houses match your filter yet',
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
    privacyWorkerFooter:
      'Your phone number is protected and visible only to Admin (0949497301).',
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
    sendHireReqBtn: 'Send Hiring Request',
    noHelpersMatch: 'No posted home helpers match yet',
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
    eyebrow: 'ምሳ በ 150 · 5-Member Office & Neighborhood Lunch Club',
    heroTitle: 'Eat together for 150 ETB with one shared Mesob or 5 plates.',
    heroSubtitle:
      'Create a 5-member team, pick different 150 ETB Ethiopian dishes for each person, fund your Green-to-Red iSaw Wallet Card once or via Equb, and earn 1 free meal for the creator after 5 streak days.',
    createTeamBtn: 'Create Team',
    closeCreateForm: 'Close Form',
    joinTeamBtn: 'Join Team via Code',
    closeJoinForm: 'Close Join Form',
    signInStartBtn: 'Sign In to Start or Join a Team',
    dishPrice: 'Dish Price',
    teamDaily: '5-Member Daily',
    recommendedDistance: 'Recommended Area',
    freeMeal: '5-Day Streak',
    createFormTitle: 'Create a ምሳ በ 150 Team',
    createFormSubtitle:
      'Enter your subcity, creator name, phone number, and specific place. After creating, choose different 150 ETB foods for your team.',
    teamSubcityLabel: 'Team Subcity *',
    creatorNameLabel: 'Creator Name *',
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
    joinThisTeamBtn: 'Join This Team & Get iSaw Card',
    joiningBtn: 'Joining...',
    teamRosterTitle: 'Team Members & Preferred Foods',
    addTeammateBtn: '+ Add Teammate',
    closeAddTeammate: 'Cancel Add',
    teammateNameLabel: 'Teammate Name *',
    teammatePhoneLabel: 'Phone (Optional)',
    teammateDishLabel: 'Preferred 150 ETB Dish',
    addToTeamBtn: 'Add Teammate',
    addingBtn: 'Adding...',
    walletTitle: 'Fund iSaw Wallet Card',
    paymentModeLabel: 'Payment Mode',
    singlePayer: 'Single Payer (1 Pays All)',
    equbRotation: 'Equb Rotation',
    daysToFund: 'Days to Prepay',
    paySingleBtn: 'Pay Once for Team',
    payEqubBtn: 'Pay Next Equb Round',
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
    selectForTeamBtn: 'Select For Team',
    selectedDishBtn: 'Selected Dish',
  },

  services: {
    eyebrow: 'iSaw Tech Digital & Document Desk',
    heroTitle: 'Digital Services, Licenses & Document Processing.',
    heroSubtitle:
      'Submit web projects, maintenance, online applications, licensing, and document requests with file uploads or direct Telegram/WhatsApp support.',
    searchPlaceholder: 'Search services (website, passport, TIN, license, certificate)...',
    requestServiceBtn: 'Request Service',
    moreDetailsBtn: 'More Details',
    modalTitle: 'Service Request Form',
    fullNameLabel: 'Full Name *',
    phoneLabel: 'Phone Number (+251...) *',
    preferredModeLabel: 'Preferred Mode *',
    modeOnline: 'Online via Telegram/WhatsApp',
    modeInPerson: 'In-Person Visit',
    modeOnsite: 'In-Person / On-Site Visit (We can come to you)',
    visitLocationLabel: 'Preferred Meeting / Visit Location',
    visitLocationPlaceholder: 'e.g. Bole Medhanialem, office/shop name or landmark',
    sendingMethodLabel: 'How You Send Files / Details *',
    receivingMethodLabel: 'How You Receive Output *',
    attachDocsLabel: 'Attach Documents (PDF, JPG, PNG, DOCX · max 5 files)',
    chooseFilesBtn: 'Choose Files',
    shortDetailsLabel: 'Short Details',
    shortDetailsPlaceholder: 'Describe your request, issue, target deadline, or required details...',
    submitRequestBtn: 'Submit Request',
    submittingRequest: 'Submitting Request...',
    orDirectChat: 'or instant direct chat',
    callDirectly: 'Call directly:',
    submittedTitle: 'Request Submitted!',
    sendAnotherBtn: 'Submit Another Request',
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
    rfqSpecsPlaceholder:
      'Describe specs, warranty expectations, packaging, or required delivery timeline...',
    rfqPublishBtn: 'Publish Buying Request',
    rfqPublishing: 'Publishing...',
    contactTitlePrefix: 'Contact',
    contactSub: 'Direct wholesale messaging via iSaw market',
    contactSubjectLabel: 'Subject',
    contactMsgLabel: 'Message to Supplier',
    contactMsgPlaceholder:
      'Ask about bulk pricing, stock availability, lead time, or custom packaging...',
    contactSendBtn: 'Send Inquiry',
    contactSending: 'Sending...',
    reportTitle: 'Report Off-Platform Deal',
    reportReasonLabel: 'Violation Reason',
    reportNotesLabel: 'Details / Evidence',
    reportSubmitBtn: 'Submit Report',
    forgotPassword: 'Forgot password?',
    sendingReset: 'Sending reset link...',
    regPhoneLabel: 'Phone Number (09... / 07...)',
    regEmailLabel: 'Email Address (Firebase Auth)',
    regZoneLabel: 'Assigned Delivery Zone',
    regPickupLabel: 'Store / Pickup Address',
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
    addisSubcityLabel: 'Addis Ababa Subcity *',
    destCityLabel: 'Destination City *',
    addressLabelField: 'Address Label',
    recipientNameLabel: 'Recipient Name *',
    recipientPhoneLabel: 'Mobile Phone *',
    streetBldgLabel: 'Specific Street / Building / Floor *',
    landmarkLabel: 'Known Landmark (Optional)',
    saveAddressBtn: 'Save Delivery Address',
    addrLabelHome: 'Home',
    addrLabelOffice: 'Office',
    addrLabelWarehouse: 'Warehouse',
    addrLabelOther: 'Other',
    transRefLabel: 'Transaction Reference ID *',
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
    postHouseNote:
      'ስልክ ቁጥርዎ ለአስተዳዳሪ (0949497301) ብቻ በሚስጥር ይቀመጣል፤ ለገዢዎች አይታይም።',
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
    bedroomsLabel: 'መኝታ ክፍሎች',
    houseTitleLabel: 'የቤቱ ርዕስ እና መግለጫ',
    houseDescLabel: 'ተጨማሪ መረጃ',
    privacyHouseFooter: 'ስልክዎን የሚያየው አስተዳዳሪ ብቻ ነው። ገዢዎች ወደ 0949497301 ይደውላሉ።',
    publishHouseBtn: 'ቤቱን ልቀቅ',
    publishingHouseBtn: 'በመለጠፍ ላይ...',
    inquireHouseTitle: 'ስለ ቤቱ መጠየቂያ ቅጽ',
    requestHouseTitle: 'የሚገዛ ወይም የሚከራይ ቤት መጠየቂያ ቅጽ',
    inquireBrokerHint: 'መረጃዎን ለደላላው ይላኩ ወይም በቀጥታ በ 0949497301 ይደውሉ።',
    yourNameLabel: 'ስምዎ *',
    yourPhoneLabel: 'ስልክ ቁጥርዎ *',
    iWantToLabel: 'የምፈልገው',
    buyHouseOpt: 'ቤት መግዛት',
    rentOpt: 'ቤት መከራየት',
    preferredSubcityLabel: 'የሚፈለግ ክፍለ ከተማ',
    maxBudgetLabel: 'ከፍተኛ በጀት (ብር)',
    viewingMsgLabel: 'መጎብኘት የሚፈልጉበት ሰዓት ወይም ተጨማሪ ማብራሪያ',
    sendBrokerReqBtn: 'ጥያቄውን ለደላላው ላክ',
    sendingBtn: 'በመላክ ላይ...',
    noHousesMatch: 'ከፍለጋዎ ጋር የሚመሳሰል ቤት አልተገኘም',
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
    sendHireReqBtn: 'የቅጥር ጥያቄ ላክ',
    noHelpersMatch: 'እስካሁን የተመዘገበ ሰራተኛ አልተገኘም',
    wantsToWorkIn: 'መስራት የምትፈልገው ቦታ፡',
    minSalaryShort: 'ዝቅተኛ ደመወዝ:',
    workerPhoneHidden: 'የሰራተኛው ስልክ ተደብቋል (ለአስተዳዳሪ ብቻ)። እኛን ያግኙ።',
    hireRequestBtn: 'ለመቅጠር ጠይቅ',
    activeHireRequestsTitle: 'ክፍት የቤት ሰራተኛ ቅጥር ጥያቄዎች',
    activeHireRequestsSub:
      'ሰራተኛ የሚፈልጉ ቤተሰቦች። ቦታው ከተመቸዎት በ 0949497301 ወይም በቴሌግራም ያግኙን።',
    clientPhoneProtected: 'የደንበኛ ስልክ የተጠበቀ',
    perMonth: '/ በወር',
  },

  misa: {
    eyebrow: 'ምሳ በ 150 · የ5 አባላት የምሳ ቡድን',
    heroTitle: 'በ 150 ብር በአንድ መሶብ ወይም በ5 የተለያየ ምግብ አብረው ይብሉ።',
    heroSubtitle:
      '5 አባላት ያሉት ቡድን ይፍጠሩ፣ ለእያንዳንዱ ሰው የተለያየ የ150 ብር ምግብ ይምረጡ፣ በiSaw ዋሌት ካርድ (አረንጓዴ/ቀይ) ወይም በእቁብ ይክፈሉ እና በ5 ቀን 1 ነጻ ምሳ ለቡድኑ መስራች ያግኙ።',
    createTeamBtn: 'ቡድን ፍጠር',
    closeCreateForm: 'ቅጹን ዝጋ',
    joinTeamBtn: 'በኮድ ቡድን ተቀላቀል',
    closeJoinForm: 'መቀላቀያ ዝጋ',
    signInStartBtn: 'ቡድን ለመጀመር ወይም ለመቀላቀል ይግቡ',
    dishPrice: 'የምግብ ዋጋ',
    teamDaily: 'የ5 አባላት ቀን',
    recommendedDistance: 'የሚመከር ርቀት',
    freeMeal: 'የ5 ቀን ሽልማት',
    createFormTitle: 'የምሳ በ 150 ቡድን መፍጠሪያ ቅጽ',
    createFormSubtitle:
      'ክፍለ ከተማ፣ የመስራች ስም፣ ስልክ ቁጥር እና ልዩ ቦታ ብቻ ያስገቡ። ከፈጠሩ በኋላ ለቡድኑ የተለያዩ ምግቦችን ይምረጡ።',
    teamSubcityLabel: 'የቡድኑ ክፍለ ከተማ *',
    creatorNameLabel: 'የመስራች ስም *',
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
    addTeammateBtn: '+ አባል ጨምር',
    closeAddTeammate: 'ዝጋ',
    teammateNameLabel: 'የአባሉ ስም *',
    teammatePhoneLabel: 'ስልክ ቁጥር (አማራጭ)',
    teammateDishLabel: 'የመረጠው የ150 ብር ምግብ',
    addToTeamBtn: 'ወደ ቡድኑ ጨምር',
    addingBtn: 'በመጨመር ላይ...',
    walletTitle: 'iSaw ዋሌት ካርድ ክፍያ',
    paymentModeLabel: 'የክፍያ አይነት',
    singlePayer: 'አንድ ሰው ለሁሉም ይከፍላል',
    equbRotation: 'በእቁብ ተራ',
    daysToFund: 'የሚከፈልባቸው ቀናት',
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
    selectForTeamBtn: 'ለቡድን ምረጥ',
    selectedDishBtn: 'የተመረጠ ምግብ',
  },

  services: {
    eyebrow: 'የiSaw ቴክ ዲጂታል እና የሰነድ አገልግሎት',
    heroTitle: 'የዌብሳይት፣ የፈቃድ እና የሰነድ አገልግሎቶች።',
    heroSubtitle:
      'የዌብሳይት ስራ፣ ጥገና፣ የኦንላይን ማመልከቻ፣ ፈቃድ እና ሰነድ ጥያቄዎችን በፋይል መስቀያ ወይም በቴሌግራም/ዋትስአፕ ያስገቡ።',
    searchPlaceholder: 'አገልግሎት ይፈልጉ (ዌብሳይት፣ ፓስፖርት፣ ቲን፣ ፈቃድ)...',
    requestServiceBtn: 'አገልግሎት ጠይቅ',
    moreDetailsBtn: 'ተጨማሪ መረጃ',
    modalTitle: 'የአገልግሎት መጠየቂያ ቅጽ',
    fullNameLabel: 'ሙሉ ስም *',
    phoneLabel: 'ስልክ ቁጥር (+251...) *',
    preferredModeLabel: 'የአገልግሎት አሰጣጥ *',
    modeOnline: 'በኦንላይን (ቴሌግራም/ዋትስአፕ)',
    modeInPerson: 'በአካል ቀጠሮ',
    modeOnsite: 'በአካል / ወደ ቦታዎ መጥተን',
    visitLocationLabel: 'የሚገናኙበት ወይም የስራ ቦታ',
    visitLocationPlaceholder: 'ለምሳሌ፡ ቦሌ መድኃኒዓለም ቢሮ/ሱቅ',
    sendingMethodLabel: 'ፋይል / መረጃ እንዴት ይልካሉ? *',
    receivingMethodLabel: 'ውጤቱን እንዴት መቀበል ይፈልጋሉ? *',
    attachDocsLabel: 'ሰነዶችን ያያይዙ (PDF, JPG, PNG, DOCX · እስከ 5)',
    chooseFilesBtn: 'ፋይሎችን ምረጥ',
    shortDetailsLabel: 'አጭር መግለጫ',
    shortDetailsPlaceholder: 'ጥያቄዎን ወይም የጊዜ ገደቡን እዚህ ይጻፉ...',
    submitRequestBtn: 'ጥያቄውን ላክ',
    submittingRequest: 'በመላክ ላይ...',
    orDirectChat: 'ወይም በቀጥታ ያውሩን',
    callDirectly: 'በቀጥታ ይደውሉ:',
    submittedTitle: 'ጥያቄው ተልኳል!',
    sendAnotherBtn: 'ሌላ ጥያቄ ላክ',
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
    reportNotesLabel: 'ዝርዝር ማብራሪያ',
    reportSubmitBtn: 'ሪፖርት ላክ',
    forgotPassword: 'የይለፍ ቃል ረስተዋል?',
    sendingReset: 'በመላክ ላይ...',
    regPhoneLabel: 'ስልክ ቁጥር (09... / 07...)',
    regEmailLabel: 'ኢሜይል አድራሻ',
    regZoneLabel: 'የመላኪያ አካባቢ',
    regPickupLabel: 'የሱቅ / መቀበያ አድራሻ',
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
    addisSubcityLabel: 'የአዲስ አበባ ክፍለ ከተማ *',
    destCityLabel: 'የመድረሻ ከተማ *',
    addressLabelField: 'የአድራሻ ስም',
    recipientNameLabel: 'የተቀባዩ ስም *',
    recipientPhoneLabel: 'ስልክ ቁጥር *',
    streetBldgLabel: 'ልዩ መንገድ / ህንጻ / ፎቅ *',
    landmarkLabel: 'የሚታወቅ ምልክት (አማራጭ)',
    saveAddressBtn: 'አድራሻውን አስቀምጥ',
    addrLabelHome: 'ቤት',
    addrLabelOffice: 'ቢሮ',
    addrLabelWarehouse: 'መጋዘን',
    addrLabelOther: 'ሌላ',
    transRefLabel: 'የግብይት መለያ ቁጥር (Ref ID) *',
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
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Tajaajila Dallaalaa Amanamaa · Iccitii Bilbilaa',
    heroTitle: 'Gurgurtaa fi Kiraa Manaa, akkasumas Hojjettoota Manaa.',
    heroSubtitle:
      'Mana gurguramu ykn kireeffamu maxxansaa, ykn hojjettuu manaa maatii waliin wal qunnamsiisaa. Bilbilli abbaa manaa fi hojjetaa iccitiidhaan Admin qofaaf mulʼata.',
    callBrokerBtn: 'Dallaalaa Bilbili: 0949497301',
    tabHouses: '1. Manneen (Gurguruu · Bitachuu · Kireessuu)',
    tabHelpers: '2. Hojjettoota Manaa (Qaxaruu · Hojjechuu)',
    postYourHouse: 'Mana Kee Maxxansi',
    requestHouseBtn: 'Mana Gaafadhu (Bitachuu / Kiraa)',
    listingTypeLabel: 'Gosa Tajaajilaa *',
    sellHouseOpt: 'Mana Gurguruu',
    rentHouseOpt: 'Mana Kireessuu',
    subcityLabel: 'Kutaa Magaalaa *',
    knownPlaceLabel: 'Iddoo Beekamaa *',
    sellingPriceLabel: 'Gatii Gurgurtaa (ETB) *',
    monthlyRentLabel: 'Kiraa Jiʼaa (ETB) *',
    ownerPhoneLabel: 'Lakkoofsa Bilbilaa Kee (Dhokataa) *',
    ownerNameLabel: 'Maqaa Abbaa Manaa',
    bedroomsLabel: 'Kutaa Ciisichaa',
    publishHouseBtn: 'Mana Maxxansi',
    yourNameLabel: 'Maqaa Kee *',
    yourPhoneLabel: 'Lakkoofsa Bilbilaa Kee *',
    sendBrokerReqBtn: 'Gaaffii Ergi',
    workAsHelperBtn: 'Akka Hojjetaa Manaatti Hojjechuu',
    hireHelperBtn: 'Hojjetaa Manaa Qaxaruu',
    workerSubcityLabel: 'Kutaa Magaalaa Hojii Filatamu *',
    workerPlaceLabel: 'Iddoo Hojjechuu Barbaaddu *',
    workerPhoneLabel: 'Lakkoofsa Bilbilaa (Dhokataa) *',
    minSalaryLabel: 'Mindaa Jiʼaa Xiqqaa (ETB) *',
    postHelperBtn: 'Odeeffannoo Koo Maxxansi',
    maxSalaryLabel: 'Mindaa Jiʼaa Olʼaanaa (ETB) *',
    workSubcityLabel: 'Kutaa Magaalaa Hojii *',
    workPlaceLabel: 'Iddoo Hojii *',
    sendHireReqBtn: 'Gaaffii Qaxarii Ergi',
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'Garee Uumi',
    joinTeamBtn: 'Koodiin Makami',
    teamSubcityLabel: 'Kutaa Magaalaa Garee *',
    creatorNameLabel: 'Maqaa Uumaa *',
    phoneLabel: 'Lakkoofsa Bilbilaa *',
    specificPlaceLabel: 'Iddoo Addaa (Gamoo, Daandii, Biiroo) *',
    createTeamSubmit: 'Garee Uumi & Kaardii Baasi',
    joinThisTeamBtn: 'Garee Kanatti Makami',
    addTeammateBtn: '+ Miseensa Dabali',
    placeOrderBtn: 'Ajaja Harʼaa Ergi',
  },
  services: {
    ...EN.services,
    requestServiceBtn: 'Tajaajila Gaafadhu',
    fullNameLabel: 'Maqaa Guutuu *',
    phoneLabel: 'Lakkoofsa Bilbilaa (+251...) *',
    preferredModeLabel: 'Haala Filatamu *',
    shortDetailsLabel: 'Ibsa Gabaabaa',
    submitRequestBtn: 'Gaaffii Ergi',
  },
  forms: {
    ...EN.forms,
    rfqTitleLabel: 'Mata Duree Oomishaa',
    rfqCategoryLabel: 'Ramaddii',
    rfqQtyLabel: 'Baayʼina',
    rfqDestCityLabel: 'Magaalaa Gaʼumsaa',
    rfqPublishBtn: 'Gaaffii Bittaa Maxxansi',
    contactSendBtn: 'Ergaa Ergi',
    forgotPassword: 'Jecha darbii dagattee?',
    regPhoneLabel: 'Lakkoofsa Bilbilaa (09... / 07...)',
    regEmailLabel: 'Teessoo Iimeelii',
    profFullNameLabel: 'Maqaa Guutuu',
    profMobileLabel: 'Lakkoofsa Moobaayilaa',
    profEmailLabel: 'Iimeelii',
    deliveryRegionLabel: 'Naannoo Geejjibaa *',
    insideAddisBtn: 'Finfinnee Keessa',
    regionalCityBtn: 'Magaalaa Naannoo',
    recipientNameLabel: 'Maqaa Fudhataa *',
    recipientPhoneLabel: 'Bilbila *',
    streetBldgLabel: 'Daandii / Gamoo Addaa *',
    saveAddressBtn: 'Teessoo Olkaaʼi',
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
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'ደላላው · እሙን አገልግሎት · ምስጢራዊ ቁጽሪ ተሌፎን',
    heroTitle: 'መሸጣን ክራይን ገዛ፣ ከምኡውን እሙናት ሰራሕተኛታት ገዛ።',
    callBrokerBtn: 'ደላላ ደውል: 0949497301',
    tabHouses: '1. ገዛውቲ (መሸጣ · ግዝኣት · ክራይ)',
    tabHelpers: '2. ሰራሕተኛታት ገዛ (ምቑጻር · ስራሕ)',
    postYourHouse: 'ገዛኻ ጠቕዕ',
    requestHouseBtn: 'ገዛ ሕተት (ግዝኣት / ክራይ)',
    listingTypeLabel: 'ዓይነት አገልግሎት *',
    sellHouseOpt: 'ገዛ መሸጣ',
    rentHouseOpt: 'ገዛ ክራይ',
    subcityLabel: 'ክፍለ ከተማ *',
    knownPlaceLabel: 'ፍሉጥ ቦታ *',
    sellingPriceLabel: 'ዋጋ መሸጣ (ETB) *',
    monthlyRentLabel: 'ወርሓዊ ክራይ (ETB) *',
    ownerPhoneLabel: 'ቁጽሪ ተሌፎንካ (ዝተሓብአ) *',
    publishHouseBtn: 'ገዛ ሕተም',
    yourNameLabel: 'ስምካ *',
    yourPhoneLabel: 'ቁጽሪ ተሌፎንካ *',
    sendBrokerReqBtn: 'ሕቶ ስደድ',
    workAsHelperBtn: 'ከም ሰራሕተኛ ገዛ ስራሕ',
    hireHelperBtn: 'ሰራሕተኛ ገዛ ቁጸር',
    workerSubcityLabel: 'ክፍለ ከተማ ስራሕ *',
    workerPlaceLabel: 'ፍሉይ ቦታ ስራሕ *',
    workerPhoneLabel: 'ቁጽሪ ተሌፎን (ዝተሓብአ) *',
    minSalaryLabel: 'ዝተሓተ ወርሓዊ ደሞዝ (ETB) *',
    postHelperBtn: 'ሓበሬታይ ጠቕዕ',
    maxSalaryLabel: 'ዝለዓለ ወርሓዊ ደሞዝ (ETB) *',
    workSubcityLabel: 'ክፍለ ከተማ ስራሕ *',
    workPlaceLabel: 'ፍሉይ ቦታ ስራሕ *',
    sendHireReqBtn: 'ሕቶ ምቑጻር ስደድ',
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'ጉጅለ ፍጠር',
    joinTeamBtn: 'ብኮድ ተጸንበር',
    teamSubcityLabel: 'ክፍለ ከተማ ጉጅለ *',
    creatorNameLabel: 'ስም መስራቲ *',
    phoneLabel: 'ቁጽሪ ተሌፎን *',
    specificPlaceLabel: 'ፍሉይ ቦታ (ህንጻ፣ ጽርግያ፣ ቢሮ) *',
    createTeamSubmit: 'ጉጅለ ፍጠር',
    joinThisTeamBtn: 'ተጸንበር',
    placeOrderBtn: 'ትእዛዝ ስደድ',
  },
  services: {
    ...EN.services,
    requestServiceBtn: 'ኣገልግሎት ሕተት',
    fullNameLabel: 'ሙሉእ ስም *',
    phoneLabel: 'ቁጽሪ ተሌፎን (+251...) *',
    submitRequestBtn: 'ሕቶ ስደድ',
  },
  forms: {
    ...EN.forms,
    forgotPassword: 'ፓስዎርድ ረሲዕካ?',
    regPhoneLabel: 'ቁጽሪ ተሌፎን (09... / 07...)',
    regEmailLabel: 'ኢመይል ኣድራሻ',
    profFullNameLabel: 'ሙሉእ ስም',
    profMobileLabel: 'ቁጽሪ ሞባይል',
    profEmailLabel: 'ኢመይል',
    deliveryRegionLabel: 'ዞባ መጓዓዝያ *',
    recipientNameLabel: 'ስም ተቐባሊ *',
    recipientPhoneLabel: 'ተሌፎን *',
    saveAddressBtn: 'ኣድራሻ ዓቅብ',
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
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Adeegga Dilaalka · Qarsoodiga Taleefanka',
    heroTitle: 'Guryo la Iibiyo & la Kireeyo, iyo Shaqaale Guri oo la Aamino.',
    callBrokerBtn: 'Wac Dilaalka: 0949497301',
    tabHouses: '1. Guryaha (Iib · Gadasho · Kiro)',
    tabHelpers: '2. Shaqaalaha Guriga (Shaqaaleyn · Shaqo)',
    postYourHouse: 'Soo Dhig Gurigaaga',
    requestHouseBtn: 'Codso Guri (Iib / Kiro)',
    listingTypeLabel: 'Nooca Adeegga *',
    sellHouseOpt: 'Guri Iib ah',
    rentHouseOpt: 'Guri Kiro ah',
    subcityLabel: 'Degmada *',
    knownPlaceLabel: 'Goobta la Yaqaan *',
    sellingPriceLabel: 'Qiimaha Iibka (ETB) *',
    monthlyRentLabel: 'Kirada Bishiiba (ETB) *',
    ownerPhoneLabel: 'Taleefankaaga (Qarsoon) *',
    publishHouseBtn: 'Daabac Guriga',
    yourNameLabel: 'Magacaaga *',
    yourPhoneLabel: 'Taleefankaaga *',
    sendBrokerReqBtn: 'U Dir Dilaalka',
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
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'Samee Koox',
    joinTeamBtn: 'Ku Biir Kood',
    teamSubcityLabel: 'Degmada Kooxda *',
    creatorNameLabel: 'Magaca Aasaasaha *',
    phoneLabel: 'Lambarka Taleefanka *',
    specificPlaceLabel: 'Goobta Gaarka ah (Dhismo, Wado, Xafiis) *',
    createTeamSubmit: 'Samee Koox & Kaar',
    joinThisTeamBtn: 'Ku Biir Kooxda',
    placeOrderBtn: 'Dir Dalabka Maanta',
  },
  services: {
    ...EN.services,
    requestServiceBtn: 'Codso Adeeg',
    fullNameLabel: 'Magaca Buuxa *',
    phoneLabel: 'Taleefanka (+251...) *',
    submitRequestBtn: 'Dir Codsiga',
  },
  forms: {
    ...EN.forms,
    forgotPassword: 'Ma ilowday erayga sirta ah?',
    regPhoneLabel: 'Taleefanka (09... / 07...)',
    regEmailLabel: 'Ciwaanka Iimaylka',
    profFullNameLabel: 'Magaca Buuxa',
    profMobileLabel: 'Taleefanka Gacanta',
    profEmailLabel: 'Iimaylka',
    deliveryRegionLabel: 'Gobolka Gaarsiinta *',
    recipientNameLabel: 'Magaca Qaataha *',
    recipientPhoneLabel: 'Taleefanka *',
    saveAddressBtn: 'Keydi Ciwaanka',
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
  delalaw: {
    ...EN.delalaw,
    eyebrow: 'Delalaw · Udalali Uliothibitishwa · Faragha ya Simu',
    heroTitle: 'Nyumba za Kuuza na Kukodisha, na Wasaidizi wa Nyumbani.',
    callBrokerBtn: 'Piga Dalali: 0949497301',
    tabHouses: '1. Nyumba (Uza · Nunua · Kodisha)',
    tabHelpers: '2. Wasaidizi wa Nyumbani (Ajiri · Fanya Kazi)',
    postYourHouse: 'Tangaza Nyumba Yako',
    requestHouseBtn: 'Omba Nyumba (Nunua / Kodisha)',
    listingTypeLabel: 'Aina ya Tangazo *',
    sellHouseOpt: 'Uza Nyumba',
    rentHouseOpt: 'Kodisha Nyumba',
    subcityLabel: 'Wilaya / Mtaa *',
    knownPlaceLabel: 'Mahali Maarufu *',
    sellingPriceLabel: 'Bei ya Kuuza (ETB) *',
    monthlyRentLabel: 'Kodi ya Mwezi (ETB) *',
    ownerPhoneLabel: 'Namba Yako ya Simu (Imefichwa) *',
    publishHouseBtn: 'Chapisha Nyumba',
    yourNameLabel: 'Jina Lako *',
    yourPhoneLabel: 'Namba Yako ya Simu *',
    sendBrokerReqBtn: 'Tuma Ombi kwa Dalali',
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
  },
  misa: {
    ...EN.misa,
    createTeamBtn: 'Unda Timu',
    joinTeamBtn: 'Jiunge kwa Msimbo',
    teamSubcityLabel: 'Eneo la Timu *',
    creatorNameLabel: 'Jina la Mwanzilishi *',
    phoneLabel: 'Namba ya Simu *',
    specificPlaceLabel: 'Mahali Maalum (Jengo, Barabara, Ofisi) *',
    createTeamSubmit: 'Unda Timu na Kadi',
    joinThisTeamBtn: 'Jiunge na Timu Hii',
    placeOrderBtn: 'Agiza Chakula cha Leo',
  },
  services: {
    ...EN.services,
    requestServiceBtn: 'Omba Huduma',
    fullNameLabel: 'Jina Kamili *',
    phoneLabel: 'Namba ya Simu (+251...) *',
    submitRequestBtn: 'Tuma Ombi',
  },
  forms: {
    ...EN.forms,
    forgotPassword: 'Umesahau nenosiri?',
    regPhoneLabel: 'Namba ya Simu (09... / 07...)',
    regEmailLabel: 'Barua Pepe',
    profFullNameLabel: 'Jina Kamili',
    profMobileLabel: 'Namba ya Simu',
    profEmailLabel: 'Barua Pepe',
    deliveryRegionLabel: 'Eneo la Uwasilishaji *',
    recipientNameLabel: 'Jina la Mpokeaji *',
    recipientPhoneLabel: 'Simu ya Mkononi *',
    saveAddressBtn: 'Hifadhi Anwani',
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
    bedroomsLabel: 'غرف النوم',
    houseTitleLabel: 'عنوان وتفاصيل المنزل',
    houseDescLabel: 'ملاحظات إضافية',
    privacyHouseFooter: 'الإدارة فقط ترى رقم هاتفك. يتواصل المشترون عبر الوسيط (0949497301).',
    publishHouseBtn: 'نشر إعلان المنزل',
    publishingHouseBtn: 'جاري النشر...',
    inquireHouseTitle: 'الاستفسار عن منزل',
    requestHouseTitle: 'طلب منزل للشراء أو الإيجار',
    inquireBrokerHint: 'أرسل بياناتك للوسيط أو اتصل مباشرة على 0949497301.',
    yourNameLabel: 'اسمك *',
    yourPhoneLabel: 'رقم هاتفك *',
    iWantToLabel: 'أرغب في',
    buyHouseOpt: 'شراء منزل',
    rentOpt: 'استئجار منزل',
    preferredSubcityLabel: 'المدينة الفرعية المفضلة',
    maxBudgetLabel: 'أقصى ميزانية (ETB)',
    viewingMsgLabel: 'موعد المعاينة أو التفاصيل',
    sendBrokerReqBtn: 'إرسال الطلب للوسيط',
    sendingBtn: 'جاري الإرسال...',
    noHousesMatch: 'لا توجد منازل مطابقة للبحث حالياً',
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
    sendHireReqBtn: 'إرسال طلب التوظيف',
    noHelpersMatch: 'لا توجد طلبات عاملات مطابقة حالياً',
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
    heroTitle: 'تناولوا الغداء معاً بـ 150 بر في ميسوب واحد أو 5 أطباق.',
    heroSubtitle:
      'أنشئ فريقاً من 5 أعضاء، واختر أطباقاً مختلفة بـ 150 بر لكل عضو، وادفع عبر بطاقة iSaw الخضراء/الحمراء أو الإيكوب.',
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
    addTeammateBtn: '+ إضافة عضو',
    closeAddTeammate: 'إلغاء',
    teammateNameLabel: 'اسم العضو *',
    teammatePhoneLabel: 'الهاتف (اختياري)',
    teammateDishLabel: 'الطبق المفضل بـ 150 بر',
    addToTeamBtn: 'إضافة للفريق',
    addingBtn: 'جاري الإضافة...',
    walletTitle: 'شحن بطاقة محفظة iSaw',
    paymentModeLabel: 'طريقة الدفع',
    singlePayer: 'دافع واحد للجميع',
    equbRotation: 'نظام الإيكوب الدورى',
    daysToFund: 'عدد الأيام المدفوعة',
    paySingleBtn: 'ادفع مرة واحدة للفريق',
    payEqubBtn: 'ادفع جولة الإيكوب التالية',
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
    selectForTeamBtn: 'اختر للفريق',
    selectedDishBtn: 'الطبق المختار',
  },

  services: {
    eyebrow: 'مكتب iSaw للخدمات الرقمية والمستندات',
    heroTitle: 'خدمات الويب، التراخيص ومعالجة المستندات.',
    heroSubtitle: 'أرسل طلبات المواقع والصيانة والتقديم الإلكتروني مع رفع الملفات أو الدعم المباشر.',
    searchPlaceholder: 'ابحث عن خدمة (موقع، جواز، رخصة، شهادة)...',
    requestServiceBtn: 'اطلب الخدمة',
    moreDetailsBtn: 'المزيد من التفاصيل',
    modalTitle: 'نموذج طلب الخدمة',
    fullNameLabel: 'الاسم الكامل *',
    phoneLabel: 'رقم الهاتف (+251...) *',
    preferredModeLabel: 'طريقة التنفيذ المفضلة *',
    modeOnline: 'عبر الإنترنت (تيليجرام / واتساب)',
    modeInPerson: 'زيارة شخصية',
    modeOnsite: 'زيارة شخصية / ميدانية لموقعك',
    visitLocationLabel: 'موقع اللقاء / الزيارة المفضل',
    visitLocationPlaceholder: 'مثال: بولي مدهانيالم، المكتب أو المتجر',
    sendingMethodLabel: 'طريقة إرسال الملفات *',
    receivingMethodLabel: 'طريقة استلام النتيجة *',
    attachDocsLabel: 'إرفاق مستندات (PDF, JPG, PNG, DOCX)',
    chooseFilesBtn: 'اختر الملفات',
    shortDetailsLabel: 'تفاصيل مختصرة',
    shortDetailsPlaceholder: 'اشرح طلبك والموعد المطلوب...',
    submitRequestBtn: 'إرسال الطلب',
    submittingRequest: 'جاري الإرسال...',
    orDirectChat: 'أو محادثة فورية مباشرة',
    callDirectly: 'اتصل مباشرة:',
    submittedTitle: 'تم إرسال الطلب!',
    sendAnotherBtn: 'إرسال طلب آخر',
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
    reportNotesLabel: 'التفاصيل',
    reportSubmitBtn: 'إرسال البلاغ',
    forgotPassword: 'نسيت كلمة المرور؟',
    sendingReset: 'جاري الإرسال...',
    regPhoneLabel: 'رقم الهاتف (09... / 07...)',
    regEmailLabel: 'البريد الإلكتروني',
    regZoneLabel: 'منطقة التوصيل المخصصة',
    regPickupLabel: 'عنوان المتجر / الاستلام',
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
    addisSubcityLabel: 'المدينة الفرعية في أديس أبابا *',
    destCityLabel: 'مدينة الوجهة *',
    addressLabelField: 'تسمية العنوان',
    recipientNameLabel: 'اسم المستلم *',
    recipientPhoneLabel: 'رقم الجوال *',
    streetBldgLabel: 'الشارع / المبنى / الطابق *',
    landmarkLabel: 'أقرب معلم معروف (اختياري)',
    saveAddressBtn: 'حفظ عنوان التوصيل',
    addrLabelHome: 'المنزل',
    addrLabelOffice: 'المكتب',
    addrLabelWarehouse: 'المستودع',
    addrLabelOther: 'أخرى',
    transRefLabel: 'رقم مرجع المعاملة *',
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
