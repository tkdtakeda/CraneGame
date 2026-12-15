import { Events } from '../core/EventBus.js';
import { DIFFICULTY_PRESETS, SETTING_RANGES } from '../config/difficulty.js';
import { CLAW_TYPES } from '../claw/clawTypes.js';
import { CAMERA_VIEWS } from '../render/OrbitCamera.js';
import { PrizeRegistry } from '../prizes/PrizeRegistry.js';
import { icon } from './icons.js';
import {
  segmented, slider, toggle, numberField, confirmButton, button, section,
} from './formKit.js';

/**
 * Drawer panels, one class per functional group. Each only talks to the
 * services it is given (session, stages, etc.) and the event bus.
 */

const toast = (bus, message, iconName = 'circle-check', type = 'success') =>
  bus.emit(Events.TOAST, { message, iconName, type });

/* ------------------------------------------------------------------ */
export class StagePanel {
  constructor({ bus, stages, session, prizes, claw, loadStage }) {
    Object.assign(this, { bus, stages, session, prizes, claw, loadStage });
    this.id = 'stage';
    this.title = 'ステージ（サンプル）';
    this.icon = 'layer-group';
    this.shortcut = 'T';
  }

  mount(el) {
    const list = section('台を選ぶ', 'cube');
    this.cards = document.createElement('div');
    this.cards.className = 'stage-cards';
    for (const st of this.stages.list()) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card';
      card.dataset.stage = st.id;
      card.innerHTML = `${icon(st.icon.replace('fa-', ''))}<span class="stage-name">${st.label}</span><span class="stage-desc">${st.description}</span>`;
      card.addEventListener('click', () => this.loadStage(st.id));
      this.cards.appendChild(card);
    }
    list.appendChild(this.cards);
    el.appendChild(list);

    const ops = section('サンプルデータ', 'shapes');
    this.info = document.createElement('p');
    this.info.className = 'muted';
    ops.appendChild(this.info);
    const row = document.createElement('div');
    row.className = 'btn-row';
    row.appendChild(button({
      label: '並べ直す', iconName: 'shuffle', title: '同じ台で景品の配置をランダムに並べ直します',
      onClick: () => this.loadStage(this.session.settings.stage, { shuffle: true }),
    }));
    row.appendChild(confirmButton({
      label: 'サンプルをクリア', iconName: 'broom', className: 'btn--danger',
      onConfirm: () => {
        const n = this.stages.clearSamples();
        toast(this.bus, `サンプル景品を ${n} 個削除しました`, 'broom');
      },
    }));
    ops.appendChild(row);
    el.appendChild(ops);

    this.bus.on(Events.PRIZES_CHANGED, () => this.refresh());
    this.bus.on(Events.STAGE_LOADED, () => this.refresh());
    this.refresh();
  }

  refresh() {
    const current = this.session.settings.stage;
    for (const c of this.cards.children) c.classList.toggle('is-current', c.dataset.stage === current);
    const n = this.prizes.countBySource('sample');
    this.info.textContent = `台の上のサンプル景品: ${n} 個`;
  }
}

/* ------------------------------------------------------------------ */
export class SettingsPanel {
  constructor({ bus, session }) {
    Object.assign(this, { bus, session });
    this.id = 'settings';
    this.title = '難易度・アーム';
    this.icon = 'sliders';
    this.shortcut = 'P';
  }

  mount(el) {
    const s = this.session.settings;
    const diff = section('難易度プリセット', 'chart-simple');
    this.diffCtl = segmented({
      name: 'difficulty', label: 'プリセット', value: s.difficulty,
      options: Object.entries(DIFFICULTY_PRESETS).map(([id, p]) => ({ value: id, label: p.label })),
      onChange: (v) => { this.session.applyDifficulty(v); this.syncSliders(); },
    });
    diff.appendChild(this.diffCtl.el);
    this.customNote = document.createElement('p');
    this.customNote.className = 'muted small';
    diff.appendChild(this.customNote);
    el.appendChild(diff);

    const arm = section('アーム', 'hand-back-fist');
    this.typeCtl = segmented({
      name: 'clawType', label: 'アームの種類', value: s.clawType,
      options: Object.entries(CLAW_TYPES).map(([id, t]) => ({ value: id, label: t.label })),
      onChange: (v) => this.session.updateSetting('clawType', v),
    });
    arm.appendChild(this.typeCtl.el);

    const r = SETTING_RANGES;
    this.sliders = {
      gripTorque: slider({
        label: 'アームの強さ', iconName: 'hand', ...r.gripTorque, value: s.gripTorque,
        hint: '爪を閉じる力（モーターの最大トルク）',
        format: (v) => `${v.toFixed(2)} N·m`,
        onInput: (v) => this.custom('gripTorque', v),
      }),
      postLiftRatio: slider({
        label: '持ち上げ後の力', iconName: 'weight-hanging', ...r.postLiftRatio, value: s.postLiftRatio,
        hint: '上まで上がった後に残る力の割合（実機のパワーダウン）',
        format: (v) => `${Math.round(v * 100)}%`,
        onInput: (v) => this.custom('postLiftRatio', v),
      }),
      ropeLength: slider({
        label: '揺れやすさ', iconName: 'feather', ...r.ropeLength, value: s.ropeLength,
        hint: '吊り下げ紐の長さ。長いほど揺れが大きく周期もゆっくり',
        format: (v) => `${Math.round(v * 100)} cm`,
        onInput: (v) => this.custom('ropeLength', v),
      }),
      timeLimit: slider({
        label: '移動の制限時間', iconName: 'stopwatch', ...r.timeLimit, value: s.timeLimit,
        format: (v) => (v === 0 ? '無制限' : `${v} 秒`),
        onInput: (v) => this.custom('timeLimit', v),
      }),
    };
    for (const sl of Object.values(this.sliders)) arm.appendChild(sl.el);
    el.appendChild(arm);

    const misc = section('その他', 'coins');
    misc.appendChild(numberField({
      label: '1プレイの金額', value: s.pricePerPlay, min: 0, max: 10000, step: 10, suffix: '円',
      onCommit: (v) => this.session.updateSetting('pricePerPlay', v),
    }).el);
    misc.appendChild(confirmButton({
      label: 'プレイ記録をリセット', iconName: 'rotate', className: 'btn--ghost',
      onConfirm: () => { this.session.resetStats(); toast(this.bus, 'プレイ記録をリセットしました', 'rotate'); },
    }));
    el.appendChild(misc);

    this.bus.on(Events.SETTINGS_CHANGED, ({ key }) => { if (key === 'difficulty') this.renderDifficulty(); });
    this.renderDifficulty();
  }

  custom(key, v) {
    this.session.updateSetting(key, v);
    this.session.markCustom();
  }

  syncSliders() {
    const s = this.session.settings;
    for (const [k, sl] of Object.entries(this.sliders)) sl.set(s[k]);
  }

  renderDifficulty() {
    const d = this.session.settings.difficulty;
    this.diffCtl.set(d);
    this.customNote.textContent = d === 'custom' ? '現在はカスタム設定です（プリセットを選ぶと戻せます）' : '';
  }
}

/* ------------------------------------------------------------------ */
export class CameraPanel {
  constructor({ bus, session, setView }) {
    Object.assign(this, { bus, session, setView });
    this.id = 'camera';
    this.title = 'カメラ・表示';
    this.icon = 'video';
    this.shortcut = 'C';
  }

  mount(el) {
    const s = this.session.settings;
    const view = section('視点', 'camera');
    this.viewCtl = segmented({
      name: 'cameraView', label: 'メイン視点（1〜4 キー）', value: s.cameraView,
      options: Object.entries(CAMERA_VIEWS).map(([id, v]) => ({ value: id, label: v.label })),
      onChange: (v) => this.setView(v),
    });
    view.appendChild(this.viewCtl.el);
    const note = document.createElement('p');
    note.className = 'muted small';
    note.innerHTML = '画面を<b>ドラッグ</b>、または <kbd>Q</kbd> <kbd>E</kbd> キーで台の周りを<b>回り込めます</b>（上下ドラッグで見下ろす角度）。ダブルクリックで正面に戻ります。<br>操作の向きは一番近い面に合わせて自動で切り替わります（↑ は常に画面の奥）。';
    view.appendChild(note);
    el.appendChild(view);

    const aids = section('補助表示', 'eye');
    this.pipCtl = toggle({
      label: '別角度の小窓', iconName: 'video', hint: '奥行きの確認用（実機で横から覗くのと同じ）',
      value: s.sideView, onChange: (v) => this.session.updateSetting('sideView', v),
    });
    this.guideCtl = toggle({
      label: '落下ガイド', iconName: 'bullseye', hint: 'アームの真下に着地点を表示',
      value: s.dropGuide, onChange: (v) => this.session.updateSetting('dropGuide', v),
    });
    aids.append(this.pipCtl.el, this.guideCtl.el);
    el.appendChild(aids);

    const gfx = section('画質', 'gauge-high');
    this.qualityCtl = segmented({
      name: 'graphicsQuality', label: '画質（自動は重いときに下げます）', value: s.graphicsQuality,
      options: [
        { value: 'auto', label: '自動' }, { value: 'high', label: '高' },
        { value: 'medium', label: '標準' }, { value: 'low', label: '軽量' },
      ],
      onChange: (v) => this.session.updateSetting('graphicsQuality', v),
    });
    gfx.append(this.qualityCtl.el);
    el.appendChild(gfx);

    this.bus.on(Events.CAMERA_CHANGED, ({ view: v }) => this.viewCtl.set(v ?? ''));
    this.bus.on(Events.SETTINGS_CHANGED, ({ key, value }) => {
      if (key === 'sideView') this.pipCtl.set(value);
      if (key === 'dropGuide') this.guideCtl.set(value);
      if (key === 'graphicsQuality') this.qualityCtl.set(value);
    });
  }
}

/* ------------------------------------------------------------------ */
export class CollectionPanel {
  constructor({ bus, session }) {
    Object.assign(this, { bus, session });
    this.id = 'collection';
    this.title = '獲得コレクション';
    this.icon = 'trophy';
    this.shortcut = 'K';
  }

  mount(el) {
    const sum = section('景品ごとの獲得数', 'trophy');
    this.grid = document.createElement('div');
    this.grid.className = 'collection-grid';
    sum.appendChild(this.grid);
    el.appendChild(sum);

    const hist = section('最近の獲得', 'clock');
    this.history = document.createElement('ol');
    this.history.className = 'history';
    hist.appendChild(this.history);
    hist.appendChild(confirmButton({
      label: 'コレクションを消去', iconName: 'trash', className: 'btn--danger',
      onConfirm: () => { this.session.clearCollection(); toast(this.bus, 'コレクションを消去しました', 'trash'); },
    }));
    el.appendChild(hist);

    this.bus.on(Events.COLLECTION_CHANGED, () => this.render());
    this.render();
  }

  render() {
    const counts = new Map();
    for (const c of this.session.collection) counts.set(c.ref, (counts.get(c.ref) || 0) + 1);
    this.grid.innerHTML = PrizeRegistry.catalog().map((item) => {
      const n = counts.get(item.ref) || 0;
      const grams = Math.round(item.mass * 1000);
      return `<div class="collect-item ${n ? 'is-owned' : ''}">
        <span class="collect-name">${item.label}</span>
        <span class="collect-meta">${item.category}・${grams}g</span>
        <span class="collect-count">${n ? `×${n}` : '未獲得'}</span></div>`;
    }).join('');
    const recent = this.session.collection.slice(0, 12);
    this.history.innerHTML = recent.length
      ? recent.map((c) => `<li><span>${c.label}</span><time>${new Date(c.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time></li>`).join('')
      : '<li class="muted">まだ獲得はありません</li>';
  }
}

/* ------------------------------------------------------------------ */
export class HelpPanel {
  constructor() {
    this.id = 'help';
    this.title = '操作とコツ';
    this.icon = 'circle-question';
    this.shortcut = 'H';
  }

  mount(el) {
    el.innerHTML = `
      <div class="group">
        <h3 class="group-title">${icon('keyboard')}操作</h3>
        <dl class="keys">
          <dt><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> / <kbd>WASD</kbd></dt><dd>アームを移動（↑ = 画面の奥）</dd>
          <dt><kbd>Space</kbd> / <kbd>Enter</kbd></dt><dd>アームを下ろす</dd>
          <dt><kbd>Q</kbd><kbd>E</kbd> / ドラッグ</dt><dd>台の周りを回り込む（左 / 右）。ダブルクリックで正面</dd>
          <dt><kbd>1</kbd>〜<kbd>4</kbd></dt><dd>視点の切り替え（正面 / 右側面 / 左側面 / 真上）</dd>
          <dt><kbd>T</kbd><kbd>P</kbd><kbd>C</kbd><kbd>K</kbd><kbd>H</kbd></dt><dd>各パネルを開く・<kbd>Esc</kbd> で閉じる</dd>
          <dt><kbd>M</kbd></dt><dd>サウンドのオン・オフ</dd>
          <dt><kbd>B</kbd> / ${icon('bell-concierge')}</dt><dd>店員さんを呼ぶ（取れなくなった景品を置き直し）</dd>
          <dt>${icon('gamepad')}</dt><dd>ゲームパッド: スティック / 十字キーで移動、A ボタンで下ろす</dd>
        </dl>
      </div>
      <div class="group">
        <h3 class="group-title">${icon('circle-info')}コツ</h3>
        <ul class="tips">
          <li><b>奥行き</b>は横に回り込む（<kbd>Q</kbd>/<kbd>E</kbd>・ドラッグ）か、左下の小窓で確認。オレンジの輪が着地点です。</li>
          <li>止めた直後はアームが<b>揺れます</b>。揺れが収まってから下ろすと狙い通りに落ちます。</li>
          <li>ぬいぐるみ頭の<b>ボールチェーン</b>に爪先を通すと、軽い力でも持ち上がります。</li>
          <li>重い景品は一度で取れなくても、<b>少しずつ落とし口へ寄せる</b>のが基本です。</li>
          <li>景品が壁際や仕切りの上で動かせなくなったら、<b>店員さん</b>（${icon('bell-concierge')}）を呼ぶと取れる位置に置き直してくれます。数字は対象の景品の数です。</li>
          <li>橋渡しは箱の<b>片側を持ち上げて斜め</b>にし、棒の間に縦に落とします。</li>
          <li>景品はすべて見た目どおりの重さ（数十g〜700g）で、物理計算だけで結果が決まります（確率による補正はありません）。</li>
        </ul>
      </div>`;
  }
}
