import type { CatalogAsset, SectorExposure } from '../types';

/**
 * Restlicher S&P 500 — Teil 2 (Buchstaben M–Z) · Stand 12/2026.
 *
 * Ergänzt alle noch fehlenden S&P-500-Unternehmen (M–Z), die nicht bereits in
 * `stocksUs.ts`, `dowJones30.ts`, `nasdaq100Extra.ts`, `stocksEu.ts`,
 * `euroStoxx50.ts` oder `sp500Part1.ts` enthalten sind.
 *
 * Alle Einträge sind ehrlich mit `dataQuality: 'editable'`, `isin: undefined`,
 * `wkn: undefined` und `dividendYieldPct: undefined` hinterlegt.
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
const SEMI_4_10 = [4, 10] as const;

const PALETTE = [
  '#c47a63',
  '#d4b37e',
  '#a89b8d',
  '#7ab093',
  '#e0937a',
  '#efe7dd',
] as const;

const SP500_PART2_TUPLES: readonly Sp500Tuple[] = [
  // --- M ---
  ['us-maa', 'MAA', 'Mid-America Apartment Communities, Inc.', 'Mid-America Apartment', 'Wohnimmobilien Sunbelt (REIT)', 'realEstate', 'dist', Q_JAN, ['maa', 'mid america apartment']],
  ['us-mas', 'MAS', 'Masco Corporation', 'Masco', 'Sanitär- & Heimwerkerprodukte', 'industrials', 'dist', Q_FEB, ['masco', 'hansgrohe', 'behr']],
  ['us-mck', 'MCK', 'McKesson Corporation', 'McKesson', 'Pharmagroßhandel & Gesundheitslogistik', 'healthcare', 'dist', Q_JAN, ['mckesson']],
  ['us-mgm', 'MGM', 'MGM Resorts International', 'MGM Resorts', 'Hotels, Resorts & Unterhaltung', 'consumer', 'none', undefined, ['mgm resorts', 'bellagio']],
  ['us-mhk', 'MHK', 'Mohawk Industries, Inc.', 'Mohawk Industries', 'Bodenbeläge & Keramikfliesen', 'consumer', 'none', undefined, ['mohawk']],
  ['us-mkc', 'MKC', 'McCormick & Company, Incorporated', 'McCormick', 'Gewürze, Kräuter & Aromen', 'consumer', 'dist', Q_JAN, ['mccormick', 'gewürze']],
  ['us-mktx', 'MKTX', 'MarketAxess Holdings Inc.', 'MarketAxess', 'Elektronischer Anleihenhandel', 'financials', 'dist', Q_MAR, ['marketaxess']],
  ['us-mlm', 'MLM', 'Martin Marietta Materials, Inc.', 'Martin Marietta', 'Zuschlagstoffe, Zement & Baustoffe', 'materials', 'dist', Q_MAR, ['martin marietta']],
  ['us-mmc', 'MMC', 'Marsh & McLennan Companies, Inc.', 'Marsh McLennan', 'Versicherungsmakler & Unternehmensberatung', 'financials', 'dist', Q_FEB, ['marsh mclennan', 'oliver wyman', 'mercer']],
  ['us-moh', 'MOH', 'Molina Healthcare, Inc.', 'Molina Healthcare', 'Krankenversicherung (Medicaid/Medicare)', 'healthcare', 'none', undefined, ['molina healthcare']],
  ['us-mos', 'MOS', 'The Mosaic Company', 'Mosaic', 'Phosphat- & Kalidüngemittel', 'materials', 'dist', Q_MAR, ['mosaic', 'dünger']],
  ['us-msci', 'MSCI', 'MSCI Inc.', 'MSCI', 'Finanzindizes, Daten & Risikoanalyse', 'financials', 'dist', Q_FEB, ['msci', 'msci world anbieter']],
  ['us-msi', 'MSI', 'Motorola Solutions, Inc.', 'Motorola Solutions', 'Sicherheitsfunk & Videoüberwachung', 'tech', 'dist', Q_JAN, ['motorola solutions']],
  ['us-mtb', 'MTB', 'M&T Bank Corporation', 'M&T Bank', 'Regionalbank & Geschäftskunden', 'financials', 'dist', Q_MAR, ['m and t bank']],
  ['us-mtch', 'MTCH', 'Match Group, Inc.', 'Match Group', 'Online-Dating-Plattformen', 'communication', 'dist', Q_JAN, ['match group', 'tinder', 'hinge']],
  ['us-mtd', 'MTD', 'Mettler-Toledo International Inc.', 'Mettler-Toledo', 'Präzisionswaagen & Laborinstrumente', 'healthcare', 'none', undefined, ['mettler toledo']],

  // --- N ---
  ['us-nclh', 'NCLH', 'Norwegian Cruise Line Holdings Ltd.', 'Norwegian Cruise Line', 'Kreuzfahrten & Tourismus', 'consumer', 'none', undefined, ['norwegian cruise']],
  ['us-ndsn', 'NDSN', 'Nordson Corporation', 'Nordson', 'Dosier-, Klebe- & Prüfsysteme', 'industrials', 'dist', Q_MAR, ['nordson']],
  ['us-nem', 'NEM', 'Newmont Corporation', 'Newmont', 'Gold- & Kupferminen', 'materials', 'dist', Q_MAR, ['newmont', 'goldmine']],
  ['us-ni', 'NI', 'NiSource Inc.', 'NiSource', 'Erdgas- & Stromversorgung', 'utilities', 'dist', Q_FEB, ['nisource']],
  ['us-nrg', 'NRG', 'NRG Energy, Inc.', 'NRG Energy', 'Stromerzeugung & Energielösungen', 'utilities', 'dist', Q_FEB, ['nrg energy']],
  ['us-ntrs', 'NTRS', 'Northern Trust Corporation', 'Northern Trust', 'Depotbank & Vermögensverwaltung', 'financials', 'dist', Q_JAN, ['northern trust']],
  ['us-nue', 'NUE', 'Nucor Corporation', 'Nucor', 'Stahlerzeugung & Recycling', 'materials', 'dist', Q_FEB, ['nucor', 'stahl']],
  ['us-nvr', 'NVR', 'NVR, Inc.', 'NVR', 'Wohnungsbau & Hypotheken', 'consumer', 'none', undefined, ['nvr', 'ryan homes']],
  ['us-nws', 'NWS', 'News Corporation Class B', 'News Corp. B', 'Verlage, Medien & Immobilienportale', 'communication', 'dist', SEMI_4_10, ['news corp']],
  ['us-nwsa', 'NWSA', 'News Corporation Class A', 'News Corp. A', 'Verlage, Medien & Immobilienportale', 'communication', 'dist', SEMI_4_10, ['wall street journal', 'barrons', 'harpercollins']],

  // --- O ---
  ['us-omc', 'OMC', 'Omnicom Group Inc.', 'Omnicom Group', 'Werbe- & Kommunikationsagenturen', 'communication', 'dist', Q_JAN, ['omnicom', 'bbdo']],
  ['us-otis', 'OTIS', 'Otis Worldwide Corporation', 'Otis Worldwide', 'Aufzüge, Fahrtreppen & Wartung', 'industrials', 'dist', Q_MAR, ['otis', 'aufzüge']],
  ['us-oxy', 'OXY', 'Occidental Petroleum Corporation', 'Occidental Petroleum', 'Öl-, Gas- & Chemieproduktion', 'energy', 'dist', Q_JAN, ['occidental', 'oxy']],

  // --- P & Q ---
  ['us-para', 'PARA', 'Paramount Global Class B', 'Paramount Global', 'Filmstudio, TV & Streaming', 'communication', 'dist', Q_JAN, ['paramount', 'cbs', 'pluto tv']],
  ['us-payc', 'PAYC', 'Paycom Software, Inc.', 'Paycom', 'Cloud-HR- & Lohnsoftware', 'industrials', 'dist', Q_MAR, ['paycom']],
  ['us-pcg', 'PCG', 'PG&E Corporation', 'PG&E', 'Strom- & Gasversorgung (Nordkalifornien)', 'utilities', 'dist', Q_JAN, ['pge', 'pacific gas and electric']],
  ['us-peg', 'PEG', 'Public Service Enterprise Group Incorporated', 'PSEG', 'Energieversorger & Kernkraft', 'utilities', 'dist', Q_MAR, ['pseg']],
  ['us-pfg', 'PFG', 'Principal Financial Group, Inc.', 'Principal Financial', 'Altersvorsorge & Vermögensverwaltung', 'financials', 'dist', Q_MAR, ['principal financial']],
  ['us-ph', 'PH', 'Parker-Hannifin Corporation', 'Parker-Hannifin', 'Hydraulik, Pneumatik & Luftfahrttechnik', 'industrials', 'dist', Q_MAR, ['parker hannifin']],
  ['us-phm', 'PHM', 'PulteGroup, Inc.', 'PulteGroup', 'Wohnungsbau & Eigenheime', 'consumer', 'dist', Q_JAN, ['pultegroup']],
  ['us-pkg', 'PKG', 'Packaging Corporation of America', 'Packaging Corp.', 'Wellpappe & Verpackungen', 'materials', 'dist', Q_JAN, ['packaging corp']],
  ['us-pnc', 'PNC', 'The PNC Financial Services Group, Inc.', 'PNC Financial', 'Groß- & Regionalbank', 'financials', 'dist', Q_FEB, ['pnc bank']],
  ['us-pnr', 'PNR', 'Pentair plc', 'Pentair', 'Wasseraufbereitung & Pumpentechnik', 'industrials', 'dist', Q_FEB, ['pentair']],
  ['us-pnw', 'PNW', 'Pinnacle West Capital Corporation', 'Pinnacle West', 'Energieversorger (Arizona)', 'utilities', 'dist', Q_MAR, ['pinnacle west']],
  ['us-pool', 'POOL', 'Pool Corporation', 'Pool Corp.', 'Großhandel für Schwimmbadtechnik', 'consumer', 'dist', Q_FEB, ['pool corp']],
  ['us-ppg', 'PPG', 'PPG Industries, Inc.', 'PPG Industries', 'Lacke, Farben & Beschichtungen', 'materials', 'dist', Q_MAR, ['ppg']],
  ['us-ppl', 'PPL', 'PPL Corporation', 'PPL Corp.', 'Strom- & Gasnetze', 'utilities', 'dist', Q_JAN, ['ppl']],
  ['us-pru', 'PRU', 'Prudential Financial, Inc.', 'Prudential Financial', 'Lebensversicherung & Vermögensverwaltung', 'financials', 'dist', Q_MAR, ['prudential', 'pgim']],
  ['us-psa', 'PSA', 'Public Storage', 'Public Storage', 'Self-Storage-Immobilien (REIT)', 'realEstate', 'dist', Q_MAR, ['public storage', 'self storage']],
  ['us-pwr', 'PWR', 'Quanta Services, Inc.', 'Quanta Services', 'Stromnetz- & Energie-Infrastrukturbau', 'industrials', 'dist', Q_JAN, ['quanta services']],
  ['us-qrvo', 'QRVO', 'Qorvo, Inc.', 'Qorvo', 'Hochfrequenz- & Mobilfunk-Halbleiter', 'tech', 'none', undefined, ['qorvo']],

  // --- R ---
  ['us-rcl', 'RCL', 'Royal Caribbean Cruises Ltd.', 'Royal Caribbean', 'Kreuzfahrten & Resorts', 'consumer', 'dist', Q_JAN, ['royal caribbean']],
  ['us-reg', 'REG', 'Regency Centers Corporation', 'Regency Centers', 'Einkaufszentren & Nahversorgung (REIT)', 'realEstate', 'dist', Q_JAN, ['regency centers']],
  ['us-rf', 'RF', 'Regions Financial Corporation', 'Regions Financial', 'Regionalbank (US-Süden)', 'financials', 'dist', Q_JAN, ['regions bank']],
  ['us-rjf', 'RJF', 'Raymond James Financial, Inc.', 'Raymond James', 'Vermögensberatung & Investmentbanking', 'financials', 'dist', Q_JAN, ['raymond james']],
  ['us-rl', 'RL', 'Ralph Lauren Corporation', 'Ralph Lauren', 'Premium-Mode & Lifestyle', 'consumer', 'dist', Q_JAN, ['ralph lauren', 'polo']],
  ['us-rmd', 'RMD', 'ResMed Inc.', 'ResMed', 'Schlaf- & Beatmungsmedizin', 'healthcare', 'dist', Q_MAR, ['resmed']],
  ['us-rok', 'ROK', 'Rockwell Automation, Inc.', 'Rockwell Automation', 'Industrieautomatisierung & Steuerung', 'industrials', 'dist', Q_MAR, ['rockwell automation']],
  ['us-rol', 'ROL', 'Rollins, Inc.', 'Rollins', 'Schädlingsbekämpfung & Hygienedienste', 'industrials', 'dist', Q_MAR, ['rollins', 'orkin']],
  ['us-rsg', 'RSG', 'Republic Services, Inc.', 'Republic Services', 'Entsorgung & Kreislaufwirtschaft', 'industrials', 'dist', Q_JAN, ['republic services']],
  ['us-rvty', 'RVTY', 'Revvity, Inc.', 'Revvity', 'Life-Sciences- & Diagnostiksysteme', 'healthcare', 'dist', Q_FEB, ['revvity', 'perkinelmer']],

  // --- S ---
  ['us-sbac', 'SBAC', 'SBA Communications Corporation', 'SBA Communications', 'Mobilfunkmasten (REIT)', 'realEstate', 'dist', Q_MAR, ['sba communications']],
  ['us-sjm', 'SJM', 'The J. M. Smucker Company', 'J. M. Smucker', 'Lebensmittel, Kaffee & Tiernahrung', 'consumer', 'dist', Q_MAR, ['smucker', 'folgers', 'jif']],
  ['us-sna', 'SNA', 'Snap-on Incorporated', 'Snap-on', 'Profi-Werkzeuge & Werkstattsysteme', 'industrials', 'dist', Q_MAR, ['snap on', 'snap-on']],
  ['us-solv', 'SOLV', 'Solventum Corporation', 'Solventum', 'Medizinprodukte & Gesundheits-IT', 'healthcare', 'none', undefined, ['solventum', '3m healthcare']],
  ['us-sre', 'SRE', 'Sempra', 'Sempra', 'Energieinfrastruktur, LNG & Stromnetze', 'utilities', 'dist', Q_JAN, ['sempra']],
  ['us-ste', 'STE', 'STERIS plc', 'STERIS', 'Sterilisation & Krankenhaustechnik', 'healthcare', 'dist', Q_MAR, ['steris']],
  ['us-stld', 'STLD', 'Steel Dynamics, Inc.', 'Steel Dynamics', 'Stahlerzeugung & Metallrecycling', 'materials', 'dist', Q_JAN, ['steel dynamics']],
  ['us-stt', 'STT', 'State Street Corporation', 'State Street', 'Depotbank & ETF-Anbieter (SPDR)', 'financials', 'dist', Q_JAN, ['state street', 'spdr']],
  ['us-stz', 'STZ', 'Constellation Brands, Inc.', 'Constellation Brands', 'Bier-, Wein- & Spirituosenmarken', 'consumer', 'dist', Q_FEB, ['constellation brands', 'modelo']],
  ['us-sw', 'SW', 'Smurfit Westrock plc', 'Smurfit Westrock', 'Papier- & Wellpappeverpackungen', 'materials', 'dist', Q_MAR, ['smurfit westrock', 'westrock']],
  ['us-swk', 'SWK', 'Stanley Black & Decker, Inc.', 'Stanley Black & Decker', 'Werkzeuge & Befestigungstechnik', 'industrials', 'dist', Q_MAR, ['stanley black and decker', 'dewalt']],
  ['us-syf', 'SYF', 'Synchrony Financial', 'Synchrony Financial', 'Konsumentenkredite & Partnerkarten', 'financials', 'dist', Q_FEB, ['synchrony']],
  ['us-syy', 'SYY', 'Sysco Corporation', 'Sysco', 'Gastronomie- & Lebensmittelgroßhandel', 'consumer', 'dist', Q_JAN, ['sysco']],

  // --- T ---
  ['us-tap', 'TAP', 'Molson Coors Beverage Company', 'Molson Coors', 'Brauereien & Getränke', 'consumer', 'dist', Q_MAR, ['molson coors', 'coors', 'miller']],
  ['us-tdg', 'TDG', 'TransDigm Group Incorporated', 'TransDigm', 'Hochspezialisierte Luftfahrtteile', 'industrials', 'none', undefined, ['transdigm']],
  ['us-tdy', 'TDY', 'Teledyne Technologies Incorporated', 'Teledyne', 'Sensorik, Bildgebung & Luftfahrttechnik', 'tech', 'none', undefined, ['teledyne', 'flir']],
  ['us-tech', 'TECH', 'Bio-Techne Corporation', 'Bio-Techne', 'Biotech-Reagenzien & Diagnostik', 'healthcare', 'dist', Q_FEB, ['bio techne']],
  ['us-tel', 'TEL', 'TE Connectivity plc', 'TE Connectivity', 'Steckverbinder & Industriesensorik', 'tech', 'dist', Q_MAR, ['te connectivity']],
  ['us-tfc', 'TFC', 'Truist Financial Corporation', 'Truist Financial', 'Groß- & Regionalbank', 'financials', 'dist', Q_MAR, ['truist']],
  ['us-tfx', 'TFX', 'Teleflex Incorporated', 'Teleflex', 'Medizinische Einweg- & Gefäßprodukte', 'healthcare', 'dist', Q_MAR, ['teleflex']],
  ['us-tjx', 'TJX', 'The TJX Companies, Inc.', 'TJX Companies', 'Off-Price-Mode- & Wohn-Einzelhandel', 'consumer', 'dist', Q_MAR, ['tjx', 'tk maxx', 'tj maxx', 'marshalls']],
  ['us-tko', 'TKO', 'TKO Group Holdings, Inc.', 'TKO Group', 'Sport-Entertainment & Medienrechte', 'communication', 'dist', Q_MAR, ['tko', 'ufc', 'wwe']],
  ['us-tpl', 'TPL', 'Texas Pacific Land Corporation', 'Texas Pacific Land', 'Land- & Förderrechte (Permian Basin)', 'energy', 'dist', Q_MAR, ['texas pacific land']],
  ['us-tpr', 'TPR', 'Tapestry, Inc.', 'Tapestry', 'Handtaschen & Accessoires', 'consumer', 'dist', Q_MAR, ['tapestry', 'coach', 'kate spade']],
  ['us-trgp', 'TRGP', 'Targa Resources Corp.', 'Targa Resources', 'Erdgas-Pipelines & Aufbereitung', 'energy', 'dist', Q_FEB, ['targa resources']],
  ['us-trmb', 'TRMB', 'Trimble Inc.', 'Trimble', 'Präzisions-GPS, Bau- & Agrarsoftware', 'tech', 'none', undefined, ['trimble']],
  ['us-trow', 'TROW', 'T. Rowe Price Group, Inc.', 'T. Rowe Price', 'Fonds- & Altersvorsorge-Management', 'financials', 'dist', Q_MAR, ['t rowe price']],
  ['us-tsn', 'TSN', 'Tyson Foods, Inc.', 'Tyson Foods', 'Fleisch- & Nahrungsmittelproduktion', 'consumer', 'dist', Q_MAR, ['tyson foods']],
  ['us-tt', 'TT', 'Trane Technologies plc', 'Trane Technologies', 'Gebäudeklima & Transportkühlung', 'industrials', 'dist', Q_MAR, ['trane', 'thermo king']],
  ['us-txt', 'TXT', 'Textron Inc.', 'Textron', 'Luftfahrt (Cessna/Bell) & Verteidigung', 'industrials', 'dist', Q_JAN, ['textron', 'cessna', 'bell']],
  ['us-tyl', 'TYL', 'Tyler Technologies, Inc.', 'Tyler Technologies', 'Verwaltungs- & Behördensoftware', 'tech', 'none', undefined, ['tyler technologies']],

  // --- U & V ---
  ['us-ual', 'UAL', 'United Airlines Holdings, Inc.', 'United Airlines', 'Fluggesellschaft', 'industrials', 'none', undefined, ['united airlines']],
  ['us-udr', 'UDR', 'UDR, Inc.', 'UDR', 'Wohnimmobilien (REIT)', 'realEstate', 'dist', Q_FEB, ['udr']],
  ['us-uhs', 'UHS', 'Universal Health Services, Inc.', 'Universal Health Services', 'Kliniken & Psychiatrische Versorgung', 'healthcare', 'dist', Q_MAR, ['universal health']],
  ['us-uri', 'URI', 'United Rentals, Inc.', 'United Rentals', 'Baumaschinen- & Gerätevermietung', 'industrials', 'dist', Q_FEB, ['united rentals']],
  ['us-vlo', 'VLO', 'Valero Energy Corporation', 'Valero Energy', 'Raffinerien & Kraftstoffe', 'energy', 'dist', Q_MAR, ['valero']],
  ['us-vlto', 'VLTO', 'Veralto Corporation', 'Veralto', 'Wasseranalytik & Produktkennzeichnung', 'industrials', 'dist', Q_JAN, ['veralto']],
  ['us-vmc', 'VMC', 'Vulcan Materials Company', 'Vulcan Materials', 'Schotter, Kies & Straßenbaustoffe', 'materials', 'dist', Q_MAR, ['vulcan materials']],
  ['us-vst', 'VST', 'Vistra Corp.', 'Vistra', 'Stromerzeugung & Kernkraft', 'utilities', 'dist', Q_MAR, ['vistra']],
  ['us-vtr', 'VTR', 'Ventas, Inc.', 'Ventas', 'Senioren- & Gesundheitsimmobilien (REIT)', 'realEstate', 'dist', Q_JAN, ['ventas']],
  ['us-vtrs', 'VTRS', 'Viatris Inc.', 'Viatris', 'Generika & Markenmedikamente', 'healthcare', 'dist', Q_MAR, ['viatris', 'mylan']],

  // --- W ---
  ['us-wab', 'WAB', 'Westinghouse Air Brake Technologies Corporation', 'Wabtec', 'Schienenverkehrstechnik & Lokomotiven', 'industrials', 'dist', Q_MAR, ['wabtec']],
  ['us-wat', 'WAT', 'Waters Corporation', 'Waters Corp.', 'Chromatographie & Laborsysteme', 'healthcare', 'none', undefined, ['waters']],
  ['us-wba', 'WBA', 'Walgreens Boots Alliance, Inc.', 'Walgreens Boots', 'Apothekenketten & Drogerien', 'consumer', 'dist', Q_MAR, ['walgreens', 'boots']],
  ['us-wec', 'WEC', 'WEC Energy Group, Inc.', 'WEC Energy', 'Strom- & Gasversorgung (Wisconsin)', 'utilities', 'dist', Q_MAR, ['wec energy']],
  ['us-well', 'WELL', 'Welltower Inc.', 'Welltower', 'Senioren- & Pflegeimmobilien (REIT)', 'realEstate', 'dist', Q_MAR, ['welltower']],
  ['us-wmb', 'WMB', 'The Williams Companies, Inc.', 'Williams Companies', 'Erdgas-Pipelines & Infrastruktur', 'energy', 'dist', Q_MAR, ['williams companies']],
  ['us-wrb', 'WRB', 'W. R. Berkley Corporation', 'W. R. Berkley', 'Gewerbliche Spezialversicherungen', 'financials', 'dist', Q_MAR, ['wr berkley']],
  ['us-wsm', 'WSM', 'Williams-Sonoma, Inc.', 'Williams-Sonoma', 'Einrichtung, Möbel & Küchenbedarf', 'consumer', 'dist', Q_FEB, ['williams sonoma', 'pottery barn', 'west elm']],
  ['us-wst', 'WST', 'West Pharmaceutical Services, Inc.', 'West Pharmaceutical', 'Pharmaverpackungen & Injektionssysteme', 'healthcare', 'dist', Q_FEB, ['west pharmaceutical']],
  ['us-wtw', 'WTW', 'Willis Towers Watson Public Limited Company', 'WTW (Willis Towers Watson)', 'Versicherungsmakler & Risikoberatung', 'financials', 'dist', Q_JAN, ['willis towers watson', 'wtw']],
  ['us-wy', 'WY', 'Weyerhaeuser Company', 'Weyerhaeuser', 'Forstwirtschaft & Holzprodukte (REIT)', 'realEstate', 'dist', Q_MAR, ['weyerhaeuser', 'holz']],
  ['us-wynn', 'WYNN', 'Wynn Resorts, Limited', 'Wynn Resorts', 'Luxus-Resorts & Casinos', 'consumer', 'dist', Q_FEB, ['wynn resorts']],

  // --- X, Y, Z ---
  ['us-xyl', 'XYL', 'Xylem Inc.', 'Xylem', 'Wasserpumpen & Wasseraufbereitung', 'industrials', 'dist', Q_MAR, ['xylem', 'wassertechnik']],
  ['us-yum', 'YUM', 'Yum! Brands, Inc.', 'Yum! Brands', 'Systemgastronomie (KFC, Taco Bell, Pizza Hut)', 'consumer', 'dist', Q_MAR, ['yum brands', 'kfc', 'taco bell', 'pizza hut']],
  ['us-zbh', 'ZBH', 'Zimmer Biomet Holdings, Inc.', 'Zimmer Biomet', 'Orthopädie & Gelenkersatz', 'healthcare', 'dist', Q_JAN, ['zimmer biomet']],
  ['us-zbra', 'ZBRA', 'Zebra Technologies Corporation', 'Zebra Technologies', 'Barcode-Scanner, RFID & Logistiktechnik', 'tech', 'none', undefined, ['zebra technologies']],
  ['us-zts', 'ZTS', 'Zoetis Inc.', 'Zoetis', 'Tiergesundheit & Veterinärmedizin', 'healthcare', 'dist', Q_MAR, ['zoetis', 'tiergesundheit']],
];

export const SP500_PART2: CatalogAsset[] = SP500_PART2_TUPLES.map((t, idx) => ({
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
