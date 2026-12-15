import { library, dom, config } from '@fortawesome/fontawesome-svg-core';
import {
  faLayerGroup, faSliders, faVideo, faTrophy, faVolumeHigh, faVolumeXmark, faCircleQuestion,
  faArrowUp, faArrowDown, faArrowLeft, faArrowRight, faMountain, faGripLinesVertical, faLink,
  faShapes, faShuffle, faRotate, faBroom, faTrash, faXmark, faCheck, faGamepad, faKeyboard,
  faEye, faCamera, faWeightHanging, faHand, faStopwatch, faCoins, faGift, faCircleInfo,
  faCrosshairs, faHandBackFist, faCircleCheck, faSpinner, faCube, faBoxOpen, faFeather,
  faClock, faAnglesDown, faChartSimple, faBullseye, faArrowsUpDownLeftRight,
  faBellConcierge, faGaugeHigh,
} from '@fortawesome/free-solid-svg-icons';

/**
 * Font Awesome via the SVG core, bundled into the build: no web fonts and
 * no CDN, so icons work offline and from file://. <i class="fa-solid fa-x">
 * elements are converted to inline SVG automatically (also for elements
 * added later, thanks to dom.watch()).
 */
export function setupIcons() {
  config.autoAddCss = true;
  library.add(
    faLayerGroup, faSliders, faVideo, faTrophy, faVolumeHigh, faVolumeXmark, faCircleQuestion,
    faArrowUp, faArrowDown, faArrowLeft, faArrowRight, faMountain, faGripLinesVertical, faLink,
    faShapes, faShuffle, faRotate, faBroom, faTrash, faXmark, faCheck, faGamepad, faKeyboard,
    faEye, faCamera, faWeightHanging, faHand, faStopwatch, faCoins, faGift, faCircleInfo,
    faCrosshairs, faHandBackFist, faCircleCheck, faSpinner, faCube, faBoxOpen, faFeather,
    faClock, faAnglesDown, faChartSimple, faBullseye, faArrowsUpDownLeftRight,
    faBellConcierge, faGaugeHigh,
  );
  dom.watch();
}

/** Icon markup helper (keeps call sites short and consistent). */
export const icon = (name, extra = '') => `<i class="fa-solid fa-${name} ${extra}" aria-hidden="true"></i>`;
