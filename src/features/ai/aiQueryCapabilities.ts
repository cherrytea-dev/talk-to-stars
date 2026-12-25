import { QUERY_CAPABILITY_MANIFEST } from "../query/queryCapabilities";
import type { ChatLanguage } from "./aiQueryLanguage";

interface CapabilityDescription {
  entities: Record<string, { title: string; help?: boolean }>;
  fields: Record<string, Record<string, { label: string }>>;
  relations: readonly { from: string; to: string }[];
}
const russianLabels: Record<string, string> = {
  "Multiple stellar systems": "Кратные звёздные системы",
  "Catalogue component count": "каталожное число компонентов",
  "Distinct identified components": "число отдельно описанных компонентов",
  "Ordinary star count": "число обычных звёзд",
  "White dwarf count": "число белых карликов",
  "Neutron star count": "число нейтронных звёзд",
  "Black hole count": "число чёрных дыр",
  "Brown dwarf count": "число коричневых карликов",
  "Stars and remnants count": "число звёзд и остатков без коричневых карликов",
  "Known component kinds": "известные типы компонентов",
  "Complete classification": "полнота классификации",
  "Complete source hierarchy": "полнота каталожного состава",
  "Planetary systems": "Планетные системы",
  "Black holes": "Чёрные дыры",
  "Constellation figure stars": "Звёзды рисунков созвездий",
  Constellation: "созвездие",
  "Pulsars (ATNF)": "Пульсары и записи ATNF",
  "Spin period": "период вращения",
  "Spin frequency": "частота вращения",
  "Pulsar classification": "классификация пульсара",
  "Source class": "класс источника",
  "Confirmed planet count": "число подтверждённых планет",
  "Planet radius": "радиус планеты",
  Mass: "масса",
  "Mass class": "класс массы",
  Activity: "активность",
  Distance: "расстояние",
  "Distance basis": "метод оценки расстояния",
  "Host galaxy": "галактика-хозяин",
};

/** Public help is assembled from executable fields, never from a model's claimed abilities. */
export function presentQueryCapabilities(
  greeting: boolean,
  language: ChatLanguage,
  manifest: CapabilityDescription = QUERY_CAPABILITY_MANIFEST,
) {
  const ru = language === "ru";
  const label = (value: string) => (ru ? (russianLabels[value] ?? value) : value.toLowerCase());
  const excluded = new Set(["id", "name", "navigable", "object_kind", "system_id"]);
  const features = Object.entries(manifest.entities)
    .filter(([, definition]) => definition.help !== false)
    .map(([entity, definition]) => {
      const fields = { ...manifest.fields[entity] };
      for (const relation of manifest.relations)
        if (relation.from === entity) Object.assign(fields, manifest.fields[relation.to]);
      const criteria = Object.entries(fields)
        .filter(([id]) => !excluded.has(id))
        .map(([, field]) => label(field.label));
      return `• ${ru ? label(definition.title) : definition.title}: ${criteria.join(", ")}.`;
    });
  const options: string[] = [];
  if (manifest.entities.systems && manifest.fields.systems?.catalogued_confirmed_planet_count)
    options.push(ru ? "Системы с четырьмя планетами" : "Systems with four confirmed planets");
  if (
    manifest.entities.objects &&
    manifest.fields.objects?.mass_solar &&
    manifest.fields.objects?.mass_class
  )
    options.push(
      ru
        ? "Звёздные чёрные дыры тяжелее 20 масс Солнца"
        : "Stellar-mass black holes heavier than 20 solar masses",
    );
  if (
    manifest.entities.pulsars &&
    manifest.fields.pulsars?.spin_period_s &&
    manifest.fields.pulsars?.is_pulsar
  )
    options.push(
      ru ? "Пульсары с периодом вращения меньше 10 мс" : "Pulsars with spin periods below 10 ms",
    );
  if (
    manifest.entities.constellation_stars &&
    manifest.fields.constellation_stars?.constellation_id
  )
    options.push(ru ? "Покажи звёзды созвездия Ориона" : "Show stars of the Orion constellation");
  if (manifest.entities.multiple_systems && manifest.fields.multiple_systems?.component_count)
    options.push(
      ru
        ? "Кратные системы с максимальным числом компонентов"
        : "Multiple systems with the most components",
    );
  const navigation = Object.keys(manifest.entities).some(
    (entity) => manifest.fields[entity]?.navigable,
  );
  const intro = greeting
    ? ru
      ? "Добро пожаловать в Talk to Stars! Вот что могу искать:"
      : "Welcome to Talk to Stars! Here's what I can search:"
    : ru
      ? "Сейчас могу искать:"
      : "Here's what I can search:";
  const ending = ru
    ? `Работаю с локальными каталогами. Можно уточнять условия следующим сообщением${navigation ? " и перелетать к доступным объектам кнопкой Fly" : ""}.`
    : `I use local catalogues. Refine the criteria in your next message${navigation ? " and use Fly to visit available targets" : ""}.`;
  const guide = ru
    ? "Могу объяснить, что такое белый карлик, посоветовать место для первого полёта или показать объект по имени. Попробуй «Покажи Крабовидную туманность»."
    : "Ask me what a white dwarf is, where to go for a first flight or to show an object by name. Try “Show the Crab Nebula”.";
  return { content: [intro, ...features, ending, guide].join("\n"), options };
}
