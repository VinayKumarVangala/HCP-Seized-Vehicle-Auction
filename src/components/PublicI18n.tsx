/**
 * SVAMS — Telugu / English for the citizen portal (docs/FEATv3.md §6.0).
 * The choice is kept in localStorage. Text with {placeholders} is filled by `t(key, vars)`.
 * Staff screens stay in English.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

export type Lang = "en" | "te"

const STORAGE_KEY = "svams_public_lang"

const DICT = {
  // Layout

  "nav.home": { en: "Home", te: "హోమ్" },

  "nav.vehicles": { en: "Unclaimed vehicles", te: "క్లెయిమ్ చేయని వాహనాలు" },

  "nav.auctions": { en: "Auctions", te: "వేలం" },

  "nav.track": { en: "Track request", te: "అభ్యర్థన స్థితి" },

  "nav.how": { en: "How to claim", te: "క్లెయిమ్ ఎలా చేయాలి" },

  "layout.org": { en: "Hyderabad City Police", te: "హైదరాబాద్ సిటీ పోలీస్" },

  "layout.tagline": {
    en: "Seized & unclaimed vehicles",
    te: "స్వాధీనం చేసిన & క్లెయిమ్ చేయని వాహనాలు",
  },

  "layout.login": { en: "Login", te: "లాగిన్" },

  "layout.dashboard": { en: "Go to dashboard", te: "డ్యాష్‌బోర్డ్" },

  "layout.footer": {
    en: "© Hyderabad City Police Commissionerate · Government of Telangana",

    te: "© హైదరాబాద్ సిటీ పోలీస్ కమిషనరేట్ · తెలంగాణ ప్రభుత్వం",
  },

  "layout.noPayment": {
    en: "This portal never asks for payment to return a vehicle.",

    te: "వాహనాన్ని తిరిగి ఇవ్వడానికి ఈ పోర్టల్ ఎప్పుడూ డబ్బు అడగదు.",
  },

  "layout.helpline": { en: "Helpline: {n}", te: "హెల్ప్‌లైన్: {n}" },

  "layout.skip": { en: "Skip to content", te: "విషయానికి వెళ్ళండి" },

  "layout.language": { en: "తెలుగు", te: "English" },

  // Common

  "common.loading": { en: "Loading…", te: "లోడ్ అవుతోంది…" },

  "common.search": { en: "Search", te: "వెతకండి" },

  "common.clear": { en: "Clear", te: "తొలగించు" },

  "common.all": { en: "All", te: "అన్నీ" },

  "common.previous": { en: "Previous", te: "మునుపటి" },

  "common.next": { en: "Next", te: "తదుపరి" },

  "common.page": { en: "Page {p} of {n}", te: "పేజీ {p} / {n}" },

  "common.station": { en: "Police station", te: "పోలీస్ స్టేషన్" },

  "common.back": { en: "Back", te: "వెనుకకు" },

  "common.retry": { en: "Try again", te: "మళ్ళీ ప్రయత్నించండి" },

  // Vehicle fields

  "field.type": { en: "Vehicle type", te: "వాహన రకం" },

  "field.make": { en: "Make", te: "తయారీదారు" },

  "field.model": { en: "Model", te: "మోడల్" },

  "field.colour": { en: "Colour", te: "రంగు" },

  "field.year": { en: "Year", te: "సంవత్సరం" },

  "field.plate": { en: "Registration", te: "రిజిస్ట్రేషన్" },

  "field.chassis5": { en: "Chassis (last 5)", te: "ఛాసిస్ (చివరి 5)" },

  "field.source": { en: "Source", te: "మూలం" },

  "field.ref": { en: "Reference", te: "రిఫరెన్స్" },

  "field.claimBy": { en: "Claim by", te: "క్లెయిమ్ గడువు" },

  "field.noPlate": { en: "No registration", te: "రిజిస్ట్రేషన్ లేదు" },

  "source.LawAndOrder": { en: "Law & Order police", te: "లా అండ్ ఆర్డర్ పోలీస్" },

  "vt.2W": { en: "Two-wheeler", te: "ద్విచక్ర వాహనం" },

  "vt.3W": { en: "Three-wheeler", te: "త్రిచక్ర వాహనం" },

  "vt.LMV": { en: "Car / light motor vehicle", te: "కారు / తేలికపాటి వాహనం" },

  "vt.LGV": { en: "Light goods vehicle", te: "తేలికపాటి సరకు వాహనం" },

  "vt.MMV": { en: "Medium motor vehicle", te: "మధ్యస్థ వాహనం" },

  "vt.HMV": { en: "Heavy motor vehicle", te: "భారీ వాహనం" },

  "vt.Farm": { en: "Farm vehicle", te: "వ్యవసాయ వాహనం" },

  "vt.Construction": { en: "Construction vehicle", te: "నిర్మాణ వాహనం" },

  "vt.Special": { en: "Special vehicle", te: "ప్రత్యేక వాహనం" },

  "source.Traffic": { en: "Traffic police", te: "ట్రాఫిక్ పోలీస్" },

  // Home

  "home.title": {
    en: "Is your vehicle with the police?",
    te: "మీ వాహనం పోలీసుల వద్ద ఉందా?",
  },

  "home.intro": {
    en: "Vehicles that were seized, abandoned or found by Hyderabad City Police and not yet claimed are listed here. Owners can identify their vehicle and start a claim.",

    te: "హైదరాబాద్ సిటీ పోలీసులు స్వాధీనం చేసుకున్న, వదిలివేయబడిన లేదా దొరికిన, ఇంకా క్లెయిమ్ చేయని వాహనాలు ఇక్కడ ఉన్నాయి. యజమానులు తమ వాహనాన్ని గుర్తించి క్లెయిమ్ ప్రారంభించవచ్చు.",
  },

  "home.searchLabel": {
    en: "Registration number or last 5 characters of the chassis number",

    te: "రిజిస్ట్రేషన్ నంబర్ లేదా ఛాసిస్ నంబర్ చివరి 5 అక్షరాలు",
  },

  "home.searchPlaceholder": {
    en: "e.g. TS09AB1234 or last 5 of chassis",
    te: "ఉదా. TS09AB1234 లేదా ఛాసిస్ చివరి 5",
  },

  "home.find": { en: "Find my vehicle", te: "నా వాహనాన్ని కనుగొనండి" },

  "home.findBody": {
    en: "Unclaimed vehicles with an open claim period, by police station, type and colour.",

    te: "క్లెయిమ్ గడువు ఉన్న వాహనాలు — పోలీస్ స్టేషన్, రకం, రంగు వారీగా.",
  },

  "home.auctions": { en: "Upcoming auctions", te: "రాబోయే వేలాలు" },

  "home.auctionsBody": {
    en: "Auction dates, venues and the catalogue of roadworthy vehicles.",

    te: "వేలం తేదీలు, వేదికలు మరియు వాహనాల జాబితా.",
  },

  "home.track": { en: "Track my request", te: "నా అభ్యర్థన స్థితి" },

  "home.trackBody": {
    en: "Follow a reclaim request with its request ID and your mobile number.",

    te: "అభ్యర్థన ID మరియు మీ మొబైల్ నంబర్‌తో స్థితి తెలుసుకోండి.",
  },

  "home.steps": { en: "How claiming works", te: "క్లెయిమ్ ప్రక్రియ" },

  "home.guide": {
    en: "Read the full claim guide →",
    te: "పూర్తి మార్గదర్శిని చదవండి →",
  },

  "step1.title": { en: "Find your vehicle", te: "మీ వాహనాన్ని కనుగొనండి" },

  "step1.body": {
    en: "Search with the full registration number or the last 5 characters of the chassis number.",

    te: "పూర్తి రిజిస్ట్రేషన్ నంబర్ లేదా ఛాసిస్ నంబర్ చివరి 5 అక్షరాలతో వెతకండి.",
  },

  "step2.title": { en: "Send a reclaim request", te: "రీక్లెయిమ్ అభ్యర్థన పంపండి" },

  "step2.body": {
    en: "Confirm your mobile number with a one-time code. You get a request ID to track progress.",

    te: "వన్-టైమ్ కోడ్‌తో మీ మొబైల్ నంబర్ నిర్ధారించండి. స్థితి తెలుసుకోవడానికి అభ్యర్థన ID వస్తుంది.",
  },

  "step3.title": { en: "Visit the police station", te: "పోలీస్ స్టేషన్‌కు వెళ్ళండి" },

  "step3.body": {
    en: "Bring the original documents to the police station shown on the vehicle page within the time given.",

    te: "వాహన పేజీలో చూపిన పోలీస్ స్టేషన్‌కు ఇచ్చిన గడువులోగా అసలు పత్రాలతో వెళ్ళండి.",
  },

  "step4.title": { en: "Collect after the order", te: "ఉత్తర్వు తర్వాత తీసుకోండి" },

  "step4.body": {
    en: "Once the competent authority approves the claim, the vehicle is handed over to you.",

    te: "సంబంధిత అధికారి క్లెయిమ్‌ను ఆమోదించిన తర్వాత వాహనం మీకు అప్పగించబడుతుంది.",
  },

  // Vehicle list

  "list.title": { en: "Unclaimed vehicles", te: "క్లెయిమ్ చేయని వాహనాలు" },

  "list.intro": {
    en: "Vehicles appear here after the Commissioner's proclamation order and stay listed while the claim period is open. Registration numbers are partly hidden; search with your full registration number or the last 5 characters of the chassis number to see your vehicle.",

    te: "కమిషనర్ ప్రకటన ఉత్తర్వు తర్వాత వాహనాలు ఇక్కడ కనిపిస్తాయి, క్లెయిమ్ గడువు ఉన్నంత వరకు ఉంటాయి. రిజిస్ట్రేషన్ నంబర్లు పాక్షికంగా దాచబడ్డాయి; మీ వాహనం చూడటానికి పూర్తి రిజిస్ట్రేషన్ నంబర్ లేదా ఛాసిస్ చివరి 5 అక్షరాలతో వెతకండి.",
  },

  "list.count": { en: "{n} vehicle(s)", te: "{n} వాహనం(లు)" },

  "list.searchHint": {
    en: "Enter the full registration number (e.g. TS09AB1234) or exactly the last 5 characters of the chassis number.",

    te: "పూర్తి రిజిస్ట్రేషన్ నంబర్ (ఉదా. TS09AB1234) లేదా ఛాసిస్ నంబర్ చివరి 5 అక్షరాలు మాత్రమే ఇవ్వండి.",
  },

  "list.matches": { en: 'Vehicles matching "{q}"', te: '"{q}" కు సరిపోయే వాహనాలు' },

  "list.noMatch": {
    en: 'No listed vehicle matches "{q}"',
    te: '"{q}" కు సరిపోయే వాహనం లేదు',
  },

  "list.noMatchBody": {
    en: "Check the number and try again. If your vehicle was seized or went missing, contact the police station concerned.",

    te: "నంబర్ సరిచూసి మళ్ళీ ప్రయత్నించండి. మీ వాహనం స్వాధీనం చేయబడినా లేదా తప్పిపోయినా, సంబంధిత పోలీస్ స్టేషన్‌ను సంప్రదించండి.",
  },

  "list.empty": {
    en: "No vehicles are listed right now",
    te: "ప్రస్తుతం వాహనాలు ఏవీ లేవు",
  },

  "list.emptyBody": {
    en: "Vehicles are listed after a proclamation order. Check this page again later.",

    te: "ప్రకటన ఉత్తర్వు తర్వాత వాహనాలు జాబితాలో వస్తాయి. తర్వాత మళ్ళీ చూడండి.",
  },

  "list.filters": { en: "Filters", te: "ఫిల్టర్లు" },

  "list.anyStation": { en: "Any police station", te: "ఏ పోలీస్ స్టేషన్ అయినా" },

  "list.anyType": { en: "Any type", te: "ఏ రకమైనా" },

  "list.anyColour": { en: "Any colour", te: "ఏ రంగైనా" },

  "list.anyMake": { en: "Any make", te: "ఏ తయారీదారైనా" },

  "list.anySource": { en: "Any source", te: "ఏ మూలమైనా" },

  "list.open": { en: "View vehicle", te: "వాహనం చూడండి" },

  "list.noPhoto": { en: "No photo", te: "ఫోటో లేదు" },

  // Vehicle page

  "vehicle.notFound": {
    en: "This vehicle is not listed",
    te: "ఈ వాహనం జాబితాలో లేదు",
  },

  "vehicle.notFoundBody": {
    en: "It may have been claimed, or the claim period may have ended. Search the list again.",

    te: "ఇది క్లెయిమ్ చేయబడి ఉండవచ్చు లేదా గడువు ముగిసి ఉండవచ్చు. జాబితాలో మళ్ళీ వెతకండి.",
  },

  "vehicle.details": { en: "Vehicle details", te: "వాహన వివరాలు" },

  "vehicle.where": { en: "Where the vehicle is", te: "వాహనం ఎక్కడ ఉంది" },

  "vehicle.claimOpen": {
    en: "Claim period open until {d}",
    te: "క్లెయిమ్ గడువు {d} వరకు",
  },

  "vehicle.order": { en: "Proclamation order {n}", te: "ప్రకటన ఉత్తర్వు {n}" },

  "vehicle.inAuction": { en: "Listed for auction", te: "వేలానికి జాబితాలో ఉంది" },

  "vehicle.lot": {
    en: "Lot {n} · {event} on {d} at {venue}",
    te: "లాట్ {n} · {event}, {d}, {venue}",
  },

  "vehicle.reserve": { en: "Reserve price {p}", te: "కనీస ధర {p}" },

  "vehicle.mine": { en: "This is my vehicle", te: "ఇది నా వాహనం" },

  "vehicle.mineBody": {
    en: "Send a reclaim request, then visit the police station with the original documents.",

    te: "రీక్లెయిమ్ అభ్యర్థన పంపి, అసలు పత్రాలతో పోలీస్ స్టేషన్‌కు వెళ్ళండి.",
  },

  "vehicle.requestsClosed": {
    en: "Online requests are not available right now. Visit the police station with the original documents.",

    te: "ప్రస్తుతం ఆన్‌లైన్ అభ్యర్థనలు అందుబాటులో లేవు. అసలు పత్రాలతో పోలీస్ స్టేషన్‌కు వెళ్ళండి.",
  },

  "vehicle.share": { en: "Share", te: "షేర్ చేయండి" },

  "vehicle.whatsapp": { en: "WhatsApp", te: "వాట్సాప్" },

  "vehicle.copy": { en: "Copy link", te: "లింక్ కాపీ" },

  "vehicle.copied": { en: "Link copied", te: "లింక్ కాపీ అయ్యింది" },

  "vehicle.shareText": {
    en: "Is this your vehicle? {what} is with Hyderabad City Police.",

    te: "ఇది మీ వాహనమా? {what} హైదరాబాద్ సిటీ పోలీసుల వద్ద ఉంది.",
  },

  "vehicle.photo": { en: "Photo {n}", te: "ఫోటో {n}" },

  "vehicle.watermark": {
    en: "HCP · SVAMS · for identification only",
    te: "HCP · SVAMS · గుర్తింపు కోసం మాత్రమే",
  },

  // Auctions

  "auctions.title": { en: "Upcoming auctions", te: "రాబోయే వేలాలు" },

  "auctions.intro": {
    en: "Auctions are held according to departmental procedure. Inspect vehicles at the venue before bidding. Bidders register at the venue on the day.",

    te: "వేలాలు శాఖా నిబంధనల ప్రకారం జరుగుతాయి. వేలం ముందు వేదిక వద్ద వాహనాలను పరిశీలించండి. బిడ్డర్లు ఆ రోజు వేదిక వద్ద నమోదు చేసుకోవాలి.",
  },

  "auctions.empty": {
    en: "No auction is scheduled right now",
    te: "ప్రస్తుతం వేలం ఏదీ లేదు",
  },

  "auctions.emptyBody": {
    en: "Announcements for the next auction will appear on this page.",

    te: "తదుపరి వేలం ప్రకటనలు ఈ పేజీలో వస్తాయి.",
  },

  "auctions.venue": { en: "Venue", te: "వేదిక" },

  "auctions.lots": { en: "{n} lot(s)", te: "{n} లాట్(లు)" },

  "auctions.lot": { en: "Lot {n}", te: "లాట్ {n}" },

  "auctions.inspected": { en: "RTO inspected {d}", te: "RTO పరిశీలన {d}" },

  // Reclaim

  "reclaim.title": { en: "Reclaim request", te: "రీక్లెయిమ్ అభ్యర్థన" },

  "reclaim.intro": {
    en: "This request tells the police that you are the owner or have a right to the vehicle. It is not a claim decision: the documents are checked at the police station.",

    te: "మీరు యజమాని లేదా వాహనంపై హక్కు ఉన్నవారని ఈ అభ్యర్థన పోలీసులకు తెలియజేస్తుంది. ఇది నిర్ణయం కాదు: పత్రాలు పోలీస్ స్టేషన్‌లో పరిశీలించబడతాయి.",
  },

  "reclaim.step1": { en: "Your details", te: "మీ వివరాలు" },

  "reclaim.step2": { en: "Verify mobile", te: "మొబైల్ నిర్ధారణ" },

  "reclaim.step3": { en: "Done", te: "పూర్తయింది" },

  "reclaim.name": { en: "Your full name", te: "మీ పూర్తి పేరు" },

  "reclaim.mobile": { en: "Mobile number", te: "మొబైల్ నంబర్" },

  "reclaim.mobileHelp": {
    en: "A one-time code is sent to this number",
    te: "ఈ నంబర్‌కు వన్-టైమ్ కోడ్ వస్తుంది",
  },

  "reclaim.email": { en: "Email (optional)", te: "ఈమెయిల్ (ఐచ్ఛికం)" },

  "reclaim.relationship": { en: "You are the", te: "మీరు" },

  "rel.owner": { en: "Owner", te: "యజమాని" },

  "rel.financier": { en: "Financier", te: "ఫైనాన్షియర్" },

  "rel.legal_heir": { en: "Legal heir", te: "చట్టబద్ధ వారసుడు" },

  "rel.authorised": {
    en: "Person authorised by the owner",
    te: "యజమాని అధికారం ఇచ్చిన వ్యక్తి",
  },

  "reclaim.identify": { en: "Identify the vehicle", te: "వాహనాన్ని గుర్తించండి" },

  "reclaim.identifyHelp": {
    en: "These must match our record. They are on the RC and on the vehicle.",

    te: "ఇవి మా రికార్డుతో సరిపోలాలి. ఇవి RC పై మరియు వాహనంపై ఉంటాయి.",
  },

  "reclaim.registration": {
    en: "Full registration number",
    te: "పూర్తి రిజిస్ట్రేషన్ నంబర్",
  },

  "reclaim.chassis5": {
    en: "Last 5 characters of the chassis number",
    te: "ఛాసిస్ నంబర్ చివరి 5 అక్షరాలు",
  },

  "reclaim.message": {
    en: "Anything the police should know (optional)",
    te: "పోలీసులు తెలుసుకోవలసినది (ఐచ్ఛికం)",
  },

  "reclaim.declaration": {
    en: "I declare that the details are true. I know that a false claim is an offence.",

    te: "వివరాలు నిజమని ప్రకటిస్తున్నాను. తప్పుడు క్లెయిమ్ నేరమని నాకు తెలుసు.",
  },

  "reclaim.captcha": {
    en: "Answer to check you are a person: {q} = ?",
    te: "మీరు వ్యక్తి అని నిర్ధారించడానికి: {q} = ?",
  },

  "reclaim.newQuestion": { en: "New question", te: "కొత్త ప్రశ్న" },

  "reclaim.sendCode": { en: "Send code", te: "కోడ్ పంపండి" },

  "reclaim.codeSent": {
    en: "A 6-digit code was sent to {m}. It is valid for 10 minutes.",
    te: "{m} కు 6 అంకెల కోడ్ పంపబడింది. 10 నిమిషాలు చెల్లుతుంది.",
  },

  "reclaim.devCode": {
    en: "Test mode (no SMS gateway): the code is {c}",
    te: "పరీక్ష మోడ్ (SMS లేదు): కోడ్ {c}",
  },

  "reclaim.code": { en: "6-digit code", te: "6 అంకెల కోడ్" },

  "reclaim.submit": { en: "Send request", te: "అభ్యర్థన పంపండి" },

  "reclaim.changeDetails": { en: "Change details", te: "వివరాలు మార్చండి" },

  "reclaim.resend": { en: "Send a new code", te: "కొత్త కోడ్ పంపండి" },

  "reclaim.done": { en: "Request {n} received", te: "అభ్యర్థన {n} అందింది" },

  "reclaim.doneBody": {
    en: "Keep this request ID. Visit the police station below with the original documents by {d} ({days} days).",

    te: "ఈ అభ్యర్థన IDని భద్రపరచండి. {d} లోగా ({days} రోజులు) అసలు పత్రాలతో క్రింది పోలీస్ స్టేషన్‌కు వెళ్ళండి.",
  },

  "reclaim.bring": { en: "Documents to bring", te: "తీసుకురావలసిన పత్రాలు" },

  "reclaim.trackIt": { en: "Track this request", te: "ఈ అభ్యర్థన స్థితి చూడండి" },

  "reclaim.print": { en: "Print", te: "ప్రింట్" },

  // Track

  "track.title": { en: "Track my request", te: "నా అభ్యర్థన స్థితి" },

  "track.intro": {
    en: "Enter the request ID and the mobile number used for the request. A one-time code is sent to that mobile.",

    te: "అభ్యర్థన ID మరియు అభ్యర్థనకు ఇచ్చిన మొబైల్ నంబర్ ఇవ్వండి. ఆ మొబైల్‌కు వన్-టైమ్ కోడ్ వస్తుంది.",
  },

  "track.requestNumber": { en: "Request ID", te: "అభ్యర్థన ID" },

  "track.show": { en: "Show status", te: "స్థితి చూపించు" },

  "track.another": { en: "Track another request", te: "మరో అభ్యర్థన" },

  "track.received": { en: "Request received", te: "అభ్యర్థన అందింది" },

  "track.verified": {
    en: "Documents verified at the station",
    te: "స్టేషన్‌లో పత్రాలు పరిశీలించబడ్డాయి",
  },

  "track.review": {
    en: "Under review by the competent authority",
    te: "సంబంధిత అధికారి పరిశీలనలో",
  },

  "track.decision": { en: "Decision", te: "నిర్ణయం" },

  "track.waiting": {
    en: "Waiting for your visit to the police station",
    te: "మీరు పోలీస్ స్టేషన్‌కు రావడం కోసం ఎదురుచూస్తున్నాం",
  },

  "outcome.approved": {
    en: "Claim approved. The station will hand over the vehicle.",
    te: "క్లెయిమ్ ఆమోదించబడింది. స్టేషన్ వాహనాన్ని అప్పగిస్తుంది.",
  },

  "outcome.handed_over": { en: "Vehicle handed over", te: "వాహనం అప్పగించబడింది" },

  "outcome.rejected": {
    en: "Claim rejected. Contact the police station for the order.",
    te: "క్లెయిమ్ తిరస్కరించబడింది. ఉత్తర్వు కోసం పోలీస్ స్టేషన్‌ను సంప్రదించండి.",
  },

  "outcome.withdrawn": { en: "Claim withdrawn", te: "క్లెయిమ్ ఉపసంహరించబడింది" },

  "outcome.invalid": {
    en: "Request closed by the police",
    te: "అభ్యర్థనను పోలీసులు ముగించారు",
  },

  "track.reason": { en: "Reason: {r}", te: "కారణం: {r}" },

  // How to claim

  "how.title": { en: "How to claim your vehicle", te: "మీ వాహనాన్ని ఎలా క్లెయిమ్ చేయాలి" },

  "how.intro": {
    en: "The online request only tells the police that you are the owner. The decision is made after your documents are checked at the police station and the competent authority issues an order.",

    te: "ఆన్‌లైన్ అభ్యర్థన మీరు యజమాని అని పోలీసులకు మాత్రమే తెలియజేస్తుంది. పోలీస్ స్టేషన్‌లో పత్రాలు పరిశీలించి, సంబంధిత అధికారి ఉత్తర్వు ఇచ్చిన తర్వాతే నిర్ణయం.",
  },

  "how.documents": { en: "Documents to bring", te: "తీసుకురావలసిన పత్రాలు" },

  "how.originals": {
    en: "Carry originals and one set of photocopies.",
    te: "అసలు పత్రాలు మరియు ఒక సెట్ జిరాక్స్ తీసుకురండి.",
  },

  "how.where": { en: "Where to go", te: "ఎక్కడికి వెళ్ళాలి" },

  "how.whereBody": {
    en: "The police station that holds the vehicle. Its name and address are shown on the vehicle's page. Visit within {days} days of your request.",

    te: "వాహనం ఉన్న పోలీస్ స్టేషన్. దాని పేరు, చిరునామా వాహన పేజీలో ఉంటాయి. అభ్యర్థన చేసిన {days} రోజుల్లోగా వెళ్ళండి.",
  },

  "how.safe": { en: "Stay safe", te: "జాగ్రత్తగా ఉండండి" },

  "how.safe1": {
    en: "Police staff never ask for money to release a vehicle.",
    te: "వాహనం విడుదలకు పోలీసులు ఎప్పుడూ డబ్బు అడగరు.",
  },

  "how.safe2": {
    en: "Never share the one-time code with anyone.",
    te: "వన్-టైమ్ కోడ్‌ను ఎవరితోనూ పంచుకోవద్దు.",
  },

  "how.safe3": {
    en: "Unclaimed vehicles are auctioned after the claim period ends.",
    te: "గడువు ముగిసిన తర్వాత క్లెయిమ్ చేయని వాహనాలు వేలం వేయబడతాయి.",
  },

  "notFound.title": { en: "Page not found", te: "పేజీ కనబడలేదు" },

  "notFound.body": {
    en: "The page you are looking for does not exist or has moved.",

    te: "మీరు వెతుకుతున్న పేజీ లేదు లేదా మార్చబడింది.",
  },
} as const

export type TKey = keyof typeof DICT

/** For keys built at run time (vehicle types, sources): fall back to the raw code when unknown */

export const isTKey = (k: string): k is TKey =>
  Object.prototype.hasOwnProperty.call(DICT, k)

interface LangContext {
  lang: Lang

  setLang: (l: Lang) => void

  t: (key: TKey, vars?: Record<string, string | number>) => string
}

const Ctx = createContext<LangContext | null>(null)

const initialLang = (): Lang => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "te" ? "te" : "en"
  } catch {
    return "en"
  }
}

export const PublicLangProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang === "te" ? "te" : "en"

    return () => {
      document.documentElement.lang = "en"
    }
  }, [lang])

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l)

      try {
        localStorage.setItem(STORAGE_KEY, l)
      } catch {
        // Private mode: the choice lasts for this page only
      }
    },
    [],
  )

  const t = useCallback(
    (key: TKey, vars?: Record<string, string | number>) => {
      const text: string = DICT[key][lang]

      return vars
        ? text.replace(/\{(\w+)\}/g, (m, k: string) =>
            k in vars ? String(vars[k]) : m,
          )
        : text
    },

    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useT = (): LangContext => {
  const c = useContext(Ctx)

  if (!c) throw new Error("useT must be used inside PublicLangProvider")

  return c
}
