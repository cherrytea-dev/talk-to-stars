import type { ChatLanguage } from "./aiQueryLanguage";
import type { GuideTopic } from "./atlasGuideTopics";
import type { NavigatorNode } from "../../catalog/navigatorTree";
import { findNavigatorTarget } from "../../catalog/navigatorTree";
import { SOLAR_OBJECTS } from "../solar/solarCatalog";
import { canNavigateStellarEntity } from "../stellar/stellarSystemTargets";

export interface GuideTarget {
  id: string;
  label: string;
  navigable: boolean;
}

export interface GuideReply {
  content: string;
  targets?: GuideTarget[];
  source?: string;
}

interface GuideArticle {
  en: string;
  ru: string;
  source?: string;
  examples?: readonly string[];
}

const stars = "https://science.nasa.gov/universe/stars/types/";
const articles: Record<Exclude<GuideTopic, "spacecraft">, GuideArticle> = {
  "object-types": {
    ru: "В Солнечной системе можно посетить планеты, луны, карликовые планеты, астероиды и космические аппараты. Дальше есть звёзды с экзопланетами, кратные системы, бурые и белые карлики, нейтронные звёзды и чёрные дыры. На крупном масштабе можно рассмотреть остаток сверхновой, галактики и их скопления. Созвездия показывают, как звёзды расположены на небе Земли.",
    en: "Within the Solar System you can explore planets, moons, dwarf planets, asteroids and spacecraft. Farther out are stars with exoplanets, multiple systems, brown and white dwarfs, neutron stars and black holes. Zoom out to explore a supernova remnant, galaxies and galaxy clusters. Constellations trace patterns in Earth's sky.",
  },
  provenance: {
    ru: "Большинство объектов в атласе реальны. Например, астрономы измерили орбиты звёзд вокруг Стрельца A*, а по ним вычислили массу центральной чёрной дыры. На экране ты видишь реконструкцию: форма, цвет и размеры для наглядности могут быть модельными. В карточках указаны источники и способ изображения. В атласе встречаются и помеченные вымышленные объекты.",
    en: "Most atlas objects are real. For example, astronomers measured the orbits of stars around Sagittarius A* and used them to infer the central black hole's mass. The scene is a reconstruction. Shapes, colours and display sizes can be modelled. Object cards describe the representation and list sources. The atlas also contains labelled fictional objects.",
  },
  unusual: {
    ru: "Предлагаю два места. В Крабовидной туманности можно проследить, как после взрыва звезды расширяется облако вещества. У Стрельца A* посмотри на орбиты звёзд вокруг сверхмассивной чёрной дыры в центре нашей Галактики.",
    en: "Try the Crab Nebula to follow the expanding material left by an exploding star. Then visit Sagittarius A* to see how stars orbit the supermassive black hole at the centre of our galaxy.",
    examples: ["crab-nebula", "sagittarius-a-star"],
  },
  scenic: {
    ru: "Я бы начал с Сатурна: при подлёте видно, как кольца огибают планету. Для другого масштаба выбери галактику Андромеды и рассмотри наклон её диска. А в Крабовидной туманности обрати внимание на тонкие волокна выброшенного звездой вещества.",
    en: "I'd start at Saturn and watch its rings curve around the planet as you approach. For a change of scale, visit the Andromeda Galaxy and look at the tilt of its disk. In the Crab Nebula, look for the delicate filaments of stellar debris.",
    examples: ["saturn", "andromeda-galaxy", "crab-nebula"],
  },
  "white-dwarf": {
    ru: "Белый карлик — плотное обнажённое ядро звезды, которая сбросила внешние слои. Объект размером примерно с Землю может содержать значительную долю массы Солнца. В нём уже не идёт устойчивый термоядерный синтез. Он светится за счёт накопленного тепла и постепенно остывает.",
    en: "A white dwarf is the dense core left when a star sheds its outer layers. A body about the size of Earth can hold a substantial fraction of the Sun's mass. Sustained fusion has ended, and the remnant slowly radiates its stored heat.",
    source: stars,
  },
  "brown-dwarf": {
    ru: "Бурый, или коричневый, карлик — объект, массы которого недостаточно для устойчивого превращения обычного водорода в гелий, как в ядре Солнца. С возрастом он охлаждается. Его легче обнаружить по инфракрасному излучению, чем по видимому свету.",
    en: "A brown dwarf has too little mass to sustain the hydrogen fusion that powers the Sun. It cools as it ages and is easier to detect in infrared light than in visible light.",
    source: stars,
  },
  "black-hole": {
    ru: "Чёрная дыра — область пространства с границей, которую называют горизонтом событий. Изнутри этой границы даже свет не может выйти наружу. Астрономы узнают о чёрной дыре по движению соседних звёзд и по излучению горячего вещества вокруг неё.",
    en: "A black hole is a region of space bounded by an event horizon. Even light cannot escape from inside that boundary. Astronomers can study a black hole through the motion of nearby stars and light from hot material outside the horizon.",
    source: "https://science.nasa.gov/universe/black-holes/anatomy/",
    examples: ["sagittarius-a-star"],
  },
  "neutron-star": {
    ru: "Нейтронная звезда — сверхплотный остаток ядра массивной звезды после его коллапса. Масса порядка солнечной умещается в шаре поперечником с город. Некоторые вращающиеся нейтронные звёзды мы наблюдаем как пульсары.",
    en: "A neutron star is the extremely dense core left after a massive star collapses. Roughly a Sun's worth of mass fits into a sphere the size of a city. Some rotating neutron stars are visible as pulsars.",
    source: stars,
  },
  pulsar: {
    ru: "Пульсар — вращающаяся нейтронная звезда, от которой мы принимаем повторяющиеся импульсы излучения. Когда направленный луч при вращении проходит через линию зрения, телескоп регистрирует импульс. Интервал между импульсами позволяет измерять вращение звезды.",
    en: "A pulsar is a rotating neutron star seen through recurring pulses of radiation. As the beam sweeps across our line of sight, a telescope records a pulse. Their spacing reveals the star's rotation.",
    source: stars,
  },
  "supernova-remnant": {
    ru: "Остаток сверхновой — расширяющееся вещество, выброшенное взорвавшейся звездой, и окружающий газ, через который проходит ударная волна. В Крабовидной туманности можно различить волокна этого вещества. Внутри находится отдельный компактный объект — пульсар.",
    en: "A supernova remnant includes expanding stellar debris and surrounding gas swept up by the blast wave. In the Crab Nebula, look for filaments of ejected material. At its centre is a separate compact object, a pulsar.",
    source: "https://science.nasa.gov/universe/glossary/",
    examples: ["crab-nebula"],
  },
};

export function presentAtlasGuide(
  topic: GuideTopic,
  language: ChatLanguage,
  tree: readonly NavigatorNode[],
): GuideReply {
  const spacecraft = topic === "spacecraft";
  const article = spacecraft ? undefined : articles[topic];
  const ids = spacecraft
    ? SOLAR_OBJECTS.filter((body) => body.type === "spacecraft").map(({ id }) => id)
    : (article?.examples ?? []);
  const targets = ids.flatMap((id) => {
    const target = findNavigatorTarget(tree, id);
    return target
      ? [{ id, label: target.node.label, navigable: canNavigateStellarEntity(target.node.entity) }]
      : [];
  });
  const content =
    article?.[language] ??
    [
      language === "ru"
        ? "В атласе есть следующие аппараты. Выбери один для подлёта."
        : "These spacecraft are in the atlas. Choose one to visit.",
      targets.map(({ label }) => label).join(", "),
    ].join("\n");
  return { content, targets, source: article?.source };
}
