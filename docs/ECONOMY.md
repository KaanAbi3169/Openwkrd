# Economy balance

Source of truth: `src/shops/economy.js`. 1 game hour = 60 s, 1 business day = 24 min of play. Sleeping does not produce income.

## Pace (model, not playtested)
Greedy simulation with the current story rewards spread evenly over 11-12 h of play, business tills emptied at 85 % uptime:

| Play style | $1M net | $2M net |
|---|---|---|
| Story plus small jobs, no businesses | 12.0 h | after 20 h |
| Story, side jobs, businesses | 10.6 h | 14.8 h |
| Plus heists worth about $120k/h from hour 5 | 8.8 h | 10.8 h |

First hour: $40 start, story pays 150 to 2,500. Food 2 to 30, basic clothes 15 to 45, pistol 450.

## Businesses
| Business | Price | Income/day (stocked, start) | Payback |
|---|---|---|---|
| Imbiss Molle | 12,000 | 1,010 | 12 days |
| Waschsalon Schaum | 28,000 | 2,130 | 13 |
| Schrauber-Ede (10 % off tuning) | 65,000 | 4,520 | 14 |
| Taxi Varro 44 (free rides) | 140,000 | 8,700 | 16 |
| Bar Mitternacht | 260,000 | 14,700 | 18 |
| Club Elysium | 750,000 | 37,400 | 20 |
| Reederei Marlow | 1,600,000 | 73,000 | 22 |
| Casino-Anteil 49 % | 4,000,000 | 166,000 | 24 |

Tills cap at 4 days. No stock = 25 % income. Upgrades cost 30/45/60 % of the price and add 28 % each. Hiring costs 5 %.

## Homes (Map v2)
| Home | District | Price | Garage |
|---|---|---|---|
| Omas Bude | gosse | owned | 1 |
| Mietskaserne | gosse | 25,000 | 2 |
| Stadthaus | gartenstadt | 68,000 | 3 |
| Loft | altstadt | 120,000 | 4 |
| Strandapartment | strand | 480,000 | 6 |
| Residenz am Volkspark | downtown | 1,450,000 | 7 |
| Villa Falkenhorst | sonnenberg | 2,200,000 | 8 |
| Penthouse | downtown | 5,500,000 | 10 |

## Exploit guards
- Bought cars resell at 55 % of base price plus 25 % of performance mods, scaled by condition.
- Stolen cars: 4 % of base price, max 3,200, 25 % less for each further car that day.
- Weapons 20 %, jewellery 40 %, tools and clothes cannot be sold. Haggle bonus at most 10 %.
- Stocks: 1.2 % fee each way, 300,000 per company. Bank interest 0.4 %/day, max 5,000.
- Clinic and police only take cash. Money in the account is safe. ATM limit 2,000 per withdrawal, bank counter none.
