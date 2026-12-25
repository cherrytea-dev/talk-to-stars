# Scientific query examples and interpretation

These examples describe the expected interpretation of a question, including requests outside current coverage. The [registry](../src/features/query/queryCapabilities.ts) and [executor](../project/QUERY_ENGINE.md) determine which requests run today. See [domain cases](./QUERY_CASES.md) for multiple systems and compact objects.

## Reference questions

Before implementing each case, assign a fixture and specify the expected IDs, clarification or limitation. The language of a question should never implicitly expand its coverage.

| Case | Question (English / original Russian)                                                                      | Interpretation and verification                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Q01  | Systems with four planets<br>Системы с четырьмя планетами                                                  | Exactly four known confirmed planets in the specified snapshot and within the selected system boundary.                                   |
| Q02  | Systems with at least four planets<br>Системы хотя бы с четырьмя планетами                                 | `>= 4`, distinct from `= 4`. Aliases and nested nodes cannot cause a planet to be counted twice.                                          |
| Q03  | Systems with a planet between 0.8 and 1.5 Earth radii<br>Системы с планетой радиусом от 0,8 до 1,5 земного | Use the named `has planet` relation, a scientific planet radius, confirmation status and an explicit policy for derived values.           |
| Q04  | Nearest multiple systems within 20 pc<br>Ближайшие кратные системы в пределах 20 пк                        | Return systems with a defined spatial anchor and distance method. Their stars remain components, and missing 3D coordinates stay unknown. |
| Q05  | Stars hotter than the Sun<br>Звёзды горячее Солнца                                                         | Compare temperatures in K against the selected solar reference value using a consistent provenance policy.                                |
| Q06  | Bright stars in the Orion region<br>Яркие звёзды в области Ориона                                          | Specify band and sky-region boundary. An arbitrary 3D box would change the request.                                                       |
| Q07  | Galaxies 500 times bigger than the Milky Way<br>Галактики в 500 раз больше Млечного Пути                   | Clarify the quantity and operator: at least 500 times or a range around 500. The answer requires these choices.                           |
| Q08  | Galaxies with at least 500 times the stellar mass<br>Галактики со звёздной массой минимум в 500 раз выше   | `stellar_mass / reference_stellar_mass >= 500`. H I and halo masses are inapplicable.                                                     |
| Q09  | Galaxies with at least twice the diameter<br>Галактики с диаметром минимум вдвое больше                    | Require compatible definitions of extent, band and method. Report a gap if the comparable reference is missing.                           |
| Q10  | Galaxies within 8 Mpc with a known stellar mass<br>Галактики в пределах 8 Мпк с известной звёздной массой  | Use direct distance and `IS NOT NULL`. Disclose the number excluded for missing data when computed.                                       |
| Q11  | All matching objects, including external catalogues<br>Все подходящие объекты, включая внешние каталоги    | “All” means the declared union of datasets within their footprint and limits. It does not extend to the entire Universe.                  |
| Q12  | Why was this object excluded?<br>Почему объект не попал в выборку?                                         | Give a verifiable reason: false criterion, unknown value, outside scope, unresolved identity or result truncation.                        |
| Q13  | Only application data, without network access<br>Только данные приложения, без сети                        | Use explicit local-only scope. Missing measurements do not trigger external requests.                                                     |
| Q14  | Keep the previous selection, but only within 50 pc<br>Оставь прошлую выборку, но только ближе 50 пк        | Derive the new AST from the previous confirmed query. Chat history alone cannot represent query state.                                    |
| Q15  | Earth-like planets<br>Планеты, похожие на Землю                                                            | Show and agree on the criteria. Radius alone does not establish habitability.                                                             |

## Questions about exploration

The following original examples illustrate the difference between selecting objects, changing a view and asking for scientific evidence. A valid query does not imply support for a camera action.

- Show me the stars that trace Orion and let me fly around them from the side. “Покажи звёзды, образующие фигуру созвездия Ориона, и дай облететь их сбоку”.
- Find confirmed Earth-like exoplanets within 300 light-years. “Найди подтверждённые экзопланеты, похожие на Землю, в пределах 300 световых лет”.
- Show stars within 20 parsecs and colour them by temperature. “Покажи звёзды не дальше 20 парсек и раскрась их по температуре”.
- Take me from Earth to the nearest star, then to the centre of the Milky Way and on to the Andromeda Galaxy. “Перенеси меня от Земли к ближайшей звезде, затем к центру Млечного Пути и к галактике Андромеды”.
- Which visible objects have direct measurements, and which have only estimated distances? “Какие из видимых объектов измерены непосредственно, а расстояния до каких только оценены?”

## Interpreting coverage

1. **Source coverage:** population, sky area, distances, selection function and date.
2. **Local snapshot coverage relative to the source:** full import, pinned cohort, subset or unknown.
3. **Execution completeness:** whether the executor processed all eligible rows in the selected scope or reached a timeout, page cap or upstream overflow.
4. **Visualization coverage:** how many rows the current scene can display correctly.

A completed query applies to its stated scope. Even a complete catalogue import cannot establish the true number of as-yet undiscovered planets. Loaded tiles and current LOD have no bearing on scientific counts.

## Dialogue examples

These are expected interpretations for evaluating a planner. Check each proposed action against the [registered capabilities](./AI_QUERY_ARCHITECTURE.md).

1. The user asks «Покажи системы с четырьмя планетами».
2. The chat explains the interpretation: confirmed planets, exact `= 4`, selected cohort and Atlas system boundaries.
3. The validated query runs automatically within the selected read-only scope. Ordinary searches require no extra approval click.
4. The table appears with a concise description of criteria, sources/snapshot and a «Показать в сцене» action.
5. «А теперь только ближе 50 пк» creates a new query, preserving the other conditions and keeping the previous result in the history.
6. «Галактики в 500 раз больше» prompts the user to select a quantity and threshold because both affect the answer.

For Q01, count distinct confirmed planet IDs in an Atlas system within the pinned cohort. The UI wording is «четыре подтверждённые планеты в выбранном каталоге». Separately disclose mapping completeness and source scope. A row with unresolved system membership cannot be an exact Atlas system match.

The resolver pins concrete snapshot IDs and crosswalk/selection policy versions in `ResolvedQuery`. The model selects known registry IDs. The application resolves their versions. «повтори прошлый запрос» uses the pinned dataset. «на актуальных данных» creates a newly resolved state.
