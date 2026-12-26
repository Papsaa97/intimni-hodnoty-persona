import {
  AXIS_IDS,
  type AxisDefinition,
  type AxisId,
  type AxisProfileVector,
  type PersonaMatchResult,
} from '../types/assessment';
import { DEFAULT_AXES, clampScore } from './scoring';

export type CrossAxisInsightKind =
  | 'mid-range-flexibility'
  | 'energy-contrast'
  | 'balanced-harmony';

export interface CrossAxisInsight {
  id: string;
  kind: CrossAxisInsightKind;
  title: string;
  body: string;
  relatedAxes: AxisId[];
}

const SECONDARY_FLEX_AXES: readonly AxisId[] = [
  'drive',
  'exploration',
  'affection',
  'attraction',
] as const;

function sanitizeProfileScore(value: unknown): number {
  const clamped = clampScore(typeof value === 'number' ? value : Number.NaN);
  const rounded = Math.round(clamped);
  return rounded === 0 ? 0 : rounded;
}

function sanitizeProfileVector(profileVector: AxisProfileVector): AxisProfileVector {
  return {
    attraction: sanitizeProfileScore(profileVector?.attraction),
    drive: sanitizeProfileScore(profileVector?.drive),
    dominance: sanitizeProfileScore(profileVector?.dominance),
    exploration: sanitizeProfileScore(profileVector?.exploration),
    affection: sanitizeProfileScore(profileVector?.affection),
  };
}

function filterKnownAxes(
  relatedAxes: readonly AxisId[],
  knownAxisIds: ReadonlySet<AxisId>,
): AxisId[] {
  const filtered = relatedAxes.filter((axisId) => knownAxisIds.has(axisId));
  return filtered.length > 0 ? filtered : [...relatedAxes];
}

function buildMidRangeFlexibilityInsight(
  v: AxisProfileVector,
  personaName: string,
  knownAxisIds: ReadonlySet<AxisId>,
): CrossAxisInsight | null {
  let selectedAxis: AxisId | null = null;

  if (v.dominance >= 40 && v.dominance <= 60) {
    selectedAxis = 'dominance';
  } else {
    let bestDelta = Number.POSITIVE_INFINITY;
    for (const axisId of SECONDARY_FLEX_AXES) {
      const score = v[axisId];
      if (score >= 40 && score <= 60) {
        const delta = Math.abs(score - 50);
        if (delta < bestDelta) {
          bestDelta = delta;
          selectedAxis = axisId;
        }
      }
    }
  }

  if (selectedAxis === null) {
    return null;
  }

  const L = v[selectedAxis];
  const R = 100 - L;

  switch (selectedAxis) {
    case 'dominance':
      return {
        id: 'flexibility-dominance',
        kind: 'mid-range-flexibility',
        title: 'Skrytá flexibilita v dynamice vedení',
        body: `Přestože váš celkový profil nejblíže odpovídá personě ${personaName}, skóre ${L} % ku ${R} % na ose vedení a odevzdání leží v pružném středovém pásmu. Nemusíte se proto držet jediné role — podle nálady, důvěry a konkrétního protějšku vám může skvěle sedět jak aktivní iniciativa, tak uvolněné následování.`,
        relatedAxes: filterKnownAxes(['dominance'], knownAxisIds),
      };
    case 'drive':
      return {
        id: 'flexibility-drive',
        kind: 'mid-range-flexibility',
        title: 'Pružný rytmus touhy uvnitř výrazného profilu',
        body: `Ačkoli váš celkový styl nese zřetelné rysy persony ${personaName}, na ose rytmu touhy (${L} % ku ${R} %) se pohybujete ve vyváženém středu. Vaše chuť k blízkosti se dokáže přirozeně přizpůsobovat životnímu období, odpočinku i náladě, což usnadňuje sladění tempa s protějškem.`,
        relatedAxes: filterKnownAxes(['drive'], knownAxisIds),
      };
    case 'exploration':
      return {
        id: 'flexibility-exploration',
        kind: 'mid-range-flexibility',
        title: 'Vyvážený most mezi novostí a jistotou',
        body: `Vedle výrazných rysů persony ${personaName} ukazuje vaše skóre ${L} % ku ${R} % na ose objevování zdravou střední rovnováhu. Snadno tak propojujete radost z důvěrně známých rituálů s občasnou hravou obměnou — bez tlaku na neustálé novinky i bez obav ze stereotypu.`,
        relatedAxes: filterKnownAxes(['exploration'], knownAxisIds),
      };
    case 'affection':
      return {
        id: 'flexibility-affection',
        kind: 'mid-range-flexibility',
        title: 'Rovnováha mezi citovým poutem a smyslovostí',
        body: `Váš profil persony ${personaName} doplňuje vyvážený výsledek ${L} % ku ${R} % na ose emočního propojení. Dokážete přirozeně čerpat jak z hluboké citové důvěry, tak z bezprostřední tělesné radosti, což rozšiřuje prostor pro autentickou domluvu o očekáváních.`,
        relatedAxes: filterKnownAxes(['affection'], knownAxisIds),
      };
    case 'attraction':
      return {
        id: 'flexibility-attraction',
        kind: 'mid-range-flexibility',
        title: 'Otevřenost různým odstínům přitažlivosti',
        body: `Zatímco váš styl intimity se zřetelně profiluje jako ${personaName}, na ose přitažlivosti (${L} % ku ${R} %) máte širokou flexibilitu. Jiskra u vás častěji roste z osobnosti, autenticity a vzájemné atmosféry než ze škatulky jediné energie.`,
        relatedAxes: filterKnownAxes(['attraction'], knownAxisIds),
      };
  }
}

function buildEnergyContrastInsight(
  v: AxisProfileVector,
  knownAxisIds: ReadonlySet<AxisId>,
): CrossAxisInsight | null {
  const { attraction: att, drive: drv, dominance: dom, exploration: exp, affection: aff } = v;

  if (att <= 39 && drv >= 61 && (exp >= 61 || aff <= 39)) {
    const related: AxisId[] = ['attraction', 'drive'];
    if (exp >= 61) related.push('exploration');
    if (aff <= 39) related.push('affection');
    return {
      id: 'contrast-feminine-intense',
      kind: 'energy-contrast',
      title: 'Zajímavý kontrast energií a význam následné péče',
      body: `Zatímco vás výrazně oslovuje jemná a empatická femininní energie (${100 - att} %), váš vlastní styl intimity směřuje k vysoké intenzitě (${drv} %), objevování či bezprostřední smyslové rozkoši. Právě vědomé ladění tempa, jasné hranice předem a prostor pro zpomalení i následnou péči pomáhají, aby tento přitažlivý kontrast skvěle fungoval pro oba.`,
      relatedAxes: filterKnownAxes(related, knownAxisIds),
    };
  }

  if (att >= 61 && (drv <= 39 || dom <= 39) && aff >= 61) {
    const related: AxisId[] = ['attraction', 'affection'];
    if (drv <= 39) related.push('drive');
    if (dom <= 39) related.push('dominance');
    return {
      id: 'contrast-masculine-gentle',
      kind: 'energy-contrast',
      title: 'Kontrast zemitější přitažlivosti a citové jemnosti',
      body: `Přitahuje vás spíše zemitá a sebejistá maskulinní energie (${att} %), zatímco vaše vlastní prožívání staví na hluboké vztahovosti (${aff} %), klidném naladění či důvěrném odevzdání. Otevřená domluva o tempu, jasně vyslovených hranicích a laskavé následné péči propojuje silnou chemii s pocitem naprostého bezpečí.`,
      relatedAxes: filterKnownAxes(related, knownAxisIds),
    };
  }

  if (att >= 61 && drv >= 61 && (exp >= 61 || aff <= 39)) {
    const related: AxisId[] = ['attraction', 'drive'];
    if (exp >= 61) related.push('exploration');
    if (aff <= 39) related.push('affection');
    return {
      id: 'contrast-masculine-intense',
      kind: 'energy-contrast',
      title: 'Silná energie v přitažlivosti i vlastním projevu',
      body: `Vaše přitažlivost k výrazné maskulinní energii (${att} %) se potkává s intenzivním rytmem touhy (${drv} %) a chutí po silných smyslových či objevitelských zážitcích. Když do takto dynamické souhry vědomě zapojíte jasné hranice, průběžné ujišťování o souhlasu a klidnou následnou péči, zůstane intenzita dlouhodobě osvěžující a bezpečná.`,
      relatedAxes: filterKnownAxes(related, knownAxisIds),
    };
  }

  if (drv >= 61 && aff >= 61) {
    return {
      id: 'contrast-drive-affection',
      kind: 'energy-contrast',
      title: 'Vysoký rytmus touhy v hlubokém citovém poutu',
      body: `Spojujete silnou, živou touhu (${drv} %) s hlubokou potřebou důvěry a vztahového zakotvení (${aff} %). Aby vysoká frekvence ani v náročnějších obdobích nevyvolávala zbytečný tlak, pomáhá oddělovat aktuální míru únavy od síly lásky a pečovat o každodenní něhu i laskavou následnou péči.`,
      relatedAxes: filterKnownAxes(['drive', 'affection'], knownAxisIds),
    };
  }

  if (dom <= 39 && exp >= 61) {
    return {
      id: 'contrast-submission-exploration',
      kind: 'energy-contrast',
      title: 'Odvážné objevování v roli důvěrného odevzdání',
      body: `Kombinace silné chuti experimentovat (${exp} %) a ochoty předat vedení (${100 - dom} % pro odevzdání) vytváří mimořádně intenzivní prostor pro nové zážitky. Právě v této dynamice mají největší hodnotu předem domluvené hranice, jasný signál zpomalení a klidná následná péče, která celý prožitek bezpečně uzavře.`,
      relatedAxes: filterKnownAxes(['dominance', 'exploration'], knownAxisIds),
    };
  }

  if (dom >= 61 && aff >= 61) {
    return {
      id: 'contrast-dominance-affection',
      kind: 'energy-contrast',
      title: 'Sebejisté vedení zakotvené ve vztahové vřelosti',
      body: `Vaše přirozené vedení (${dom} %) se pojí se silným důrazem na citové pouto a důvěru (${aff} %). Tato kombinace vytváří pevný, ochranný rámec — když jej doplníte průběžným ověřováním souhlasu, prostorem pro iniciativu protějšku a vědomou následnou péčí, posiluje to hloubku i vyrovnanost vztahu.`,
      relatedAxes: filterKnownAxes(['dominance', 'affection'], knownAxisIds),
    };
  }

  if (drv <= 39 && exp >= 61) {
    return {
      id: 'contrast-calm-exploration',
      kind: 'energy-contrast',
      title: 'Tvořivá zvídavost v klidném a promyšleném tempu',
      body: `Váš klidný rytmus touhy (${100 - drv} % pro klidný rytmus) a vysoká chuť objevovat (${exp} %) tvoří vzácný a inspirativní kontrast. Nejlépe vám svědčí nerušený čas, předem vyjasněné hranice a pomalé prozkoumávání nových nápadů s laskavou následnou péčí bez jakéhokoli spěchu.`,
      relatedAxes: filterKnownAxes(['drive', 'exploration'], knownAxisIds),
    };
  }

  if (drv <= 39 && aff <= 39) {
    return {
      id: 'contrast-calm-hedonism',
      kind: 'energy-contrast',
      title: 'Vybíravý klid spojený se smyslovým požitkářstvím',
      body: `Upřednostňujete klidné, nerušené tempo (${100 - drv} %) a zároveň si dokážete bezprostředně vychutnat tělesnou a smyslovou radost (${100 - aff} % pro požitkářství). Otevřená komunikace o tom, jakou atmosféru a rytmus potřebujete, společně s jasnými hranicemi a následnou péčí proměňuje každou zvolenou chvíli v hluboký zážitek.`,
      relatedAxes: filterKnownAxes(['drive', 'affection'], knownAxisIds),
    };
  }

  if (drv >= 61 && exp <= 39) {
    return {
      id: 'contrast-drive-traditional',
      kind: 'energy-contrast',
      title: 'Silná vitalita ukotvená v osvědčené blízkosti',
      body: `Spojujete intenzivní rytmus touhy (${drv} %) s hlubokou jistotou v tradičních, osvědčených formách intimity (${100 - exp} % pro ukotvení). Jasná domluva o tempu, respekt k hranicím a pozorná následná péče udržují společné rituály živé, hřejivé a bez zbytečného spěchu.`,
      relatedAxes: filterKnownAxes(['drive', 'exploration'], knownAxisIds),
    };
  }

  if (drv <= 39 && exp <= 39) {
    return {
      id: 'contrast-calm-anchored',
      kind: 'energy-contrast',
      title: 'Hluboký klid, stálost a vědomá péče o bezpečí',
      body: `Váš profil propojuje pozvolný rytmus touhy (${100 - drv} %) se silnou oporou v důvěrně známých rituálech (${100 - exp} % pro ukotvení). Vědomá ochrana společného klidu, jasně pojmenované hranice a hřejivá následná péče vytvářejí pevný základ, na kterém může blízkost přirozeně rozkvétat.`,
      relatedAxes: filterKnownAxes(['drive', 'exploration'], knownAxisIds),
    };
  }

  if (drv >= 61 && (exp >= 61 || aff <= 39)) {
    const hasExp = exp >= 61;
    const hasHed = aff <= 39;
    const related: AxisId[] = ['drive'];
    if (hasExp) related.push('exploration');
    if (hasHed) related.push('affection');

    let title: string;
    let opening: string;
    if (hasExp && hasHed) {
      title = 'Vysoká intenzita, novost a vědomé zpomalení';
      opening = `Vysoký rytmus touhy (${drv} %) v kombinaci s chutí objevovat (${exp} %) a naplno vychutnávat smyslovou rozkoš (${100 - aff} %) dodává vaší intimitě silný náboj.`;
    } else if (hasExp) {
      title = 'Vysoká intenzita, tvořivá novost a vědomé zpomalení';
      opening = `Vysoký rytmus touhy (${drv} %) v kombinaci se silnou chutí objevovat nové podněty (${exp} %) dodává vaší intimitě silný náboj.`;
    } else {
      title = 'Vysoká intenzita, smyslová rozkoš a vědomé zpomalení';
      opening = `Vysoký rytmus touhy (${drv} %) v kombinaci s bezprostřední radostí ze smyslového prožitku (${100 - aff} % pro požitkářství) dodává vaší intimitě silný náboj.`;
    }

    return {
      id: 'contrast-intense-exploration-hedonism',
      kind: 'energy-contrast',
      title,
      body: `${opening} Když tuto jiskru podpoříte předem vyjasněnými hranicemi, vědomým ověřováním souhlasu a klidnou následnou péčí, zůstane prožitek stejně bezpečný jako intenzivní.`,
      relatedAxes: filterKnownAxes(related, knownAxisIds),
    };
  }

  return null;
}

/**
 * Deterministically synthesizes 1–2 respectful, gender-neutral Czech cross-axis
 * observations combining the respondent's 5-axis scores and matched persona.
 */
export function generateCrossAxisInsights(
  profileVector: AxisProfileVector,
  personaMatch: PersonaMatchResult,
  axes: readonly AxisDefinition[] = DEFAULT_AXES,
): CrossAxisInsight[] {
  const v = sanitizeProfileVector(profileVector);
  const personaId = personaMatch?.primary?.id ?? 'harmonicky-pruvodce';
  const personaName = personaMatch?.primary?.name ?? 'Harmonický střed';
  const knownAxisIds = new Set<AxisId>(
    Array.isArray(axes) && axes.length > 0 ? axes.map((a) => a.id) : AXIS_IDS,
  );

  const contrast = buildEnergyContrastInsight(v, knownAxisIds);

  if (personaId === 'harmonicky-pruvodce') {
    const adaptability: CrossAxisInsight = {
      id: 'harmony-adaptability',
      kind: 'balanced-harmony',
      title: 'Pružnost a kontextová citlivost napříč osami',
      body: `Váš výsledek blízký personě ${personaName} ukazuje vzácnou schopnost přirozeně ladit rytmus touhy, role i míru objevování podle konkrétního životního období a člověka po vašem boku. Nemusíte se držet pevného scénáře — intimita u vás přirozeně roste z autentické atmosféry daného okamžiku.`,
      relatedAxes: filterKnownAxes(
        ['drive', 'dominance', 'exploration', 'affection'],
        knownAxisIds,
      ),
    };

    const boundariesAftercare: CrossAxisInsight = {
      id: 'harmony-boundaries-aftercare',
      kind: 'balanced-harmony',
      title: 'Jasné hranice a vědomá komunikace jako kotva flexibility',
      body: 'Díky široké vyváženosti dokážete vyjít vstříc různým stylům blízkosti, aniž byste ztráceli vlastní střed. Když nahlas pojmenujete, na jaké tempo máte právě chuť, a zakončíte společné chvíle klidnou následnou péčí, zůstane vaše flexibilita čitelná, sebejistá a opřená o jasný souhlas.',
      relatedAxes: filterKnownAxes(['dominance', 'affection'], knownAxisIds),
    };

    return [adaptability, contrast ?? boundariesAftercare];
  }

  const flex = buildMidRangeFlexibilityInsight(v, personaName, knownAxisIds);
  const insights: CrossAxisInsight[] = [];

  if (flex) {
    insights.push(flex);
  }
  if (contrast) {
    insights.push(contrast);
  }

  // Invariant: all 243 (att, drv, dom, exp, aff) zone combinations deterministically
  // yield 1–2 insights. Whenever flex === null, every axis lies outside [40, 60], so
  // (drv, exp) falls into one of the four extreme quadrants — all 4 are unconditionally
  // covered by energy-contrast Rules 7, 9, 10, and 1/3/11.
  return insights;
}
