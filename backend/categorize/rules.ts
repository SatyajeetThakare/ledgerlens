/** Built-in rules for common Indian merchants, matched on the cleaned (uppercase) narration. First match wins. */
export interface SeedRule { pattern: RegExp; category: string; merchant?: string }

const m = (merchant: string, pattern: RegExp, category: string): SeedRule => ({ merchant, pattern, category });

export const SEED_RULES: SeedRule[] = [
  // Not spending: moving your own money
  m("Credit card bill", /\b(CRED CLUB|CRED|CREDIT CARD|CREDITCARD|CC BILL|CARD BILL|CARDS? PAYMENT|BILLDESK CARD)\b/, "Credit Card Payment"),
  m("Zerodha", /\bZERODHA\b/, "Investments"),
  m("Groww", /\bGROWW\b|NEXTBILLION/, "Investments"),
  m("Upstox", /\bUPSTOX\b/, "Investments"),
  { pattern: /\b(SIP|MUTUAL FUND|BSE STAR|INDIAN CLEARING|ICCL|NSDL|CDSL|PPF|NPS|FIXED DEPOSIT|FD BOOKING|RD INSTAL\w*)\b/, category: "Investments" },
  { pattern: /\b(SELF|OWN ACCOUNT)\b/, category: "Self Transfer" },

  // Policies
  m("LIC", /\bLIC\b|LIFE INSURANCE CORP/, "Insurance"),
  m("HDFC Life", /\bHDFC ?LIFE\b/, "Insurance"),
  m("ICICI Prudential", /\bICICI PRU\w*/, "Insurance"),
  m("SBI Life", /\bSBI ?LIFE\b/, "Insurance"),
  m("Max Life", /\bMAX ?LIFE\b/, "Insurance"),
  m("Star Health", /\bSTAR HEALTH\b/, "Insurance"),
  m("Niva Bupa", /\bNIVA BUPA\b/, "Insurance"),
  m("Acko", /\bACKO\b/, "Insurance"),
  m("Digit Insurance", /\b(GO ?DIGIT|DIGIT INS\w*)\b/, "Insurance"),
  m("Policybazaar", /\bPOLICY ?BAZAAR\b/, "Insurance"),
  { pattern: /\b(INSURANCE|PREMIUM|POLICY|ASSURANCE|LOMBARD|ERGO)\b/, category: "Insurance" },

  // Subscriptions before the wider brands they share a name with
  m("Netflix", /\bNETFLIX\b/, "Entertainment & Subscriptions"),
  m("Spotify", /\bSPOTIFY\b/, "Entertainment & Subscriptions"),
  m("Amazon Prime", /\b(AMAZON PRIME|PRIME VIDEO|PRIME MEMBER\w*)\b/, "Entertainment & Subscriptions"),
  m("JioHotstar", /\b(HOTSTAR|JIOHOTSTAR)\b/, "Entertainment & Subscriptions"),
  m("YouTube Premium", /\bYOUTUBE\b/, "Entertainment & Subscriptions"),
  m("Google", /\bGOOGLE (PLAY|ONE|STORAGE|CLOUD|SERVICES)\b/, "Entertainment & Subscriptions"),
  m("Apple", /\b(APPLE (COM|SERVICES|MEDIA)|ITUNES)\b/, "Entertainment & Subscriptions"),
  m("BookMyShow", /\bBOOK ?MY ?SHOW\b/, "Entertainment & Subscriptions"),
  m("PVR INOX", /\b(PVR|INOX)\b/, "Entertainment & Subscriptions"),

  // Food
  m("Swiggy Instamart", /\bINSTAMART\b/, "Groceries"),
  m("Swiggy", /\bSWIGGY\b/, "Food Delivery"),
  m("Zomato", /\bZOMATO\b/, "Food Delivery"),
  m("EatSure", /\b(EATSURE|FAASOS)\b/, "Food Delivery"),
  m("Blinkit", /\b(BLINKIT|GROFERS)\b/, "Groceries"),
  m("Zepto", /\bZEPTO\w*/, "Groceries"),
  m("BigBasket", /\b(BIG ?BASKET|BBNOW|INNOVATIVE RETAIL)\b/, "Groceries"),
  m("DMart", /\b(D ?MART|AVENUE SUPERMARTS)\b/, "Groceries"),
  m("Reliance Retail", /\bRELIANCE (RETAIL|FRESH|SMART)\b/, "Groceries"),
  { pattern: /\b(SUPERMARKET|KIRANA|GROCER\w*|PROVISION STORE|VEGETABLES?|DAIRY|MILK)\b/, category: "Groceries" },
  m("Starbucks", /\bSTARBUCKS\b/, "Dining Out"),
  m("Domino's", /\bDOMINOS?\b|JUBILANT FOOD/, "Dining Out"),
  m("McDonald's", /\bMC ?DONALDS?\b/, "Dining Out"),
  { pattern: /\b(RESTAURANT|CAFE|COFFEE|BAKERY|DHABA|BIRYANI|PIZZA|BAR AND|KITCHEN|EATERY)\b/, category: "Dining Out" },

  // Getting around
  m("Uber", /\bUBER\b/, "Fuel & Transport"),
  m("Ola", /\b(OLA|OLACABS|ANI TECHNOLOGIES)\b/, "Fuel & Transport"),
  m("Rapido", /\bRAPIDO\b/, "Fuel & Transport"),
  m("FASTag", /\b(FASTAG|NETC)\b/, "Fuel & Transport"),
  { pattern: /\b(PETROL\w*|FUEL|HPCL|BPCL|IOCL|INDIAN ?OIL|SHELL|METRO|PARKING|TOLL)\b/, category: "Fuel & Transport" },
  m("IRCTC", /\bIRCTC\b/, "Travel"),
  m("MakeMyTrip", /\b(MAKE ?MY ?TRIP|GOIBIBO)\b/, "Travel"),
  m("IndiGo", /\b(INDIGO|INTERGLOBE)\b/, "Travel"),
  m("Airbnb", /\bAIRBNB\b/, "Travel"),
  { pattern: /\b(AIRLINES?|AIR INDIA|HOTELS?|OYO|CLEARTRIP|REDBUS|TRAVELS?|RESORT)\b/, category: "Travel" },

  // Home and bills
  { pattern: /\b(HOUSE RENT|RENT|LANDLORD|MAINTENANCE|SOCIETY|NOBROKER)\b/, category: "Rent & Housing" },
  { pattern: /\b(BESCOM|MSEB|MSEDCL|MAHAVITARAN|TATA POWER|ADANI ELEC\w*|ELECTRICITY|TORRENT POWER|WATER BOARD|BWSSB|GAS|INDANE|HP GAS|MGL|IGL)\b/, category: "Utilities & Bills" },
  m("Airtel", /\bAIRTEL\b/, "Mobile & Internet"),
  m("Jio", /\b(JIO|RELIANCE JIO)\b/, "Mobile & Internet"),
  m("Vi", /\b(VODAFONE|VI POSTPAID|VI PREPAID)\b/, "Mobile & Internet"),
  m("ACT Fibernet", /\b(ACT FIBERNET|ATRIA CONVERGENCE)\b/, "Mobile & Internet"),
  { pattern: /\b(BROADBAND|BSNL|HATHWAY|RECHARGE|POSTPAID)\b/, category: "Mobile & Internet" },

  // Health, learning, loans, tax
  m("Apollo", /\bAPOLLO\b/, "Healthcare"),
  m("PharmEasy", /\bPHARMEASY\b/, "Healthcare"),
  m("Tata 1mg", /\bMG TECHNOLOGIES\b|\bTATA MG\b/, "Healthcare"),
  { pattern: /\b(HOSPITAL|CLINIC|PHARMA\w*|MEDICAL\w*|DIAGNOSTIC\w*|DENTAL|LABS?|DR LAL)\b/, category: "Healthcare" },
  { pattern: /\b(SCHOOL|COLLEGE|UNIVERSITY|TUITION|UDEMY|COURSERA|ACADEMY|EDUCATION)\b/, category: "Education" },
  { pattern: /\b(EMI|LOAN|BAJAJ FIN\w*|HOME CREDIT|TATA CAPITAL|HDB FIN\w*|MUTHOOT)\b/, category: "Loan EMI" },
  // L&T Finance: the cleaner leaves "&TFINANCE..." (the lone "L" is dropped).
  { pattern: /(^|\s)L? ?& ?T ?FIN\w*|\bLT FINANCE\b/, category: "Loan EMI" },
  { pattern: /\b(INCOME TAX|ADVANCE TAX|TIN NSDL|CBDT|PROPERTY TAX|GST PAYMENT|TDS)\b/, category: "Taxes" },

  // Shopping and personal
  m("Amazon", /\b(AMAZON|AMZN)\b/, "Shopping"),
  m("Flipkart", /\bFLIPKART\b/, "Shopping"),
  m("Myntra", /\bMYNTRA\b/, "Shopping"),
  m("Ajio", /\bAJIO\b/, "Shopping"),
  m("Meesho", /\bMEESHO\b/, "Shopping"),
  m("Croma", /\bCROMA\b/, "Shopping"),
  m("Decathlon", /\bDECATHLON\b/, "Shopping"),
  m("IKEA", /\bIKEA\b/, "Shopping"),
  m("Nykaa", /\bNYKAA\b/, "Personal Care"),
  m("Urban Company", /\bURBAN ?(COMPANY|CLAP)\b/, "Personal Care"),
  m("Cult.fit", /\bCULT ?FIT|CUREFIT\b/, "Personal Care"),
  { pattern: /\b(SALON|SPA|GYM|FITNESS)\b/, category: "Personal Care" },
  { pattern: /\b(DONATION|FOUNDATION|TEMPLE|TRUST|CHARITY|GIFT)\b/, category: "Gifts & Donations" },
];
