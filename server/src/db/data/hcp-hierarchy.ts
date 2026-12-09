// Source: reference/Know Your Police Station.html (Hyderabad City Police, "Know Your PS").
// Law & Order stations only — the page links to the Traffic PS list without including it.
// Each station is [display name, name as published] when the published spelling differs.

type StationEntry = string | [name: string, sourceName: string]

interface DivisionData {
  code: string
  name: string
  stations: StationEntry[]
}

interface ZoneData {
  code: string
  name: string
  divisions: DivisionData[]
}

interface RangeData {
  code: string
  name: string
  headedBy: string
  zones: ZoneData[]
}

export const HCP_HIERARCHY: RangeData[] = [
  {
    code: "SOUTH",
    name: "South Range",
    headedBy: "Addl. CP – South Range",
    zones: [
      {
        code: "CHARMINAR",
        name: "Charminar Zone",
        divisions: [
          { code: "CHARMINAR", name: "Charminar", stations: ["Charminar PS", "Hussainialam PS", "Moghalpura PS", "Shalibanda PS"] },
          { code: "MALAKPET", name: "Malakpet", stations: ["Malakpet PS", "Chaderghat PS", "Dabeerpura PS"] },
          { code: "MIRCHOWK", name: "Mirchowk", stations: ["Mirchowk PS", "Bhavani Nagar PS", "Rein Bazar PS"] },
          { code: "SAIDABAD", name: "Saidabad", stations: ["Saidabad PS", "Madannapet PS"] },
          { code: "CHATRINAKA", name: "Chatrinaka", stations: ["Santosh Nagar PS", "IS Sadan PS", "Chatrinaka PS"] },
        ],
      },
      {
        code: "SHAMSHABAD",
        name: "Shamshabad Zone",
        divisions: [
          { code: "ADIBATLA", name: "Adibatla", stations: ["Adibatla PS", "Balapur PS", "Meerpet PS"] },
          { code: "SHAMSHABAD", name: "Shamshabad", stations: ["Shamshabad PS", "RGIA OP", "Pahadi Shareef PS"] },
        ],
      },
      {
        code: "GOLCONDA",
        name: "Golconda Zone",
        divisions: [
          { code: "ASIFNAGAR", name: "Asif Nagar", stations: ["Asif Nagar PS", "Mehdipatnam PS", "Habeeb Nagar PS", "Masab Tank PS"] },
          { code: "GOSHAMAHAL", name: "Goshamahal", stations: ["Goshamahal PS", "Begumbazar PS", "Afzalgunj PS"] },
          { code: "KULSUMPURA", name: "Kulsumpura", stations: ["Kulsumpura PS", "Tappachabutra PS", "Gudimalkapur PS", "Mangalhat PS"] },
          { code: "TOLICHOWKI", name: "Tolichowki", stations: ["Tolichowki PS", "Golconda PS", "Langar House PS"] },
        ],
      },
      {
        code: "RAJENDRANAGAR",
        name: "Rajendranagar Zone",
        divisions: [
          { code: "CHANDRAYANGUTTA", name: "Chandrayangutta", stations: ["Chandrayangutta PS", "Bandlaguda PS", "Kanchanbagh PS", "Mailardevpally PS"] },
          { code: "FALAKNUMA", name: "Falaknuma", stations: ["Falaknuma PS", "Kamatipura PS", "Bahadurpura PS", "Kalapathar PS"] },
          { code: "RAJENDRANAGAR", name: "Rajendra Nagar", stations: ["Rajendra Nagar PS", "Attapur PS"] },
        ],
      },
    ],
  },
  {
    code: "NORTH",
    name: "North Range",
    headedBy: "Jt. CP – North Range",
    zones: [
      {
        code: "SECUNDERABAD",
        name: "Secunderabad Zone",
        divisions: [
          { code: "KACHIGUDA", name: "Kachiguda", stations: ["Chikkadpally PS", "Musheerabad PS", "Kachiguda PS"] },
          { code: "CHILKALGUDA", name: "Chilkalguda", stations: ["Chilkalguda PS", "Lalaguda PS", "Warasiguda PS"] },
          { code: "GANDHINAGAR", name: "Gandhinagar", stations: ["Gandhi Nagar PS", "Domalguda PS"] },
          { code: "MAHANKALI", name: "Mahankali", stations: ["Mahankali PS", "Ramgopalpet PS"] },
          { code: "OU", name: "Osmania University", stations: [["Osmania University PS", "OU Sity PS"], "Nallakunta PS", "Amberpet PS"] },
        ],
      },
      {
        code: "JUBILEEHILLS",
        name: "Jubilee Hills Zone",
        divisions: [
          { code: "BANJARAHILLS", name: "Banjara Hills", stations: ["Banjara Hills PS", "Madhura Nagar PS"] },
          { code: "JUBILEEHILLS", name: "Jubilee Hills", stations: [["Jubilee Hills PS", "Jubille Hills PS"], "Film Nagar PS"] },
          { code: "SRNAGAR", name: "S.R. Nagar", stations: ["S.R. Nagar PS", "Borabanda PS", "Sanath Nagar PS"] },
        ],
      },
      {
        code: "KHAIRATABAD",
        name: "Khairatabad Zone",
        divisions: [
          { code: "ABIDS", name: "Abids", stations: ["Abids PS", "Nampally PS"] },
          { code: "PANJAGUTTA", name: "Panjagutta", stations: ["Panjagutta PS", "Khairatabad PS"] },
          { code: "SAIFABAD", name: "Saifabad", stations: ["Saifabad PS", "Lake PS"] },
          { code: "SULTANBAZAR", name: "Sultanbazar", stations: ["Sultan Bazar PS", "Narayanaguda PS"] },
        ],
      },
    ],
  },
]

export function stationCode(name: string): string {
  return "PS-" + name.replace(/\bPS\b|\bOP\b/g, "").replace(/[^A-Za-z0-9]+/g, "").toUpperCase()
}
