import type { CatalogAsset, SectorExposure } from '../types';

/**
 * Restlicher S&P 500 — Teil 1 (Buchstaben A–L) · Stand 12/2026.
 *
 * Ergänzt alle noch fehlenden S&P-500-Unternehmen (A–L), die nicht bereits in
 * `stocksUs.ts`, `dowJones30.ts`, `nasdaq100Extra.ts`, `stocksEu.ts` oder
 * `euroStoxx50.ts` enthalten sind.
 *
 * Alle Einträge sind ehrlich mit `dataQuality: 'editable'`, `isin: undefined`,
 * `wkn: undefined` und `dividendYieldPct: undefined` hinterlegt.
 * Bei Ticker-Überschneidungen mit europäischen Blue-Chips (`DG` Vinci, `DTE`
 * Deutsche Telekom, `EL` EssilorLuxottica) wird `.US` als eindeutiger Primär-Ticker
 * vergeben und das Kurzsymbol in `altTickers` geführt.
 */

type SectorKey = keyof SectorExposure;

type Sp500Tuple = readonly [
  id: string,
  ticker: string,
  name: string,
  shortName: string,
  sectorLabel: string,
  sectorKey: SectorKey,
  distPolicy: 'dist' | 'none',
  dividendMonths?: readonly number[],
  aliases?: readonly string[],
  altTickers?: readonly string[]
];

const Q_MAR = [3, 6, 9, 12] as const;
const Q_FEB = [2, 5, 8, 11] as const;
const Q_JAN = [1, 4, 7, 10] as const;
const SEMI_3_9 = [3, 9] as const;
const SEMI_6_12 = [6, 12] as const;

const PALETTE = [
  '#e0937a',
  '#c47a63',
  '#d4b37e',
  '#a89b8d',
  '#7ab093',
  '#efe7dd',
] as const;

const SP500_PART1_TUPLES: readonly Sp500Tuple[] = [
  // --- A ---
  ['us-a', 'A', 'Agilent Technologies, Inc.', 'Agilent Technologies', 'Labortechnik & Diagnostik', 'healthcare', 'dist', Q_JAN, ['agilent']],
  ['us-acgl', 'ACGL', 'Arch Capital Group Ltd.', 'Arch Capital', 'Versicherung & Rückversicherung', 'financials', 'none', undefined, ['arch capital']],
  ['us-adm', 'ADM', 'Archer-Daniels-Midland Company', 'ADM', 'Agrarhandel & Nahrungsmittel', 'consumer', 'dist', Q_MAR, ['archer daniels midland', 'agrar']],
  ['us-aee', 'AEE', 'Ameren Corporation', 'Ameren', 'Energieversorger & Stromnetze', 'utilities', 'dist', Q_MAR, ['ameren']],
  ['us-aes', 'AES', 'The AES Corporation', 'AES Corp.', 'Stromerzeugung & Erneuerbare', 'utilities', 'dist', Q_FEB, ['aes']],
  ['us-afl', 'AFL', 'Aflac Incorporated', 'Aflac', 'Kranken- & Zusatzversicherung', 'financials', 'dist', Q_MAR, ['aflac']],
  ['us-aiz', 'AIZ', 'Assurant, Inc.', 'Assurant', 'Spezialversicherungen', 'financials', 'dist', Q_MAR, ['assurant']],
  ['us-ajg', 'AJG', 'Arthur J. Gallagher & Co.', 'Arthur J. Gallagher', 'Versicherungsmakler & Risikoberatung', 'financials', 'dist', Q_MAR, ['gallagher']],
  ['us-alb', 'ALB', 'Albemarle Corporation', 'Albemarle', 'Spezialchemie & Lithium', 'materials', 'dist', Q_JAN, ['albemarle', 'lithium']],
  ['us-alle', 'ALLE', 'Allegion plc', 'Allegion', 'Sicherheitstechnik & Schließsysteme', 'industrials', 'dist', Q_MAR, ['allegion', 'schlage']],
  ['us-amcr', 'AMCR', 'Amcor plc', 'Amcor', 'Verpackungslösungen', 'materials', 'dist', Q_MAR, ['amcor', 'verpackung']],
  ['us-ame', 'AME', 'AMETEK, Inc.', 'AMETEK', 'Elektronische Mess- & Antriebstechnik', 'industrials', 'dist', Q_MAR, ['ametek']],
  ['us-amp', 'AMP', 'Ameriprise Financial, Inc.', 'Ameriprise Financial', 'Vermögensverwaltung & Finanzplanung', 'financials', 'dist', Q_FEB, ['ameriprise']],
  ['us-aon', 'AON', 'Aon plc', 'Aon', 'Versicherungsmakler & Beratung', 'financials', 'dist', Q_FEB, ['aon']],
  ['us-aos', 'AOS', 'A. O. Smith Corporation', 'A. O. Smith', 'Wassertechnik & Heizsysteme', 'industrials', 'dist', Q_FEB, ['ao smith', 'a.o. smith']],
  ['us-apa', 'APA', 'APA Corporation', 'APA Corp.', 'Öl- & Gasförderung', 'energy', 'dist', Q_FEB, ['apa', 'apache']],
  ['us-apd', 'APD', 'Air Products and Chemicals, Inc.', 'Air Products', 'Industriegase & Wasserstoff', 'materials', 'dist', Q_FEB, ['air products']],
  ['us-aph', 'APH', 'Amphenol Corporation', 'Amphenol', 'Steckverbinder & Sensorik', 'tech', 'dist', Q_JAN, ['amphenol']],
  ['us-apo', 'APO', 'Apollo Global Management, Inc.', 'Apollo Global', 'Alternative Investments & Private Equity', 'financials', 'dist', Q_FEB, ['apollo']],
  ['us-aptv', 'APTV', 'Aptiv PLC', 'Aptiv', 'Autoelektronik & Fahrzeugsoftware', 'consumer', 'none', undefined, ['aptiv']],
  ['us-are', 'ARE', 'Alexandria Real Estate Equities, Inc.', 'Alexandria Real Estate', 'Life-Science-Immobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['alexandria reit']],
  ['us-ato', 'ATO', 'Atmos Energy Corporation', 'Atmos Energy', 'Erdgasversorgung & Netze', 'utilities', 'dist', Q_MAR, ['atmos energy']],
  ['us-avb', 'AVB', 'AvalonBay Communities, Inc.', 'AvalonBay', 'Wohnimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['avalonbay']],
  ['us-avy', 'AVY', 'Avery Dennison Corporation', 'Avery Dennison', 'Etiketten, RFID & Spezialmaterialien', 'materials', 'dist', Q_MAR, ['avery dennison']],
  ['us-awk', 'AWK', 'American Water Works Company, Inc.', 'American Water', 'Wasserversorgung & Infrastruktur', 'utilities', 'dist', Q_MAR, ['american water']],

  // --- B ---
  ['us-ball', 'BALL', 'Ball Corporation', 'Ball Corp.', 'Getränkedosen & Aluminiumverpackung', 'materials', 'dist', Q_MAR, ['ball corporation']],
  ['us-bax', 'BAX', 'Baxter International Inc.', 'Baxter', 'Medizintechnik & Klinische Versorgung', 'healthcare', 'dist', Q_JAN, ['baxter']],
  ['us-bby', 'BBY', 'Best Buy Co., Inc.', 'Best Buy', 'Elektronik-Einzelhandel', 'consumer', 'dist', Q_JAN, ['best buy']],
  ['us-bdx', 'BDX', 'Becton, Dickinson and Company', 'Becton Dickinson', 'Medizintechnik & Diagnostik', 'healthcare', 'dist', Q_MAR, ['becton dickinson', 'bd']],
  ['us-ben', 'BEN', 'Franklin Resources, Inc.', 'Franklin Templeton', 'Fonds- & Vermögensverwaltung', 'financials', 'dist', Q_JAN, ['franklin templeton', 'franklin resources']],
  ['us-bfb', 'BF.B', 'Brown-Forman Corporation Class B', 'Brown-Forman', 'Spirituosen & Getränke', 'consumer', 'dist', Q_JAN, ['brown forman', 'jack daniels'], ['BFB']],
  ['us-bg', 'BG', 'Bunge Global SA', 'Bunge Global', 'Agrarwirtschaft & Lebensmittelzutaten', 'consumer', 'dist', Q_MAR, ['bunge']],
  ['us-bldr', 'BLDR', 'Builders FirstSource, Inc.', 'Builders FirstSource', 'Baustoffe & Holzbaukomponenten', 'industrials', 'none', undefined, ['builders firstsource']],
  ['us-br', 'BR', 'Broadridge Financial Solutions, Inc.', 'Broadridge', 'Finanzmarkt-Infrastruktur & Software', 'industrials', 'dist', Q_JAN, ['broadridge']],
  ['us-bro', 'BRO', 'Brown & Brown, Inc.', 'Brown & Brown', 'Versicherungsvermittlung', 'financials', 'dist', Q_FEB, ['brown and brown']],
  ['us-bwa', 'BWA', 'BorgWarner Inc.', 'BorgWarner', 'Antriebstechnik & Automobilzulieferer', 'consumer', 'dist', Q_MAR, ['borgwarner']],
  ['us-bx', 'BX', 'Blackstone Inc.', 'Blackstone', 'Private Equity & Immobilienanlagen', 'financials', 'dist', Q_FEB, ['blackstone']],
  ['us-bxp', 'BXP', 'BXP, Inc.', 'BXP (Boston Properties)', 'Büroimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['boston properties', 'bxp']],

  // --- C ---
  ['us-cag', 'CAG', 'Conagra Brands, Inc.', 'Conagra Brands', 'Nahrungsmittel & Tiefkühlkost', 'consumer', 'dist', Q_MAR, ['conagra']],
  ['us-cah', 'CAH', 'Cardinal Health, Inc.', 'Cardinal Health', 'Pharmagroßhandel & Medizinprodukte', 'healthcare', 'dist', Q_JAN, ['cardinal health']],
  ['us-carr', 'CARR', 'Carrier Global Corporation', 'Carrier Global', 'Klimatechnik, Wärmepumpen & Kälte', 'industrials', 'dist', Q_FEB, ['carrier', 'viessmann']],
  ['us-cboe', 'CBOE', 'Cboe Global Markets, Inc.', 'Cboe Global Markets', 'Börsenbetreiber & Optionshandel', 'financials', 'dist', Q_MAR, ['cboe', 'vix']],
  ['us-cbre', 'CBRE', 'CBRE Group, Inc.', 'CBRE Group', 'Gewerbeimmobilien-Dienstleistungen', 'realEstate', 'none', undefined, ['cbre']],
  ['us-cci', 'CCI', 'Crown Castle Inc.', 'Crown Castle', 'Mobilfunkmasten & Glasfaser (REIT)', 'realEstate', 'dist', Q_MAR, ['crown castle']],
  ['us-ccl', 'CCL', 'Carnival Corporation & plc', 'Carnival', 'Kreuzfahrten & Tourismus', 'consumer', 'none', undefined, ['carnival', 'aida', 'costa']],
  ['us-cf', 'CF', 'CF Industries Holdings, Inc.', 'CF Industries', 'Düngemittel & Ammoniak', 'materials', 'dist', Q_FEB, ['cf industries']],
  ['us-cfg', 'CFG', 'Citizens Financial Group, Inc.', 'Citizens Financial', 'Regionalbank & Firmenkunden', 'financials', 'dist', Q_FEB, ['citizens bank']],
  ['us-chd', 'CHD', 'Church & Dwight Co., Inc.', 'Church & Dwight', 'Haushalts- & Pflegeprodukte', 'consumer', 'dist', Q_MAR, ['church and dwight', 'arm and hammer']],
  ['us-chrw', 'CHRW', 'C.H. Robinson Worldwide, Inc.', 'C.H. Robinson', 'Spedition & Logistikplattform', 'industrials', 'dist', Q_JAN, ['ch robinson']],
  ['us-ci', 'CI', 'The Cigna Group', 'Cigna Group', 'Krankenversicherung & Gesundheitsdienste', 'healthcare', 'dist', Q_MAR, ['cigna', 'evernorth']],
  ['us-cinf', 'CINF', 'Cincinnati Financial Corporation', 'Cincinnati Financial', 'Sach- & Unfallversicherung', 'financials', 'dist', Q_JAN, ['cincinnati financial']],
  ['us-clx', 'CLX', 'The Clorox Company', 'Clorox', 'Haushalts- & Reinigungsprodukte', 'consumer', 'dist', Q_FEB, ['clorox']],
  ['us-cmg', 'CMG', 'Chipotle Mexican Grill, Inc.', 'Chipotle', 'Systemgastronomie', 'consumer', 'none', undefined, ['chipotle']],
  ['us-cmi', 'CMI', 'Cummins Inc.', 'Cummins', 'Motoren, Generatoren & Antriebe', 'industrials', 'dist', Q_MAR, ['cummins']],
  ['us-cms', 'CMS', 'CMS Energy Corporation', 'CMS Energy', 'Strom- & Gasversorgung', 'utilities', 'dist', Q_FEB, ['cms energy']],
  ['us-cnc', 'CNC', 'Centene Corporation', 'Centene', 'Gesundheitsversorgung & Versicherung', 'healthcare', 'none', undefined, ['centene']],
  ['us-cnp', 'CNP', 'CenterPoint Energy, Inc.', 'CenterPoint Energy', 'Strom- & Erdgasnetze', 'utilities', 'dist', Q_MAR, ['centerpoint']],
  ['us-coo', 'COO', 'The Cooper Companies, Inc.', 'Cooper Companies', 'Kontaktlinsen & Medizintechnik', 'healthcare', 'none', undefined, ['coopervision', 'cooper companies']],
  ['us-cor', 'COR', 'Cencora, Inc.', 'Cencora', 'Pharmagroßhandel & Logistik', 'healthcare', 'dist', Q_MAR, ['cencora', 'amerisourcebergen']],
  ['us-cpay', 'CPAY', 'Corpay, Inc.', 'Corpay', 'Firmenzahlungen & Flottenkarten', 'financials', 'none', undefined, ['corpay', 'fleetcor']],
  ['us-cpb', 'CPB', "The Campbell's Company", "Campbell's", 'Nahrungsmittel & Snacks', 'consumer', 'dist', Q_JAN, ['campbell soup', 'campbells']],
  ['us-cpt', 'CPT', 'Camden Property Trust', 'Camden Property', 'Wohnimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['camden property']],
  ['us-crl', 'CRL', 'Charles River Laboratories International, Inc.', 'Charles River Labs', 'Auftragsforschung & Pharmadienste', 'healthcare', 'none', undefined, ['charles river']],
  ['us-ctra', 'CTRA', 'Coterra Energy Inc.', 'Coterra Energy', 'Erdgas- & Ölförderung', 'energy', 'dist', Q_MAR, ['coterra']],
  ['us-ctva', 'CTVA', 'Corteva, Inc.', 'Corteva', 'Saatgut & Pflanzenschutz', 'materials', 'dist', Q_MAR, ['corteva']],

  // --- D ---
  ['us-dal', 'DAL', 'Delta Air Lines, Inc.', 'Delta Air Lines', 'Fluggesellschaft', 'industrials', 'dist', Q_MAR, ['delta airlines', 'delta']],
  ['us-day', 'DAY', 'Dayforce, Inc.', 'Dayforce', 'HR- & Lohnabrechnungs-Software', 'industrials', 'none', undefined, ['dayforce', 'ceridian']],
  ['us-deck', 'DECK', 'Deckers Outdoor Corporation', 'Deckers Outdoor', 'Schuhe & Sportbekleidung', 'consumer', 'none', undefined, ['deckers', 'hoka', 'ugg']],
  ['us-dell', 'DELL', 'Dell Technologies Inc.', 'Dell Technologies', 'Server, Speicher & PCs', 'tech', 'dist', Q_FEB, ['dell']],
  ['us-dfs', 'DFS', 'Discover Financial Services', 'Discover Financial', 'Kreditkarten & Direktbank', 'financials', 'dist', Q_MAR, ['discover']],
  ['us-dg-us', 'DG.US', 'Dollar General Corporation', 'Dollar General', 'Discount-Einzelhandel', 'consumer', 'dist', Q_JAN, ['dollar general'], ['DG']],
  ['us-dgx', 'DGX', 'Quest Diagnostics Incorporated', 'Quest Diagnostics', 'Labordiagnostik', 'healthcare', 'dist', Q_JAN, ['quest diagnostics']],
  ['us-dhi', 'DHI', 'D.R. Horton, Inc.', 'D.R. Horton', 'Wohnungsbau & Immobilienentwicklung', 'consumer', 'dist', Q_FEB, ['dr horton']],
  ['us-dlr', 'DLR', 'Digital Realty Trust, Inc.', 'Digital Realty', 'Rechenzentren (REIT)', 'realEstate', 'dist', Q_JAN, ['digital realty', 'rechenzentrum']],
  ['us-doc', 'DOC', 'Healthpeak Properties, Inc.', 'Healthpeak Properties', 'Gesundheitsimmobilien (REIT)', 'realEstate', 'dist', Q_FEB, ['healthpeak']],
  ['us-dov', 'DOV', 'Dover Corporation', 'Dover Corp.', 'Industriemaschinen & Komponenten', 'industrials', 'dist', Q_MAR, ['dover']],
  ['us-dpz', 'DPZ', "Domino's Pizza, Inc.", "Domino's Pizza", 'Systemgastronomie & Lieferdienst', 'consumer', 'dist', Q_MAR, ['dominos', 'dominos pizza']],
  ['us-dri', 'DRI', 'Darden Restaurants, Inc.', 'Darden Restaurants', 'Gastronomieketten', 'consumer', 'dist', Q_FEB, ['darden', 'olive garden']],
  ['us-dte-us', 'DTE.US', 'DTE Energy Company', 'DTE Energy', 'Energieversorger (Michigan)', 'utilities', 'dist', Q_JAN, ['dte energy'], ['DTE']],
  ['us-dva', 'DVA', 'DaVita Inc.', 'DaVita', 'Dialysezentren & Nierenversorgung', 'healthcare', 'none', undefined, ['davita']],
  ['us-dvn', 'DVN', 'Devon Energy Corporation', 'Devon Energy', 'Öl- & Erdgasförderung', 'energy', 'dist', Q_MAR, ['devon energy']],

  // --- E ---
  ['us-ecl', 'ECL', 'Ecolab Inc.', 'Ecolab', 'Wasser-, Hygiene- & Reinigungstechnik', 'materials', 'dist', Q_JAN, ['ecolab']],
  ['us-ed', 'ED', 'Consolidated Edison, Inc.', 'Consolidated Edison', 'Strom- & Gasversorgung (New York)', 'utilities', 'dist', Q_MAR, ['con edison', 'coned']],
  ['us-efx', 'EFX', 'Equifax Inc.', 'Equifax', 'Kreditauskunftei & Datenanalyse', 'industrials', 'dist', Q_MAR, ['equifax']],
  ['us-eg', 'EG', 'Everest Group, Ltd.', 'Everest Group', 'Rück- & Spezialversicherung', 'financials', 'dist', Q_MAR, ['everest re', 'everest group']],
  ['us-eix', 'EIX', 'Edison International', 'Edison International', 'Energieversorger (Kalifornien)', 'utilities', 'dist', Q_JAN, ['edison international']],
  ['us-el-us', 'EL.US', 'The Estée Lauder Companies Inc.', 'Estée Lauder', 'Kosmetik, Hautpflege & Parfüm', 'consumer', 'dist', Q_MAR, ['estee lauder', 'clinique', 'mac cosmetics'], ['EL']],
  ['us-elv', 'ELV', 'Elevance Health, Inc.', 'Elevance Health', 'Krankenversicherung (Anthem)', 'healthcare', 'dist', Q_MAR, ['elevance', 'anthem']],
  ['us-emn', 'EMN', 'Eastman Chemical Company', 'Eastman Chemical', 'Spezialchemie & Kunststoffe', 'materials', 'dist', Q_JAN, ['eastman chemical']],
  ['us-epam', 'EPAM', 'EPAM Systems, Inc.', 'EPAM Systems', 'Softwareentwicklung & IT-Beratung', 'tech', 'none', undefined, ['epam']],
  ['us-eqix', 'EQIX', 'Equinix, Inc.', 'Equinix', 'Rechenzentren & Cloud-Knoten (REIT)', 'realEstate', 'dist', Q_MAR, ['equinix', 'datacenter']],
  ['us-eqr', 'EQR', 'Equity Residential', 'Equity Residential', 'Wohnimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['equity residential']],
  ['us-eqt', 'EQT', 'EQT Corporation', 'EQT Corp.', 'Erdgasförderung & Pipelines', 'energy', 'dist', Q_MAR, ['eqt']],
  ['us-erie', 'ERIE', 'Erie Indemnity Company', 'Erie Indemnity', 'Sach- & Kfz-Versicherung', 'financials', 'dist', Q_JAN, ['erie insurance']],
  ['us-es', 'ES', 'Eversource Energy', 'Eversource Energy', 'Strom-, Gas- & Wasserversorgung', 'utilities', 'dist', Q_MAR, ['eversource']],
  ['us-ess', 'ESS', 'Essex Property Trust, Inc.', 'Essex Property Trust', 'Wohnimmobilien Westküste (REIT)', 'realEstate', 'dist', Q_JAN, ['essex property']],
  ['us-etr', 'ETR', 'Entergy Corporation', 'Entergy', 'Energieversorger (US-Süden)', 'utilities', 'dist', Q_MAR, ['entergy']],
  ['us-evrg', 'EVRG', 'Evergy, Inc.', 'Evergy', 'Energieversorger & Stromnetze', 'utilities', 'dist', Q_MAR, ['evergy']],
  ['us-ew', 'EW', 'Edwards Lifesciences Corporation', 'Edwards Lifesciences', 'Herzklappen & Medizintechnik', 'healthcare', 'none', undefined, ['edwards lifesciences']],
  ['us-exe', 'EXE', 'Expand Energy Corporation', 'Expand Energy', 'Erdgasförderung', 'energy', 'dist', Q_MAR, ['expand energy', 'chesapeake energy']],
  ['us-expd', 'EXPD', 'Expeditors International of Washington, Inc.', 'Expeditors', 'Luft- & Seefracht-Logistik', 'industrials', 'dist', SEMI_6_12, ['expeditors']],
  ['us-exr', 'EXR', 'Extra Space Storage Inc.', 'Extra Space Storage', 'Self-Storage-Immobilien (REIT)', 'realEstate', 'dist', Q_MAR, ['extra space storage']],

  // --- F ---
  ['us-fcx', 'FCX', 'Freeport-McMoRan Inc.', 'Freeport-McMoRan', 'Kupfer- & Goldminen', 'materials', 'dist', Q_FEB, ['freeport mcmoran', 'kupfer']],
  ['us-fds', 'FDS', 'FactSet Research Systems Inc.', 'FactSet', 'Finanzdaten & Analysesoftware', 'financials', 'dist', Q_MAR, ['factset']],
  ['us-fe', 'FE', 'FirstEnergy Corp.', 'FirstEnergy', 'Stromnetze & Energieversorgung', 'utilities', 'dist', Q_MAR, ['firstenergy']],
  ['us-ffiv', 'FFIV', 'F5, Inc.', 'F5', 'Anwendungs- & Netzwerksicherheit', 'tech', 'none', undefined, ['f5 networks']],
  ['us-fico', 'FICO', 'Fair Isaac Corporation', 'FICO (Fair Isaac)', 'Kredit-Scoring & Entscheidungssoftware', 'tech', 'none', undefined, ['fico', 'fair isaac']],
  ['us-fis', 'FIS', 'Fidelity National Information Services, Inc.', 'FIS', 'Banken- & Zahlungsverkehrssoftware', 'financials', 'dist', Q_MAR, ['fis', 'fidelity national']],
  ['us-fitb', 'FITB', 'Fifth Third Bancorp', 'Fifth Third Bancorp', 'Regionalbank', 'financials', 'dist', Q_JAN, ['fifth third']],
  ['us-fmc', 'FMC', 'FMC Corporation', 'FMC Corp.', 'Agrarchemie & Pflanzenschutz', 'materials', 'dist', Q_JAN, ['fmc']],
  ['us-fox', 'FOX', 'Fox Corporation Class B', 'Fox Corp. B', 'TV-Sender, Nachrichten & Sportrechte', 'communication', 'dist', SEMI_3_9, ['fox']],
  ['us-foxa', 'FOXA', 'Fox Corporation Class A', 'Fox Corp. A', 'TV-Sender, Nachrichten & Sportrechte', 'communication', 'dist', SEMI_3_9, ['fox news', 'fox sports']],
  ['us-frt', 'FRT', 'Federal Realty Investment Trust', 'Federal Realty', 'Einzelhandelsimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['federal realty']],
  ['us-ftv', 'FTV', 'Fortive Corporation', 'Fortive', 'Industrie- & Messtechnik', 'industrials', 'dist', Q_MAR, ['fortive']],

  // --- G ---
  ['us-gddy', 'GDDY', 'GoDaddy Inc.', 'GoDaddy', 'Domains, Webhosting & KMU-Cloud', 'tech', 'none', undefined, ['godaddy']],
  ['us-gen', 'GEN', 'Gen Digital Inc.', 'Gen Digital', 'Consumer-Cybersecurity', 'tech', 'dist', Q_MAR, ['gen digital', 'norton', 'avast', 'lifelock']],
  ['us-gev', 'GEV', 'GE Vernova Inc.', 'GE Vernova', 'Kraftwerkstechnik, Wind & Stromnetze', 'industrials', 'dist', Q_FEB, ['ge vernova', 'vernova']],
  ['us-gis', 'GIS', 'General Mills, Inc.', 'General Mills', 'Nahrungsmittel & Markenartikel', 'consumer', 'dist', Q_FEB, ['general mills', 'cheerios', 'haagen dazs']],
  ['us-gl', 'GL', 'Globe Life Inc.', 'Globe Life', 'Lebens- & Krankenversicherung', 'financials', 'dist', Q_FEB, ['globe life']],
  ['us-glw', 'GLW', 'Corning Incorporated', 'Corning', 'Spezialglas & Glasfaser', 'tech', 'dist', Q_MAR, ['corning', 'gorilla glass']],
  ['us-gnrc', 'GNRC', 'Generac Holdings Inc.', 'Generac', 'Notstromaggregate & Energiespeicher', 'industrials', 'none', undefined, ['generac']],
  ['us-gpc', 'GPC', 'Genuine Parts Company', 'Genuine Parts', 'Kfz- & Industrie-Ersatzteile', 'consumer', 'dist', Q_JAN, ['genuine parts', 'napa']],
  ['us-gpn', 'GPN', 'Global Payments Inc.', 'Global Payments', 'Zahlungsabwicklung & Händlerdienste', 'financials', 'dist', Q_MAR, ['global payments']],
  ['us-grmn', 'GRMN', 'Garmin Ltd.', 'Garmin', 'GPS-Navigation, Smartwatches & Avionik', 'consumer', 'dist', Q_MAR, ['garmin']],
  ['us-gww', 'GWW', 'W.W. Grainger, Inc.', 'W.W. Grainger', 'Industriebedarf & B2B-Handel', 'industrials', 'dist', Q_MAR, ['grainger']],

  // --- H ---
  ['us-hal', 'HAL', 'Halliburton Company', 'Halliburton', 'Ölfeld-Services & Bohrtechnik', 'energy', 'dist', Q_MAR, ['halliburton']],
  ['us-has', 'HAS', 'Hasbro, Inc.', 'Hasbro', 'Spielwaren & Unterhaltungsmarken', 'consumer', 'dist', Q_FEB, ['hasbro', 'monopoly', 'wizards of the coast']],
  ['us-hban', 'HBAN', 'Huntington Bancshares Incorporated', 'Huntington Bancshares', 'Regionalbank', 'financials', 'dist', Q_JAN, ['huntington bank']],
  ['us-hca', 'HCA', 'HCA Healthcare, Inc.', 'HCA Healthcare', 'Krankenhausbetreiber & Kliniken', 'healthcare', 'dist', Q_MAR, ['hca healthcare']],
  ['us-hes', 'HES', 'Hess Corporation', 'Hess Corp.', 'Öl- & Gasförderung', 'energy', 'dist', Q_MAR, ['hess']],
  ['us-hig', 'HIG', 'The Hartford Financial Services Group, Inc.', 'The Hartford', 'Sach- & Unternehmensversicherung', 'financials', 'dist', Q_JAN, ['the hartford', 'hartford']],
  ['us-hii', 'HII', 'Huntington Ingalls Industries, Inc.', 'Huntington Ingalls', 'Marineschiffbau & Verteidigung', 'industrials', 'dist', Q_MAR, ['huntington ingalls']],
  ['us-hlt', 'HLT', 'Hilton Worldwide Holdings Inc.', 'Hilton Worldwide', 'Hotelketten & Gastgewerbe', 'consumer', 'dist', Q_MAR, ['hilton']],
  ['us-holx', 'HOLX', 'Hologic, Inc.', 'Hologic', 'Medizintechnik & Frauengesundheit', 'healthcare', 'none', undefined, ['hologic']],
  ['us-hpe', 'HPE', 'Hewlett Packard Enterprise Company', 'HPE', 'Server, Cloud & Netzwerke', 'tech', 'dist', Q_JAN, ['hewlett packard enterprise', 'hpe', 'aruba']],
  ['us-hpq', 'HPQ', 'HP Inc.', 'HP Inc.', 'PCs, Notebooks & Drucker', 'tech', 'dist', Q_JAN, ['hp', 'hewlett packard']],
  ['us-hrl', 'HRL', 'Hormel Foods Corporation', 'Hormel Foods', 'Nahrungsmittel & Fleischwaren', 'consumer', 'dist', Q_FEB, ['hormel', 'skippy', 'planters']],
  ['us-hsic', 'HSIC', 'Henry Schein, Inc.', 'Henry Schein', 'Dental- & Praxisbedarf', 'healthcare', 'none', undefined, ['henry schein']],
  ['us-hst', 'HST', 'Host Hotels & Resorts, Inc.', 'Host Hotels & Resorts', 'Hotel-Immobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['host hotels']],
  ['us-hsy', 'HSY', 'The Hershey Company', 'Hershey', 'Süßwaren & Snacks', 'consumer', 'dist', Q_MAR, ['hershey', 'reeses']],
  ['us-hubb', 'HUBB', 'Hubbell Incorporated', 'Hubbell', 'Stromnetz- & Elektrokomponenten', 'industrials', 'dist', Q_MAR, ['hubbell']],
  ['us-hum', 'HUM', 'Humana Inc.', 'Humana', 'Krankenversicherung & Pflege', 'healthcare', 'dist', Q_JAN, ['humana']],
  ['us-hwm', 'HWM', 'Howmet Aerospace Inc.', 'Howmet Aerospace', 'Luftfahrtkomponenten & Titanlegierungen', 'industrials', 'dist', Q_FEB, ['howmet']],

  // --- I ---
  ['us-ice', 'ICE', 'Intercontinental Exchange, Inc.', 'Intercontinental Exchange', 'Börsenbetreiber (NYSE) & Finanzdaten', 'financials', 'dist', Q_MAR, ['intercontinental exchange', 'nyse']],
  ['us-iex', 'IEX', 'IDEX Corporation', 'IDEX Corp.', 'Pumpen, Ventile & Präzisionstechnik', 'industrials', 'dist', Q_JAN, ['idex']],
  ['us-iff', 'IFF', 'International Flavors & Fragrances Inc.', 'IFF', 'Aromen, Duftstoffe & Biowissenschaften', 'materials', 'dist', Q_JAN, ['iff', 'flavors']],
  ['us-incy', 'INCY', 'Incyte Corporation', 'Incyte', 'Biopharmazie & Onkologie', 'healthcare', 'none', undefined, ['incyte']],
  ['us-invh', 'INVH', 'Invitation Homes Inc.', 'Invitation Homes', 'Einfamilienhäuser-Vermietung (REIT)', 'realEstate', 'dist', Q_FEB, ['invitation homes']],
  ['us-ip', 'IP', 'International Paper Company', 'International Paper', 'Kartonagen, Zellstoff & Verpackung', 'materials', 'dist', Q_MAR, ['international paper']],
  ['us-ipg', 'IPG', 'The Interpublic Group of Companies, Inc.', 'Interpublic Group', 'Werbeagenturen & Marketing', 'communication', 'dist', Q_MAR, ['interpublic', 'mccann']],
  ['us-iqv', 'IQV', 'IQVIA Holdings Inc.', 'IQVIA', 'Klinische Forschung & Gesundheitsdaten', 'healthcare', 'none', undefined, ['iqvia']],
  ['us-ir', 'IR', 'Ingersoll Rand Inc.', 'Ingersoll Rand', 'Kompressoren & Vakuumtechnik', 'industrials', 'dist', Q_MAR, ['ingersoll rand']],
  ['us-irm', 'IRM', 'Iron Mountain Incorporated', 'Iron Mountain', 'Archivierung & Rechenzentren (REIT)', 'realEstate', 'dist', Q_JAN, ['iron mountain']],
  ['us-it', 'IT', 'Gartner, Inc.', 'Gartner', 'IT-Marktforschung & Beratung', 'tech', 'none', undefined, ['gartner']],
  ['us-itw', 'ITW', 'Illinois Tool Works Inc.', 'Illinois Tool Works', 'Industriekomponenten & Befestigungstechnik', 'industrials', 'dist', Q_JAN, ['illinois tool works', 'itw']],
  ['us-ivz', 'IVZ', 'Invesco Ltd.', 'Invesco', 'ETF- & Vermögensverwaltung', 'financials', 'dist', Q_MAR, ['invesco']],

  // --- J ---
  ['us-j', 'J', 'Jacobs Solutions Inc.', 'Jacobs Solutions', 'Ingenieurdienstleistungen & Infrastruktur', 'industrials', 'dist', Q_MAR, ['jacobs']],
  ['us-jbl', 'JBL', 'Jabil Inc.', 'Jabil', 'Elektronikfertigung & Auftragsproduktion', 'tech', 'dist', Q_MAR, ['jabil']],
  ['us-jci', 'JCI', 'Johnson Controls International plc', 'Johnson Controls', 'Gebäudetechnik, Klima & Brandschutz', 'industrials', 'dist', Q_JAN, ['johnson controls']],
  ['us-jkhy', 'JKHY', 'Jack Henry & Associates, Inc.', 'Jack Henry', 'Kernbankensoftware & Zahlungsverkehr', 'financials', 'dist', Q_MAR, ['jack henry']],

  // --- K ---
  ['us-k', 'K', 'Kellanova', 'Kellanova', 'Snacks & Frühstückszerealien', 'consumer', 'dist', Q_MAR, ['kellanova', 'kelloggs', 'pringles']],
  ['us-key', 'KEY', 'KeyCorp', 'KeyCorp', 'Regionalbank & Firmenkunden', 'financials', 'dist', Q_MAR, ['keybank', 'keycorp']],
  ['us-keys', 'KEYS', 'Keysight Technologies, Inc.', 'Keysight Technologies', 'Elektronische Mess- & Prüfsysteme', 'tech', 'none', undefined, ['keysight']],
  ['us-kim', 'KIM', 'Kimco Realty Corporation', 'Kimco Realty', 'Nahversorgungszentren (REIT)', 'realEstate', 'dist', Q_MAR, ['kimco']],
  ['us-kkr', 'KKR', 'KKR & Co. Inc.', 'KKR', 'Private Equity & Infrastruktur', 'financials', 'dist', Q_MAR, ['kkr', 'kohlberg kravis roberts']],
  ['us-kmx', 'KMX', 'CarMax, Inc.', 'CarMax', 'Gebrauchtwagenhandel', 'consumer', 'none', undefined, ['carmax']],
  ['us-kr', 'KR', 'The Kroger Co.', 'Kroger', 'Supermarktketten & Lebensmittelhandel', 'consumer', 'dist', Q_MAR, ['kroger']],
  ['us-kvue', 'KVUE', 'Kenvue Inc.', 'Kenvue', 'Consumer-Health & Pflegeprodukte', 'consumer', 'dist', Q_FEB, ['kenvue', 'listerine', 'neutrogena', 'tylenol']],

  // --- L ---
  ['us-l', 'L', 'Loews Corporation', 'Loews Corp.', 'Beteiligungsholding & Versicherungen', 'financials', 'dist', Q_MAR, ['loews']],
  ['us-ldos', 'LDOS', 'Leidos Holdings, Inc.', 'Leidos', 'IT-Services, Verteidigung & Luftfahrt', 'industrials', 'dist', Q_MAR, ['leidos']],
  ['us-len', 'LEN', 'Lennar Corporation', 'Lennar', 'Wohnungsbau & Hausbau', 'consumer', 'dist', Q_FEB, ['lennar']],
  ['us-lh', 'LH', 'Labcorp Holdings Inc.', 'Labcorp', 'Labormedizin & klinische Studien', 'healthcare', 'dist', Q_MAR, ['labcorp']],
  ['us-lhx', 'LHX', 'L3Harris Technologies, Inc.', 'L3Harris', 'Verteidigungselektronik & Raumfahrt', 'industrials', 'dist', Q_MAR, ['l3harris']],
  ['us-lii', 'LII', 'Lennox International Inc.', 'Lennox International', 'Heizungs-, Lüftungs- & Klimatechnik', 'industrials', 'dist', Q_JAN, ['lennox']],
  ['us-lkq', 'LKQ', 'LKQ Corporation', 'LKQ Corp.', 'Kfz-Ersatzteile & Recycling', 'consumer', 'dist', Q_MAR, ['lkq']],
  ['us-lnt', 'LNT', 'Alliant Energy Corporation', 'Alliant Energy', 'Strom- & Gasversorgung (Midwest)', 'utilities', 'dist', Q_FEB, ['alliant energy']],
  ['us-luv', 'LUV', 'Southwest Airlines Co.', 'Southwest Airlines', 'Fluggesellschaft', 'industrials', 'dist', Q_JAN, ['southwest airlines']],
  ['us-lvs', 'LVS', 'Las Vegas Sands Corp.', 'Las Vegas Sands', 'Resorts & Casinos (Asien)', 'consumer', 'dist', Q_FEB, ['las vegas sands', 'marina bay sands']],
  ['us-lw', 'LW', 'Lamb Weston Holdings, Inc.', 'Lamb Weston', 'Kartoffelprodukte & Tiefkühlkost', 'consumer', 'dist', Q_MAR, ['lamb weston']],
  ['us-lyb', 'LYB', 'LyondellBasell Industries N.V.', 'LyondellBasell', 'Kunststoffe, Polymere & Chemie', 'materials', 'dist', Q_MAR, ['lyondellbasell']],
  ['us-lyv', 'LYV', 'Live Nation Entertainment, Inc.', 'Live Nation', 'Konzerte, Events & Ticketing', 'communication', 'none', undefined, ['live nation', 'ticketmaster']],
];

export const SP500_PART1: CatalogAsset[] = SP500_PART1_TUPLES.map((t, idx) => ({
  id: t[0],
  ticker: t[1],
  name: t[2],
  shortName: t[3],
  altTickers: t[9] ? [...t[9]] : undefined,
  aliases: t[8] ? [...t[8]] : undefined,
  kind: 'stock_us',
  wealthGroup: 'einzelaktien',
  currency: 'USD',
  country: 'USA',
  sector: t[4],
  distPolicy: t[6],
  dividendMonths: t[7] ? [...t[7]] : undefined,
  regions: { us: 100 },
  sectors: { [t[5]]: 100 },
  monogramColor: PALETTE[idx % PALETTE.length],
  defaultExpectedReturnPct: 7.5,
  dataQuality: 'editable',
  dataStand: '12/2026',
}));
