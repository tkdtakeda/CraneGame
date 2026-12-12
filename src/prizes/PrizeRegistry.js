import { PLUSH_VARIANTS } from './types/plush.js';
import { buildSoftToy, softToyRadius } from './types/softToy.js';
import {
  DOLL_VARIANTS, ROBOT_VARIANTS, FOOD_VARIANTS, ANIMAL_VARIANTS, BIG_VARIANTS, MASCOT_VARIANTS,
} from './types/characters.js';
import {
  BOX_VARIANTS, BAG_VARIANTS, TIN_VARIANTS, BALL_VARIANTS,
  buildBox, buildTin, buildBall, boxRadius, tinRadius, ballRadius,
} from './types/goods.js';

/**
 * Registry of prize kinds. A kind couples a physics builder with a view kind
 * (resolved by the render layer). New prize kinds are added by registering
 * here; nothing else in the code needs to change (Open/Closed principle).
 */
class Registry {
  constructor() {
    /** @type {Map<string, {id, category, viewKind, build, radius, variants}>} */
    this.kinds = new Map();
  }

  register(kind) {
    this.kinds.set(kind.id, kind);
  }

  /** Resolve "kindId:variantId" (e.g. "plush:bear"). */
  resolve(ref) {
    const [kindId, variantId] = ref.split(':');
    const kind = this.kinds.get(kindId);
    if (!kind) throw new Error(`Unknown prize kind: ${kindId}`);
    const variant = kind.variants[variantId];
    if (!variant) throw new Error(`Unknown variant: ${ref}`);
    return { kind, variant: { ...variant, id: variantId, ref } };
  }

  /** All variants, for catalog/collection UI. */
  catalog() {
    const list = [];
    for (const kind of this.kinds.values()) {
      for (const [id, v] of Object.entries(kind.variants)) {
        list.push({ ref: `${kind.id}:${id}`, label: v.label, mass: v.mass, category: kind.category });
      }
    }
    return list;
  }
}

export const PrizeRegistry = new Registry();

// Character prizes all share the data-driven soft-toy builder and view.
const softKinds = [
  ['plush', 'ぬいぐるみ', PLUSH_VARIANTS],
  ['animal', 'どうぶつ', ANIMAL_VARIANTS],
  ['doll', '人形', DOLL_VARIANTS],
  ['robot', 'ロボット', ROBOT_VARIANTS],
  ['food', '食べ物キャラ', FOOD_VARIANTS],
  ['big', '大型', BIG_VARIANTS],
  ['mascot', 'マスコット', MASCOT_VARIANTS],
];
for (const [id, category, variants] of softKinds) {
  PrizeRegistry.register({ id, category, viewKind: 'soft', variants, build: buildSoftToy, radius: softToyRadius });
}
PrizeRegistry.register({
  id: 'bag', category: 'マスコット', viewKind: 'box',
  variants: BAG_VARIANTS, build: buildBox, radius: boxRadius,
});
PrizeRegistry.register({
  id: 'box', category: '箱もの', viewKind: 'box',
  variants: BOX_VARIANTS, build: buildBox, radius: boxRadius,
});
PrizeRegistry.register({
  id: 'tin', category: '缶', viewKind: 'tin',
  variants: TIN_VARIANTS, build: buildTin, radius: tinRadius,
});
PrizeRegistry.register({
  id: 'ball', category: 'カプセル', viewKind: 'ball',
  variants: BALL_VARIANTS, build: buildBall, radius: ballRadius,
});
